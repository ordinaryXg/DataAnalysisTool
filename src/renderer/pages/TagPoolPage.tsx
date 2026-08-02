import React, { useEffect, useRef, useState } from 'react';
import { Card, Typography, message } from 'antd';
import { mergeAppSettings } from '../../shared/settings';
import {
  restorePresetEnabledState,
  type CustomTag,
  type TagPoolItem,
} from '../../modules/tag-pool';
import { TagPoolSettingsPanel } from '../components/TagPoolSettingsPanel';

const { Title, Text } = Typography;

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

type TagPoolState = {
  enabledTagIds: string[];
  customTags: CustomTag[];
  removedTagIds: string[];
};

function poolKey(s: TagPoolState): string {
  return JSON.stringify({
    enabled: s.enabledTagIds,
    custom: s.customTags,
    removed: s.removedTagIds,
  });
}

function applyDelete(prev: TagPoolState, tag: TagPoolItem): TagPoolState {
  if (tag.builtin) {
    return {
      ...prev,
      removedTagIds: prev.removedTagIds.includes(tag.id)
        ? prev.removedTagIds
        : [...prev.removedTagIds, tag.id],
      enabledTagIds: prev.enabledTagIds.filter((id) => id !== tag.id),
    };
  }
  return {
    ...prev,
    customTags: prev.customTags.filter((t) => t.id !== tag.id),
    enabledTagIds: prev.enabledTagIds.filter((id) => id !== tag.id),
  };
}

/** 主导航「标签池」：独立管理启用集与自定义标签（点选即存） */
export const TagPoolPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [pool, setPool] = useState<TagPoolState>({
    enabledTagIds: [],
    customTags: [],
    removedTagIds: [],
  });
  const hydratedRef = useRef(false);
  const lastPersistedKeyRef = useRef('');
  const saveSeqRef = useRef(0);
  const poolRef = useRef(pool);
  poolRef.current = pool;

  const persistPool = async (snapshot: TagPoolState, seq: number) => {
    const saved = await window.api.patchSettings({
      enabledTagIds: snapshot.enabledTagIds,
      customTags: snapshot.customTags,
      removedTagIds: snapshot.removedTagIds,
    });
    if (seq !== saveSeqRef.current) return null;
    // 若 removed 未落库，强制再写一次（防御旧数据/合并异常）
    const missingRemoved = snapshot.removedTagIds.some(
      (id) => !(saved.removedTagIds ?? []).includes(id),
    );
    if (missingRemoved) {
      return window.api.patchSettings({
        enabledTagIds: snapshot.enabledTagIds,
        customTags: snapshot.customTags,
        removedTagIds: snapshot.removedTagIds,
      });
    }
    return saved;
  };

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
        const settings = await window.api.getSettings();
        const merged = mergeAppSettings(settings);
        const next: TagPoolState = {
          enabledTagIds: merged.enabledTagIds ?? [],
          customTags: merged.customTags ?? [],
          removedTagIds: merged.removedTagIds ?? [],
        };
        lastPersistedKeyRef.current = poolKey(next);
        setPool(next);
        hydratedRef.current = true;
      } catch (err) {
        message.error(err instanceof Error ? err.message : '加载标签池失败');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!hydratedRef.current || loading) return;
    const key = poolKey(pool);
    if (key === lastPersistedKeyRef.current) return;

    const seq = ++saveSeqRef.current;
    const snapshot = pool;
    setSaveStatus('saving');
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const saved = await persistPool(snapshot, seq);
          if (!saved || seq !== saveSeqRef.current) return;
          lastPersistedKeyRef.current = poolKey(snapshot);
          window.dispatchEvent(
            new CustomEvent('app-settings-saved', {
              detail: { ...saved, ...snapshot },
            }),
          );
          setSaveStatus('saved');
        } catch (err) {
          if (seq !== saveSeqRef.current) return;
          setSaveStatus('error');
          message.error(err instanceof Error ? err.message : '保存失败');
        }
      })();
    }, 280);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- persistPool closes over latest helpers
  }, [pool, loading]);

  const setEnabledTagIds = (ids: string[]) => {
    setPool((prev) => ({ ...prev, enabledTagIds: ids }));
  };

  const setCustomTags = (tags: CustomTag[]) => {
    setPool((prev) => ({ ...prev, customTags: tags }));
  };

  const deleteTag = (tag: TagPoolItem) => {
    const snapshot = applyDelete(poolRef.current, tag);
    poolRef.current = snapshot;
    setPool(snapshot);
    // 立即落库，避免防抖保存竞态把删除冲掉
    const seq = ++saveSeqRef.current;
    lastPersistedKeyRef.current = poolKey(snapshot);
    setSaveStatus('saving');
    void (async () => {
      try {
        const saved = await persistPool(snapshot, seq);
        if (!saved || seq !== saveSeqRef.current) return;
        lastPersistedKeyRef.current = poolKey(snapshot);
        window.dispatchEvent(
          new CustomEvent('app-settings-saved', {
            detail: { ...saved, ...snapshot },
          }),
        );
        setSaveStatus('saved');
        message.success(
          tag.builtin ? `已移除「${tag.label}」` : `已删除「${tag.label}」`,
        );
      } catch (err) {
        if (seq !== saveSeqRef.current) return;
        setSaveStatus('error');
        message.error(err instanceof Error ? err.message : '删除保存失败');
      }
    })();
  };

  const restorePreset = () => {
    const snapshot: TagPoolState = {
      ...poolRef.current,
      removedTagIds: [],
      enabledTagIds: restorePresetEnabledState(),
    };
    poolRef.current = snapshot;
    setPool(snapshot);
    message.info('已恢复预置启用集，并还原已移除的内置标签');
  };

  const statusText =
    saveStatus === 'saving'
      ? '保存中…'
      : saveStatus === 'saved'
        ? '已自动保存'
        : saveStatus === 'error'
          ? '保存失败'
          : '点选即时生效';

  return (
    <div className="page-shell page-shell-scroll">
      <div className="cg-header">
        <div>
          <Title level={3} style={{ margin: 0 }}>
            标签池
          </Title>
          <Text type="secondary">
            管理创意定位与投放埋点可用的标签；点选后自动保存
          </Text>
        </div>
        <Text
          type={saveStatus === 'error' ? 'danger' : 'secondary'}
          style={{ fontSize: 13 }}
        >
          {loading ? '加载中…' : statusText}
        </Text>
      </div>

      <Card size="small" className="cg-card" bordered={false} loading={loading}>
        {!loading && (
          <TagPoolSettingsPanel
            enabledTagIds={pool.enabledTagIds}
            customTags={pool.customTags}
            removedTagIds={pool.removedTagIds}
            onEnabledChange={setEnabledTagIds}
            onCustomTagsChange={setCustomTags}
            onDeleteTag={deleteTag}
            onRestorePreset={restorePreset}
          />
        )}
      </Card>
    </div>
  );
};
