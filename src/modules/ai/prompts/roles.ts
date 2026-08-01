import type {
  AiAnalyzeMode,
  AiRoleId,
  AiRolePromptOverrides,
  AiRolePromptPair,
} from '../../../shared/ai';
import {
  CREATIVE_PLANNER_SYSTEM_PROMPT,
  CREATIVE_PLANNER_PORTFOLIO_SYSTEM_PROMPT,
} from './creative-planner';
import {
  ASSET_BREAKDOWN_SYSTEM_PROMPT,
  ASSET_BREAKDOWN_PORTFOLIO_SYSTEM_PROMPT,
} from './asset-breakdown';
import {
  STORYBOARD_WRITER_SYSTEM_PROMPT,
  STORYBOARD_WRITER_PORTFOLIO_SYSTEM_PROMPT,
} from './storyboard-writer';
import {
  UA_PLACEMENT_SYSTEM_PROMPT,
  UA_PLACEMENT_PORTFOLIO_SYSTEM_PROMPT,
} from './ua-placement';

const BUILTIN: Record<AiRoleId, AiRolePromptPair> = {
  ua_placement: {
    single: UA_PLACEMENT_SYSTEM_PROMPT,
    portfolio: UA_PLACEMENT_PORTFOLIO_SYSTEM_PROMPT,
  },
  creative_planner: {
    single: CREATIVE_PLANNER_SYSTEM_PROMPT,
    portfolio: CREATIVE_PLANNER_PORTFOLIO_SYSTEM_PROMPT,
  },
  storyboard_writer: {
    single: STORYBOARD_WRITER_SYSTEM_PROMPT,
    portfolio: STORYBOARD_WRITER_PORTFOLIO_SYSTEM_PROMPT,
  },
  asset_breakdown: {
    single: ASSET_BREAKDOWN_SYSTEM_PROMPT,
    portfolio: ASSET_BREAKDOWN_PORTFOLIO_SYSTEM_PROMPT,
  },
};

/** 内置默认（供设置页「恢复默认」） */
export function getDefaultRolePrompts(): Record<AiRoleId, AiRolePromptPair> {
  return {
    ua_placement: { ...BUILTIN.ua_placement },
    creative_planner: { ...BUILTIN.creative_planner },
    storyboard_writer: { ...BUILTIN.storyboard_writer },
    asset_breakdown: { ...BUILTIN.asset_breakdown },
  };
}

export function getBuiltinSystemPrompt(role: AiRoleId, mode: AiAnalyzeMode = 'single'): string {
  return mode === 'portfolio' ? BUILTIN[role].portfolio : BUILTIN[role].single;
}

/**
 * 解析 system prompt：overrides 中非空字符串优先，否则内置默认。
 */
export function getSystemPrompt(
  role: AiRoleId,
  mode: AiAnalyzeMode = 'single',
  overrides?: AiRolePromptOverrides | null,
): string {
  const custom = overrides?.[role]?.[mode];
  if (typeof custom === 'string' && custom.trim()) {
    return custom;
  }
  return getBuiltinSystemPrompt(role, mode);
}
