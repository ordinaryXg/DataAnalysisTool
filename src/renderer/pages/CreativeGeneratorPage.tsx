import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Button,
  Card,
  Collapse,
  Empty,
  Input,
  Segmented,
  Space,
  Steps,
  Table,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckOutlined,
  CopyOutlined,
  DownloadOutlined,
  LeftOutlined,
  PlusOutlined,
  ReloadOutlined,
  RightOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  creativeScriptToMarkdown,
  deriveCreativeParams,
  generateCreativeScripts,
  normalizeCreativeScriptDoc,
  type AudioAssetRow,
  type CharAssetRow,
  type CreativeScriptDoc,
  type SceneAssetRow,
  type SpecAssetRow,
  type StoryboardBeat,
} from '../../modules/creative';
import { CreativeScriptDocView } from '../components/CreativeScriptDocView';
import {
  CORE_GROUP_LABELS,
  CORE_GROUP_ORDER,
  HOOK_GROUP_LABELS,
  HOOK_GROUP_ORDER,
  POSITIONING_DIMENSION_ORDER,
  TAG_DIMENSION_LABELS,
  getEnabledTags,
  syncSelectedWithEnabledPool,
  type CustomTag,
  type TagPoolItem,
} from '../../modules/tag-pool';
import { useCreativeStore } from '../store/creative-store';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

const WIZARD_STEPS = [
  { key: 'position', title: '创意定位' },
  { key: 'brief', title: '创意策划' },
  { key: 'storyboard', title: '分镜脚本' },
  { key: 'assets', title: '资产拆解' },
  { key: 'launch', title: '投放埋点' },
  { key: 'export', title: '导出交付' },
] as const;

type WizardStepIndex = 0 | 1 | 2 | 3 | 4 | 5;

