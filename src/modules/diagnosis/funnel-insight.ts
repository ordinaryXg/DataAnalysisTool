import { compare } from './evaluate-layer';
import type { SnapshotRow, StrategyTemplate } from '../../shared/types';

/** 漏斗洞察：基于 CTR / CVR 相对模板阈值的组合（行业常见拆解） */
export type FunnelInsightCode =
  | 'hook_weak'
  | 'bait_mismatch'
  | 'both_weak'
  | 'funnel_ok'
  | 'funnel_unknown';

export const FUNNEL_INSIGHT_LABELS: Record<FunnelInsightCode, string> = {
  hook_weak: '钩子弱',
  bait_mismatch: '玩法错位',
  both_weak: '双侧偏弱',
  funnel_ok: '漏斗健康',
  funnel_unknown: '漏斗未知',
};

export function funnelInsightLabel(code: FunnelInsightCode | string): string {
  if (code in FUNNEL_INSIGHT_LABELS) {
    return FUNNEL_INSIGHT_LABELS[code as FunnelInsightCode];
  }
  return String(code);
}

export function evaluateFunnelInsight(
  row: SnapshotRow,
  template: StrategyTemplate,
): FunnelInsightCode {
  const ctrRule = template.rules.find((r) => r.enabled && r.metric === 'ctr');
  const cvrRule = template.rules.find((r) => r.enabled && r.metric === 'cvr');

  if (!ctrRule || !cvrRule) return 'funnel_unknown';
  if (row.ctr === undefined || row.cvr === undefined) return 'funnel_unknown';

  const ctrOk = compare(row.ctr, ctrRule.op, ctrRule.value);
  const cvrOk = compare(row.cvr, cvrRule.op, cvrRule.value);

  if (!ctrOk && cvrOk) return 'hook_weak';
  if (ctrOk && !cvrOk) return 'bait_mismatch';
  if (!ctrOk && !cvrOk) return 'both_weak';
  return 'funnel_ok';
}
