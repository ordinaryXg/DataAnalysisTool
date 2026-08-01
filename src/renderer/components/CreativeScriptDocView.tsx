import React, { useMemo } from 'react';
import { Card, Input, Table, Typography } from 'antd';
import {
  AUDIENCE_LABELS,
  GENRE_LABELS,
  MARKET_LABELS,
  type AudioAssetRow,
  type CharAssetRow,
  type CreativeScriptDoc,
  type SceneAssetRow,
  type SpecAssetRow,
  type StoryboardBeat,
} from '../../modules/creative';
import { listBuiltinTags, type TagPoolItem } from '../../modules/tag-pool';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export type CreativeScriptDocViewProps = {
  script: CreativeScriptDoc;
  poolEnabledTags?: TagPoolItem[];
  compact?: boolean;
  /** 允许在文档视图内直接改字段 */
  editable?: boolean;
  onChange?: (next: CreativeScriptDoc) => void;
};

function patchRow<T extends object>(list: T[], index: number, patch: Partial<T>): T[] {
  return list.map((r, i) => (i === index ? { ...r, ...patch } : r));
}

function Cell(props: {
  editable?: boolean;
  value: string;
  onChange?: (v: string) => void;
  multiline?: boolean;
  rows?: number;
}) {
  if (!props.editable) return <>{props.value || '—'}</>;
  if (props.multiline) {
    return (
      <TextArea
        size="small"
        rows={props.rows ?? 3}
        value={props.value}
        onChange={(e) => props.onChange?.(e.target.value)}
      />
    );
  }
  return (
    <Input
      size="small"
      value={props.value}
      onChange={(e) => props.onChange?.(e.target.value)}
    />
  );
}

