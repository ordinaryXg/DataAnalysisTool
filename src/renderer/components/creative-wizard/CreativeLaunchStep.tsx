import React from 'react';
import { Button, Input, Space, Table, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { Field, StepCard } from './shared';
import type { CreativeScriptDoc } from '../../../modules/creative';

const { Paragraph } = Typography;
const { TextArea } = Input;

export type CreativeLaunchStepProps = {
  script: CreativeScriptDoc;
  onPrev: () => void;
  onNext: () => void;
  updateScript: (updater: (doc: CreativeScriptDoc) => CreativeScriptDoc) => void;
};

export const CreativeLaunchStep = React.memo(function CreativeLaunchStep(
  props: CreativeLaunchStepProps,
) {
  const { script, onPrev, onNext, updateScript } = props;

  return (
    <StepCard
      title="⑤ 投放与埋点"
      onPrev={onPrev}
      onNext={onNext}
      nextLabel="下一步：导出交付"
    >
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Paragraph type="secondary" style={{ marginTop: 0, marginBottom: 0 }}>
          投放渠道与语言已在「创意定位 · 基本配置」中选择；本步仅编辑埋点与素材命名。
          {script.launch.channelIds.length || script.launch.languageIds.length
            ? ` 当前：渠道 ${script.launch.channelIds.length} · 语言 ${script.launch.languageIds.length}`
            : ''}
        </Paragraph>
        <Field label="埋点事件">
          <Table
            size="small"
            pagination={false}
            rowKey={(_, i) => String(i)}
            dataSource={script.trackingEvents}
            columns={[
              {
                title: '序号',
                width: 56,
                render: (_v, _r, i) => i + 1,
              },
              {
                title: '触发时机',
                dataIndex: 'timing',
                render: (v: string, _r, i: number) => (
                  <Input
                    size="small"
                    value={v}
                    onChange={(e) =>
                      updateScript((d) => ({
                        ...d,
                        trackingEvents: d.trackingEvents.map((ev, idx) =>
                          idx === i ? { ...ev, timing: e.target.value } : ev,
                        ),
                      }))
                    }
                  />
                ),
              },
              {
                title: '事件名',
                dataIndex: 'event',
                render: (v: string, _r, i: number) => (
                  <Input
                    size="small"
                    value={v}
                    onChange={(e) =>
                      updateScript((d) => ({
                        ...d,
                        trackingEvents: d.trackingEvents.map((ev, idx) =>
                          idx === i ? { ...ev, event: e.target.value } : ev,
                        ),
                      }))
                    }
                  />
                ),
              },
              {
                title: '',
                width: 72,
                render: (_v, _r, i: number) => (
                  <Button
                    size="small"
                    type="link"
                    danger
                    disabled={script.trackingEvents.length <= 1}
                    onClick={() =>
                      updateScript((d) => ({
                        ...d,
                        trackingEvents: d.trackingEvents.filter((_, idx) => idx !== i),
                      }))
                    }
                  >
                    删除
                  </Button>
                ),
              },
            ]}
          />
          <Button
            size="small"
            icon={<PlusOutlined />}
            style={{ marginTop: 8 }}
            onClick={() =>
              updateScript((d) => ({
                ...d,
                trackingEvents: [...d.trackingEvents, { timing: '', event: '' }],
              }))
            }
          >
            添加埋点
          </Button>
        </Field>
        <Field label="迭代提示">
          <TextArea
            rows={3}
            value={script.iterationHint}
            onChange={(e) =>
              updateScript((d) => ({ ...d, iterationHint: e.target.value }))
            }
          />
        </Field>
      </Space>
    </StepCard>
  );
});
