/** 应用偏好设置（本地持久化） */

import {
  DEEPSEEK_DEFAULT_BASE_URL,
  DEEPSEEK_DEFAULT_MODEL,
  isAiReasoningEffort,
  isAiRoleId,
  type AiProvider,
  type AiReasoningEffort,
  type AiRoleId,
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
  uiSkin: 'aurora',
  aiProvider: 'deepseek',
  aiApiKey: '',
  aiBaseUrl: DEEPSEEK_DEFAULT_BASE_URL,
  aiModel: DEEPSEEK_DEFAULT_MODEL,
  aiReasoningEffort: 'high',
  aiDefaultRole: 'ua_placement',
};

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
  if (!isAiRoleId(merged.aiDefaultRole)) {
    merged.aiDefaultRole = DEFAULT_APP_SETTINGS.aiDefaultRole;
  }
  if (typeof merged.aiApiKey !== 'string') {
    merged.aiApiKey = '';
  }
  return merged;
}
