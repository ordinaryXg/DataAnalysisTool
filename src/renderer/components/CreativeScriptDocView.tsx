import React, { useMemo } from 'react';
import { Button, Card, Collapse, Input, Space, Typography, message } from 'antd';
import { DeleteOutlined, PaperClipOutlined, PlusOutlined } from '@ant-design/icons';
import {
  emptyAudioAssetRow,
  emptyCharAssetRow,
  emptySceneAssetRow,
  emptySpecAssetRow,
  type AudioAssetRow,
  type CharAssetRow,
  type CreativeScriptDoc,
  type SceneAssetRow,
  type SpecAssetRow,
  type StoryboardBeat,
} from '../../modules/creative';
import {
  BASIC_CONFIG_DIMENSION_ORDER,
  FUNNEL_DIMENSION_ORDER,
  TAG_DIMENSION_LABELS,
  listBuiltinTags,
  resolveTagCatalog,
  type TagPoolItem,
} from '../../modules/tag-pool';
import { RefImagePicker } from './RefImagePicker';
import { ResizableTable } from './ResizableTable';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const DOC_SECTION_KEYS = ['pos', 'plan', 'story', 'assets', 'launch'] as const;

export type CreativeScriptDocViewProps = {
  script: CreativeScriptDoc;
  poolEnabledTags?: TagPoolItem[];
  /** 会话已选标签（用于展示基本配置） */
  selectedTagIds?: string[];
  compact?: boolean;
  /** 允许在文档视图内直接改字段 */
  editable?: boolean;
  onChange?: (next: CreativeScriptDoc) => void;
  /** 附件上传/打开需要会话 id */
  sessionId?: string;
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
        className="cg-storyboard-desc"
        autoSize={{ minRows: props.rows ?? 2, maxRows: 12 }}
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
  selectedTagIds = [],
  compact,
  editable,
  onChange,
  sessionId,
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

  const catalogById = useMemo(() => {
    const catalog = resolveTagCatalog([]);
    const map = new Map(catalog.map((t) => [t.id, t]));
    for (const t of poolEnabledTags ?? []) map.set(t.id, t);
    return map;
  }, [poolEnabledTags]);

  const labelsForDim = (dim: (typeof BASIC_CONFIG_DIMENSION_ORDER)[number]) => {
    const fromSelected = selectedTagIds
      .map((id) => catalogById.get(id))
      .filter((t): t is TagPoolItem => !!t && t.dimension === dim)
      .map((t) => t.label);
    if (fromSelected.length) return fromSelected.join('、');
    const fromSnap = (script.positioningSnapshot ?? {})[dim]?.trim();
    if (fromSnap) return fromSnap;
    if (dim === 'channel') {
      return script.launch.channelIds.map(labelOf).join('、') || '—';
    }
    if (dim === 'language') {
      return script.launch.languageIds.map(labelOf).join('、') || '—';
    }
    return '—';
  };

  const funnelText: Record<string, string> = {
    hook: script.hookDirection || '—',
    interaction: script.interactionDirection || '—',
    conversion: script.conversionDirection || '—',
    cta: script.ctaDirection || '—',
  };

  const channels =
    script.launch.channelIds.map(labelOf).join('、') || '（未选）';
  const languages =
    script.launch.languageIds.map(labelOf).join('、') || '（未选）';

  const attachList = script.brief.competitorAttachments ?? [];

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
          <Title level={4} style={{ marginTop: 0, marginBottom: 4 }}>
            {script.conceptName}
          </Title>
        )}
        <Text type="secondary">时长 {script.durationSec}s</Text>
      </div>

      <Collapse
        className="cg-doc-collapse"
        bordered={false}
        defaultActiveKey={[...DOC_SECTION_KEYS]}
        items={[
          {
            key: 'pos',
            label: '一、创意定位 · 基本配置',
            children: (
      <div className="cg-doc-kv-grid">
        {BASIC_CONFIG_DIMENSION_ORDER.map((dim) => (
          <div key={dim} className="cg-doc-kv-row">
            <div className="cg-doc-kv-label">{TAG_DIMENSION_LABELS[dim]}</div>
            <div className="cg-doc-kv-value">{labelsForDim(dim)}</div>
          </div>
        ))}
      </div>
            ),
          },
          {
            key: 'plan',
            label: '二、创意策划',
            children: (
              <>
      <div className="cg-doc-kv-grid">
        {FUNNEL_DIMENSION_ORDER.map((dim) => (
          <div key={dim} className="cg-doc-kv-row">
            <div className="cg-doc-kv-label">{TAG_DIMENSION_LABELS[dim]}</div>
            <div className="cg-doc-kv-value">{funnelText[dim]}</div>
          </div>
        ))}
      </div>
      <div className="cg-doc-plan-block">
        <div className="cg-doc-kv-label">参考竞品</div>
        <div className="cg-doc-kv-value">
          <Cell
            editable={editable}
            multiline
            rows={2}
            value={script.brief.competitorRef}
            onChange={(v) =>
              update((d) => ({ ...d, brief: { ...d.brief, competitorRef: v } }))
            }
          />
          <div style={{ marginTop: 8 }}>
            {editable && sessionId ? (
              <Space wrap style={{ marginBottom: 6 }}>
                <Button
                  size="small"
                  icon={<PaperClipOutlined />}
                  onClick={() => {
                    void (async () => {
                      try {
                        const added =
                          await window.api.pickCreativeAttachments(sessionId);
                        if (!added.length) return;
                        update((d) => ({
                          ...d,
                          brief: {
                            ...d.brief,
                            competitorAttachments: [
                              ...(d.brief.competitorAttachments ?? []),
                              ...added,
                            ],
                          },
                        }));
                      } catch (err) {
                        message.error(
                          err instanceof Error ? err.message : '上传失败',
                        );
                      }
                    })();
                  }}
                >
                  上传附件
                </Button>
              </Space>
            ) : null}
            {attachList.length === 0 ? (
              <Text type="secondary" style={{ fontSize: 12 }}>
                无附件
              </Text>
            ) : (
              attachList.map((a) => (
                <div
                  key={a.id}
                  style={{ display: 'flex', gap: 8, alignItems: 'center' }}
                >
                  <Button
                    type="link"
                    size="small"
                    style={{ padding: 0, height: 'auto' }}
                    onClick={() => {
                      if (!sessionId) return;
                      void window.api
                        .openCreativeAttachment(sessionId, a.relPath)
                        .catch((err: unknown) =>
                          message.error(
                            err instanceof Error ? err.message : '无法打开',
                          ),
                        );
                    }}
                  >
                    {a.name}
                  </Button>
                  {editable && sessionId ? (
                    <Button
                      type="text"
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      onClick={() => {
                        void window.api
                          .deleteCreativeAttachment(sessionId, a.relPath)
                          .catch(() => undefined);
                        update((d) => ({
                          ...d,
                          brief: {
                            ...d.brief,
                            competitorAttachments: (
                              d.brief.competitorAttachments ?? []
                            ).filter((x) => x.id !== a.id),
                          },
                        }));
                      }}
                    />
                  ) : null}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      <div className="cg-doc-plan-block">
        <div className="cg-doc-kv-label">创意 Brief</div>
        <div className="cg-doc-kv-value">
          <Cell
            editable={editable}
            multiline
            rows={3}
            value={script.brief.creativeBrief}
            onChange={(v) =>
              update((d) => ({ ...d, brief: { ...d.brief, creativeBrief: v } }))
            }
          />
        </div>
      </div>
              </>
            ),
          },
          {
            key: 'story',
            label: '三、分镜脚本',
            children: (
      <ResizableTable
        size="small"
        pagination={false}
        rowKey="index"
        scroll={{ x: 720 }}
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
            title: '引导动作',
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
            width: 280,
            render: (v: string, row: StoryboardBeat) => (
              <Cell
                editable={editable}
                multiline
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
            ),
          },
          {
            key: 'assets',
            label: '四、资产拆解',
            children: (
      <AssetTables
        editable={editable}
        script={script}
        update={update}
        sessionId={sessionId}
      />
            ),
          },
          {
            key: 'launch',
            label: '五、投放与埋点',
            children: (
              <>
      <Paragraph>
        <Text strong>渠道：</Text>
        {channels}
        {editable ? (
          <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
            （渠道/语言请回向导「创意定位 · 基本配置」调整）
          </Text>
        ) : null}
      </Paragraph>
      <Paragraph>
        <Text strong>语言：</Text>
        {languages}
      </Paragraph>
      <ResizableTable
        size="small"
        pagination={false}
        rowKey={(_, i) => String(i)}
        scroll={{ x: 480 }}
        dataSource={script.trackingEvents}
        columns={[
          { title: '序号', width: 56, render: (_v, _r, i) => i + 1 },
          {
            title: '触发时机',
            dataIndex: 'timing',
            width: 180,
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
            width: 180,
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
              </>
            ),
          },
        ]}
      />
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
  sessionId?: string;
}) {
  const { script, editable, update, sessionId } = props;
  const sk = script.assetSkeleton;

  const sceneCols = [
    { title: '序号', width: 56, render: (_v: unknown, _r: SceneAssetRow, i: number) => i + 1 },
    {
      title: '名称',
      dataIndex: 'name',
      width: 180,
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
      width: 100,
      render: (v: string, _r: SceneAssetRow, i: number) => (
        <RefImagePicker
          sessionId={sessionId}
          value={v}
          readOnly={!editable}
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
    ...(editable
      ? [
          {
            title: '',
            key: '__del',
            width: 48,
            render: (_v: unknown, _r: SceneAssetRow, i: number) => (
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={() =>
                  update((d) => ({
                    ...d,
                    assetSkeleton: {
                      ...d.assetSkeleton,
                      scenes: d.assetSkeleton.scenes.filter((_, idx) => idx !== i),
                    },
                  }))
                }
              />
            ),
          },
        ]
      : []),
  ];

  const charCols = [
    { title: '序号', width: 56, render: (_v: unknown, _r: CharAssetRow, i: number) => i + 1 },
    {
      title: '名称',
      dataIndex: 'name',
      width: 140,
      render: (v: string, _r: CharAssetRow, i: number) => (
        <Cell
          editable={editable}
          value={v}
          onChange={(val) =>
            update((d) => ({
              ...d,
              assetSkeleton: {
                ...d.assetSkeleton,
                characters: patchRow(d.assetSkeleton.characters, i, { name: val }),
              },
            }))
          }
        />
      ),
    },
    {
      title: '参考图',
      dataIndex: 'refImage',
      width: 160,
      render: (v: string, _r: CharAssetRow, i: number) => (
        <RefImagePicker
          sessionId={sessionId}
          value={v}
          readOnly={!editable}
          onChange={(val) =>
            update((d) => ({
              ...d,
              assetSkeleton: {
                ...d.assetSkeleton,
                characters: patchRow(d.assetSkeleton.characters, i, {
                  refImage: val,
                }),
              },
            }))
          }
        />
      ),
    },
    ...(['polyCount', 'animation', 'totalSize', 'note'] as const).map((key) => ({
      title:
        (
          {
            polyCount: '面数',
            animation: '动作',
            totalSize: '合计大小',
            note: '备注',
          } as const
        )[key],
      dataIndex: key,
      width: 90,
      render: (v: string, _r: CharAssetRow, i: number) => (
        <Cell
          editable={editable}
          value={v}
          onChange={(val) =>
            update((d) => ({
              ...d,
              assetSkeleton: {
                ...d.assetSkeleton,
                characters: patchRow(d.assetSkeleton.characters, i, {
                  [key]: val,
                }),
              },
            }))
          }
        />
      ),
    })),
    ...(editable
      ? [
          {
            title: '',
            key: '__del',
            width: 48,
            render: (_v: unknown, _r: CharAssetRow, i: number) => (
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={() =>
                  update((d) => ({
                    ...d,
                    assetSkeleton: {
                      ...d.assetSkeleton,
                      characters: d.assetSkeleton.characters.filter((_, idx) => idx !== i),
                    },
                  }))
                }
              />
            ),
          },
        ]
      : []),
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
    ...(editable
      ? [
          {
            title: '',
            key: '__del',
            width: 48,
            render: (_v: unknown, _r: SpecAssetRow, i: number) => (
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={() =>
                  update((d) => ({
                    ...d,
                    assetSkeleton: {
                      ...d.assetSkeleton,
                      [key]: d.assetSkeleton[key].filter((_, idx) => idx !== i),
                    },
                  }))
                }
              />
            ),
          },
        ]
      : []),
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
    ...(editable
      ? [
          {
            title: '',
            key: '__del',
            width: 48,
            render: (_v: unknown, _r: AudioAssetRow, i: number) => (
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={() =>
                  update((d) => ({
                    ...d,
                    assetSkeleton: {
                      ...d.assetSkeleton,
                      audio: d.assetSkeleton.audio.filter((_, idx) => idx !== i),
                    },
                  }))
                }
              />
            ),
          },
        ]
      : []),
  ];

  const addExtra = (onAdd: () => void) =>
    editable ? (
      <Button size="small" type="link" icon={<PlusOutlined />} onClick={onAdd}>
        添加行
      </Button>
    ) : null;

  return (
    <div className="cg-doc-asset-stack">
      <Card
        size="small"
        type="inner"
        title="1. 场景模型"
        className="cg-asset-card"
        extra={addExtra(() =>
          update((d) => ({
            ...d,
            assetSkeleton: {
              ...d.assetSkeleton,
              scenes: [...d.assetSkeleton.scenes, emptySceneAssetRow()],
            },
          })),
        )}
      >
        <ResizableTable
          size="small"
          pagination={false}
          rowKey={(_, i) => `scene-${i}`}
          scroll={{ x: true }}
          dataSource={sk.scenes}
          columns={sceneCols}
        />
      </Card>
      <Card
        size="small"
        type="inner"
        title="2. 角色模型"
        className="cg-asset-card"
        extra={addExtra(() =>
          update((d) => ({
            ...d,
            assetSkeleton: {
              ...d.assetSkeleton,
              characters: [...d.assetSkeleton.characters, emptyCharAssetRow()],
            },
          })),
        )}
      >
        <ResizableTable
          size="small"
          pagination={false}
          rowKey={(_, i) => `char-${i}`}
          dataSource={sk.characters}
          scroll={{ x: 640 }}
          columns={charCols}
        />
      </Card>
      <Card
        size="small"
        type="inner"
        title="3. UI"
        className="cg-asset-card"
        extra={addExtra(() =>
          update((d) => ({
            ...d,
            assetSkeleton: {
              ...d.assetSkeleton,
              ui: [...d.assetSkeleton.ui, emptySpecAssetRow('新 UI', 'png')],
            },
          })),
        )}
      >
        <ResizableTable
          size="small"
          pagination={false}
          rowKey={(_, i) => `ui-${i}`}
          scroll={{ x: true }}
          dataSource={sk.ui}
          columns={specCols('ui')}
        />
      </Card>
      <Card
        size="small"
        type="inner"
        title="4. 特效（VFX）"
        className="cg-asset-card"
        extra={addExtra(() =>
          update((d) => ({
            ...d,
            assetSkeleton: {
              ...d.assetSkeleton,
              vfx: [...d.assetSkeleton.vfx, emptySpecAssetRow('新特效')],
            },
          })),
        )}
      >
        <ResizableTable
          size="small"
          pagination={false}
          rowKey={(_, i) => `vfx-${i}`}
          scroll={{ x: true }}
          dataSource={sk.vfx}
          columns={specCols('vfx')}
        />
      </Card>
      <Card
        size="small"
        type="inner"
        title="5. 音频（Audio）"
        className="cg-asset-card"
        extra={addExtra(() =>
          update((d) => ({
            ...d,
            assetSkeleton: {
              ...d.assetSkeleton,
              audio: [...d.assetSkeleton.audio, emptyAudioAssetRow()],
            },
          })),
        )}
      >
        <ResizableTable
          size="small"
          pagination={false}
          rowKey={(_, i) => `audio-${i}`}
          scroll={{ x: true }}
          dataSource={sk.audio}
          columns={audioCols}
        />
      </Card>
    </div>
  );
}
