import type { StrategyTemplate } from '../shared/types';

export function getDefaultTemplate(): StrategyTemplate {
  return {
    id: 'builtin-general-mobile',
    name: '通用手游（汇总）',
    builtin: true,
    rules: [
      { metric: 'cpi', layer: 'efficiency', enabled: true, op: '<=', value: 30 },
      { metric: 'ctr', layer: 'efficiency', enabled: true, op: '>=', value: 0.02 },
      { metric: 'cvr', layer: 'efficiency', enabled: true, op: '>=', value: 0.05 },
      { metric: 'roi_d7', layer: 'quality', enabled: true, op: '>=', value: 0.2 },
      { metric: 'retain_d1', layer: 'quality', enabled: true, op: '>=', value: 0.25 },
    ],
  };
}
