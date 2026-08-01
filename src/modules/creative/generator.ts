import { renderCreativeExportMarkdown } from './export-template';
import {
  AUDIENCE_LABELS,
  CREATIVE_MATRIX,
  DEFAULT_TRACKING_EVENTS,
  MARKET_LABELS,
  type CreativeAudience,
  type CreativeGenre,
  type CreativeGesture,
  type CreativeMarket,
} from './matrix';

export type StoryPhase = 'hook' | 'interact' | 'feedback' | 'cta';

export interface StoryboardBeat {
  index: number;
  timeRange: string;
  action: string;
  description: string;
  note: string;
  phase: StoryPhase;
}

/** 参考竞品附件（文件落在 userData/creative-attachments/{sessionId}/） */
export type CompetitorAttachment = {
  id: string;
  name: string;
  relPath: string;
  size: number;
  addedAt: string;
};

export interface CreativeBriefBlock {
  competitorRef: string;
  creativeBrief: string;
  /** @deprecated 美术已并入创意定位「美术风格」标签，仅兼容旧会话 */
  artDirection: string;
  competitorAttachments: CompetitorAttachment[];
}

/** 场景资产行（对齐导出「场景模型」表） */
export type SceneAssetRow = {
  name: string;
  refImage: string;
  note: string;
};

/** 角色资产行（对齐导出「角色模型」表） */
export type CharAssetRow = {
  name: string;
  refImage: string;
  polyCount: string;
  animation: string;
  totalSize: string;
  note: string;
};

/** UI / 特效资产行 */
export type SpecAssetRow = {
  name: string;
  format: string;
  resolution: string;
  note: string;
};

/** 音频资产行 */
export type AudioAssetRow = {
  name: string;
  type: string;
  duration: string;
  note: string;
};

export interface AssetSkeleton {
  scenes: SceneAssetRow[];
  characters: CharAssetRow[];
  ui: SpecAssetRow[];
  vfx: SpecAssetRow[];
  audio: AudioAssetRow[];
}

/** 投放规格：渠道/语言为标签池 id 多选 */
export interface LaunchSpec {
  channelIds: string[];
  languageIds: string[];
}

export interface CreativeScriptDoc {
  id: string;
  conceptName: string;
  genre: CreativeGenre;
  market: CreativeMarket;
  audience: CreativeAudience;
  hookDirection: string;
  /** 交互 / 转化 / 号召：由策划已选标签文案拼接 */
  interactionDirection: string;
  conversionDirection: string;
  ctaDirection: string;
  /** 基本配置快照：维度 id → 已选标签文案 */
  positioningSnapshot: Record<string, string>;
  gesture: string;
  durationSec: 60;
  brief: CreativeBriefBlock;
  storyboard: StoryboardBeat[];
  launch: LaunchSpec;
  trackingEvents: typeof DEFAULT_TRACKING_EVENTS;
  assetSkeleton: AssetSkeleton;
  iterationHint: string;
  exitChecks: { hookClear: boolean; first3sGrab: boolean };
}

export interface GenerateCreativeInput {
  genre: CreativeGenre;
  market: CreativeMarket;
  audience: CreativeAudience;
  gesture?: CreativeGesture;
  /** @deprecated 始终生成 1 条；保留字段仅为兼容旧调用 */
  count?: number;
  /** 换一批时递增，改变变体选择 */
  batchSeed?: number;
  /** 用户选定的钩子（可多选，优先用第一个） */
  preferredHook?: string;
  /** 多选钩子标签文案；与 preferredHook 互补 */
  preferredHooks?: string[];
}

const GENRE_DEFAULT_GESTURE: Record<CreativeGenre, Exclude<CreativeGesture, 'any'>> = {
  hypercasual: 'tap',
  casual: 'drag',
  midcore_slg: 'tap',
  hardcore: 'tap',
};

const COMPETITOR_BY_GENRE: Record<CreativeGenre, string> = {
  hypercasual: '同品类超休闲 Playable/短视频：单指操作、即时奖励、极短循环。',
  casual: '同品类休闲 3P Playable Endcard：视频前段高光 + 末尾可玩互动（纯展示型为主流对照）。',
  midcore_slg: '同品类 SLG：副玩法引流常见；差异化在于末段锚定建造/布阵/联盟，而非纯跑酷收尾。',
  hardcore: '同品类 RPG/FPS：角色展示或射击爽感为主；对照「玩法错位」假广告风险。',
};

const AUDIENCE_TONE: Record<
  CreativeAudience,
  { briefSuffix: string; ctaLine: string; interactBias: string }
