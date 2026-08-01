import type { AiInsightRecord, AiRoleId } from './ai';

export type DimensionKey = 'project' | 'channel' | 'platform' | 'creative';

export type MetricKey =
  | 'spend' | 'new_devices' | 'cpi' | 'd1_cpa' | 'clicks' | 'installs'
  | 'ctr' | 'cvr'
  | 'roi_d0' | 'roi_d7' | 'roi_d14' | 'roi_d21'
  | 'retain_d1' | 'retain_d7'
  | 'pay_rate_d0' | 'pay_rate_d7'
  | 'arppu_d0' | 'arppu_d7'
  | 'value_score';

export type LayerName = 'efficiency' | 'quality';
export type CompareOp = '>=' | '<=' | '>' | '<';
export type LayerVerdict = 'pass' | 'fail' | 'unknown';
export type ActionCode = 'scale_up' | 'watch' | 'pause' | 'replace' | 'undetermined';

export type SnapshotRow = {
  project?: string;
  channel?: string;
  platform?: string;
  creative?: string;
} & Partial<Record<MetricKey, number>>;

export type MetricRule = {
  metric: MetricKey;
  layer: LayerName;
  enabled: boolean;
  op: CompareOp;
  value: number;
};

export type StrategyTemplate = {
  id: string;
  name: string;
  builtin?: boolean;
  rules: MetricRule[];
  // 扩展位，MVP 不用
  weights?: Partial<Record<MetricKey, number>>;
};

export type MetricEvidence = {
  metric: MetricKey;
  actual: number | null;
  op: CompareOp;
  threshold: number;
  passed: boolean | null;
};

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type FunnelInsightCode =
  | 'hook_weak'
  | 'bait_mismatch'
  | 'both_weak'
  | 'funnel_ok'
  | 'funnel_unknown';

export type DiagnosisResult = {
  row: SnapshotRow;
  action: ActionCode;
  actionLabel: string;
  reason: string;
  efficiency: LayerVerdict;
  quality: LayerVerdict;
  evidence: MetricEvidence[];
  /** 0–100，字段缺失/数据异常会下调 */
  confidence: number;
  confidenceLevel: ConfidenceLevel;
  /** 漏斗组合洞察（CTR×CVR） */
  funnelInsight: FunnelInsightCode;
  funnelInsightLabel: string;
  anomalies: string[];
  /** 按角色保存的单条 AI 分析（随工作台持久化） */
  aiInsights?: Partial<Record<AiRoleId, AiInsightRecord>>;
};
