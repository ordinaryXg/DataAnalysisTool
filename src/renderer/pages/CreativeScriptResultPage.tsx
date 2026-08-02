import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Empty,
  Segmented,
  Space,
  Typography,
  message,
  notification,
  Input,
} from 'antd';
import {
  CopyOutlined,
  DownloadOutlined,
  FormOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import {
  creativeScriptToMarkdown,
  type CreativeScriptDoc,
} from '../../modules/creative';
import { getEnabledTags } from '../../modules/tag-pool';
import { CreativeScriptDocView } from '../components/CreativeScriptDocView';
import { useCreativeStore } from '../store/creative-store';

const { Title, Text } = Typography;
const { TextArea } = Input;

/** 已完成创意的完整文档页（默认可直接编辑） */
export const CreativeScriptResultPage: React.FC = () => {
  const navigate = useNavigate();
  const ready = useCreativeStore((s) => s.ready);
  const bootstrap = useCreativeStore((s) => s.bootstrap);
  const sessionName = useCreativeStore((s) => s.sessionName);
  const activeSessionId = useCreativeStore((s) => s.activeSessionId);
  const script = useCreativeStore((s) => s.script);
  const selectedTagIds = useCreativeStore((s) => s.selectedTagIds);
  const markdownText = useCreativeStore((s) => s.markdownText);
  const setScriptState = useCreativeStore((s) => s.setScriptState);
  const persist = useCreativeStore((s) => s.persist);

  const [exportTemplate, setExportTemplate] = useState('');
  const [poolTags, setPoolTags] = useState(
    () => [] as ReturnType<typeof getEnabledTags>,
  );
  const [view, setView] = useState<'doc' | 'markdown'>('doc');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    void (async () => {
      try {
        const settings = await window.api.getSettings();
        setExportTemplate(settings.creativeExportTemplate ?? '');
        setPoolTags(
          getEnabledTags(
            settings.enabledTagIds ?? [],
            settings.customTags ?? [],
            settings.removedTagIds ?? [],
          ),
        );
      } catch {
        /* ignore */
      }
    })();
  }, []);

  const toMarkdown = useCallback(
    (doc: CreativeScriptDoc) =>
      creativeScriptToMarkdown(doc, exportTemplate || null),
    [exportTemplate],
  );

  const applyScript = (next: CreativeScriptDoc) => {
    setScriptState({
      script: next,
      markdownText: toMarkdown(next),
    });
  };

  const save = async () => {
    if (!script || !activeSessionId) return;
    setSaving(true);
    try {
      await persist();
      message.success('已保存');
    } finally {
      setSaving(false);
    }
  };

  // 编辑后短延迟自动落盘
  useEffect(() => {
    if (!ready || !script) return;
    const t = window.setTimeout(() => {
      void persist();
    }, 600);
    return () => window.clearTimeout(t);
  }, [script, markdownText, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const md =
    markdownText || (script ? toMarkdown(script) : '');

  const copyMd = async () => {
    if (!md) return;
    await navigator.clipboard.writeText(md);
    message.success('已复制 Markdown');
  };

  const exportMd = async () => {
    if (!script) return;
    if (!md) {
      message.warning('没有可导出的内容');
      return;
    }
    const fileName = `${(script.conceptName || sessionName || 'creative').trim()}.md`;
    const path = await window.api.exportMarkdown(md, fileName);
    if (path) {
      notification.success({
        message: '导出成功',
        description: `已保存为「${fileName}」\n${path}`,
        placement: 'topRight',
        duration: 4.5,
      });
    }
  };

  if (!ready) {
    return (
      <div className="page-shell">
        <Text type="secondary">加载创意…</Text>
      </div>
    );
  }

  if (!script) {
    return (
      <div className="page-shell page-shell-scroll">
        <Empty description="当前会话尚无完整创意脚本">
          <Button type="primary" onClick={() => navigate('/creative-gen')}>
            去分步创作
          </Button>
        </Empty>
      </div>
    );
  }

  return (
    <div className="page-shell page-shell-scroll cg-result-page">
      <div className="cg-header">
        <div>
          <Title level={3} style={{ margin: 0 }}>
            {script.conceptName || sessionName || '创意文档'}
          </Title>
          <Text type="secondary">完整创意文档 · 可直接编辑，修改后自动保存</Text>
        </div>
        <Space wrap>
          <Segmented
            value={view}
            onChange={(v) => setView(v as 'doc' | 'markdown')}
            options={[
              { label: '文档', value: 'doc' },
              { label: 'Markdown', value: 'markdown' },
            ]}
          />
          <Button
            icon={<FormOutlined />}
            onClick={() => {
              void (async () => {
                if (activeSessionId) {
                  setScriptState({ wizardCompleted: false });
                  await window.api.saveCreativeSessionData({
                    id: activeSessionId,
                    wizardCompleted: false,
                    wizardStep: useCreativeStore.getState().wizardStep || 5,
                  });
                  const sessions = await window.api.listCreativeSessions();
                  useCreativeStore.setState({ sessions, wizardCompleted: false });
                }
                navigate('/creative-gen');
              })();
            }}
          >
            分步向导
          </Button>
          <Button
            icon={<SaveOutlined />}
            loading={saving}
            onClick={() => void save()}
          >
            保存
          </Button>
          <Button icon={<CopyOutlined />} onClick={() => void copyMd()}>
            复制
          </Button>
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            onClick={() => void exportMd()}
          >
            导出
          </Button>
        </Space>
      </div>

      {view === 'doc' ? (
        <CreativeScriptDocView
          script={script}
          poolEnabledTags={poolTags}
          selectedTagIds={selectedTagIds}
          sessionId={activeSessionId ?? undefined}
          editable
          onChange={applyScript}
        />
      ) : (
        <TextArea
          rows={24}
          value={md}
          onChange={(e) => setScriptState({ markdownText: e.target.value })}
          spellCheck={false}
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            fontSize: 12,
          }}
        />
      )}
    </div>
  );
};
