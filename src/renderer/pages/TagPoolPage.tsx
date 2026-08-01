import React, { useEffect, useRef, useState } from 'react';
import { Card, Typography, message } from 'antd';
import { mergeAppSettings } from '../../shared/settings';
import type { CustomTag } from '../../modules/tag-pool';
import { TagPoolSettingsPanel } from '../components/TagPoolSettingsPanel';

const { Title, Text } = Typography;

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/** 主导航「标签池」：独立管理启用集与自定义标签（点选即存） */
export const TagPoolPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [enabledTagIds, setEnabledTagIds] = useState<string[]>([]);
  const [customTags, setCustomTags] = useState<CustomTag[]>([]);
  const hydratedRef = useRef(false);
  const lastPersistedKeyRef = useRef('');
  const saveSeqRef = useRef(0);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
        const settings = await window.api.getSettings();
        const merged = mergeAppSettings(settings);
        const enabled = merged.enabledTagIds ?? [];
        const custom = merged.customTags ?? [];
        lastPersistedKeyRef.current = JSON.stringify({ enabled, custom });
        setEnabledTagIds(enabled);
        setCustomTags(custom);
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
    const key = JSON.stringify({ enabled: enabledTagIds, custom: customTags });
    if (key === lastPersistedKeyRef.current) return;

    const seq = ++saveSeqRef.current;
    setSaveStatus('saving');
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const current = await window.api.getSettings();
          const saved = await window.api.saveSettings(
            mergeAppSettings({
              ...current,
              enabledTagIds,
              customTags,
            }),
          );
          if (seq !== saveSeqRef.current) return;
          const enabled = saved.enabledTagIds ?? [];
          const custom = saved.customTags ?? [];
          lastPersistedKeyRef.current = JSON.stringify({
            enabled,
            custom,
          });
          setEnabledTagIds(enabled);
          setCustomTags(custom);
          window.dispatchEvent(
            new CustomEvent('app-settings-saved', { detail: saved }),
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
  }, [enabledTagIds, customTags, loading]);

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
            enabledTagIds={enabledTagIds}
            customTags={customTags}
            onEnabledChange={setEnabledTagIds}
            onCustomTagsChange={setCustomTags}
          />
        )}
      </Card>
    </div>
  );
};
