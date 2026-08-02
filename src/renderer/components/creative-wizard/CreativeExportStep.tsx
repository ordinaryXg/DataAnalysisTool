import React from 'react';
import { Button, Empty, Input, Segmented, Space, Typography } from 'antd';
import {
  CheckOutlined,
  CopyOutlined,
  DownloadOutlined,
} from '@ant-design/icons';
import { StepCard } from './shared';
import { CreativeScriptDocView } from '../CreativeScriptDocView';
import type { CreativeScriptDoc } from '../../../modules/creative';
import type { TagPoolItem } from '../../../modules/tag-pool';

const { Text } = Typography;
const { TextArea } = Input;

export type CreativeExportStepProps = {
  script: CreativeScriptDoc | null;
  exportView: 'doc' | 'markdown';
  setExportView: (v: 'doc' | 'markdown') => void;
  poolEnabledTags: TagPoolItem[];
  selectedInPool: string[];
  activeSessionId: string | null;
  markdownText: string;
  markdownPreview: string;
  onMarkdownChange: (v: string) => void;
  onMarkdownBlur: () => void;
  onSaveComplete: () => void;
  onCopyMarkdown: () => void;
  onExportMarkdown: () => void;
  onBackToPosition: () => void;
  onPrev: () => void;
};

export const CreativeExportStep = React.memo(function CreativeExportStep(
  props: CreativeExportStepProps,
) {
  const {
    script,
    exportView,
    setExportView,
    poolEnabledTags,
    selectedInPool,
    activeSessionId,
    markdownText,
    markdownPreview,
    onMarkdownChange,
    onMarkdownBlur,
    onSaveComplete,
    onCopyMarkdown,
    onExportMarkdown,
    onBackToPosition,
    onPrev,
  } = props;

  return (
    <StepCard title="⑥ 导出交付" onPrev={onPrev}>
      {!script ? (
        <Empty description="无脚本可导出" />
      ) : (
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <Segmented
              value={exportView}
              onChange={(v) => setExportView(v as 'doc' | 'markdown')}
              options={[
                { label: '文档视图', value: 'doc' },
                { label: 'Markdown', value: 'markdown' },
              ]}
            />
            <Text type="secondary" style={{ fontSize: 12 }}>
              默认文档可视化；可切到 Markdown 微调后导出
            </Text>
          </div>

          {exportView === 'doc' ? (
            <CreativeScriptDocView
              script={script}
              poolEnabledTags={poolEnabledTags}
              selectedTagIds={selectedInPool}
              sessionId={activeSessionId ?? undefined}
              compact
            />
          ) : (
            <TextArea
              rows={18}
              value={markdownText || markdownPreview}
              onChange={(e) => onMarkdownChange(e.target.value)}
              onBlur={() => void onMarkdownBlur()}
              spellCheck={false}
              style={{
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                fontSize: 12,
              }}
            />
          )}

          <Space wrap>
            <Button type="primary" icon={<CheckOutlined />} onClick={() => void onSaveComplete()}>
              保存（创意完成）
            </Button>
            <Button icon={<CopyOutlined />} onClick={() => void onCopyMarkdown()}>
              复制 Markdown
            </Button>
            <Button icon={<DownloadOutlined />} onClick={() => void onExportMarkdown()}>
              导出 Markdown
            </Button>
            <Button onClick={onBackToPosition}>回到定位改标签</Button>
          </Space>
        </Space>
      )}
    </StepCard>
  );
});
