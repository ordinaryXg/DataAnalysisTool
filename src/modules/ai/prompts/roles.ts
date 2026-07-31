import type { AiRoleId } from '../../../shared/ai';
import { CREATIVE_PLANNER_SYSTEM_PROMPT } from './creative-planner';
import { UA_PLACEMENT_SYSTEM_PROMPT } from './ua-placement';

const ROLE_PROMPTS: Record<AiRoleId, string> = {
  ua_placement: UA_PLACEMENT_SYSTEM_PROMPT,
  creative_planner: CREATIVE_PLANNER_SYSTEM_PROMPT,
};

export function getSystemPrompt(role: AiRoleId): string {
  return ROLE_PROMPTS[role];
}
