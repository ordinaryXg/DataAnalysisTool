import type { StrategyTemplate } from '../../shared/types';

export type ValidateTemplateResult =
  | { ok: true }
  | { ok: false; message: string };

export function validateTemplate(t: StrategyTemplate): ValidateTemplateResult {
  const enabled = t.rules.filter((r) => r.enabled);

  if (enabled.length === 0) {
    return { ok: false, message: '至少需要启用一条指标规则' };
  }

  for (const rule of enabled) {
    if (!Number.isFinite(rule.value)) {
      return { ok: false, message: `指标 ${rule.metric} 的阈值必须是有限数字` };
    }
  }

  return { ok: true };
}