> = {
  mass: {
    briefSuffix: '面向泛量用户：少术语、强视觉、操作一步就能懂。',
    ctaLine: '现在上手，马上变强',
    interactBias: '每一步都有金币/特效正反馈，避免策略说明。',
  },
  core: {
    briefSuffix: '面向品类核心玩家：保留更深一层决策或养成反馈。',
    ctaLine: '进入完整策略/养成',
    interactBias: '在可完成前提下加一次轻量决策（选配/布阵/装备）。',
  },
  competitor_return: {
    briefSuffix: '面向竞品回流：强调「比你玩过的更好/更快出结果」。',
    ctaLine: '回来看看新版本有多强',
    interactBias: '加入对比感文案或「秒超旧体验」的反馈峰值。',
  },
  lapsed: {
    briefSuffix: '面向老玩家召回：怀旧符号 + 新内容进化预告。',
    ctaLine: '你的进度还在，进化已准备好',
    interactBias: '用「熟悉角色/玩法升级」做情绪峰值。',
  },
};

const DEFAULT_CHANNEL_IDS = [
  'channel.applovin',
  'channel.unity',
  'channel.moloco',
] as const;

const MARKET_LANGUAGE_IDS: Record<CreativeMarket, string[]> = {
  na: ['language.en', 'language.es'],
  jpkr: ['language.ja', 'language.ko', 'language.en'],
  sea: ['language.en', 'language.vi', 'language.zh_hans', 'language.zh_hant'],
  mena: ['language.en', 'language.ar', 'language.ru'],
};

function resolveGesture(
  genre: CreativeGenre,
  gesture: CreativeGesture | undefined
): Exclude<CreativeGesture, 'any'> {
  if (!gesture || gesture === 'any') return GENRE_DEFAULT_GESTURE[genre];
  return gesture;
}

function pickHook(
  genre: CreativeGenre,
  market: CreativeMarket,
  variantIndex: number,
  batchSeed: number,
  preferredHook?: string
): string {
  const cell = CREATIVE_MATRIX[market][genre];
  const cellPool = [cell.hook, ...cell.variants];
  const preferred = preferredHook?.trim();
  const pool = preferred
    ? [preferred, ...cellPool.filter((h) => h !== preferred)]
    : cellPool;
  const idx = Math.abs(variantIndex + batchSeed) % pool.length;
  return pool[idx];
}

function conceptName(
  hook: string,
  audience: CreativeAudience,
  variantIndex: number
): string {
  const prefixes = ['亲手', '60 秒', '末卡可玩', '高光前置'];
  const prefix = prefixes[variantIndex % prefixes.length];
  const aud = AUDIENCE_LABELS[audience];
  return `${prefix}·${hook}（${aud}）`;
}

function actionVerb(gesture: string): string {
  if (gesture === 'swipe') return '滑动';
  if (gesture === 'drag') return '拖拽';
  return '点击';
}

function buildStoryboard(
  hook: string,
  genre: CreativeGenre,
  audience: CreativeAudience,
  gesture: string
): StoryboardBeat[] {
  const verb = actionVerb(gesture);
  const tone = AUDIENCE_TONE[audience];
  const anchor =
    genre === 'midcore_slg'
      ? '末段切入真实核心循环画面（建造/布阵/联盟），避免副玩法收尾。'
      : genre === 'hardcore'
        ? '峰值放在角色进化/掉装/技能爆发，CTA 紧贴情绪最高点。'
        : '保持单一手势与高完成率，避免多指与长教学。';

  return [
    {
      index: 1,
      timeRange: '0–3s',
      action: '无',
      description: `自动高光：与「${hook}」相关的悬念/反差镜头（变形、爆发、反超等）。`,
      note: 'Hook 需有悬念/反差，对应埋点 DISPLAYED',
      phase: 'hook',
    },
    {
      index: 2,
      timeRange: '3–12s',
      action: `${verb}引导`,
      description: `出现明确手势提示，用户完成首次「${hook}」相关操作；${tone.interactBias}`,
      note: '交互零门槛，对应埋点 CHALLENGE_STARTED',
      phase: 'hook',
    },
    {
      index: 3,
      timeRange: '12–20s',
      action: `${verb}推进`,
      description: `进入核心循环演示：连续 2～3 次有效操作，即时反馈（资源/战力/收集）。`,
      note: '难度缓升，避免劝退',
      phase: 'interact',
    },
    {
      index: 4,
      timeRange: '20–28s',
      action: `${verb}/确认`,
      description: `中段挑战小高潮（解锁部件/过关节点/对比超越），强化「我在变强」。`,
      note: '对应埋点 CHALLENGE_PASS_25',
      phase: 'interact',
    },
    {
      index: 5,
      timeRange: '28–36s',
      action: `${verb}深化`,
      description: `第二层爽点：组合/升级/连击；操作次数累计进入中后段。`,
      note: '保持可完成性',
      phase: 'interact',
    },
    {
      index: 6,
      timeRange: '36–45s',
      action: `${verb}收束`,
      description: `交互段收束：完成关键拼装/决策/清屏，准备进入反馈演出。`,
      note: '对应埋点 CHALLENGE_PASS_50',
      phase: 'interact',
    },
    {
      index: 7,
      timeRange: '45–55s',
      action: '少操作/自动演出',
      description: `反馈峰值：进化、掉装、资源暴涨或社交比较；${anchor}`,
      note: '对齐埋点 CHALLENGE_SOLVED / ENDCARD_SHOWN',
      phase: 'feedback',
    },
    {
      index: 8,
      timeRange: '55–60s',
      action: `${verb} CTA`,
      description: `CTA 居中（距边缘 ≥48px）：「${tone.ctaLine}」；诱导完成转化。`,
      note: '对齐埋点 CTA_CLICKED',
      phase: 'cta',
    },
  ];
}

