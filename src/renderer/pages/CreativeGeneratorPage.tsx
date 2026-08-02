import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Steps, Typography, message, notification } from 'antd';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  buildAssetBreakdownContextFromDoc,
  buildStoryboardContextFromDoc,
} from '../../modules/ai';
import {
  creativeScriptToMarkdown,
  deriveCreativeParams,
  generateCreativeScripts,
  normalizeCreativeScriptDoc,
  type CreativeScriptDoc,
} from '../../modules/creative';
import { SelectChip } from '../components/creative-wizard/shared';
import { CreativePositionStep } from '../components/creative-wizard/CreativePositionStep';
import { CreativeBriefStep } from '../components/creative-wizard/CreativeBriefStep';
import { CreativeStoryboardStep } from '../components/creative-wizard/CreativeStoryboardStep';
import { CreativeAssetsStep } from '../components/creative-wizard/CreativeAssetsStep';
import { CreativeLaunchStep } from '../components/creative-wizard/CreativeLaunchStep';
import { CreativeExportStep } from '../components/creative-wizard/CreativeExportStep';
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

const { Title, Text } = Typography;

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
  const schedulePersist = useCreativeStore((s) => s.schedulePersist);
  const flushPersist = useCreativeStore((s) => s.flushPersist);
  const persist = flushPersist;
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
  const aiStreamEndRef = useRef<HTMLDivElement>(null);
  const aiStartedAtRef = useRef<number | null>(null);
  const aiPendingReasoningRef = useRef('');
  const aiPendingTextRef = useRef('');
  const aiFlushTimerRef = useRef<number | null>(null);
  const mdSyncTimerRef = useRef<number | null>(null);
  const exportTemplateRef = useRef(exportTemplate);
  exportTemplateRef.current = exportTemplate;
  const aiBusy = aiGenKind != null;

  const reloadTagPool = useCallback(async () => {
    try {
      const slice = await window.api.getTagPoolSettings();
      const enabledIds = slice.enabledTagIds ?? [];
      const custom = slice.customTags ?? [];
      const removed = slice.removedTagIds ?? [];
      setExportTemplate(slice.creativeExportTemplate ?? '');
      setPoolCustomTags(custom);

      const ordered = getEnabledTags(enabledIds, custom, removed);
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

  const toMarkdown = useCallback(
    (doc: CreativeScriptDoc) =>
      creativeScriptToMarkdown(doc, exportTemplateRef.current || null),
    [],
  );

  /** 立刻把 script → markdownText（导出/落库前调用） */
  const syncMarkdownNow = useCallback(() => {
    if (mdSyncTimerRef.current != null) {
      window.clearTimeout(mdSyncTimerRef.current);
      mdSyncTimerRef.current = null;
    }
    const s = useCreativeStore.getState().script;
    if (!s) return '';
    const md = toMarkdown(s);
    if (useCreativeStore.getState().markdownText !== md) {
      setScriptState({ markdownText: md });
    }
    return md;
  }, [setScriptState, toMarkdown]);

  const scheduleMarkdownSync = useCallback(() => {
    if (mdSyncTimerRef.current != null) {
      window.clearTimeout(mdSyncTimerRef.current);
    }
    mdSyncTimerRef.current = window.setTimeout(() => {
      mdSyncTimerRef.current = null;
      syncMarkdownNow();
    }, 480);
  }, [syncMarkdownNow]);

  useEffect(() => {
    return () => {
      if (mdSyncTimerRef.current != null) {
        window.clearTimeout(mdSyncTimerRef.current);
        mdSyncTimerRef.current = null;
      }
      const s = useCreativeStore.getState().script;
      if (s) {
        const md = creativeScriptToMarkdown(s, exportTemplateRef.current || null);
        useCreativeStore.getState().setScriptState({ markdownText: md });
      }
      void useCreativeStore.getState().flushPersist();
    };
  }, []);

  /** 仅随本会话内步骤变化写入 wizardStep；切勿在切换会话时把「已完成」打回进行中 */
  useEffect(() => {
    if (!ready || !activeSessionId) return;
    setScriptState({ wizardStep: step });
    if (step === 5) syncMarkdownNow();
    schedulePersist();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 刻意不含 activeSessionId：会话切换由 store.applySession 恢复完成态，此处若写入 wizardCompleted:false 会污染已完成会话
  }, [step, ready]);

  const flushAiStreamBuffers = useCallback(() => {
    aiFlushTimerRef.current = null;
    if (aiPendingReasoningRef.current) {
      const chunk = aiPendingReasoningRef.current;
      aiPendingReasoningRef.current = '';
      setAiStreamReasoning((prev) => prev + chunk);
    }
    if (aiPendingTextRef.current) {
      const chunk = aiPendingTextRef.current;
      aiPendingTextRef.current = '';
      setAiStreamText((prev) => prev + chunk);
    }
  }, []);

  const scheduleAiStreamFlush = useCallback(() => {
    if (aiFlushTimerRef.current != null) return;
    aiFlushTimerRef.current = window.setTimeout(() => {
      flushAiStreamBuffers();
    }, 80);
  }, [flushAiStreamBuffers]);

  useEffect(() => {
    if (!aiBusy) return;
    const t = window.setTimeout(() => {
      aiStreamEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
    }, 120);
    return () => window.clearTimeout(t);
  }, [aiStreamText, aiStreamReasoning, aiBusy]);

  const beginAiStream = (kind: 'storyboard' | 'assets') => {
    if (aiFlushTimerRef.current != null) {
      window.clearTimeout(aiFlushTimerRef.current);
      aiFlushTimerRef.current = null;
    }
    aiPendingReasoningRef.current = '';
    aiPendingTextRef.current = '';
    setAiGenKind(kind);
    setAiStreamText('');
    setAiStreamReasoning('');
    setAiStreamPhase('reasoning');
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
        aiPendingReasoningRef.current += ev.deltaReasoning;
        setAiStreamPhase('reasoning');
        scheduleAiStreamFlush();
      }
      if (ev.deltaText) {
        aiPendingTextRef.current += ev.deltaText;
        setAiStreamPhase('content');
        scheduleAiStreamFlush();
      }
      if (ev.phase === 'done' || ev.phase === 'error') {
        flushAiStreamBuffers();
        setAiStreamPhase(ev.phase === 'done' ? 'done' : 'error');
      }
    });

  useEffect(() => {
    if (location.pathname.startsWith('/creative-gen')) {
      void reloadTagPool();
    }
  }, [location.pathname, location.key, reloadTagPool]);

  useEffect(() => {
    if (!location.pathname.startsWith('/creative-gen')) return;
    let focusTimer: number | null = null;
    const onFocus = () => {
      if (focusTimer != null) window.clearTimeout(focusTimer);
      focusTimer = window.setTimeout(() => {
        void reloadTagPool();
      }, 800);
    };
    const onSettingsSaved = () => {
      void reloadTagPool();
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('app-settings-saved', onSettingsSaved);
    return () => {
      if (focusTimer != null) window.clearTimeout(focusTimer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('app-settings-saved', onSettingsSaved);
    };
  }, [location.pathname, reloadTagPool]);

  const selectedInPool = useMemo(
    () => selectedTagIds.filter((id) => poolEnabledIdSet.has(id)),
    [selectedTagIds, poolEnabledIdSet],
  );

  const selectedSet = useMemo(() => new Set(selectedInPool), [selectedInPool]);

  const tagsByDimension = useMemo(() => {
    const map = new Map<TagDimension, TagPoolItem[]>();
    for (const t of poolEnabledTags) {
      const list = map.get(t.dimension);
      if (list) list.push(t);
      else map.set(t.dimension, [t]);
    }
    return map;
  }, [poolEnabledTags]);

  const channelTags = useMemo(
    () => tagsByDimension.get('channel') ?? [],
    [tagsByDimension],
  );
  const languageTags = useMemo(
    () => tagsByDimension.get('language') ?? [],
    [tagsByDimension],
  );

  const tagById = useMemo(() => {
    const m = new Map<string, TagPoolItem>();
    for (const t of poolEnabledTags) m.set(t.id, t);
    return m;
  }, [poolEnabledTags]);

  const toggleTag = useCallback(
    (id: string) => {
      if (!poolEnabledIdSet.has(id)) return;
      const tag = tagById.get(id);
      if (!tag) return;
      const current = useCreativeStore.getState().selectedTagIds;
      const selected = new Set(current.filter((x) => poolEnabledIdSet.has(x)));
      if (selected.has(id)) {
        const dimSelected = [...selected].filter(
          (sid) => tagById.get(sid)?.dimension === tag.dimension,
        );
        if (dimSelected.length <= 1) {
          message.warning(`「${TAG_DIMENSION_LABELS[tag.dimension]}」至少保留一个标签`);
          return;
        }
        setSelectedTagIds(current.filter((x) => x !== id));
      } else {
        setSelectedTagIds([...current.filter((x) => poolEnabledIdSet.has(x)), id]);
      }
    },
    [poolEnabledIdSet, setSelectedTagIds, tagById],
  );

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
      const enabledInDim = tagsByDimension.get(dim) ?? [];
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
      const enabledInDim = tagsByDimension.get(dim) ?? [];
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

  const showEmptyBasicConfig = useMemo(
    () =>
      BASIC_CONFIG_DIMENSION_ORDER.every(
        (dim) => !poolEnabledTags.some((t) => t.dimension === dim),
      ),
    [poolEnabledTags],
  );

  useEffect(() => {
    if (!ready) return;
    schedulePersist();
  }, [selectedTagIds, ready, schedulePersist]);

  const updateScript = useCallback(
    (updater: (doc: CreativeScriptDoc) => CreativeScriptDoc) => {
      const current = useCreativeStore.getState().script;
      if (!current) return;
      const next = updater(current);
      setScriptState({ script: next });
      scheduleMarkdownSync();
      schedulePersist();
    },
    [scheduleMarkdownSync, schedulePersist, setScriptState],
  );

  const continueWithExisting = useCallback(() => {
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
  }, [
    activeSessionId,
    channelTags,
    conceptNameDraft,
    languageTags,
    script,
    selectedInPool,
    updateScript,
  ]);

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
    ) as Record<string, string>;
    const next = {
      hookDirection: labelsOfDim('hook'),
      interactionDirection: labelsOfDim('interaction'),
      conversionDirection: labelsOfDim('conversion'),
      ctaDirection: labelsOfDim('cta'),
      positioningSnapshot,
    };
    const snap = script.positioningSnapshot ?? {};
    const snapSame = BASIC_CONFIG_DIMENSION_ORDER.every(
      (dim) => (snap[dim] ?? '') === (positioningSnapshot[dim] ?? ''),
    );
    if (
      script.hookDirection === next.hookDirection &&
      script.interactionDirection === next.interactionDirection &&
      script.conversionDirection === next.conversionDirection &&
      script.ctaDirection === next.ctaDirection &&
      snapSame
    ) {
      return;
    }
    const doc = { ...script, ...next };
    setScriptState({ script: doc });
    scheduleMarkdownSync();
    schedulePersist();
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
    const text = syncMarkdownNow() || markdownText || (script ? toMarkdown(script) : '');
    if (!text) return;
    await navigator.clipboard.writeText(text);
    message.success('已复制 Markdown');
  };

  const exportMd = async () => {
    const text = syncMarkdownNow() || markdownText || (script ? toMarkdown(script) : '');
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
    const md = syncMarkdownNow() || toMarkdown(script);
    setScriptState({
      markdownText: md,
      wizardStep: step,
      wizardCompleted: true,
    });
    await persist();
    message.success('创意已保存完成');
    navigate('/creative-gen/result');
  };

  const renderDimChips = useCallback(
    (dim: TagDimension, tags: TagPoolItem[]) => {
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
                        id={t.id}
                        label={t.label}
                        on={selectedSet.has(t.id)}
                        onToggle={toggleTag}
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
                    id={t.id}
                    label={t.label}
                    on={selectedSet.has(t.id)}
                    onToggle={toggleTag}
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
              id={t.id}
              label={t.label}
              on={selectedSet.has(t.id)}
              onToggle={toggleTag}
            />
          ))}
        </div>
      );
    },
    [selectedSet, toggleTag],
  );

  const basicConfigBlocks = useMemo(
    () =>
      BASIC_CONFIG_DIMENSION_ORDER.map((dim, index) => {
        const tags = tagsByDimension.get(dim) ?? [];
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
      }),
    [renderDimChips, selectedSet, tagsByDimension],
  );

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
        <CreativePositionStep
          conceptNameDraft={conceptNameDraft}
          setConceptNameDraft={setConceptNameDraft}
          basicConfigBlocks={basicConfigBlocks}
          showEmptyBasicConfig={showEmptyBasicConfig}
          selectedLabels={selectedLabels}
          generating={generating}
          hasScript={!!script}
          onGenerateAndNext={() => void goNext()}
          onContinueWithExisting={continueWithExisting}
          updateScript={updateScript}
          hasScriptForConceptSync={!!script}
        />
      )}

      {step === 1 && (
        <CreativeBriefStep
          script={script}
          tagsByDimension={tagsByDimension}
          selectedSet={selectedSet}
          toggleTag={toggleTag}
          onPrev={goPrev}
          onNext={() => void goNext()}
          onAiStoryboardAndEnter={() => void runAiStoryboard(true)}
          aiBusy={aiBusy}
          updateScript={updateScript}
          activeSessionId={activeSessionId}
          onAddCompetitorAttachments={() => void addCompetitorAttachments()}
          onOpenCompetitorAttachment={(relPath) => void openCompetitorAttachment(relPath)}
          onRemoveCompetitorAttachment={(att) => void removeCompetitorAttachment(att)}
        />
      )}

      {step === 2 && script && (
        <CreativeStoryboardStep
          script={script}
          aiGenKind={aiGenKind}
          aiStreamPhase={aiStreamPhase}
          aiStreamReasoning={aiStreamReasoning}
          aiStreamText={aiStreamText}
          aiStartedAt={aiStartedAtRef.current}
          aiStreamEndRef={aiStreamEndRef}
          aiBusy={aiBusy}
          onPrev={aiBusy ? undefined : goPrev}
          onNext={aiBusy ? undefined : () => void goNext()}
          onRunAiStoryboard={() => void runAiStoryboard(false)}
          onRunAiAssetBreakdownAndEnter={() => void runAiAssetBreakdown(true)}
          updateScript={updateScript}
        />
      )}

      {step === 3 && script && (
        <CreativeAssetsStep
          script={script}
          activeSessionId={activeSessionId}
          aiGenKind={aiGenKind}
          aiStreamPhase={aiStreamPhase}
          aiStreamReasoning={aiStreamReasoning}
          aiStreamText={aiStreamText}
          aiStartedAt={aiStartedAtRef.current}
          aiStreamEndRef={aiStreamEndRef}
          aiBusy={aiBusy}
          onPrev={aiBusy ? undefined : goPrev}
          onNext={aiBusy ? undefined : () => void goNext()}
          onRunAiAssetBreakdown={() => void runAiAssetBreakdown(false)}
          updateScript={updateScript}
        />
      )}

      {step === 4 && script && (
        <CreativeLaunchStep
          script={script}
          onPrev={goPrev}
          onNext={() => void goNext()}
          updateScript={updateScript}
        />
      )}

      {step === 5 && (
        <CreativeExportStep
          script={script}
          exportView={exportView}
          setExportView={setExportView}
          poolEnabledTags={poolEnabledTags}
          selectedInPool={selectedInPool}
          activeSessionId={activeSessionId}
          markdownText={markdownText}
          markdownPreview={script ? toMarkdown(script) : ''}
          onMarkdownChange={(v) => setScriptState({ markdownText: v })}
          onMarkdownBlur={() => void persist()}
          onSaveComplete={() => void saveComplete()}
          onCopyMarkdown={() => void copyMd()}
          onExportMarkdown={() => void exportMd()}
          onBackToPosition={() => setStep(0)}
          onPrev={goPrev}
        />
      )}
      </div>
    </div>
  );
};
