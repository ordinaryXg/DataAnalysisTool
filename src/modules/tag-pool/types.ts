export type TagDimension =
  | 'hook'
  | 'market'
  | 'audience'
  | 'channel'
  | 'language'
  | 'theme'
  | 'art_style'
  | 'core_genre'
  | 'interaction'
  | 'conversion'
  | 'cta';

export const TAG_DIMENSION_ORDER: TagDimension[] = [
  'hook',
  'market',
  'audience',
  'channel',
  'language',
  'theme',
  'art_style',
  'core_genre',
  'interaction',
  'conversion',
  'cta',
];

/** 创意定位 · 基本配置（每项必选且可多选） */
export const BASIC_CONFIG_DIMENSION_ORDER: TagDimension[] = [
  'market',
  'audience',
  'channel',
  'language',
  'theme',
  'art_style',
  'core_genre',
];

/** 创意定位模块（仅基本配置；钩子/交互/转化/号召在创意策划中选） */
export const POSITIONING_MODULE_ORDER = ['basic'] as const;

export type PositioningModuleId = (typeof POSITIONING_MODULE_ORDER)[number];

export const POSITIONING_MODULE_LABELS: Record<PositioningModuleId, string> = {
  basic: '基本配置',
};

export const POSITIONING_MODULE_DIMENSIONS: Record<
  PositioningModuleId,
  readonly TagDimension[]
> = {
  basic: BASIC_CONFIG_DIMENSION_ORDER,
};

/** 创意定位必选维度（基本配置） */
export const POSITIONING_DIMENSION_ORDER: TagDimension[] = [
  ...BASIC_CONFIG_DIMENSION_ORDER,
];

/** 创意策划中点选的漏斗维度 */
export const FUNNEL_DIMENSION_ORDER: TagDimension[] = [
  'hook',
  'interaction',
  'conversion',
  'cta',
];

/** 会话可选标签维度 = 定位基本配置 + 策划漏斗 */
export const SESSION_TAG_DIMENSION_ORDER: TagDimension[] = [
  ...BASIC_CONFIG_DIMENSION_ORDER,
  ...FUNNEL_DIMENSION_ORDER,
];

/** @deprecated 渠道/语言已并入创意定位基本配置 */
export const LAUNCH_DIMENSION_ORDER: TagDimension[] = [];

export const TAG_DIMENSION_LABELS: Record<TagDimension, string> = {
  hook: '钩子',
  market: '市场',
  audience: '受众',
  channel: '渠道',
  language: '语言',
  theme: '题材',
  art_style: '美术风格',
  core_genre: '玩法',
  interaction: '交互',
  conversion: '转化',
  cta: '号召',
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


/** 交互标签分组 */
export type InteractionGroup =
  | 'ix_01'
  | 'ix_02'
  | 'ix_03'
  | 'ix_04'
  | 'ix_05'
  | 'ix_06'
  | 'ix_07'
  | 'ix_08'
  | 'ix_09'
  | 'ix_10'
  | 'ix_11'
  | 'ix_12'
  | 'ix_13'
  | 'ix_14'
  | 'ix_15'
  | 'ix_16';

export const INTERACTION_GROUP_ORDER: InteractionGroup[] = [
  'ix_01',
  'ix_02',
  'ix_03',
  'ix_04',
  'ix_05',
  'ix_06',
  'ix_07',
  'ix_08',
  'ix_09',
  'ix_10',
  'ix_11',
  'ix_12',
  'ix_13',
  'ix_14',
  'ix_15',
  'ix_16',
];

export const INTERACTION_GROUP_LABELS: Record<InteractionGroup, string> = {
  ix_01: '操作反馈',
  ix_02: '成长数值',
  ix_03: '连击连锁',
  ix_04: '暴击爆发',
  ix_05: '装备变身',
  ix_06: '建造经营',
  ix_07: '解谜递进',
  ix_08: '难度挑战',
  ix_09: '收集完成',
  ix_10: '情绪节奏',
  ix_11: '社交对比',
  ix_12: '探索发现',
  ix_13: '可玩体验',
  ix_14: '多段蒙太奇',
  ix_15: '节奏剪辑',
  ix_16: '奖励仪式',
};

/** 转化标签分组 */
export type ConversionGroup =
  | 'cv_01'
  | 'cv_02'
  | 'cv_03'
  | 'cv_04'
  | 'cv_05'
  | 'cv_06'
  | 'cv_07'
  | 'cv_08'
  | 'cv_09'
  | 'cv_10'
  | 'cv_11'
  | 'cv_12'
  | 'cv_13'
  | 'cv_14';

export const CONVERSION_GROUP_ORDER: ConversionGroup[] = [
  'cv_01',
  'cv_02',
  'cv_03',
  'cv_04',
  'cv_05',
  'cv_06',
  'cv_07',
  'cv_08',
  'cv_09',
  'cv_10',
  'cv_11',
  'cv_12',
  'cv_13',
  'cv_14',
];

export const CONVERSION_GROUP_LABELS: Record<ConversionGroup, string> = {
  cv_01: '福利展示',
  cv_02: '价格锚定',
  cv_03: '痛点消除',
  cv_04: '紧迫稀缺',
  cv_05: '社会认同',
  cv_06: '好奇延续',
  cv_07: '情绪共鸣',
  cv_08: '实力证明',
  cv_09: '承诺保障',
  cv_10: '对比竞争',
  cv_11: '身份认同',
  cv_12: '内容衔接',
  cv_13: 'Deeplink落地',
  cv_14: '多端联动',
};

/** 号召（CTA）标签分组 */
export type CtaGroup =
  | 'cta_01'
  | 'cta_02'
  | 'cta_03'
  | 'cta_04'
  | 'cta_05'
  | 'cta_06'
  | 'cta_07'
  | 'cta_08'
  | 'cta_09'
  | 'cta_10'
  | 'cta_11'
  | 'cta_12'
  | 'cta_13'
  | 'cta_14';

export const CTA_GROUP_ORDER: CtaGroup[] = [
  'cta_01',
  'cta_02',
  'cta_03',
  'cta_04',
  'cta_05',
  'cta_06',
  'cta_07',
  'cta_08',
  'cta_09',
  'cta_10',
  'cta_11',
  'cta_12',
  'cta_13',
  'cta_14',
];

export const CTA_GROUP_LABELS: Record<CtaGroup, string> = {
  cta_01: '直接指令',
  cta_02: '利益驱动',
  cta_03: '挑战激将',
  cta_04: '好奇悬念',
  cta_05: '社交从众',
  cta_06: '紧迫催促',
  cta_07: '情绪共鸣',
  cta_08: '角色引导',
  cta_09: '结尾卡片设计',
  cta_10: '按钮设计与动效',
  cta_11: '可玩式CTA',
  cta_12: '平台原生CTA',
  cta_13: '弱CTA/中段CTA',
  cta_14: '落地页/商店衔接',
};

/** 题材维度内分组：通用题材风格 + IP */
export type ThemeGroup = 'motif' | 'ip';

export const THEME_GROUP_ORDER: ThemeGroup[] = ['motif', 'ip'];

export const THEME_GROUP_LABELS: Record<ThemeGroup, string> = {
  motif: '题材风格',
  ip: 'IP',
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
  /** 分组：品类 / 钩子 / 题材 / 交互 / 转化 / 号召 */
  group?: CoreGenreGroup | HookGroup | ThemeGroup | InteractionGroup | ConversionGroup | CtaGroup;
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