export function emptySceneAssetRow(name = '新场景', note = ''): SceneAssetRow {
  return { name, refImage: '（待补参考图）', note };
}

export function emptyCharAssetRow(name = '新角色'): CharAssetRow {
  return {
    name,
    refImage: '（待补）',
    polyCount: '',
    animation: '',
    totalSize: '',
    note: '',
  };
}

export function emptySpecAssetRow(name = '新条目', format = '（待定）'): SpecAssetRow {
  return { name, format, resolution: '', note: '' };
}

export function emptyAudioAssetRow(
  name = '新音频',
  type = '',
  duration = '',
): AudioAssetRow {
  return { name, type, duration, note: '' };
}

/** @deprecated 内部生成兼容别名 */
const sceneRow = emptySceneAssetRow;
const charRow = emptyCharAssetRow;
const specRow = emptySpecAssetRow;
const audioRow = emptyAudioAssetRow;

function buildAssetSkeleton(hook: string, storyboard: StoryboardBeat[]): AssetSkeleton {
  const interactActions = storyboard
    .filter((b) => b.phase === 'interact' || b.phase === 'hook')
    .map((b) => b.action)
    .filter((a) => a !== '无');

  return {
    scenes: [
      sceneRow(`主场景（服务钩子「${hook}」）`),
      sceneRow('反馈峰值背景层'),
      sceneRow('CTA 底板场景'),
    ],
    characters: [
      charRow('主角/核心展示体'),
      charRow('可选：敌对单位或对比对象'),
      charRow('可选：进化后形态'),
    ],
    ui: [
      specRow('手势引导指尖/箭头', 'png'),
      specRow('进度/战力/资源条', 'png'),
      specRow('确认与 CTA 按钮', 'png'),
      ...interactActions.slice(0, 2).map((a) => specRow(`交互控件：${a}`, 'png')),
    ],
    vfx: [
      specRow('首次操作反馈特效'),
      specRow('PASS_25/50 节点特效'),
      specRow('反馈峰值大特效'),
      specRow('CTA 呼吸高光'),
    ],
    audio: [
      audioRow('BGM loop', 'BGM', '3–10s'),
      audioRow('点击/吸附反馈音', 'SFX', ''),
      audioRow('峰值演出音效', 'SFX', ''),
      audioRow('CTA 点击音', 'SFX', ''),
    ],
  };
}

