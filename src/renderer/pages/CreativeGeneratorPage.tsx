import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Collapse,
  Empty,
  Input,
  Segmented,
  Space,
  Spin,
  Steps,
  Table,
  Typography,
  message,
  notification,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownloadOutlined,
  LeftOutlined,
  PaperClipOutlined,
  PlusOutlined,
  ReloadOutlined,
  RightOutlined,
  RobotOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  buildAssetBreakdownContextFromDoc,
  buildStoryboardContextFromDoc,
} from '../../modules/ai';
import {
  creativeScriptToMarkdown,
  deriveCreativeParams,
  emptyAudioAssetRow,
  emptyCharAssetRow,
  emptySceneAssetRow,
  emptySpecAssetRow,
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
import { RefImagePicker } from '../components/RefImagePicker';
import { ResizableTable } from '../components/ResizableTable';
import {
  CONVERSION_GROUP_LABELS,
  CONVERSION_GROUP_ORDER,
  CORE_GROUP_LABELS,
  CORE_GROUP_ORDER,
  CTA_GROUP_LABELS,
  CTA_GROUP_ORDER,
  HOOK_GROUP_LABELS,
  HOOK_GROUP_ORDER,
  INTERACTION_GROUP_LABELS,
  INTERACTION_GROUP_ORDER,
  BASIC_CONFIG_DIMENSION_ORDER,
  FUNNEL_DIMENSION_ORDER,
  POSITIONING_DIMENSION_ORDER,
  TAG_DIMENSION_LABELS,
  THEME_GROUP_LABELS,
  THEME_GROUP_ORDER,
  getEnabledTags,
  syncSelectedWithEnabledPool,
  type CustomTag,
  type TagDimension,
  type TagPoolItem,
} from '../../modules/tag-pool';
import { useCreativeStore } from '../store/creative-store';
import { clampWizardStep } from '../../shared/creative-session';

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
  const [conceptNameDraft, setConceptNameDraft] = useState('');
  const [exportView, setExportView] = useState<'doc' | 'markdown'>('doc');
  const [wizardAlert, setWizardAlert] = useState<string | null>(null);
  /** 当前 AI 生成任务：分镜 / 资产拆解 */
  const [aiGenKind, setAiGenKind] = useState<'storyboard' | 'assets' | null>(null);
  const [aiStreamText, setAiStreamText] = useState('');
  const [aiStreamReasoning, setAiStreamReasoning] = useState('');
  const [aiStreamPhase, setAiStreamPhase] = useState<'reasoning' | 'content' | 'done' | 'error'>(
    'reasoning',
  );
  const [aiElapsedSec, setAiElapsedSec] = useState(0);
  const aiStreamEndRef = useRef<HTMLDivElement>(null);
  const aiStartedAtRef = useRef<number | null>(null);
  const aiBusy = aiGenKind != null;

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
    const restored = clampWizardStep(
      useCreativeStore.getState().wizardStep,
    ) as WizardStepIndex;
    setStep(restored);
    setExportView('doc');
    setConceptNameDraft(useCreativeStore.getState().script?.conceptName ?? '');
    setAiGenKind(null);
    setAiStreamText('');
    setAiStreamReasoning('');
    setWizardAlert(null);
  }, [activeSessionId]);

  useEffect(() => {
    if (script?.conceptName != null) {
      setConceptNameDraft(script.conceptName);
    }
  }, [script?.conceptName]);

  /** 离开/切换前把当前向导步写入会话（未点「保存完成」则视为进行中） */
  useEffect(() => {
    if (!ready || !activeSessionId) return;
    setScriptState({ wizardStep: step, wizardCompleted: false });
    const t = window.setTimeout(() => {
      void persist();
    }, 280);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅随步骤变化持久化
  }, [step, activeSessionId, ready]);

  useEffect(() => {
    if (!aiBusy) return;
    const tick = window.setInterval(() => {
      if (aiStartedAtRef.current == null) return;
      setAiElapsedSec(Math.floor((Date.now() - aiStartedAtRef.current) / 1000));
    }, 400);
    return () => window.clearInterval(tick);
  }, [aiBusy]);

  useEffect(() => {
    if (aiBusy) {
      aiStreamEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [aiStreamText, aiStreamReasoning, aiBusy]);

  const beginAiStream = (kind: 'storyboard' | 'assets') => {
    setAiGenKind(kind);
    setAiStreamText('');
    setAiStreamReasoning('');
    setAiStreamPhase('reasoning');
    setAiElapsedSec(0);
    aiStartedAtRef.current = Date.now();
  };

  const attachAiStream = (
    subscribe: (
      cb: (ev: {
        deltaReasoning?: string;
        deltaText?: string;
        phase: string;
      }) => void,
    ) => () => void,
  ) =>
    subscribe((ev) => {
      if (ev.deltaReasoning) {
        setAiStreamReasoning((prev) => prev + ev.deltaReasoning);
        setAiStreamPhase('reasoning');
      }
      if (ev.deltaText) {
        setAiStreamText((prev) => prev + ev.deltaText);
        setAiStreamPhase('content');
      }
      if (ev.phase === 'done') setAiStreamPhase('done');
      if (ev.phase === 'error') setAiStreamPhase('error');
    });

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
    if (!tag) return;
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

  const notifyBlock = (text: string) => {
    setWizardAlert(text);
    notification.warning({
      message: '无法进入下一步',
      description: text,
      placement: 'topRight',
      duration: 5,
    });
  };

  const missingRequiredDims = (): TagDimension[] => {
    const missing: TagDimension[] = [];
    for (const dim of POSITIONING_DIMENSION_ORDER) {
      const enabledInDim = poolEnabledTags.filter((t) => t.dimension === dim);
      if (!enabledInDim.length) {
        missing.push(dim);
        continue;
      }
      if (!enabledInDim.some((t) => selectedSet.has(t.id))) missing.push(dim);
    }
    return missing;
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
      name: doc.conceptName?.trim() || undefined,
    });
    const sessions = await window.api.listCreativeSessions();
    useCreativeStore.setState({ sessions, sessionName: saved.name });
  };

  const runGenerate = async (nextSeed = batchSeed) => {
    const conceptName = conceptNameDraft.trim();
    if (!conceptName) {
      notifyBlock('请填写概念名（将用作会话名与导出文件名）');
      return false;
    }
    const missing = missingRequiredDims();
    if (missing.length) {
      const names = missing.map((d) => TAG_DIMENSION_LABELS[d]).join('、');
      notifyBlock(
        `请完成创意定位必选：${names}（请到侧栏「标签池」启用对应维度，且每项至少选一个）`,
      );
      return false;
    }
    setWizardAlert(null);
    const hooks = poolEnabledTags
      .filter((t) => t.dimension === 'hook' && selectedSet.has(t.id))
      .map((t) => t.label);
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
      doc.conceptName = conceptName;
      // 渠道/语言来自创意定位「基本配置」已选
      doc.launch.channelIds = selectedInPool.filter((id) =>
        channelTags.some((t) => t.id === id),
      );
      doc.launch.languageIds = selectedInPool.filter((id) =>
        languageTags.some((t) => t.id === id),
      );
      const labelsOf = (dim: TagDimension) =>
        poolEnabledTags
          .filter((t) => t.dimension === dim && selectedSet.has(t.id))
          .map((t) => t.label)
          .join(' · ');
      doc.hookDirection = labelsOf('hook') || hooks[0] || doc.hookDirection;
      doc.interactionDirection = labelsOf('interaction');
      doc.conversionDirection = labelsOf('conversion');
      doc.ctaDirection = labelsOf('cta');
      doc.positioningSnapshot = Object.fromEntries(
        BASIC_CONFIG_DIMENSION_ORDER.map((dim) => [dim, labelsOf(dim)]),
      );
      await persistScript(doc, nextSeed, toMarkdown(doc));
      return true;
    } finally {
      setGenerating(false);
    }
  };

  const missingFunnelDims = (): TagDimension[] => {
    const missing: TagDimension[] = [];
    for (const dim of FUNNEL_DIMENSION_ORDER) {
      const enabledInDim = poolEnabledTags.filter((t) => t.dimension === dim);
      if (!enabledInDim.length) {
        missing.push(dim);
        continue;
      }
      if (!enabledInDim.some((t) => selectedSet.has(t.id))) missing.push(dim);
    }
    return missing;
  };

  /** 校验是否允许进入目标步骤（含顶部 Steps 跳转） */
  const canEnterStep = (target: WizardStepIndex): boolean => {
    if (target === step) return true;
    if (target < step) {
      if (target >= 1 && !script) {
        notifyBlock('请先在「创意定位」生成脚本');
        return false;
      }
      setWizardAlert(null);
      return true;
    }
    if (!conceptNameDraft.trim()) {
      notifyBlock('请填写概念名（将用作会话名与导出文件名）');
      return false;
    }
    const missingPos = missingRequiredDims();
    if (missingPos.length) {
      const names = missingPos.map((d) => TAG_DIMENSION_LABELS[d]).join('、');
      notifyBlock(
        `请完成创意定位必选：${names}（请到侧栏「标签池」启用对应维度，且每项至少选一个）`,
      );
      return false;
    }
    if (target >= 1 && !script) {
      notifyBlock('请先点击「生成脚本并进入策划」完成脚本生成');
      return false;
    }
    if (target >= 2) {
      const missingFunnel = missingFunnelDims();
      if (missingFunnel.length) {
        const names = missingFunnel.map((d) => TAG_DIMENSION_LABELS[d]).join('、');
        notifyBlock(
          `请完成创意策划必选：${names}（请到侧栏「标签池」启用对应维度，且每项至少选一个）`,
        );
        return false;
      }
    }
    setWizardAlert(null);
    return true;
  };

  const goNext = async () => {
    if (step === 0) {
      const ok = await runGenerate(script ? batchSeed + 1 : batchSeed);
      if (!ok) return;
      setStep(1);
      return;
    }
    if (step === 1) {
      if (!canEnterStep(2)) return;
      setStep(2);
      return;
    }
    if (step < 5) {
      const next = (step + 1) as WizardStepIndex;
      if (!canEnterStep(next)) return;
      setStep(next);
    }
  };

  const runAiStoryboard = async (advanceToStoryboard: boolean) => {
    if (!script) {
      notifyBlock('请先在「创意定位」生成脚本');
      return;
    }
    if (aiBusy) return;
    if (!canEnterStep(2)) return;

    if (advanceToStoryboard || step !== 2) setStep(2);
    beginAiStream('storyboard');
    const unsub = attachAiStream(window.api.onAiStoryboardStream);

    try {
      const result = await window.api.aiGenerateStoryboard(
        buildStoryboardContextFromDoc(script),
      );
      updateScript((d) => ({ ...d, storyboard: result.storyboard }));
      notification.success({
        message: 'AI 分镜已生成',
        description: `模型 ${result.model} · 共 ${result.storyboard.length} 拍，可继续微调`,
        placement: 'topRight',
        duration: 4,
      });
    } catch (e) {
      setAiStreamPhase('error');
      notification.error({
        message: 'AI 分镜生成失败',
        description: e instanceof Error ? e.message : String(e),
        placement: 'topRight',
        duration: 6,
      });
    } finally {
      unsub();
      setAiGenKind(null);
      aiStartedAtRef.current = null;
    }
  };

  const runAiAssetBreakdown = async (advanceToAssets: boolean) => {
    if (!script) {
      notifyBlock('请先在「创意定位」生成脚本');
      return;
    }
    if (aiBusy) return;
    if (!canEnterStep(3)) return;

    if (advanceToAssets || step !== 3) setStep(3);
    beginAiStream('assets');
    const unsub = attachAiStream(window.api.onAiAssetBreakdownStream);

    try {
      const result = await window.api.aiGenerateAssetBreakdown(
        buildAssetBreakdownContextFromDoc(script),
      );
      updateScript((d) => ({ ...d, assetSkeleton: result.assetSkeleton }));
      const sk = result.assetSkeleton;
      notification.success({
        message: 'AI 资产拆解已完成',
        description: `模型 ${result.model} · 场景 ${sk.scenes.length} · 角色 ${sk.characters.length} · UI ${sk.ui.length} · 特效 ${sk.vfx.length} · 音频 ${sk.audio.length}`,
        placement: 'topRight',
        duration: 4.5,
      });
    } catch (e) {
      setAiStreamPhase('error');
      notification.error({
        message: 'AI 资产拆解失败',
        description: e instanceof Error ? e.message : String(e),
        placement: 'topRight',
        duration: 6,
      });
    } finally {
      unsub();
      setAiGenKind(null);
      aiStartedAtRef.current = null;
    }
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

  const labelsOfDim = useCallback(
    (dim: TagDimension) =>
      poolEnabledTags
        .filter((t) => t.dimension === dim && selectedSet.has(t.id))
        .map((t) => t.label)
        .join(' · '),
    [poolEnabledTags, selectedSet],
  );

  useEffect(() => {
    if (!script) return;
    const positioningSnapshot = Object.fromEntries(
      BASIC_CONFIG_DIMENSION_ORDER.map((dim) => [dim, labelsOfDim(dim)]),
    );
    const next = {
      hookDirection: labelsOfDim('hook'),
      interactionDirection: labelsOfDim('interaction'),
      conversionDirection: labelsOfDim('conversion'),
      ctaDirection: labelsOfDim('cta'),
      positioningSnapshot,
    };
    if (
      script.hookDirection === next.hookDirection &&
      script.interactionDirection === next.interactionDirection &&
      script.conversionDirection === next.conversionDirection &&
      script.ctaDirection === next.ctaDirection &&
      JSON.stringify(script.positioningSnapshot ?? {}) ===
        JSON.stringify(positioningSnapshot)
    ) {
      return;
    }
    updateScript((d) => ({ ...d, ...next }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 随标签选择同步策划文案与基本配置快照
  }, [labelsOfDim, selectedTagIds, script?.id]);

  const addCompetitorAttachments = async () => {
    if (!activeSessionId || !script) return;
    try {
      const added = await window.api.pickCreativeAttachments(activeSessionId);
      if (!added.length) return;
      updateScript((d) => ({
        ...d,
        brief: {
          ...d.brief,
          competitorAttachments: [
            ...(d.brief.competitorAttachments ?? []),
            ...added,
          ],
        },
      }));
      message.success(`已添加 ${added.length} 个附件`);
    } catch (err) {
      message.error(err instanceof Error ? err.message : '上传失败');
    }
  };

  const openCompetitorAttachment = async (relPath: string) => {
    if (!activeSessionId) return;
    try {
      await window.api.openCreativeAttachment(activeSessionId, relPath);
    } catch (err) {
      message.error(err instanceof Error ? err.message : '无法打开附件');
    }
  };

  const removeCompetitorAttachment = async (att: {
    id: string;
    relPath: string;
  }) => {
    if (!activeSessionId || !script) return;
    try {
      await window.api.deleteCreativeAttachment(activeSessionId, att.relPath);
    } catch {
      // ignore missing file
    }
    updateScript((d) => ({
      ...d,
      brief: {
        ...d.brief,
        competitorAttachments: (d.brief.competitorAttachments ?? []).filter(
          (a) => a.id !== att.id,
        ),
      },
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
    if (!text) {
      message.warning('没有可导出的内容');
      return;
    }
    const fileName = `${(script?.conceptName || sessionName || 'creative').trim()}.md`;
    const path = await window.api.exportMarkdown(text, fileName);
    if (path) {
      notification.success({
        message: '导出成功',
        description: `已保存为「${fileName}」\n${path}`,
        placement: 'topRight',
        duration: 4.5,
      });
    }
  };

  const saveComplete = async () => {
    if (!script) return;
    const md = markdownText || toMarkdown(script);
    setScriptState({
      markdownText: md,
      wizardStep: step,
      wizardCompleted: true,
    });
    await persist();
    message.success('创意已保存完成');
    navigate('/creative-gen/result');
  };

  const renderDimChips = (dim: TagDimension, tags: TagPoolItem[]) => {
    const renderGrouped = (
      groupOrder: readonly string[],
      groupLabels: Record<string, string>,
    ) => {
      const ungrouped = tags.filter((t) => !t.group);
      return (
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
          {ungrouped.length > 0 && (
            <div className="tag-pool-chips">
              {ungrouped.map((t) => (
                <SelectChip
                  key={t.id}
                  label={t.label}
                  on={selectedSet.has(t.id)}
                  onClick={() => toggleTag(t.id)}
                />
              ))}
            </div>
          )}
        </div>
      );
    };

    if (dim === 'hook') return renderGrouped(HOOK_GROUP_ORDER, HOOK_GROUP_LABELS);
    if (dim === 'core_genre') return renderGrouped(CORE_GROUP_ORDER, CORE_GROUP_LABELS);
    if (dim === 'theme') return renderGrouped(THEME_GROUP_ORDER, THEME_GROUP_LABELS);
    if (dim === 'interaction') {
      return renderGrouped(INTERACTION_GROUP_ORDER, INTERACTION_GROUP_LABELS);
    }
    if (dim === 'conversion') {
      return renderGrouped(CONVERSION_GROUP_ORDER, CONVERSION_GROUP_LABELS);
    }
    if (dim === 'cta') return renderGrouped(CTA_GROUP_ORDER, CTA_GROUP_LABELS);
    return (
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
  };

  const basicConfigBlocks = BASIC_CONFIG_DIMENSION_ORDER.map((dim, index) => {
    const tags = poolEnabledTags.filter((t) => t.dimension === dim);
    const selectedCount = tags.filter((t) => selectedSet.has(t.id)).length;
    const requiredOk = tags.length > 0 && selectedCount > 0;
    return (
      <div
        key={dim}
        className={`cg-basic-config-block${index === 0 ? ' is-first' : ''}${
          index === BASIC_CONFIG_DIMENSION_ORDER.length - 1 ? ' is-last' : ''
        }`}
      >
        <div className="cg-basic-config-head">
          <Text strong className="cg-basic-config-title">
            {TAG_DIMENSION_LABELS[dim]}
          </Text>
          <Text type="secondary" className="cg-basic-config-meta">
            必选多选 · 池内 {tags.length} · 已选 {selectedCount}
            {!requiredOk ? ' · 未完成' : ''}
          </Text>
        </div>
        {tags.length === 0 ? (
          <Text type="danger" style={{ fontSize: 12 }}>
            标签池未启用「{TAG_DIMENSION_LABELS[dim]}」，请先到侧栏启用
          </Text>
        ) : (
          renderDimChips(dim, tags)
        )}
      </div>
    );
  });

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
            创意定位选基本配置；钩子 / 交互 / 转化 / 号召在「创意策划」中点选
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
          if (aiBusy) {
            message.info(
              aiGenKind === 'assets'
                ? 'AI 正在拆解资产，请稍候'
                : 'AI 正在编写分镜，请稍候',
            );
            return;
          }
          const next = v as WizardStepIndex;
          if (!canEnterStep(next)) return;
          setStep(next);
        }}
        items={WIZARD_STEPS.map((s, i) => ({
          title: s.title,
          disabled: (i >= 1 && !script) || aiBusy,
        }))}
      />

      <div className="cg-page-body">
      {wizardAlert && (
        <Alert
          type="warning"
          showIcon
          closable
          onClose={() => setWizardAlert(null)}
          message={wizardAlert}
          style={{ marginBottom: 12 }}
        />
      )}
      {step === 0 && (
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
                if (script) {
                  updateScript((d) => ({ ...d, conceptName: v }));
                }
              }}
            />
          </Field>
          <div style={{ marginTop: 16 }}>
            {BASIC_CONFIG_DIMENSION_ORDER.every(
              (dim) => !poolEnabledTags.some((t) => t.dimension === dim),
            ) ? (
              <Empty description="标签池暂无启用的基本配置标签，请先到侧栏「标签池」启用" />
            ) : (
              <div>{basicConfigBlocks}</div>
            )}
          </div>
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
              onClick={() => {
                if (!script) return;
                const name = conceptNameDraft.trim();
                if (!name) {
                  notifyBlock('请填写概念名（将用作会话名与导出文件名）');
                  return;
                }
                const missingPos = missingRequiredDims();
                if (missingPos.length) {
                  const names = missingPos.map((d) => TAG_DIMENSION_LABELS[d]).join('、');
                  notifyBlock(
                    `请完成创意定位必选：${names}（请到侧栏「标签池」启用对应维度，且每项至少选一个）`,
                  );
                  return;
                }
                setWizardAlert(null);
                const channelIds = selectedInPool.filter((id) =>
                  channelTags.some((t) => t.id === id),
                );
                const languageIds = selectedInPool.filter((id) =>
                  languageTags.some((t) => t.id === id),
                );
                updateScript((d) => ({
                  ...d,
                  conceptName: name,
                  launch: { ...d.launch, channelIds, languageIds },
                }));
                if (activeSessionId) {
                  void window.api
                    .renameCreativeSession(activeSessionId, name)
                    .then(async (saved) => {
                      const sessions = await window.api.listCreativeSessions();
                      useCreativeStore.setState({
                        sessions,
                        sessionName: saved.name,
                      });
                    })
                    .catch(() => undefined);
                }
                setStep(1);
              }}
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
          extraActions={
            <Button
              icon={<RobotOutlined />}
              loading={aiBusy}
              disabled={aiBusy}
              onClick={() => void runAiStoryboard(true)}
            >
              AI 编写分镜并进入
            </Button>
          }
        >
          {!script ? (
            <Empty description="无脚本" />
          ) : (
            <Space direction="vertical" style={{ width: '100%' }} size="middle">
              {(
                [
                  ['hook', '钩子'],
                  ['interaction', '交互'],
                  ['conversion', '转化'],
                  ['cta', '号召'],
                ] as const
              ).map(([dim, title]) => {
                const tags = poolEnabledTags.filter((t) => t.dimension === dim);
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
                            label={t.label}
                            on={selectedSet.has(t.id)}
                            onClick={() => toggleTag(t.id)}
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
                    onClick={() => void addCompetitorAttachments()}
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
                          onClick={() => void openCompetitorAttachment(a.relPath)}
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
                          onClick={() => void removeCompetitorAttachment(a)}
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
      )}

      {step === 2 && script && (
        <StepCard
          title="③ 分镜脚本（60s）"
          onPrev={aiBusy ? undefined : goPrev}
          onNext={aiBusy ? undefined : goNext}
          nextLabel="下一步：资产拆解"
          extraActions={
            <>
              <Button
                icon={<RobotOutlined />}
                loading={aiGenKind === 'storyboard'}
                disabled={aiBusy}
                onClick={() => void runAiStoryboard(false)}
              >
                AI 重写分镜
              </Button>
              <Button
                type="primary"
                ghost
                icon={<RobotOutlined />}
                loading={aiGenKind === 'assets'}
                disabled={aiBusy}
                onClick={() => void runAiAssetBreakdown(true)}
              >
                AI 智能拆解并进入
              </Button>
            </>
          }
        >
          {aiGenKind === 'storyboard' ? (
            <div className="cg-ai-storyboard-panel">
              <Alert
                type="info"
                showIcon
                message={
                  <Space size={8} wrap>
                    <Spin size="small" />
                    <span>AI 正在编写分镜（页面暂不可编辑）</span>
                    <Text type="secondary">已用时 {aiElapsedSec}s</Text>
                    <Text type="secondary">
                      {aiStreamPhase === 'reasoning'
                        ? '思考中…'
                        : aiStreamPhase === 'content'
                          ? '生成正文…'
                          : '处理中…'}
                    </Text>
                  </Space>
                }
                description="完成后将自动填入下方分镜表；可在此查看模型实时输出。"
                style={{ marginBottom: 12 }}
              />
              <div className="cg-ai-stream-box">
                {aiStreamReasoning ? (
                  <Collapse
                    size="small"
                    defaultActiveKey={aiStreamText ? [] : ['reasoning']}
                    style={{ marginBottom: 10 }}
                    items={[
                      {
                        key: 'reasoning',
                        label: '思考过程（实时）',
                        children: (
                          <Paragraph
                            type="secondary"
                            style={{ whiteSpace: 'pre-wrap', marginBottom: 0, fontSize: 12 }}
                          >
                            {aiStreamReasoning}
                            {aiStreamPhase === 'reasoning' ? (
                              <span className="ai-stream-caret">▍</span>
                            ) : null}
                          </Paragraph>
                        ),
                      },
                    ]}
                  />
                ) : null}
                {aiStreamText ? (
                  <pre className="cg-ai-stream-pre">
                    {aiStreamText}
                    {aiStreamPhase === 'content' ? (
                      <span className="ai-stream-caret">▍</span>
                    ) : null}
                  </pre>
                ) : (
                  <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                    已连接模型，等待首个 token…
                  </Paragraph>
                )}
                <div ref={aiStreamEndRef} />
              </div>
            </div>
          ) : (
            <Paragraph type="secondary" style={{ marginTop: 0 }}>
              拖动表头右侧边缘可调整列宽；可用 AI 按策划上下文重写分镜
            </Paragraph>
          )}
          <div className={aiGenKind === 'storyboard' ? 'cg-storyboard-locked' : undefined}>
            <ResizableTable
              size="small"
              pagination={false}
              rowKey="index"
              scroll={{ x: 720 }}
              dataSource={script.storyboard}
              columns={[
                { title: '时段', dataIndex: 'timeRange', width: 90, ellipsis: true },
                {
                  title: '引导动作',
                  dataIndex: 'action',
                  width: 120,
                  render: (v: string, row: StoryboardBeat) => (
                    <Input
                      size="small"
                      disabled={aiGenKind === 'storyboard'}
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
                  width: 320,
                  render: (v: string, row: StoryboardBeat) => (
                    <TextArea
                      size="small"
                      disabled={aiGenKind === 'storyboard'}
                      className="cg-storyboard-desc"
                      autoSize={{ minRows: 2, maxRows: 12 }}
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
                      disabled={aiGenKind === 'storyboard'}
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
          </div>
        </StepCard>
      )}

      {step === 3 && script && (
        <StepCard
          title="④ 资产拆解"
          onPrev={aiBusy ? undefined : goPrev}
          onNext={aiBusy ? undefined : goNext}
          nextLabel="下一步：投放埋点"
          extraActions={
            <Button
              icon={<RobotOutlined />}
              loading={aiGenKind === 'assets'}
              disabled={aiBusy}
              onClick={() => void runAiAssetBreakdown(false)}
            >
              AI 智能拆解
            </Button>
          }
        >
          {aiGenKind === 'assets' ? (
            <div className="cg-ai-storyboard-panel">
              <Alert
                type="info"
                showIcon
                message={
                  <Space size={8} wrap>
                    <Spin size="small" />
                    <span>AI 正在拆解资产（页面暂不可编辑）</span>
                    <Text type="secondary">已用时 {aiElapsedSec}s</Text>
                    <Text type="secondary">
                      {aiStreamPhase === 'reasoning'
                        ? '思考中…'
                        : aiStreamPhase === 'content'
                          ? '生成清单…'
                          : '处理中…'}
                    </Text>
                  </Space>
                }
                description="完成后将自动填入下方资产表；可在此查看模型实时输出。"
                style={{ marginBottom: 12 }}
              />
              <div className="cg-ai-stream-box">
                {aiStreamReasoning ? (
                  <Collapse
                    size="small"
                    defaultActiveKey={aiStreamText ? [] : ['reasoning']}
                    style={{ marginBottom: 10 }}
                    items={[
                      {
                        key: 'reasoning',
                        label: '思考过程（实时）',
                        children: (
                          <Paragraph
                            type="secondary"
                            style={{ whiteSpace: 'pre-wrap', marginBottom: 0, fontSize: 12 }}
                          >
                            {aiStreamReasoning}
                            {aiStreamPhase === 'reasoning' ? (
                              <span className="ai-stream-caret">▍</span>
                            ) : null}
                          </Paragraph>
                        ),
                      },
                    ]}
                  />
                ) : null}
                {aiStreamText ? (
                  <pre className="cg-ai-stream-pre">
                    {aiStreamText}
                    {aiStreamPhase === 'content' ? (
                      <span className="ai-stream-caret">▍</span>
                    ) : null}
                  </pre>
                ) : (
                  <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                    已连接模型，等待首个 token…
                  </Paragraph>
                )}
                <div ref={aiStreamEndRef} />
              </div>
            </div>
          ) : (
            <Paragraph type="secondary" style={{ marginTop: 0, marginBottom: 12 }}>
              可手动增删行，或用 AI 按当前分镜智能拆解资产清单
            </Paragraph>
          )}
          <div className={aiGenKind === 'assets' ? 'cg-storyboard-locked' : undefined}>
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
                      sessionId={activeSessionId ?? undefined}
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
              dataSource={script.assetSkeleton.scenes}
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
                        sessionId={activeSessionId ?? undefined}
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
              dataSource={script.assetSkeleton.characters}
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
              columns={specColumns('ui', updateScript)}
              dataSource={script.assetSkeleton.ui}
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
              columns={specColumns('vfx', updateScript)}
              dataSource={script.assetSkeleton.vfx}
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
              dataSource={script.assetSkeleton.audio}
            />
          </Space>
          </div>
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
                  selectedTagIds={selectedInPool}
                  sessionId={activeSessionId ?? undefined}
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

function assetDeleteCol<T>(onDelete: (index: number) => void): ColumnsType<T>[number] {
  return {
    title: '',
    key: '__delete',
    width: 48,
    fixed: 'right',
    render: (_v, _r, i) => (
      <Button
        type="text"
        size="small"
        danger
        icon={<DeleteOutlined />}
        aria-label="删除行"
        onClick={() => onDelete(i)}
      />
    ),
  };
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
    assetDeleteCol<SpecAssetRow>((i) =>
      updateScript((d) => ({
        ...d,
        assetSkeleton: {
          ...d.assetSkeleton,
          [key]: d.assetSkeleton[key].filter((_, idx) => idx !== i),
        },
      })),
    ),
  ];
}

function AssetTableCard<T extends object>(props: {
  title: string;
  columns: ColumnsType<T>;
  dataSource: T[];
  onAdd?: () => void;
}) {
  return (
    <Card
      size="small"
      type="inner"
      className="cg-asset-card"
      title={props.title}
      extra={
        props.onAdd ? (
          <Button size="small" type="link" icon={<PlusOutlined />} onClick={props.onAdd}>
            添加行
          </Button>
        ) : null
      }
    >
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
  extraActions?: React.ReactNode;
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
        {props.extraActions}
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

function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