export const CreativeScriptDocView: React.FC<CreativeScriptDocViewProps> = ({
  script,
  poolEnabledTags,
  compact,
  editable,
  onChange,
}) => {
  const update = (updater: (d: CreativeScriptDoc) => CreativeScriptDoc) => {
    if (!editable || !onChange) return;
    onChange(updater(script));
  };

  const labelOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of listBuiltinTags()) map.set(t.id, t.label);
    for (const t of poolEnabledTags ?? []) map.set(t.id, t.label);
    return (id: string) => map.get(id) ?? id;
  }, [poolEnabledTags]);

  const channels =
    script.launch.channelIds.map(labelOf).join('、') || '（未选）';
  const languages =
    script.launch.languageIds.map(labelOf).join('、') || '（未选）';

  return (
    <div className={`cg-export-doc${compact ? ' is-compact' : ''}${editable ? ' is-editable' : ''}`}>
      <div style={{ marginBottom: 8 }}>
        {editable ? (
          <Input
            value={script.conceptName}
            onChange={(e) => update((d) => ({ ...d, conceptName: e.target.value }))}
            style={{ fontSize: 18, fontWeight: 600 }}
          />
        ) : (
          <Title level={4} style={{ marginTop: 0 }}>
            {script.conceptName}
          </Title>
        )}
      </div>
      <Paragraph type="secondary">
        {GENRE_LABELS[script.genre]} · {MARKET_LABELS[script.market]} ·{' '}
        {AUDIENCE_LABELS[script.audience]} · 钩子：
        {editable ? (
          <Input
            size="small"
            style={{ width: 200, marginLeft: 4 }}
            value={script.hookDirection}
            onChange={(e) => update((d) => ({ ...d, hookDirection: e.target.value }))}
          />
        ) : (
          script.hookDirection
        )}{' '}
        · {script.durationSec}s
      </Paragraph>

      <Title level={5}>创意策划</Title>
      <FieldBlock label="参考竞品">
        <Cell
          editable={editable}
          multiline
          rows={2}
          value={script.brief.competitorRef}
          onChange={(v) =>
            update((d) => ({ ...d, brief: { ...d.brief, competitorRef: v } }))
          }
        />
      </FieldBlock>
      <FieldBlock label="Brief">
        <Cell
          editable={editable}
          multiline
          rows={3}
          value={script.brief.creativeBrief}
          onChange={(v) =>
            update((d) => ({ ...d, brief: { ...d.brief, creativeBrief: v } }))
          }
        />
      </FieldBlock>
      <FieldBlock label="美术">
        <Cell
          editable={editable}
          multiline
          rows={2}
          value={script.brief.artDirection}
          onChange={(v) =>
            update((d) => ({ ...d, brief: { ...d.brief, artDirection: v } }))
          }
        />
      </FieldBlock>

      <Title level={5}>分镜脚本</Title>
      <Table
        size="small"
        pagination={false}
        rowKey="index"
        dataSource={script.storyboard}
        columns={[
          {
            title: '时段',
            dataIndex: 'timeRange',
            width: 90,
            render: (v: string, row: StoryboardBeat) => (
              <Cell
                editable={editable}
                value={v}
                onChange={(val) =>
                  update((d) => ({
                    ...d,
                    storyboard: d.storyboard.map((b) =>
                      b.index === row.index ? { ...b, timeRange: val } : b,
                    ),
                  }))
                }
              />
            ),
          },
          {
            title: '动作',
            dataIndex: 'action',
            width: 120,
            render: (v: string, row: StoryboardBeat) => (
              <Cell
                editable={editable}
                value={v}
                onChange={(val) =>
                  update((d) => ({
                    ...d,
                    storyboard: d.storyboard.map((b) =>
                      b.index === row.index ? { ...b, action: val } : b,
                    ),
                  }))
                }
              />
            ),
          },
          {
            title: '描述',
            dataIndex: 'description',
            render: (v: string, row: StoryboardBeat) => (
              <Cell
                editable={editable}
                value={v}
                onChange={(val) =>
                  update((d) => ({
                    ...d,
                    storyboard: d.storyboard.map((b) =>
                      b.index === row.index ? { ...b, description: val } : b,
                    ),
                  }))
                }
              />
            ),
          },
          {
            title: '备注',
            dataIndex: 'note',
            width: 140,
            render: (v: string, row: StoryboardBeat) => (
              <Cell
                editable={editable}
                value={v}
                onChange={(val) =>
                  update((d) => ({
                    ...d,
                    storyboard: d.storyboard.map((b) =>
                      b.index === row.index ? { ...b, note: val } : b,
                    ),
                  }))
                }
              />
            ),
          },
        ]}
      />

      <Title level={5}>资产拆解</Title>
      <AssetTables editable={editable} script={script} update={update} />

      <Title level={5}>投放与埋点</Title>
      <Paragraph>
        <Text strong>渠道：</Text>
        {channels}
        {editable ? (
          <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
            （渠道/语言请回向导「投放埋点」步调整标签）
          </Text>
        ) : null}
      </Paragraph>
      <Paragraph>
        <Text strong>语言：</Text>
        {languages}
      </Paragraph>
      <Table
        size="small"
        pagination={false}
        rowKey={(_, i) => String(i)}
        dataSource={script.trackingEvents}
        columns={[
          { title: '序号', width: 56, render: (_v, _r, i) => i + 1 },
          {
            title: '触发时机',
            dataIndex: 'timing',
            render: (v: string, _r, i: number) => (
              <Cell
                editable={editable}
                value={v}
                onChange={(val) =>
                  update((d) => ({
                    ...d,
                    trackingEvents: d.trackingEvents.map((ev, idx) =>
                      idx === i ? { ...ev, timing: val } : ev,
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
              <Cell
                editable={editable}
                value={v}
                onChange={(val) =>
                  update((d) => ({
                    ...d,
                    trackingEvents: d.trackingEvents.map((ev, idx) =>
                      idx === i ? { ...ev, event: val } : ev,
                    ),
                  }))
                }
              />
            ),
          },
        ]}
      />
      <FieldBlock label="迭代提示">
        <Cell
          editable={editable}
          multiline
          rows={2}
          value={script.iterationHint}
          onChange={(v) => update((d) => ({ ...d, iterationHint: v }))}
        />
      </FieldBlock>
    </div>
  );
};

function FieldBlock(props: { label: string; children: React.ReactNode }) {
  return (
    <Paragraph>
      <Text strong>{props.label}：</Text>
      <div style={{ marginTop: 4 }}>{props.children}</div>
    </Paragraph>
  );
}

function AssetTables(props: {
  script: CreativeScriptDoc;
  editable?: boolean;
  update: (u: (d: CreativeScriptDoc) => CreativeScriptDoc) => void;
}) {
  const { script, editable, update } = props;
  const sk = script.assetSkeleton;

  const sceneCols = [
    { title: '序号', width: 56, render: (_v: unknown, _r: SceneAssetRow, i: number) => i + 1 },
    {
      title: '名称',
      dataIndex: 'name',
      render: (v: string, _r: SceneAssetRow, i: number) => (
        <Cell
          editable={editable}
          value={v}
          onChange={(val) =>
            update((d) => ({
              ...d,
              assetSkeleton: {
                ...d.assetSkeleton,
                scenes: patchRow(d.assetSkeleton.scenes, i, { name: val }),
              },
            }))
          }
        />
      ),
    },
    {
      title: '参考图',
      dataIndex: 'refImage',
      width: 140,
      render: (v: string, _r: SceneAssetRow, i: number) => (
        <Cell
          editable={editable}
          value={v}
          onChange={(val) =>
            update((d) => ({
              ...d,
              assetSkeleton: {
                ...d.assetSkeleton,
                scenes: patchRow(d.assetSkeleton.scenes, i, { refImage: val }),
              },
            }))
          }
        />
      ),
    },
    {
      title: '备注',
      dataIndex: 'note',
      width: 140,
      render: (v: string, _r: SceneAssetRow, i: number) => (
        <Cell
          editable={editable}
          value={v}
          onChange={(val) =>
            update((d) => ({
              ...d,
              assetSkeleton: {
                ...d.assetSkeleton,
                scenes: patchRow(d.assetSkeleton.scenes, i, { note: val }),
              },
            }))
          }
        />
      ),
    },
  ];

  const charCols = [
    { title: '序号', width: 56, render: (_v: unknown, _r: CharAssetRow, i: number) => i + 1 },
    ...(['name', 'refImage', 'polyCount', 'animation', 'totalSize', 'note'] as const).map(
      (key) => ({
        title:
          (
            {
              name: '名称',
              refImage: '参考图',
              polyCount: '面数',
              animation: '动作',
              totalSize: '合计大小',
              note: '备注',
            } as const
          )[key],
        dataIndex: key,
        width: key === 'name' ? 140 : 90,
        render: (v: string, _r: CharAssetRow, i: number) => (
          <Cell
            editable={editable}
            value={v}
            onChange={(val) =>
              update((d) => ({
                ...d,
                assetSkeleton: {
                  ...d.assetSkeleton,
                  characters: patchRow(d.assetSkeleton.characters, i, { [key]: val }),
                },
              }))
            }
          />
        ),
      }),
    ),
  ];

  const specCols = (key: 'ui' | 'vfx') => [
    { title: '序号', width: 56, render: (_v: unknown, _r: SpecAssetRow, i: number) => i + 1 },
    ...(['name', 'format', 'resolution', 'note'] as const).map((field) => ({
      title: ({ name: '名称', format: '格式', resolution: '分辨率', note: '备注' } as const)[
        field
      ],
      dataIndex: field,
      width: field === 'name' ? undefined : 100,
      render: (v: string, _r: SpecAssetRow, i: number) => (
        <Cell
          editable={editable}
          value={v}
          onChange={(val) =>
            update((d) => ({
              ...d,
              assetSkeleton: {
                ...d.assetSkeleton,
                [key]: patchRow(d.assetSkeleton[key], i, { [field]: val }),
              },
            }))
          }
        />
      ),
    })),
  ];

  const audioCols = [
    { title: '序号', width: 56, render: (_v: unknown, _r: AudioAssetRow, i: number) => i + 1 },
    ...(['name', 'type', 'duration', 'note'] as const).map((field) => ({
      title: ({ name: '名称', type: '类型', duration: '时长', note: '备注' } as const)[field],
      dataIndex: field,
      width: field === 'name' ? undefined : 90,
      render: (v: string, _r: AudioAssetRow, i: number) => (
        <Cell
          editable={editable}
          value={v}
          onChange={(val) =>
            update((d) => ({
              ...d,
              assetSkeleton: {
                ...d.assetSkeleton,
                audio: patchRow(d.assetSkeleton.audio, i, { [field]: val }),
              },
            }))
          }
        />
      ),
    })),
  ];

  return (
    <div className="cg-doc-asset-stack">
      <Card size="small" type="inner" title="1. 场景模型" className="cg-asset-card">
        <Table
          size="small"
          pagination={false}
          rowKey={(_, i) => `scene-${i}`}
          dataSource={sk.scenes}
          columns={sceneCols}
        />
      </Card>
      <Card size="small" type="inner" title="2. 角色模型" className="cg-asset-card">
        <Table
          size="small"
          pagination={false}
          rowKey={(_, i) => `char-${i}`}
          dataSource={sk.characters}
          scroll={{ x: 640 }}
          columns={charCols}
        />
      </Card>
      <Card size="small" type="inner" title="3. UI" className="cg-asset-card">
        <Table
          size="small"
          pagination={false}
          rowKey={(_, i) => `ui-${i}`}
          dataSource={sk.ui}
          columns={specCols('ui')}
        />
      </Card>
      <Card size="small" type="inner" title="4. 特效（VFX）" className="cg-asset-card">
        <Table
          size="small"
          pagination={false}
          rowKey={(_, i) => `vfx-${i}`}
          dataSource={sk.vfx}
          columns={specCols('vfx')}
        />
      </Card>
      <Card size="small" type="inner" title="5. 音频（Audio）" className="cg-asset-card">
        <Table
          size="small"
          pagination={false}
          rowKey={(_, i) => `audio-${i}`}
          dataSource={sk.audio}
          columns={audioCols}
        />
      </Card>
    </div>
  );
}
