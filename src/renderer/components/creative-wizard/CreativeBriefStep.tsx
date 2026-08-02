import React from 'react';
import { Button, Empty, Input, Space, Typography } from 'antd';
import { DeleteOutlined, PaperClipOutlined, RobotOutlined } from '@ant-design/icons';
import { Field, StepCard, SelectChip, formatBytes } from './shared';
import type { CreativeScriptDoc } from '../../../modules/creative';
import type { TagDimension, TagPoolItem } from '../../../modules/tag-pool';

const { Text } = Typography;
const { TextArea } = Input;

const FUNNEL_DIMS: readonly { dim: TagDimension; title: string }[] = [
  { dim: 'hook', title: '钩子' },
  { dim: 'interaction', title: '交互' },
  { dim: 'conversion', title: '转化' },
  { dim: 'cta', title: '号召' },
];

export type CreativeBriefStepProps = {
  script: CreativeScriptDoc | null;
  tagsByDimension: Map<TagDimension, TagPoolItem[]>;
  selectedSet: Set<string>;
  toggleTag: (id: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onAiStoryboardAndEnter: () => void;
  aiBusy: boolean;
  updateScript: (updater: (doc: CreativeScriptDoc) => CreativeScriptDoc) => void;
  activeSessionId: string | null;
  onAddCompetitorAttachments: () => void;
  onOpenCompetitorAttachment: (relPath: string) => void;
  onRemoveCompetitorAttachment: (att: { id: string; relPath: string }) => void;
};

export const CreativeBriefStep = React.memo(function CreativeBriefStep(
  props: CreativeBriefStepProps,
) {
  const {
    script,
    tagsByDimension,
    selectedSet,
    toggleTag,
    onPrev,
    onNext,
    onAiStoryboardAndEnter,
    aiBusy,
    updateScript,
    activeSessionId,
    onAddCompetitorAttachments,
    onOpenCompetitorAttachment,
    onRemoveCompetitorAttachment,
  } = props;

  return (
    <StepCard
      title="② 创意策划"
      onPrev={onPrev}
      onNext={onNext}
      nextLabel="下一步：分镜脚本"
      extraActions={
        <Button
          icon={<RobotOutlined />}
          loading={aiBusy}
          disabled={aiBusy}
          onClick={() => void onAiStoryboardAndEnter()}
        >
          AI 编写分镜并进入
        </Button>
      }
    >
      {!script ? (
        <Empty description="无脚本" />
      ) : (
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          {FUNNEL_DIMS.map(({ dim, title }) => {
            const tags = tagsByDimension.get(dim) ?? [];
            return (
              <Field key={dim} label={title}>
                {tags.length === 0 ? (
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    标签池未启用「{title}」，请先到侧栏启用
                  </Text>
                ) : (
                  <div className="tag-pool-chips">
                    {tags.map((t) => (
                      <SelectChip
                        key={t.id}
                        id={t.id}
                        label={t.label}
                        on={selectedSet.has(t.id)}
                        onToggle={toggleTag}
                      />
                    ))}
                  </div>
                )}
              </Field>
            );
          })}
          <Field label="参考竞品">
            <TextArea
              rows={2}
              value={script.brief.competitorRef}
              onChange={(e) =>
                updateScript((d) => ({
                  ...d,
                  brief: { ...d.brief, competitorRef: e.target.value },
                }))
              }
              placeholder="文字说明（可选）"
              style={{ marginBottom: 8 }}
            />
            <Space wrap>
              <Button
                size="small"
                icon={<PaperClipOutlined />}
                disabled={!activeSessionId}
                onClick={() => void onAddCompetitorAttachments()}
              >
                上传附件
              </Button>
              <Text type="secondary" style={{ fontSize: 12 }}>
                支持网页 HTML、视频、Office/PDF 等文档
              </Text>
            </Space>
            {(script.brief.competitorAttachments?.length ?? 0) > 0 && (
              <div style={{ marginTop: 8 }}>
                {script.brief.competitorAttachments.map((a) => (
                  <div
                    key={a.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      marginBottom: 4,
                    }}
                  >
                    <Button
                      type="link"
                      size="small"
                      style={{ padding: 0, height: 'auto' }}
                      onClick={() => void onOpenCompetitorAttachment(a.relPath)}
                    >
                      {a.name}
                    </Button>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {formatBytes(a.size)}
                    </Text>
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => void onRemoveCompetitorAttachment(a)}
                    />
                  </div>
                ))}
              </div>
            )}
          </Field>
          <Field label="创意 Brief">
            <TextArea
              rows={4}
              value={script.brief.creativeBrief}
              onChange={(e) =>
                updateScript((d) => ({
                  ...d,
                  brief: { ...d.brief, creativeBrief: e.target.value },
                }))
              }
            />
          </Field>
        </Space>
      )}
    </StepCard>
  );
});
