import React from 'react';
import { Button, Typography } from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import { StepCard } from './shared';
import { AiStreamPanel } from '../AiStreamPanel';
import { AssetSkeletonEditor } from './AssetSkeletonEditor';
import type { CreativeScriptDoc } from '../../../modules/creative';

const { Paragraph } = Typography;

export type CreativeAssetsStepProps = {
  script: CreativeScriptDoc;
  activeSessionId: string | null;
  aiGenKind: 'storyboard' | 'assets' | null;
  aiStreamPhase: 'reasoning' | 'content' | 'done' | 'error';
  aiStreamReasoning: string;
  aiStreamText: string;
  aiStartedAt: number | null;
  aiStreamEndRef: React.RefObject<HTMLDivElement | null>;
  aiBusy: boolean;
  onPrev?: () => void;
  onNext?: () => void;
  onRunAiAssetBreakdown: () => void;
  updateScript: (updater: (doc: CreativeScriptDoc) => CreativeScriptDoc) => void;
};

export const CreativeAssetsStep = React.memo(function CreativeAssetsStep(
  props: CreativeAssetsStepProps,
) {
  const {
    script,
    activeSessionId,
    aiGenKind,
    aiStreamPhase,
    aiStreamReasoning,
    aiStreamText,
    aiStartedAt,
    aiStreamEndRef,
    aiBusy,
    onPrev,
    onNext,
    onRunAiAssetBreakdown,
    updateScript,
  } = props;

  return (
    <StepCard
      title="④ 资产拆解"
      onPrev={onPrev}
      onNext={onNext}
      nextLabel="下一步：投放埋点"
      extraActions={
        <Button
          icon={<RobotOutlined />}
          loading={aiGenKind === 'assets'}
          disabled={aiBusy}
          onClick={() => void onRunAiAssetBreakdown()}
        >
          AI 智能拆解
        </Button>
      }
    >
      {aiGenKind === 'assets' ? (
        <AiStreamPanel
          title="AI 正在拆解资产（页面暂不可编辑）"
          hint="完成后将自动填入下方资产表；可在此查看模型实时输出。"
          contentLabel="生成清单…"
          startedAt={aiStartedAt}
          phase={aiStreamPhase}
          reasoning={aiStreamReasoning}
          text={aiStreamText}
          endRef={aiStreamEndRef}
        />
      ) : (
        <Paragraph type="secondary" style={{ marginTop: 0, marginBottom: 12 }}>
          可手动增删行，或用 AI 按当前分镜智能拆解资产清单
        </Paragraph>
      )}
      <div className={aiGenKind === 'assets' ? 'cg-storyboard-locked' : undefined}>
        <AssetSkeletonEditor
          assetSkeleton={script.assetSkeleton}
          sessionId={activeSessionId ?? undefined}
          locked={aiGenKind === 'assets'}
          updateScript={updateScript}
        />
      </div>
    </StepCard>
  );
});
