import type { StrategyTemplate } from '../../shared/types';

/** 通用手游（汇总）— 开箱默认 */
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

/** SLG：高 CPI、低早期 ROI、留存门槛相对更高（美元量级占位） */
export function getSlgTemplate(): StrategyTemplate {
  return {
    id: 'builtin-slg',
    name: 'SLG（汇总）',
    builtin: true,
    rules: [
      { metric: 'cpi', layer: 'efficiency', enabled: true, op: '<=', value: 40 },
      { metric: 'ctr', layer: 'efficiency', enabled: true, op: '>=', value: 0.015 },
      { metric: 'cvr', layer: 'efficiency', enabled: true, op: '>=', value: 0.03 },
      { metric: 'roi_d7', layer: 'quality', enabled: true, op: '>=', value: 0.05 },
      { metric: 'retain_d1', layer: 'quality', enabled: true, op: '>=', value: 0.28 },
      { metric: 'retain_d7', layer: 'quality', enabled: true, op: '>=', value: 0.15 },
    ],
  };
}

/** 二合三消 / 休闲混合：控成本，早期回收与次留要求更高 */
export function getMatch3CasualTemplate(): StrategyTemplate {
  return {
    id: 'builtin-match3-casual',
    name: '二合三消/休闲（汇总）',
    builtin: true,
    rules: [
      { metric: 'cpi', layer: 'efficiency', enabled: true, op: '<=', value: 8 },
      { metric: 'ctr', layer: 'efficiency', enabled: true, op: '>=', value: 0.025 },
      { metric: 'cvr', layer: 'efficiency', enabled: true, op: '>=', value: 0.04 },
      { metric: 'roi_d7', layer: 'quality', enabled: true, op: '>=', value: 0.25 },
      { metric: 'retain_d1', layer: 'quality', enabled: true, op: '>=', value: 0.3 },
      { metric: 'retain_d7', layer: 'quality', enabled: true, op: '>=', value: 0.1 },
    ],
  };
}

export function getBuiltinTemplates(): StrategyTemplate[] {
  return [getDefaultTemplate(), getSlgTemplate(), getMatch3CasualTemplate()];
}
