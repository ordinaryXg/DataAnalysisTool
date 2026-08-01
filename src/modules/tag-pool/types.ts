export type TagDimension =
  | 'hook'
  | 'market'
  | 'audience'
  | 'channel'
  | 'language'
  | 'core_genre'
  | 'theme'
  | 'art_style'
  | 'ip'
  | 'platform'
  | 'mechanic'
  | 'monetization'
  | 'intensity'
  | 'emerging';

export const TAG_DIMENSION_ORDER: TagDimension[] = [
  'hook',
  'market',
  'audience',
  'channel',
  'language',
  'core_genre',
  'theme',
  'art_style',
  'ip',
  'platform',
  'mechanic',
  'monetization',
  'intensity',
  'emerging',
];

/** 创意定位页使用的维度（渠道/语言仅投放埋点用） */
export const POSITIONING_DIMENSION_ORDER: TagDimension[] = TAG_DIMENSION_ORDER.filter(
  (d) => d !== 'channel' && d !== 'language',
);

export const LAUNCH_DIMENSION_ORDER: TagDimension[] = ['channel', 'language'];

export const TAG_DIMENSION_LABELS: Record<TagDimension, string> = {
  hook: '钩子 (Hook)',
  market: '市场',
  audience: '受众',
  channel: '渠道',
  language: '语言',
  core_genre: '核心品类',
  theme: '题材',
  art_style: '美术风格',
  ip: 'IP 题材',
  platform: '平台/终端',
  mechanic: '玩法机制',
  monetization: '商业化',
  intensity: '强度/画像',
  emerging: '新兴/细分',
};

export type CoreGenreGroup =
  | 'rpg'
  | 'strategy'
  | 'shooter'
  | 'action'
  | 'adventure'
  | 'sim'
  | 'casual'
  | 'sports'
  | 'sandbox'
  | 'social';

export const CORE_GROUP_ORDER: CoreGenreGroup[] = [
  'rpg',
  'strategy',
  'shooter',
  'action',
  'adventure',
  'sim',
  'casual',
  'sports',
  'sandbox',
  'social',
];

export const CORE_GROUP_LABELS: Record<CoreGenreGroup, string> = {
  rpg: 'RPG 角色扮演',
  strategy: '策略类',
  shooter: '射击类',
  action: '动作类',
  adventure: '冒险/叙事类',
  sim: '模拟/经营类',
  casual: '休闲类',
  sports: '体育/竞速类',
  sandbox: '沙盒/生存类',
  social: '社交/聚会类',
};

/** 钩子标签分组（展示用，对齐《手游素材钩子具体实现方式》18 类） */
export type HookGroup =
  | 'visual_impact'
  | 'emotion_conflict'
  | 'suspense_curiosity'
  | 'fail_challenge'
  | 'choice_decision'
  | 'number_impact'
  | 'gacha_unbox'
  | 'asmr_satisfy'
  | 'contrast_compare'
  | 'pain_question'
  | 'benefit_welfare'
  | 'social_conform'
  | 'nostalgia_resonate'
  | 'ugc_real'
  | 'narrative_story'
  | 'audio_sfx'
  | 'gameplay_show'
  | 'ai_fx';

export const HOOK_GROUP_ORDER: HookGroup[] = [
  'visual_impact',
  'emotion_conflict',
  'suspense_curiosity',
  'fail_challenge',
  'choice_decision',
  'number_impact',
  'gacha_unbox',
  'asmr_satisfy',
  'contrast_compare',
  'pain_question',
  'benefit_welfare',
  'social_conform',
  'nostalgia_resonate',
  'ugc_real',
  'narrative_story',
  'audio_sfx',
  'gameplay_show',
  'ai_fx',
];

export const HOOK_GROUP_LABELS: Record<HookGroup, string> = {
  visual_impact: '视觉冲击',
  emotion_conflict: '情绪冲突',
  suspense_curiosity: '悬念好奇',
  fail_challenge: '失败挑战',
  choice_decision: '选择决策',
  number_impact: '数字冲击',
  gacha_unbox: '开箱抽卡',
  asmr_satisfy: 'ASMR满足感',
  contrast_compare: '反差对比',
  pain_question: '痛点拷问',
  benefit_welfare: '利益福利',
  social_conform: '社交从众',
  nostalgia_resonate: '情怀共鸣',
  ugc_real: '真人UGC',
  narrative_story: '叙事故事',
  audio_sfx: '音效音频',
  gameplay_show: '玩法展示',
  ai_fx: 'AI特效',
};

export type TagPoolItem = {
  id: string;
  label: string;
  dimension: TagDimension;
  /** core_genre → CoreGenreGroup；hook → HookGroup */
  group?: CoreGenreGroup | HookGroup;
  description?: string;
  builtin: boolean;
};

export type CustomTag = {
  id: string;
  label: string;
  dimension: TagDimension;
};

export function isTagDimension(v: unknown): v is TagDimension {
  return typeof v === 'string' && (TAG_DIMENSION_ORDER as string[]).includes(v);
}
