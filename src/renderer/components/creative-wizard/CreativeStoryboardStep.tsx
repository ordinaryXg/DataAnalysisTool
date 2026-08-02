import React from 'react';
import { Button, Typography } from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import { StepCard } from './shared';
import { AiStreamPanel } from '../AiStreamPanel';
import { StoryboardTableEditor } from './StoryboardTableEditor';
import type { CreativeScriptDoc } from '../../../modules/creative';

const { Paragraph } = Typography;

export type CreativeStoryboardStepProps = {
  script: CreativeScriptDoc;
  aiGenKind: 'storyboard' | 'assets' | null;
  aiStreamPhase: 'reasoning' | 'content' | 'done' | 'error';
  aiStreamReasoning: string;
  aiStreamText: string;
  aiStartedAt: number | null;
  aiStreamEndRef: React.RefObject<HTMLDivElement | null>;
  aiBusy: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onRunAiStoryboard: () => void;
  onRunAiAssetBreakdownAndEnter: () => void;
  updateScript: (updater: (doc: CreativeScriptDoc) => CreativeScriptDoc) => void;
};

export const CreativeStoryboardStep = React.memo(function CreativeStoryboardStep(
  props: CreativeStoryboardStepProps,
) {
  const {
    script,
    aiGenKind,
    aiStreamPhase,
    aiStreamReasoning,
    aiStreamText,
    aiStartedAt,
    aiStreamEndRef,
    aiBusy,
    onPrev,
    onNext,
    onRunAiStoryboard,
    onRunAiAssetBreakdownAndEnter,
    updateScript,
  } = props;

  return (
    <StepCard
      title="③ 分镜脚本（60s）"
      onPrev={onPrev}
      onNext={onNext}
      nextLabel="下一步：资产拆解"
      extraActions={
        <>
          <Button
            icon={<RobotOutlined />}
            loading={aiGenKind === 'storyboard'}
            disabled={aiBusy}
            onClick={() => void onRunAiStoryboard()}
          >
            AI 重写分镜
          </Button>
          <Button
            type="primary"
            ghost
            icon={<RobotOutlined />}
            loading={aiGenKind === 'assets'}
            disabled={aiBusy}
            onClick={() => void onRunAiAssetBreakdownAndEnter()}
          >
            AI 智能拆解并进入
          </Button>
        </>
      }
    >
      {aiGenKind === 'storyboard' ? (
        <AiStreamPanel
          title="AI 正在编写分镜（页面暂不可编辑）"
          hint="完成后将自动填入下方分镜表；可在此查看模型实时输出。"
          contentLabel="生成正文…"
          startedAt={aiStartedAt}
          phase={aiStreamPhase}
          reasoning={aiStreamReasoning}
          text={aiStreamText}
          endRef={aiStreamEndRef}
        />
      ) : (
        <Paragraph type="secondary" style={{ marginTop: 0 }}>
          拖动表头右侧边缘可调整列宽；可用 AI 按策划上下文重写分镜
        </Paragraph>
      )}
      <div className={aiGenKind === 'storyboard' ? 'cg-storyboard-locked' : undefined}>
        <StoryboardTableEditor
          storyboard={script.storyboard}
          locked={aiGenKind === 'storyboard'}
          updateScript={updateScript}
        />
      </div>
    </StepCard>
  );
});