/** 兼容旧会话：string[] 资产 / 自由文本渠道语言 → 新结构 */
export function normalizeCreativeScriptDoc(raw: CreativeScriptDoc): CreativeScriptDoc {
  const launchRaw = raw.launch as LaunchSpec & {
    channels?: string;
    languages?: string;
  };
  const channelIds = Array.isArray(launchRaw.channelIds)
    ? launchRaw.channelIds.filter((id) => typeof id === 'string')
    : [...DEFAULT_CHANNEL_IDS];
  const languageIds = Array.isArray(launchRaw.languageIds)
    ? launchRaw.languageIds.filter((id) => typeof id === 'string')
    : MARKET_LANGUAGE_IDS[raw.market] ?? ['language.en'];

  const asRows = <T>(
    list: unknown,
    fromName: (name: string) => T,
  ): T[] => {
    if (!Array.isArray(list)) return [];
    return list.map((item) => {
      if (typeof item === 'string') return fromName(item);
      if (item && typeof item === 'object' && 'name' in item) return item as T;
      return fromName('');
    }).filter((r) => (r as { name?: string }).name);
  };

  const sk = raw.assetSkeleton as AssetSkeleton & {
    scenes: unknown;
    characters: unknown;
    ui: unknown;
    vfx: unknown;
    audio: unknown;
  };

  const briefRaw = raw.brief ?? ({} as CreativeBriefBlock);
  const attachments = Array.isArray(briefRaw.competitorAttachments)
    ? briefRaw.competitorAttachments.filter(
        (a) => a && typeof a.id === 'string' && typeof a.relPath === 'string',
      )
    : [];

  return {
    ...raw,
    interactionDirection:
      typeof raw.interactionDirection === 'string' ? raw.interactionDirection : '',
    conversionDirection:
      typeof raw.conversionDirection === 'string' ? raw.conversionDirection : '',
    ctaDirection: typeof raw.ctaDirection === 'string' ? raw.ctaDirection : '',
    positioningSnapshot:
      raw.positioningSnapshot && typeof raw.positioningSnapshot === 'object'
        ? Object.fromEntries(
            Object.entries(raw.positioningSnapshot).filter(
              ([k, v]) => typeof k === 'string' && typeof v === 'string',
            ),
          )
        : {},
    brief: {
      competitorRef: briefRaw.competitorRef ?? '',
      creativeBrief: briefRaw.creativeBrief ?? '',
      artDirection: briefRaw.artDirection ?? '',
      competitorAttachments: attachments,
    },
    launch: { channelIds, languageIds },
    assetSkeleton: {
      scenes: asRows(sk?.scenes, (n) => sceneRow(n)),
      characters: asRows(sk?.characters, (n) => charRow(n)),
      ui: asRows(sk?.ui, (n) => specRow(n, 'png')),
      vfx: asRows(sk?.vfx, (n) => specRow(n)),
      audio: asRows(sk?.audio, (n) => audioRow(n)),
    },
  };
}

function buildBrief(
  hook: string,
  genre: CreativeGenre,
  market: CreativeMarket,
  audience: CreativeAudience
): CreativeBriefBlock {
  const tone = AUDIENCE_TONE[audience];
  return {
    competitorRef: `来源：行业 Playable Endcard / 短视频主流套路；对象：${COMPETITOR_BY_GENRE[genre]}；市场侧重：${MARKET_LABELS[market]}。`,
    creativeBrief: `创意方向：视频前段高光 + 60s 可玩/强互动主路径；核心 Hook 单一清晰——「${hook}」。${tone.briefSuffix}受众：${AUDIENCE_LABELS[audience]}。`,
    artDirection: '',
    competitorAttachments: [],
  };
}

/** 每次只生成一条创意脚本 */
export function generateCreativeScripts(input: GenerateCreativeInput): CreativeScriptDoc[] {
  const batchSeed = input.batchSeed ?? 0;
  const gesture = resolveGesture(input.genre, input.gesture);
  const preferred =
    input.preferredHook ||
    input.preferredHooks?.[0] ||
    undefined;
  const hook = pickHook(input.genre, input.market, 0, batchSeed, preferred);
  const storyboard = buildStoryboard(hook, input.genre, input.audience, gesture);
  const doc: CreativeScriptDoc = {
    id: `cg-${input.market}-${input.genre}-${batchSeed}-0`,
    conceptName: conceptName(hook, input.audience, batchSeed),
    genre: input.genre,
    market: input.market,
    audience: input.audience,
    hookDirection: hook,
    interactionDirection: '',
    conversionDirection: '',
    ctaDirection: '',
    positioningSnapshot: {},
    gesture,
    durationSec: 60,
    brief: buildBrief(hook, input.genre, input.market, input.audience),
    storyboard,
    launch: {
      channelIds: [...DEFAULT_CHANNEL_IDS],
      languageIds: [...MARKET_LANGUAGE_IDS[input.market]],
    },
    trackingEvents: DEFAULT_TRACKING_EVENTS,
    assetSkeleton: buildAssetSkeleton(hook, storyboard),
    iterationHint: `同框架换皮：保持「${hook}」与 60s 四段结构，替换主题皮肤/角色；或仅换受众叙事做单变量 AB。`,
    exitChecks: { hookClear: true, first3sGrab: true },
  };
  return [doc];
}

/** 导出为 Markdown 策划脚本；可传入设置中的自定义模板 */
export function creativeScriptToMarkdown(
  doc: CreativeScriptDoc,
  template?: string | null,
): string {
  return renderCreativeExportMarkdown(doc, template);
}

export function creativeScriptsToMarkdownBundle(
  docs: CreativeScriptDoc[],
  template?: string | null,
): string {
  return docs
    .map(
      (d, i) =>
        `<!-- 变体 ${i + 1}/${docs.length} -->\n${creativeScriptToMarkdown(d, template)}`,
    )
    .join('\n\n---\n\n');
}
