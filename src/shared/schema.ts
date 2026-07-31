import type {
  ActionCode,
  CompareOp,
  DimensionKey,
  LayerName,
  MetricKey,
  MetricRule,
  StrategyTemplate,
} from './types';

export const RATE_METRIC_KEYS = new Set<MetricKey>([
  'ctr', 'cvr', 'roi_d0', 'roi_d7', 'roi_d14', 'roi_d21',
  'retain_d1', 'retain_d7', 'pay_rate_d0', 'pay_rate_d7',
]);

/** 成本类默认用 <=，其余默认 >= */
export const COST_METRIC_KEYS = new Set<MetricKey>(['cpi', 'd1_cpa', 'spend']);

export const ACTION_LABELS: Record<ActionCode, string> = {
  scale_up: '加投',
  watch: '观察',
  pause: '停投',
  replace: '换素材',
  undetermined: '无法诊断',
};

export const DEFAULT_HEADER_ALIASES: Record<string, MetricKey | DimensionKey> = {
  '项目英文简称': 'project',
  '渠道名称': 'channel',
  '设备平台': 'platform',
  '广告素材': 'creative',
  '广告花费(美元)': 'spend',
  '新增设备数': 'new_devices',
  '新增设备成本': 'cpi',
  'D1CPA': 'd1_cpa',
  '点击量': 'clicks',
  '安装量': 'installs',
  '点击率': 'ctr',
  '首日包含变现ROI': 'roi_d0',
  '7日包含变现ROI': 'roi_d7',
  '14日包含变现ROI': 'roi_d14',
  '21日包含变现ROI': 'roi_d21',
  '新增设备次日留存': 'retain_d1',
  '新增设备7日留存': 'retain_d7',
  '首日付费率': 'pay_rate_d0',
  '第7日累计付费率': 'pay_rate_d7',
  '首日ARPPU': 'arppu_d0',
  '第7日累计ARPPU': 'arppu_d7',
  '转化率': 'cvr',
  '价值分(花费×7日ROI)': 'value_score',
};

export type MetricFieldMeta = {
  key: MetricKey;
  label: string;
  /** 推荐默认所属层，用户 DIY 时可改 */
  suggestedLayer: LayerName;
  defaultOp: CompareOp;
  defaultValue: number;
};

/** 可供 DIY 组合进模板的全部指标字段 */
export const METRIC_FIELD_CATALOG: MetricFieldMeta[] = [
  { key: 'spend', label: '广告花费', suggestedLayer: 'efficiency', defaultOp: '<=', defaultValue: 10000 },
  { key: 'new_devices', label: '新增设备数', suggestedLayer: 'efficiency', defaultOp: '>=', defaultValue: 100 },
  { key: 'cpi', label: '新增设备成本', suggestedLayer: 'efficiency', defaultOp: '<=', defaultValue: 30 },
  { key: 'd1_cpa', label: 'D1CPA', suggestedLayer: 'efficiency', defaultOp: '<=', defaultValue: 35 },
  { key: 'clicks', label: '点击量', suggestedLayer: 'efficiency', defaultOp: '>=', defaultValue: 1000 },
  { key: 'installs', label: '安装量', suggestedLayer: 'efficiency', defaultOp: '>=', defaultValue: 100 },
  { key: 'ctr', label: '点击率', suggestedLayer: 'efficiency', defaultOp: '>=', defaultValue: 0.02 },
  { key: 'cvr', label: '转化率', suggestedLayer: 'efficiency', defaultOp: '>=', defaultValue: 0.05 },
  { key: 'roi_d0', label: '首日含变现ROI', suggestedLayer: 'quality', defaultOp: '>=', defaultValue: 0.05 },
  { key: 'roi_d7', label: '7日含变现ROI', suggestedLayer: 'quality', defaultOp: '>=', defaultValue: 0.2 },
  { key: 'roi_d14', label: '14日含变现ROI', suggestedLayer: 'quality', defaultOp: '>=', defaultValue: 0.3 },
  { key: 'roi_d21', label: '21日含变现ROI', suggestedLayer: 'quality', defaultOp: '>=', defaultValue: 0.4 },
  { key: 'retain_d1', label: '次日留存', suggestedLayer: 'quality', defaultOp: '>=', defaultValue: 0.25 },
  { key: 'retain_d7', label: '7日留存', suggestedLayer: 'quality', defaultOp: '>=', defaultValue: 0.12 },
  { key: 'pay_rate_d0', label: '首日付费率', suggestedLayer: 'quality', defaultOp: '>=', defaultValue: 0.02 },
  { key: 'pay_rate_d7', label: '第7日累计付费率', suggestedLayer: 'quality', defaultOp: '>=', defaultValue: 0.05 },
  { key: 'arppu_d0', label: '首日ARPPU', suggestedLayer: 'quality', defaultOp: '>=', defaultValue: 5 },
  { key: 'arppu_d7', label: '第7日累计ARPPU', suggestedLayer: 'quality', defaultOp: '>=', defaultValue: 20 },
  { key: 'value_score', label: '价值分', suggestedLayer: 'quality', defaultOp: '>=', defaultValue: 0 },
];

export function metricFieldLabel(metric: MetricKey): string {
  const hit = METRIC_FIELD_CATALOG.find((m) => m.key === metric);
  if (hit) return `${hit.label}（${metric}）`;
  const alias = Object.entries(DEFAULT_HEADER_ALIASES).find(([, key]) => key === metric);
  return alias ? `${alias[0]}（${metric}）` : metric;
}

export function createRuleFromCatalog(
  metric: MetricKey,
  layer: LayerName,
  enabled = true,
): MetricRule {
  const meta = METRIC_FIELD_CATALOG.find((m) => m.key === metric);
  return {
    metric,
    layer,
    enabled,
    op: meta?.defaultOp ?? (COST_METRIC_KEYS.has(metric) ? '<=' : '>='),
    value: meta?.defaultValue ?? 0,
  };
}

/** DIY 默认启用的推荐组合（其余预置字段默认关闭，由用户开关组合） */
export const DIY_RECOMMENDED_ENABLED = new Set<MetricKey>([
  'cpi',
  'ctr',
  'cvr',
  'roi_d7',
  'retain_d1',
]);

/**
 * 新建 DIY 模板：预置目录内全部基础字段（当前约 19 个），
 * 推荐字段默认启用，其余关闭，用户再编辑组合。
 */
export function createDiyPresetTemplate(name = 'DIY 策略模板'): StrategyTemplate {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `tpl-diy-${Date.now()}`;
  return {
    id,
    name,
    builtin: false,
    rules: METRIC_FIELD_CATALOG.map((m) =>
      createRuleFromCatalog(m.key, m.suggestedLayer, DIY_RECOMMENDED_ENABLED.has(m.key)),
    ),
  };
}

/** 把目录中缺失的预置字段补进已有模板（不覆盖已有规则） */
export function mergePresetFields(template: StrategyTemplate): StrategyTemplate {
  const existing = new Set(template.rules.map((r) => r.metric));
  const extras = METRIC_FIELD_CATALOG.filter((m) => !existing.has(m.key)).map((m) =>
    createRuleFromCatalog(m.key, m.suggestedLayer, false),
  );
  if (extras.length === 0) return template;
  return {
    ...template,
    rules: [...template.rules.map((r) => ({ ...r })), ...extras],
  };
}
