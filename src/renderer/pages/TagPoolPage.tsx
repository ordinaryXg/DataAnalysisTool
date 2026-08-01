import React, { useEffect, useState } from 'react';
import { Button, Card, Typography, message } from 'antd';
import { SaveOutlined } from '@ant-design/icons';
import { mergeAppSettings } from '../../shared/settings';
import type { CustomTag } from '../../modules/tag-pool';
import { TagPoolSettingsPanel } from '../components/TagPoolSettingsPanel';

const { Title, Text } = Typography;

/** 主导航「标签池」：独立管理启用集与自定义标签 */
export const TagPoolPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabledTagIds, setEnabledTagIds] = useState<string[]>([]);
  const [customTags, setCustomTags] = useState<CustomTag[]>([]);

  const reload = async () => {
    setLoading(true);
    try {
      const settings = await window.api.getSettings();
      const merged = mergeAppSettings(settings);
      setEnabledTagIds(merged.enabledTagIds ?? []);
      setCustomTags(merged.customTags ?? []);
    } catch (err) {
      message.error(err instanceof Error ? err.message : '加载标签池失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  const onSave = async () => {
    try {
      setSaving(true);
      const current = await window.api.getSettings();
      const saved = await window.api.saveSettings(
        mergeAppSettings({
          ...current,
          enabledTagIds,
          customTags,
        }),
      );
      setEnabledTagIds(saved.enabledTagIds ?? []);
      setCustomTags(saved.customTags ?? []);
      window.dispatchEvent(new CustomEvent('app-settings-saved', { detail: saved }));
      message.success('标签池已保存');
    } catch (err) {
      message.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-shell page-shell-scroll">
      <div className="cg-header">
        <div>
          <Title level={3} style={{ margin: 0 }}>
            标签池
          </Title>
          <Text type="secondary">
            管理创意定位与投放埋点可用的标签；修改后请保存
          </Text>
        </div>
        <Button
          type="primary"
          icon={<SaveOutlined />}
          loading={saving}
          disabled={loading}
          onClick={() => void onSave()}
        >
          保存标签池
        </Button>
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
