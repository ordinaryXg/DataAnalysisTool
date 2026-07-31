import type { MetricKey, SnapshotRow, StrategyTemplate } from '../../shared/types';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export type ConfidenceResult = {
  score: number;
  level: ConfidenceLevel;
  anomalies: string[];
  missingEnabledMetrics: MetricKey[];
};

function levelFromScore(score: number): ConfidenceLevel {
  if (score >= 80) return 'high';
  if (score >= 50) return 'medium';
  return 'low';
}

/** 检测明显不合理的数据（与阈值无关） */
export function detectAnomalies(row: SnapshotRow): string[] {
  const anomalies: string[] = [];
  if (row.spend != null && row.spend < 0) anomalies.push('花费为负');
  if (row.spend != null && row.spend === 0) anomalies.push('花费为 0');
  if (row.cpi != null && row.cpi < 0) anomalies.push('CPI 为负');
  if (row.clicks != null && row.installs != null && row.installs > row.clicks) {
    anomalies.push('安装量大于点击量');
  }
  if (row.ctr != null && (row.ctr < 0 || row.ctr > 1)) anomalies.push('CTR 超出 0–1');
  if (row.cvr != null && (row.cvr < 0 || row.cvr > 1)) anomalies.push('CVR 超出 0–1');
  if (row.roi_d7 != null && row.roi_d7 < 0) anomalies.push('7日 ROI 为负');
  if (row.retain_d1 != null && (row.retain_d1 < 0 || row.retain_d1 > 1)) {
    anomalies.push('次留超出合理区间');
  }
  if (row.retain_d7 != null && (row.retain_d7 < 0 || row.retain_d7 > 1)) {
    anomalies.push('七留超出合理区间');
  }
  if (
    row.retain_d1 != null &&
    row.retain_d7 != null &&
    row.retain_d7 > row.retain_d1 + 0.0001
  ) {
    anomalies.push('七留高于次留（异常）');
  }
  return anomalies;
}

export function computeConfidence(
  row: SnapshotRow,
  template: StrategyTemplate,
  options?: { missingCreative?: boolean },
): ConfidenceResult {
  if (options?.missingCreative) {
    return {
      score: 0,
      level: 'low',
      anomalies: ['缺少素材标识'],
      missingEnabledMetrics: [],
    };
  }

  const enabled = template.rules.filter((r) => r.enabled);
  const missingEnabledMetrics: MetricKey[] = [];
  for (const rule of enabled) {
    if (row[rule.metric] === undefined) {
      missingEnabledMetrics.push(rule.metric);
    }
  }

  const anomalies = detectAnomalies(row);
  let score = 100;

  if (enabled.length > 0 && missingEnabledMetrics.length > 0) {
    const missRatio = missingEnabledMetrics.length / enabled.length;
    score -= Math.round(missRatio * 45);
  }

  score -= Math.min(40, anomalies.length * 12);

  score = Math.max(0, Math.min(100, score));
  return {
    score,
    level: levelFromScore(score),
    anomalies,
    missingEnabledMetrics,
  };
}

export const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  high: '高',
  medium: '中',
  low: '低',
};

/** 展示用：钳制到 0–100 的整数分 */
export function formatConfidenceScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.max(0, Math.min(100, Math.round(score)));
}

/** 按分数着色（仅 UI） */
export function confidenceTagColor(score: number): 'success' | 'warning' | 'error' {
  const n = formatConfidenceScore(score);
  if (n >= 80) return 'success';
  if (n >= 50) return 'warning';
  return 'error';
}
