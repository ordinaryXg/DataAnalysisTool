import React from 'react';
import { Button, Card, Empty, Input, Space, Typography } from 'antd';
import { RightOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { Field } from './shared';
import type { CreativeScriptDoc } from '../../../modules/creative';

const { Paragraph } = Typography;

export type CreativePositionStepProps = {
  conceptNameDraft: string;
  setConceptNameDraft: (v: string) => void;
  basicConfigBlocks: React.ReactNode;
  showEmptyBasicConfig: boolean;
  selectedLabels: string[];
  generating: boolean;
  hasScript: boolean;
  onGenerateAndNext: () => void;
  onContinueWithExisting: () => void;
  updateScript: (updater: (doc: CreativeScriptDoc) => CreativeScriptDoc) => void;
  hasScriptForConceptSync: boolean;
};

export const CreativePositionStep = React.memo(function CreativePositionStep(
  props: CreativePositionStepProps,
) {
  const {
    conceptNameDraft,
    setConceptNameDraft,
    basicConfigBlocks,
    showEmptyBasicConfig,
    selectedLabels,
    generating,
    hasScript,
    onGenerateAndNext,
    onContinueWithExisting,
    updateScript,
    hasScriptForConceptSync,
  } = props;

  return (
    <Card size="small" className="cg-card" bordered={false} title="① 创意定位 · 基本配置">
      <Paragraph type="secondary" style={{ marginTop: 0 }}>
        市场 / 受众 / 渠道 / 语言 / 题材 / 美术风格 / 玩法：每项必选多选（读取标签池启用集）。钩子、交互、转化、号召请到下一步「创意策划」选择。
      </Paragraph>
      <Field label="概念名（会话名 / 导出文件名）">
        <Input
          value={conceptNameDraft}
          placeholder="例如：末日求生_钩子A"
          maxLength={80}
          onChange={(e) => {
            const v = e.target.value;
            setConceptNameDraft(v);
            if (hasScriptForConceptSync) {
              updateScript((d) => ({ ...d, conceptName: v }));
            }
          }}
        />
      </Field>
      <div style={{ marginTop: 16 }}>
        {showEmptyBasicConfig ? (
          <Empty description="标签池暂无启用的基本配置标签，请先到侧栏「标签池」启用" />
        ) : (
          <div>{basicConfigBlocks}</div>
        )}
      </div>
      <Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 12 }}>
        已选 {selectedLabels.length} 个
        {selectedLabels.length
          ? `：${selectedLabels.slice(0, 16).join(' · ')}${selectedLabels.length > 16 ? '…' : ''}`
          : ''}
      </Paragraph>
      <Space wrap>
        <Button
          type="primary"
          size="large"
          icon={<ThunderboltOutlined />}
          loading={generating}
          onClick={() => void onGenerateAndNext()}
        >
          生成脚本并进入策划
        </Button>
        <Button
          size="large"
          icon={<RightOutlined />}
          disabled={!hasScript}
          onClick={() => void onContinueWithExisting()}
        >
          沿用已有脚本进入策划
        </Button>
      </Space>
    </Card>
  );
});
