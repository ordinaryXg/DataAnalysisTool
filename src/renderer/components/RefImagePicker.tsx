import React, { useEffect, useState } from 'react';
import { message } from 'antd';
import { CloseOutlined, PlusOutlined } from '@ant-design/icons';
import {
  REF_IMAGE_EXTENSIONS,
  REF_IMAGE_MAX_BYTES,
  displayRefImageLabel,
  isAllowedRefImageExt,
  isRefImageToken,
  refImageRelPath,
  toRefImageToken,
} from '../../modules/creative';

type Props = {
  sessionId?: string;
  value: string;
  onChange: (next: string) => void;
  /** 只读展示（导出文档非编辑态） */
  readOnly?: boolean;
};

function validateBrowserFile(file: File): void {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!isAllowedRefImageExt(ext)) {
    throw new Error(
      `仅支持 ${REF_IMAGE_EXTENSIONS.join('/').toUpperCase()}，当前：${file.name}`,
    );
  }
  if (file.size > REF_IMAGE_MAX_BYTES) {
    throw new Error(`图片过大（上限 5MB）：${file.name}`);
  }
}

export const RefImagePicker: React.FC<Props> = ({
  sessionId,
  value,
  onChange,
  readOnly,
}) => {
  const [preview, setPreview] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const rel = refImageRelPath(value);
  const label = displayRefImageLabel(value);
  const hasImage = Boolean(rel && sessionId);

  useEffect(() => {
    let cancelled = false;
    if (!sessionId || !rel) {
      setPreview(null);
      return;
    }
    void (async () => {
      try {
        const url = await window.api.getCreativeAssetDataUrl(sessionId, rel);
        if (!cancelled) setPreview(url);
      } catch {
        if (!cancelled) setPreview(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId, rel]);

  const clearOldFile = async () => {
    if (!sessionId || !rel) return;
    try {
      await window.api.deleteCreativeRefImage(sessionId, rel);
    } catch {
      // ignore
    }
  };

  const applyImported = async (imported: { relPath: string } | null) => {
    if (!imported) return;
    await clearOldFile();
    onChange(toRefImageToken(imported.relPath));
  };

  const pick = async () => {
    if (!sessionId) {
      message.warning('请先保存创意会话后再上传参考图');
      return;
    }
    setBusy(true);
    try {
      const imported = await window.api.pickCreativeRefImage(sessionId);
      await applyImported(imported);
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const importFromFiles = async (files: FileList | File[]) => {
    if (!sessionId) {
      message.warning('请先保存创意会话后再上传参考图');
      return;
    }
    const file = files[0];
    if (!file) return;
    setBusy(true);
    try {
      validateBrowserFile(file);
      const abs = window.api.getPathForFile(file);
      if (!abs) throw new Error('无法读取本地路径，请改用选择文件');
      const list = await window.api.importCreativeRefImages(sessionId, [abs]);
      await applyImported(list[0] ?? null);
    } catch (e) {
      message.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const clear = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true);
    try {
      await clearOldFile();
      onChange('');
    } finally {
      setBusy(false);
    }
  };

  if (readOnly) {
    if (hasImage && preview) {
      return (
        <div className="cg-ref-image is-readonly">
          <img src={preview} alt={label} className="cg-ref-image-thumb" />
        </div>
      );
    }
    return <>{label && !isPlaceholder(label) ? label : '—'}</>;
  }

  const lost = isRefImageToken(value) && !preview;

  return (
    <div
      className={`cg-ref-image${dragOver ? ' is-dragover' : ''}${preview ? ' has-image' : ''}${
        busy ? ' is-busy' : ''
      }`}
      title="PNG/JPG/WEBP/GIF · ≤5MB · 点击或拖入"
      onDragEnter={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        void importFromFiles(e.dataTransfer.files);
      }}
    >
      {preview ? (
        <>
          <img
            src={preview}
            alt={label}
            className="cg-ref-image-thumb"
            onClick={() => void pick()}
          />
          <button
            type="button"
            className="cg-ref-image-x"
            aria-label="删除参考图"
            disabled={busy}
            onClick={(e) => void clear(e)}
          >
            <CloseOutlined />
          </button>
        </>
      ) : (
        <button
          type="button"
          className="cg-ref-image-plus"
          aria-label={lost ? '图片丢失，重新上传' : '上传参考图'}
          disabled={busy}
          onClick={() => void pick()}
        >
          <PlusOutlined />
        </button>
      )}
    </div>
  );
};

function isPlaceholder(label: string): boolean {
  return /待补/.test(label);
}
