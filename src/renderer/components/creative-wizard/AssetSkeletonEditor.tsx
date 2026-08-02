import React, { useMemo } from 'react';
import { Space } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  emptyAudioAssetRow,
  emptyCharAssetRow,
  emptySceneAssetRow,
  emptySpecAssetRow,
  type AudioAssetRow,
  type CharAssetRow,
  type CreativeScriptDoc,
  type SceneAssetRow,
} from '../../../modules/creative';
import { RefImagePicker } from '../RefImagePicker';
import {
  AssetTableCard,
  CellInput,
  assetDeleteCol,
  patchRow,
  specColumns,
} from './shared';

export type AssetSkeletonEditorProps = {
  assetSkeleton: CreativeScriptDoc['assetSkeleton'];
  sessionId: string | undefined;
  locked: boolean;
  updateScript: (updater: (doc: CreativeScriptDoc) => CreativeScriptDoc) => void;
};

export const AssetSkeletonEditor = React.memo(function AssetSkeletonEditor({
  assetSkeleton,
  sessionId,
  updateScript,
}: AssetSkeletonEditorProps) {
  const uiColumns = useMemo(() => specColumns('ui', updateScript), [updateScript]);
  const vfxColumns = useMemo(() => specColumns('vfx', updateScript), [updateScript]);

  return (
    <Space direction="vertical" style={{ width: '100%' }} size="large">
      <AssetTableCard
        title="1. 场景模型"
        onAdd={() =>
          updateScript((d) => ({
            ...d,
            assetSkeleton: {
              ...d.assetSkeleton,
              scenes: [...d.assetSkeleton.scenes, emptySceneAssetRow()],
            },
          }))
        }
        columns={[
          { title: '序号', width: 56, render: (_: unknown, __: SceneAssetRow, i: number) => i + 1 },
          {
            title: '名称',
            dataIndex: 'name',
            width: 200,
            render: (v: string, _: SceneAssetRow, i: number) => (
              <CellInput
                value={v}
                onChange={(val) =>
                  updateScript((d) => ({
                    ...d,
                    assetSkeleton: {
                      ...d.assetSkeleton,
                      scenes: d.assetSkeleton.scenes.map((r, idx) =>
                        idx === i ? { ...r, name: val } : r,
                      ),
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
            render: (v: string, _: SceneAssetRow, i: number) => (
              <RefImagePicker
                sessionId={sessionId}
                value={v}
                onChange={(val) =>
                  updateScript((d) => ({
                    ...d,
                    assetSkeleton: {
                      ...d.assetSkeleton,
                      scenes: d.assetSkeleton.scenes.map((r, idx) =>
                        idx === i ? { ...r, refImage: val } : r,
                      ),
                    },
                  }))
                }
              />
            ),
          },
          {
            title: '备注',
            dataIndex: 'note',
            render: (v: string, _: SceneAssetRow, i: number) => (
              <CellInput
                value={v}
                onChange={(val) =>
                  updateScript((d) => ({
                    ...d,
                    assetSkeleton: {
                      ...d.assetSkeleton,
                      scenes: d.assetSkeleton.scenes.map((r, idx) =>
                        idx === i ? { ...r, note: val } : r,
                      ),
                    },
                  }))
                }
              />
            ),
          },
          assetDeleteCol<SceneAssetRow>((i) =>
            updateScript((d) => ({
              ...d,
              assetSkeleton: {
                ...d.assetSkeleton,
                scenes: d.assetSkeleton.scenes.filter((_, idx) => idx !== i),
              },
            })),
          ),
        ]}
        dataSource={assetSkeleton.scenes}
      />

      <AssetTableCard
        title="2. 角色模型"
        onAdd={() =>
          updateScript((d) => ({
            ...d,
            assetSkeleton: {
              ...d.assetSkeleton,
              characters: [...d.assetSkeleton.characters, emptyCharAssetRow()],
            },
          }))
        }
        columns={
          [
            { title: '序号', width: 56, render: (_v, _r, i) => i + 1 },
            {
              title: '名称',
              dataIndex: 'name',
              width: 140,
              render: (v: string, _r: CharAssetRow, i: number) => (
                <CellInput
                  value={v}
                  onChange={(val) =>
                    updateScript((d) => ({
                      ...d,
                      assetSkeleton: {
                        ...d.assetSkeleton,
                        characters: patchRow(d.assetSkeleton.characters, i, {
                          name: val,
                        }),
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
                  onChange={(val) =>
                    updateScript((d) => ({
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
            {
              title: '面数',
              dataIndex: 'polyCount',
              width: 80,
              render: (v: string, _r: CharAssetRow, i: number) => (
                <CellInput
                  value={v}
                  onChange={(val) =>
                    updateScript((d) => ({
                      ...d,
                      assetSkeleton: {
                        ...d.assetSkeleton,
                        characters: patchRow(d.assetSkeleton.characters, i, {
                          polyCount: val,
                        }),
                      },
                    }))
                  }
                />
              ),
            },
            {
              title: '动作',
              dataIndex: 'animation',
              width: 90,
              render: (v: string, _r: CharAssetRow, i: number) => (
                <CellInput
                  value={v}
                  onChange={(val) =>
                    updateScript((d) => ({
                      ...d,
                      assetSkeleton: {
                        ...d.assetSkeleton,
                        characters: patchRow(d.assetSkeleton.characters, i, {
                          animation: val,
                        }),
                      },
                    }))
                  }
                />
              ),
            },
            {
              title: '合计大小',
              dataIndex: 'totalSize',
              width: 90,
              render: (v: string, _r: CharAssetRow, i: number) => (
                <CellInput
                  value={v}
                  onChange={(val) =>
                    updateScript((d) => ({
                      ...d,
                      assetSkeleton: {
                        ...d.assetSkeleton,
                        characters: patchRow(d.assetSkeleton.characters, i, {
                          totalSize: val,
                        }),
                      },
                    }))
                  }
                />
              ),
            },
            {
              title: '备注',
              dataIndex: 'note',
              width: 120,
              render: (v: string, _r: CharAssetRow, i: number) => (
                <CellInput
                  value={v}
                  onChange={(val) =>
                    updateScript((d) => ({
                      ...d,
                      assetSkeleton: {
                        ...d.assetSkeleton,
                        characters: patchRow(d.assetSkeleton.characters, i, {
                          note: val,
                        }),
                      },
                    }))
                  }
                />
              ),
            },
            assetDeleteCol<CharAssetRow>((i) =>
              updateScript((d) => ({
                ...d,
                assetSkeleton: {
                  ...d.assetSkeleton,
                  characters: d.assetSkeleton.characters.filter((_, idx) => idx !== i),
                },
              })),
            ),
          ] as ColumnsType<CharAssetRow>
        }
        dataSource={assetSkeleton.characters}
      />

      <AssetTableCard
        title="3. UI"
        onAdd={() =>
          updateScript((d) => ({
            ...d,
            assetSkeleton: {
              ...d.assetSkeleton,
              ui: [...d.assetSkeleton.ui, emptySpecAssetRow('新 UI', 'png')],
            },
          }))
        }
        columns={uiColumns}
        dataSource={assetSkeleton.ui}
      />
      <AssetTableCard
        title="4. 特效（VFX）"
        onAdd={() =>
          updateScript((d) => ({
            ...d,
            assetSkeleton: {
              ...d.assetSkeleton,
              vfx: [...d.assetSkeleton.vfx, emptySpecAssetRow('新特效')],
            },
          }))
        }
        columns={vfxColumns}
        dataSource={assetSkeleton.vfx}
      />
      <AssetTableCard
        title="5. 音频（Audio）"
        onAdd={() =>
          updateScript((d) => ({
            ...d,
            assetSkeleton: {
              ...d.assetSkeleton,
              audio: [...d.assetSkeleton.audio, emptyAudioAssetRow()],
            },
          }))
        }
        columns={
          [
            { title: '序号', width: 56, render: (_v, _r, i) => i + 1 },
            {
              title: '名称',
              dataIndex: 'name',
              width: 160,
              render: (v: string, _r: AudioAssetRow, i: number) => (
                <CellInput
                  value={v}
                  onChange={(val) =>
                    updateScript((d) => ({
                      ...d,
                      assetSkeleton: {
                        ...d.assetSkeleton,
                        audio: patchRow(d.assetSkeleton.audio, i, { name: val }),
                      },
                    }))
                  }
                />
              ),
            },
            {
              title: '类型',
              dataIndex: 'type',
              width: 90,
              render: (v: string, _r: AudioAssetRow, i: number) => (
                <CellInput
                  value={v}
                  onChange={(val) =>
                    updateScript((d) => ({
                      ...d,
                      assetSkeleton: {
                        ...d.assetSkeleton,
                        audio: patchRow(d.assetSkeleton.audio, i, { type: val }),
                      },
                    }))
                  }
                />
              ),
            },
            {
              title: '时长',
              dataIndex: 'duration',
              width: 90,
              render: (v: string, _r: AudioAssetRow, i: number) => (
                <CellInput
                  value={v}
                  onChange={(val) =>
                    updateScript((d) => ({
                      ...d,
                      assetSkeleton: {
                        ...d.assetSkeleton,
                        audio: patchRow(d.assetSkeleton.audio, i, {
                          duration: val,
                        }),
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
              render: (v: string, _r: AudioAssetRow, i: number) => (
                <CellInput
                  value={v}
                  onChange={(val) =>
                    updateScript((d) => ({
                      ...d,
                      assetSkeleton: {
                        ...d.assetSkeleton,
                        audio: patchRow(d.assetSkeleton.audio, i, { note: val }),
                      },
                    }))
                  }
                />
              ),
            },
            assetDeleteCol<AudioAssetRow>((i) =>
              updateScript((d) => ({
                ...d,
                assetSkeleton: {
                  ...d.assetSkeleton,
                  audio: d.assetSkeleton.audio.filter((_, idx) => idx !== i),
                },
              })),
            ),
          ] as ColumnsType<AudioAssetRow>
        }
        dataSource={assetSkeleton.audio}
      />
    </Space>
  );
});
