/** 应用偏好设置（本地持久化） */

import {
  ensureEnabledCoversDimensions,
  getPresetEnabledTagIds,
  listBuiltinTags,
  normalizeCustomTags,
  normalizeEnabledTagIds,
  type CustomTag,
} from '../modules/tag-pool';
import {
  AI_ANALYZE_ROLE_OPTIONS,
  DEEPSEEK_DEFAULT_BASE_URL,
  DEEPSEEK_DEFAULT_MODEL,
  isAiReasoningEffort,
  isAiRoleId,
  type AiProvider,
  type AiReasoningEffort,
  type AiRoleId,
  type AiRolePromptOverrides,
  type AiRolePromptPair,
} from './ai';
import { isUiSkinId, type UiSkinId } from './skins';

export type SettingsResultsView = 'list' | 'board';

export type AppSettings = {
  /** 新建/默认选用的策略模板 id；空则沿用模板库 activeId */
  defaultTemplateId: string;
  /** 工作台结果区默认视图 */
  defaultResultsView: SettingsResultsView;
  /** 结果列表默认每页条数 */
  defaultPageSize: 10 | 20 | 50 | 100;
  /** 创意生成器默认受众 */
  creativeAudience: 'mass' | 'core' | 'competitor_return' | 'lapsed';
  /** 创意生成器默认手势 */
  creativeGesture: 'any' | 'tap' | 'swipe' | 'drag';
  /** 创意生成器默认条数 */
  creativeCount: 3 | 4 | 5;
  /** 创意生成器默认市场 */
  creativeMarket: 'na' | 'jpkr' | 'sea' | 'mena';
  /** 创意生成器默认品类 */
  creativeGenre: 'hypercasual' | 'casual' | 'midcore_slg' | 'hardcore';
  /**
   * 创意脚本 Markdown 导出模板。
   * 空串表示使用内置默认；占位符如 {{conceptName}}、{{storyboardTable}}。
   */
  creativeExportTemplate: string;
  /** UI 皮肤 */
  uiSkin: UiSkinId;
  /** AI 服务商（目前仅 deepseek） */
  aiProvider: AiProvider;
  /** DeepSeek API Key（仅本机存储） */
  aiApiKey: string;
  /** API Base URL */
  aiBaseUrl: string;
  /** 模型 id，默认 deepseek-v4-pro */
  aiModel: string;
  /** 思考强度，默认 max（MAX 多思考） */
  aiReasoningEffort: AiReasoningEffort;
  /** 工作台默认分析角色 */
  aiDefaultRole: AiRoleId;
  /** 角色 system prompt 覆盖（空串 = 内置默认） */
  aiRolePrompts: AiRolePromptOverrides;
  /** 标签池：已启用标签 id（默认预置常用子集） */
  enabledTagIds: string[];
  /** 标签池：用户自定义标签 */
  customTags: CustomTag[];
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultTemplateId: '',
  defaultResultsView: 'list',
  defaultPageSize: 20,
  creativeAudience: 'mass',
  creativeGesture: 'any',
  creativeCount: 3,
  creativeMarket: 'sea',
  creativeGenre: 'casual',
  creativeExportTemplate: '',
  uiSkin: 'aurora',
  aiProvider: 'deepseek',
  aiApiKey: '',
  aiBaseUrl: DEEPSEEK_DEFAULT_BASE_URL,
  aiModel: DEEPSEEK_DEFAULT_MODEL,
  aiReasoningEffort: 'high',
  aiDefaultRole: 'ua_placement',
  aiRolePrompts: {},
  enabledTagIds: getPresetEnabledTagIds(),
  customTags: [],
};

function normalizeRolePromptPair(raw: unknown): AiRolePromptPair | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  return {
    single: typeof o.single === 'string' ? o.single : '',
    portfolio: typeof o.portfolio === 'string' ? o.portfolio : '',
  };
}

function normalizeAiRolePrompts(raw: unknown): AiRolePromptOverrides {
  if (!raw || typeof raw !== 'object') return {};
  const out: AiRolePromptOverrides = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isAiRoleId(key)) continue;
    const pair = normalizeRolePromptPair(value);
    if (pair) out[key] = pair;
  }
  return out;
}

export function mergeAppSettings(partial?: Partial<AppSettings> | null): AppSettings {
  const merged = { ...DEFAULT_APP_SETTINGS, ...(partial ?? {}) };
  if (!isUiSkinId(merged.uiSkin)) {
    merged.uiSkin = DEFAULT_APP_SETTINGS.uiSkin;
  }
  if (merged.aiProvider !== 'deepseek') {
    merged.aiProvider = 'deepseek';
  }
  if (!merged.aiBaseUrl?.trim()) {
    merged.aiBaseUrl = DEEPSEEK_DEFAULT_BASE_URL;
  }
  if (!merged.aiModel?.trim()) {
    merged.aiModel = DEEPSEEK_DEFAULT_MODEL;
  }
  if (!isAiReasoningEffort(merged.aiReasoningEffort)) {
    merged.aiReasoningEffort = DEFAULT_APP_SETTINGS.aiReasoningEffort;
  }
  if (
    !isAiRoleId(merged.aiDefaultRole) ||
    !AI_ANALYZE_ROLE_OPTIONS.some((o) => o.value === merged.aiDefaultRole)
  ) {
    // 生成类角色不可作为工作台默认分析角色
    merged.aiDefaultRole = DEFAULT_APP_SETTINGS.aiDefaultRole;
  }
  if (typeof merged.aiApiKey !== 'string') {
    merged.aiApiKey = '';
  }
  if (typeof merged.creativeExportTemplate !== 'string') {
    merged.creativeExportTemplate = '';
  }
  merged.aiRolePrompts = normalizeAiRolePrompts(merged.aiRolePrompts);
  merged.customTags = normalizeCustomTags(merged.customTags);
  const validTagIds = new Set([
    ...listBuiltinTags().map((t) => t.id),
    ...merged.customTags.map((t) => t.id),
  ]);
  // 旧版 creative.* id → 新定位维度 id
  const legacyMap: Record<string, string> = {
    'creative.market_na': 'market.na',
    'creative.market_jpkr': 'market.jpkr',
    'creative.market_sea': 'market.sea',
    'creative.market_mena': 'market.mena',
    'creative.audience_mass': 'audience.mass',
    'creative.audience_core': 'audience.core',
    'creative.audience_competitor_return': 'audience.competitor_return',
    'creative.audience_lapsed': 'audience.lapsed',
    'creative.genre_hypercasual': 'core.hypercasual',
    'creative.genre_casual': 'core.casual',
    'creative.genre_midcore_slg': 'core.slg',
    'creative.genre_hardcore': 'core.arpg',
  };
  const remapped = (Array.isArray(merged.enabledTagIds) ? merged.enabledTagIds : [])
    .map((id) => legacyMap[id] ?? id)
    .filter((id) => !id.startsWith('gesture.') && !id.startsWith('creative.gesture'));
  merged.enabledTagIds = normalizeEnabledTagIds(remapped, validTagIds, false);
  merged.enabledTagIds = normalizeEnabledTagIds(
    ensureEnabledCoversDimensions(merged.enabledTagIds),
    validTagIds,
    false,
  );
  return merged;
}