export const CreativeGeneratorPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const ready = useCreativeStore((s) => s.ready);
  const activeSessionId = useCreativeStore((s) => s.activeSessionId);
  const bootstrap = useCreativeStore((s) => s.bootstrap);
  const sessionName = useCreativeStore((s) => s.sessionName);
  const selectedTagIds = useCreativeStore((s) => s.selectedTagIds);
  const script = useCreativeStore((s) => s.script);
  const markdownText = useCreativeStore((s) => s.markdownText);
  const batchSeed = useCreativeStore((s) => s.batchSeed);
  const setSelectedTagIds = useCreativeStore((s) => s.setSelectedTagIds);
  const setScriptState = useCreativeStore((s) => s.setScriptState);
  const persist = useCreativeStore((s) => s.persist);

  const [poolEnabledTags, setPoolEnabledTags] = useState<TagPoolItem[]>([]);
  const [poolEnabledIdSet, setPoolEnabledIdSet] = useState<Set<string>>(new Set());
  const [poolCustomTags, setPoolCustomTags] = useState<CustomTag[]>([]);
  const [exportTemplate, setExportTemplate] = useState('');
  const [step, setStep] = useState<WizardStepIndex>(0);
  const [generating, setGenerating] = useState(false);
  const [exportView, setExportView] = useState<'doc' | 'markdown'>('doc');

  const reloadTagPool = useCallback(async () => {
    try {
      const settings = await window.api.getSettings();
      const enabledIds = settings.enabledTagIds ?? [];
      const custom = settings.customTags ?? [];
      setExportTemplate(settings.creativeExportTemplate ?? '');
      setPoolCustomTags(custom);

      const ordered = getEnabledTags(enabledIds, custom);
      setPoolEnabledTags(ordered);
      setPoolEnabledIdSet(new Set(ordered.map((t) => t.id)));

      const current = useCreativeStore.getState().selectedTagIds;
      const synced = syncSelectedWithEnabledPool(current, enabledIds, custom);
      const changed =
        synced.length !== current.length ||
        synced.some((id, i) => id !== current[i]);
      if (changed) setSelectedTagIds(synced);
    } catch {
      setPoolEnabledTags([]);
      setPoolEnabledIdSet(new Set());
      setPoolCustomTags([]);
    }
  }, [setSelectedTagIds]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    setStep(0);
    setExportView('doc');
  }, [activeSessionId]);

  useEffect(() => {
    if (location.pathname.startsWith('/creative-gen')) {
      void reloadTagPool();
    }
  }, [location.pathname, location.key, reloadTagPool]);

  useEffect(() => {
    const onFocus = () => {
      if (location.pathname.startsWith('/creative-gen')) void reloadTagPool();
    };
    const onSettingsSaved = () => {
      void reloadTagPool();
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('app-settings-saved', onSettingsSaved);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('app-settings-saved', onSettingsSaved);
    };
  }, [location.pathname, reloadTagPool]);

  const selectedInPool = useMemo(
    () => selectedTagIds.filter((id) => poolEnabledIdSet.has(id)),
    [selectedTagIds, poolEnabledIdSet],
  );

  const selectedSet = useMemo(() => new Set(selectedInPool), [selectedInPool]);

  const channelTags = useMemo(
    () => poolEnabledTags.filter((t) => t.dimension === 'channel'),
    [poolEnabledTags],
  );
  const languageTags = useMemo(
    () => poolEnabledTags.filter((t) => t.dimension === 'language'),
    [poolEnabledTags],
  );

  const toMarkdown = (doc: CreativeScriptDoc) =>
    creativeScriptToMarkdown(doc, exportTemplate || null);

  const toggleTag = (id: string) => {
    if (!poolEnabledIdSet.has(id)) return;
    const tag = poolEnabledTags.find((t) => t.id === id);
    if (!tag || tag.dimension === 'channel' || tag.dimension === 'language') return;
    if (selectedSet.has(id)) {
      const dimSelected = selectedInPool.filter((sid) => {
        const t = poolEnabledTags.find((x) => x.id === sid);
        return t?.dimension === tag.dimension;
      });
      if (dimSelected.length <= 1) {
        message.warning(`「${TAG_DIMENSION_LABELS[tag.dimension]}」至少保留一个标签`);
        return;
      }
      setSelectedTagIds(selectedTagIds.filter((x) => x !== id));
    } else {
      setSelectedTagIds([...selectedTagIds.filter((x) => poolEnabledIdSet.has(x)), id]);
    }
  };

  const persistScript = async (
    doc: CreativeScriptDoc,
    nextSeed: number,
    md: string,
  ) => {
    setScriptState({ script: doc, markdownText: md, batchSeed: nextSeed });
    if (!activeSessionId) return;
    const saved = await window.api.saveCreativeSessionData({
      id: activeSessionId,
      selectedTagIds: selectedInPool,
      script: doc,
      markdownText: md,
      batchSeed: nextSeed,
      name:
        sessionName.startsWith('创意 ') || sessionName === '未命名创意'
          ? doc.conceptName
          : undefined,
    });
    const sessions = await window.api.listCreativeSessions();
    useCreativeStore.setState({ sessions, sessionName: saved.name });
  };

  const runGenerate = async (nextSeed = batchSeed) => {
    if (selectedInPool.length === 0) {
      message.warning('请先在标签池启用标签，并在各维度至少选择一个');
      return false;
    }
    const hooks = poolEnabledTags
      .filter((t) => t.dimension === 'hook' && selectedSet.has(t.id))
      .map((t) => t.label);
    if (hooks.length === 0) {
      message.warning('请至少选择一个已启用的钩子标签');
      return false;
    }
    const { genre, market, audience, gesture } = deriveCreativeParams(
      selectedInPool,
      poolCustomTags,
    );
    setGenerating(true);
    try {
      const docs = generateCreativeScripts({
        genre,
        market,
        audience,
        gesture,
        batchSeed: nextSeed,
        preferredHooks: hooks,
        preferredHook: hooks[0],
      });
      const doc = docs[0] ? normalizeCreativeScriptDoc(docs[0]) : null;
      if (!doc) return false;
      // 生成时若标签池有已启用渠道/语言，用启用集里的默认多选覆盖空选
      if (channelTags.length && !doc.launch.channelIds.length) {
        doc.launch.channelIds = channelTags.slice(0, 3).map((t) => t.id);
      } else if (channelTags.length) {
        doc.launch.channelIds = doc.launch.channelIds.filter((id) =>
          channelTags.some((t) => t.id === id),
        );
        if (!doc.launch.channelIds.length) {
          doc.launch.channelIds = channelTags.slice(0, 3).map((t) => t.id);
        }
      }
      if (languageTags.length && !doc.launch.languageIds.length) {
        doc.launch.languageIds = languageTags.slice(0, 3).map((t) => t.id);
      } else if (languageTags.length) {
        doc.launch.languageIds = doc.launch.languageIds.filter((id) =>
          languageTags.some((t) => t.id === id),
        );
        if (!doc.launch.languageIds.length) {
          doc.launch.languageIds = languageTags.slice(0, 3).map((t) => t.id);
        }
      }
      await persistScript(doc, nextSeed, toMarkdown(doc));
      return true;
    } finally {
      setGenerating(false);
    }
  };

  const goNext = async () => {
    if (step === 0) {
      const ok = await runGenerate(script ? batchSeed + 1 : batchSeed);
      if (!ok) return;
      setStep(1);
      return;
    }
    if (step < 5) setStep((s) => (s + 1) as WizardStepIndex);
  };

  const goPrev = () => {
    if (step > 0) setStep((s) => (s - 1) as WizardStepIndex);
  };

  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => {
      void persist();
    }, 400);
    return () => window.clearTimeout(t);
  }, [selectedTagIds, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateScript = (updater: (doc: CreativeScriptDoc) => CreativeScriptDoc) => {
    if (!script) return;
    const next = updater(script);
    setScriptState({
      script: next,
      markdownText: toMarkdown(next),
    });
    void persist();
  };

  const toggleLaunchTag = (dim: 'channel' | 'language', id: string) => {
    if (!script) return;
    const key = dim === 'channel' ? 'channelIds' : 'languageIds';
    const cur = script.launch[key];
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    if (next.length === 0) {
      message.warning(dim === 'channel' ? '至少选择一个渠道' : '至少选择一种语言');
      return;
    }
    updateScript((d) => ({
      ...d,
      launch: { ...d.launch, [key]: next },
    }));
  };

  const copyMd = async () => {
    const text = markdownText || (script ? toMarkdown(script) : '');
    if (!text) return;
    await navigator.clipboard.writeText(text);
    message.success('已复制 Markdown');
  };

  const exportMd = async () => {
    const text = markdownText || (script ? toMarkdown(script) : '');
    if (!text) return;
    const path = await window.api.exportMarkdown(
      text,
      `${script?.conceptName || sessionName || 'creative'}.md`,
    );
    if (path) message.success(`已导出：${path}`);
  };

  const saveComplete = async () => {
    if (!script) return;
    const md = markdownText || toMarkdown(script);
    setScriptState({ markdownText: md });
    await persist();
    message.success('创意已保存完成');
    navigate('/creative-gen/result');
  };

  const dimItems = POSITIONING_DIMENSION_ORDER.map((dim) => {
    const tags = poolEnabledTags.filter((t) => t.dimension === dim);
    if (tags.length === 0) return null;
    const selectedCount = tags.filter((t) => selectedSet.has(t.id)).length;

    const renderGrouped = (
      groupOrder: readonly string[],
      groupLabels: Record<string, string>,
    ) => (
      <div>
        {groupOrder.map((g) => {
          const groupTags = tags.filter((t) => t.group === g);
          if (!groupTags.length) return null;
          return (
            <div key={g} style={{ marginBottom: 10 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {groupLabels[g] ?? g}
              </Text>
              <div className="tag-pool-chips" style={{ marginTop: 6 }}>
                {groupTags.map((t) => (
                  <SelectChip
                    key={t.id}
                    label={t.label}
                    on={selectedSet.has(t.id)}
                    onClick={() => toggleTag(t.id)}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );

    let body: React.ReactNode;
    if (dim === 'hook') body = renderGrouped(HOOK_GROUP_ORDER, HOOK_GROUP_LABELS);
    else if (dim === 'core_genre') body = renderGrouped(CORE_GROUP_ORDER, CORE_GROUP_LABELS);
    else {
      body = (
        <div className="tag-pool-chips">
          {tags.map((t) => (
            <SelectChip
              key={t.id}
              label={t.label}
              on={selectedSet.has(t.id)}
              onClick={() => toggleTag(t.id)}
            />
          ))}
        </div>
      );
    }

    return {
      key: dim,
      label: `${TAG_DIMENSION_LABELS[dim]}（池内 ${tags.length} · 已选 ${selectedCount}）`,
      children: body,
    };
  }).filter(Boolean) as { key: string; label: string; children: React.ReactNode }[];

  const selectedLabels = poolEnabledTags
    .filter((t) => selectedSet.has(t.id))
    .map((t) => t.label);

  if (!ready) {
    return (
      <div className="page-shell">
        <Text type="secondary">加载创意会话…</Text>
      </div>
    );
  }

  return (
    <div className="page-shell cg-page">
      <div className="cg-header">
        <div>
          <Title level={3} style={{ margin: 0 }}>
            {sessionName || '创意生成器'}
          </Title>
          <Text type="secondary">
            创意定位仅用标签池已启用项（不含渠道/语言）；渠道与语言在「投放埋点」步多选
          </Text>
        </div>
        <Space wrap>
          <Button size="small" onClick={() => void reloadTagPool()}>
            刷新标签池
          </Button>
          {script && step > 0 && (
            <Button
              icon={<ReloadOutlined />}
              loading={generating}
              onClick={async () => {
                const ok = await runGenerate(batchSeed + 1);
                if (ok) message.success('已换一批并更新当前步骤内容');
              }}
            >
              换一批
            </Button>
          )}
        </Space>
      </div>

      <Steps
        size="small"
        current={step}
        style={{ marginBottom: 12, flexShrink: 0 }}
        onChange={(v) => {
          const next = v as WizardStepIndex;
          if (next >= 1 && !script) {
            message.warning('请先在「创意定位」生成脚本');
            return;
          }
          setStep(next);
        }}
        items={WIZARD_STEPS.map((s, i) => ({
          title: s.title,
          disabled: i >= 1 && !script,
        }))}
      />

      <div className="cg-page-body">
      {step === 0 && (
        <Card size="small" className="cg-card" bordered={false} title="① 创意定位">
          <Paragraph type="secondary" style={{ marginTop: 0 }}>
            下列选项实时读取标签池启用集（市场 12 / 受众 12 等）；渠道与语言不在此页。
          </Paragraph>
          {poolEnabledTags.filter((t) =>
            POSITIONING_DIMENSION_ORDER.includes(t.dimension),
          ).length === 0 ? (
            <Empty description="标签池暂无启用的定位标签，请先到侧栏「标签池」启用并保存" />
          ) : (
            <Collapse
              size="small"
              defaultActiveKey={dimItems.slice(0, 4).map((d) => d.key)}
              items={dimItems}
            />
          )}
          <Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 12 }}>
            已选 {selectedLabels.length} 个
            {selectedLabels.length
              ? `：${selectedLabels.slice(0, 16).join(' · ')}${
                  selectedLabels.length > 16 ? '…' : ''
                }`
              : ''}
          </Paragraph>
          <Space wrap>
            <Button
              type="primary"
              size="large"
              icon={<ThunderboltOutlined />}
              loading={generating}
              onClick={() => void goNext()}
            >
              生成脚本并进入策划
            </Button>
            <Button
              size="large"
              icon={<RightOutlined />}
              disabled={!script}
              onClick={() => setStep(1)}
            >
              沿用已有脚本进入策划
            </Button>
          </Space>
        </Card>
      )}

      {step === 1 && (
        <StepCard
          title="② 创意策划"
          onPrev={goPrev}
          onNext={goNext}
          nextLabel="下一步：分镜脚本"
        >
          {!script ? (
            <Empty description="无脚本" />
          ) : (
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
              <Field label="概念名">
                <Input
                  value={script.conceptName}
                  onChange={(e) =>
                    updateScript((d) => ({ ...d, conceptName: e.target.value }))
                  }
                />
              </Field>
              <Field label="钩子方向">
                <Input
                  value={script.hookDirection}
                  onChange={(e) =>
                    updateScript((d) => ({ ...d, hookDirection: e.target.value }))
                  }
                />
              </Field>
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
                />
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
              <Field label="美术方向">
                <TextArea
                  rows={3}
                  value={script.brief.artDirection}
                  onChange={(e) =>
                    updateScript((d) => ({
                      ...d,
                      brief: { ...d.brief, artDirection: e.target.value },
                    }))
                  }
                />
              </Field>
            </Space>
          )}
        </StepCard>
      )}

      {step === 2 && script && (
        <StepCard
          title="③ 分镜脚本（60s）"
          onPrev={goPrev}
          onNext={goNext}
          nextLabel="下一步：资产拆解"
        >
          <Paragraph type="secondary" style={{ marginTop: 0 }}>
            拖动表头右侧边缘可调整列宽
          </Paragraph>
          <ResizableTable
            size="small"
            pagination={false}
            rowKey="index"
            scroll={{ x: 720 }}
            dataSource={script.storyboard}
            columns={[
              { title: '时段', dataIndex: 'timeRange', width: 90, ellipsis: true },
              {
                title: '动作',
                dataIndex: 'action',
                width: 120,
                render: (v: string, row: StoryboardBeat) => (
                  <Input
                    size="small"
                    value={v}
                    onChange={(e) =>
                      updateScript((d) => ({
                        ...d,
                        storyboard: d.storyboard.map((b) =>
                          b.index === row.index ? { ...b, action: e.target.value } : b,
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
                  <Input
                    size="small"
                    value={v}
                    onChange={(e) =>
                      updateScript((d) => ({
                        ...d,
                        storyboard: d.storyboard.map((b) =>
                          b.index === row.index
                            ? { ...b, description: e.target.value }
                            : b,
                        ),
                      }))
                    }
                  />
                ),
              },
              {
                title: '备注',
                dataIndex: 'note',
                width: 160,
                render: (v: string, row: StoryboardBeat) => (
                  <Input
                    size="small"
                    value={v}
                    onChange={(e) =>
                      updateScript((d) => ({
                        ...d,
                        storyboard: d.storyboard.map((b) =>
                          b.index === row.index ? { ...b, note: e.target.value } : b,
                        ),
                      }))
                    }
                  />
                ),
              },
            ]}
          />
        </StepCard>
      )}

      {step === 3 && script && (
        <StepCard
          title="④ 资产拆解"
          onPrev={goPrev}
          onNext={goNext}
          nextLabel="下一步：投放埋点"
        >
          <Space direction="vertical" style={{ width: '100%' }} size="large">
            <AssetTableCard
              title="1. 场景模型"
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
                  width: 140,
                  render: (v: string, _: SceneAssetRow, i: number) => (
                    <CellInput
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
              ]}
              dataSource={script.assetSkeleton.scenes}
            />

            <AssetTableCard
              title="2. 角色模型"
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
                    width: 100,
                    render: (v: string, _r: CharAssetRow, i: number) => (
                      <CellInput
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
                ] as ColumnsType<CharAssetRow>
              }
              dataSource={script.assetSkeleton.characters}
            />

            <AssetTableCard
              title="3. UI"
              columns={specColumns('ui', updateScript)}
              dataSource={script.assetSkeleton.ui}
            />
            <AssetTableCard
              title="4. 特效（VFX）"
              columns={specColumns('vfx', updateScript)}
              dataSource={script.assetSkeleton.vfx}
            />
            <AssetTableCard
              title="5. 音频（Audio）"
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
                ] as ColumnsType<AudioAssetRow>
              }
              dataSource={script.assetSkeleton.audio}
            />
          </Space>
        </StepCard>
      )}

      {step === 4 && script && (
        <StepCard
          title="⑤ 投放与埋点"
          onPrev={goPrev}
          onNext={goNext}
          nextLabel="下一步：导出交付"
        >
          <Space direction="vertical" style={{ width: '100%' }} size="middle">
            <Field label="投放渠道（标签池 · 可多选）">
              {channelTags.length === 0 ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="请先在侧栏「标签池」启用渠道标签"
                />
              ) : (
                <div className="tag-pool-chips">
                  {channelTags.map((t) => (
                    <SelectChip
                      key={t.id}
                      label={t.label}
                      on={script.launch.channelIds.includes(t.id)}
                      onClick={() => toggleLaunchTag('channel', t.id)}
                    />
                  ))}
                </div>
              )}
            </Field>
            <Field label="语言（标签池 · 可多选）">
              {languageTags.length === 0 ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="请先在侧栏「标签池」启用语言标签"
                />
              ) : (
                <div className="tag-pool-chips">
                  {languageTags.map((t) => (
                    <SelectChip
                      key={t.id}
                      label={t.label}
                      on={script.launch.languageIds.includes(t.id)}
                      onClick={() => toggleLaunchTag('language', t.id)}
                    />
                  ))}
                </div>
              )}
            </Field>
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
                    trackingEvents: [
                      ...d.trackingEvents,
                      { timing: '', event: '' },
                    ],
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
      )}

      {step === 5 && (
        <StepCard title="⑥ 导出交付" onPrev={goPrev}>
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
                  compact
                />
              ) : (
                <TextArea
                  rows={18}
                  value={markdownText || toMarkdown(script)}
                  onChange={(e) => setScriptState({ markdownText: e.target.value })}
                  onBlur={() => void persist()}
                  spellCheck={false}
                  style={{
                    fontFamily:
                      'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                    fontSize: 12,
                  }}
                />
              )}

              <Space wrap>
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  onClick={() => void saveComplete()}
                >
                  保存（创意完成）
                </Button>
                <Button icon={<CopyOutlined />} onClick={() => void copyMd()}>
                  复制 Markdown
                </Button>
                <Button icon={<DownloadOutlined />} onClick={() => void exportMd()}>
                  导出 Markdown
                </Button>
                <Button onClick={() => setStep(0)}>回到定位改标签</Button>
              </Space>
            </Space>
          )}
        </StepCard>
      )}
      </div>
    </div>
  );
};

function patchRow<T extends object>(list: T[], index: number, patch: Partial<T>): T[] {
  return list.map((r, i) => (i === index ? { ...r, ...patch } : r));
}

function CellInput(props: { value: string; onChange: (v: string) => void }) {
  return (
    <Input
      size="small"
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
    />
  );
}

function specColumns(
  key: 'ui' | 'vfx',
  updateScript: (u: (d: CreativeScriptDoc) => CreativeScriptDoc) => void,
): ColumnsType<SpecAssetRow> {
  const patch = (i: number, p: Partial<SpecAssetRow>) =>
    updateScript((d) => ({
      ...d,
      assetSkeleton: {
        ...d.assetSkeleton,
        [key]: patchRow(d.assetSkeleton[key], i, p),
      },
    }));
  return [
    { title: '序号', width: 56, render: (_v, _r, i) => i + 1 },
    {
      title: '名称',
      dataIndex: 'name',
      width: 160,
      render: (v: string, _r, i) => (
        <CellInput value={v} onChange={(val) => patch(i, { name: val })} />
      ),
    },
    {
      title: '格式',
      dataIndex: 'format',
      width: 90,
      render: (v: string, _r, i) => (
        <CellInput value={v} onChange={(val) => patch(i, { format: val })} />
      ),
    },
    {
      title: '分辨率',
      dataIndex: 'resolution',
      width: 100,
      render: (v: string, _r, i) => (
        <CellInput value={v} onChange={(val) => patch(i, { resolution: val })} />
      ),
    },
    {
      title: '备注',
      dataIndex: 'note',
      width: 140,
      render: (v: string, _r, i) => (
        <CellInput value={v} onChange={(val) => patch(i, { note: val })} />
      ),
    },
  ];
}

function AssetTableCard<T extends object>(props: {
  title: string;
  columns: ColumnsType<T>;
  dataSource: T[];
}) {
  return (
    <Card size="small" type="inner" title={props.title} className="cg-asset-card">
      <ResizableTable
        size="small"
        pagination={false}
        rowKey={(_, i) => String(i)}
        scroll={{ x: true }}
        dataSource={props.dataSource}
        columns={props.columns}
      />
    </Card>
  );
}

/** 可拖拽调整列宽的 Table */
function ResizableTable<T extends object>(
  props: React.ComponentProps<typeof Table<T>>,
) {
  const { columns: rawColumns, ...rest } = props;
  const cols = (rawColumns ?? []) as ColumnsType<T>;
  const [widths, setWidths] = useState<Record<number, number>>(() => {
    const init: Record<number, number> = {};
    cols.forEach((c, i) => {
      if (typeof c.width === 'number') init[i] = c.width;
    });
    return init;
  });

  const dragging = useRef<{ index: number; startX: number; startW: number } | null>(
    null,
  );

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragging.current;
      if (!d) return;
      const next = Math.max(64, d.startW + (e.clientX - d.startX));
      setWidths((prev) => ({ ...prev, [d.index]: next }));
    };
    const onUp = () => {
      dragging.current = null;
      document.body.classList.remove('cg-col-resizing');
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const columns = cols.map((col, index) => {
    const width = widths[index] ?? (typeof col.width === 'number' ? col.width : undefined);
    const title = (
      <div className="cg-th-resize">
        <span className="cg-th-resize-label">{col.title as React.ReactNode}</span>
        <span
          className="cg-th-resize-handle"
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            document.body.classList.add('cg-col-resizing');
            dragging.current = {
              index,
              startX: e.clientX,
              startW: width ?? 120,
            };
          }}
        />
      </div>
    );
    return { ...col, width, title, onHeaderCell: () => ({ style: { position: 'relative' as const } }) };
  });

  return <Table<T> {...rest} columns={columns} />;
}

function Field(props: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Text type="secondary">{props.label}</Text>
      <div style={{ marginTop: 4 }}>{props.children}</div>
    </div>
  );
}

function StepCard(props: {
  title: string;
  children: React.ReactNode;
  onPrev?: () => void;
  onNext?: () => void;
  nextLabel?: string;
}) {
  return (
    <Card size="small" className="cg-card" bordered={false} title={props.title}>
      {props.children}
      <Space style={{ marginTop: 16 }} wrap>
        {props.onPrev && (
          <Button icon={<LeftOutlined />} onClick={props.onPrev}>
            上一步
          </Button>
        )}
        {props.onNext && (
          <Button type="primary" icon={<RightOutlined />} onClick={() => void props.onNext?.()}>
            {props.nextLabel ?? '下一步'}
          </Button>
        )}
      </Space>
    </Card>
  );
}

function SelectChip(props: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={`tag-pool-chip${props.on ? ' is-on' : ''}`}
      onClick={props.onClick}
      aria-pressed={props.on}
      title={props.label}
    >
      <span className="tag-pool-chip-main">
        <span className="tag-pool-chip-dot" aria-hidden />
        <span className="tag-pool-chip-label">{props.label}</span>
      </span>
    </button>
  );
}
