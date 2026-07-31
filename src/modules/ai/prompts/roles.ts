import type { AiAnalyzeMode, AiRoleId } from '../../../shared/ai';
import {
  CREATIVE_PLANNER_SYSTEM_PROMPT,
  CREATIVE_PLANNER_PORTFOLIO_SYSTEM_PROMPT,
} from './creative-planner';
import {
  UA_PLACEMENT_SYSTEM_PROMPT,
  UA_PLACEMENT_PORTFOLIO_SYSTEM_PROMPT,
} from './ua-placement';

export function getSystemPrompt(role: AiRoleId, mode: AiAnalyzeMode = 'single'): string {
  if (mode === 'portfolio') {
    return role === 'ua_placement'
      ? UA_PLACEMENT_PORTFOLIO_SYSTEM_PROMPT
      : CREATIVE_PLANNER_PORTFOLIO_SYSTEM_PROMPT;
  }
  return role === 'ua_placement'
    ? UA_PLACEMENT_SYSTEM_PROMPT
    : CREATIVE_PLANNER_SYSTEM_PROMPT;
}
