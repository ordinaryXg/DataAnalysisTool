import { METRIC_FIELD_CATALOG, RATE_METRIC_KEYS } from '../../shared/schema';
import type { DiagnosisResult, MetricKey, SnapshotRow } from '../../shared/types';

const METRIC_LABEL = Object.fromEntries(
  METRIC_FIELD_CATALOG.map((m) => [m.key, m.label]),
) as Record<MetricKey, string>;

function formatMetricValue(key: MetricKey, value: number): string {
  if (RATE_METRIC_KEYS.has(key)) {
    return `${(value * 100).toFixed(2)}%`;
  }
  if (key === 'spend' || key === 'cpi' || key === 'd1_cpa' || key === 'arppu_d0' || key === 'arppu_d7') {
    return value.toFixed(2);
  }
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(4);
}

function formatRowMetrics(row: SnapshotRow): string {
  const lines: string[] = [];
  for (const meta of METRIC_FIELD_CATALOG) {
    const raw = row[meta.key];
    if (raw == null || Number.isNaN(raw)) continue;
    lines.push(`- ${meta.label}（${meta.key}）：${formatMetricValue(meta.key, raw)}`);
  }
  return lines.length > 0 ? lines.join('\n') : '- （无数值指标）';
}

function formatEvidence(result: DiagnosisResult): string {
  if (!result.evidence?.length) return '- （无规则证据）';
  return result.evidence
    .map((e) => {
      const label = METRIC_LABEL[e.metric] ?? e.metric;
      const actual =
        e.actual == null ? '缺失' : formatMetricValue(e.metric, e.actual);
      const thr = formatMetricValue(e.metric, e.threshold);
      const pass =
        e.passed === true ? '通过' : e.passed === false ? '未通过' : '未知';
      return `- ${label}: 实际 ${actual}，阈值 ${e.op} ${thr} → ${pass}`;
    })
    .join('\n');
}

/** 将单条诊断结果拼成 user 消息（单轮） */
export function buildUserPrompt(
  result: DiagnosisResult,
  options?: { templateName?: string; batchIndex?: number; batchTotal?: number },
): string {
  const { row } = result;
  const headerBits = [
    options?.batchTotal && options.batchTotal > 1
      ? `【批量 ${ (options.batchIndex ?? 0) + 1 }/${options.batchTotal}】`
      : null,
    options?.templateName ? `策略模板：${options.templateName}` : null,
  ].filter(Boolean);

  return [
    headerBits.length ? headerBits.join(' · ') : null,
    '## 素材维度',
    `- 素材：${row.creative ?? '—'}`,
    `- 项目：${row.project ?? '—'}`,
    `- 渠道：${row.channel ?? '—'}`,
    `- 平台：${row.platform ?? '—'}`,
    '',
    '## 规则引擎诊断',
    `- 建议动作：${result.actionLabel}（${result.action}）`,
    `- 置信度：${result.confidence}（${result.confidenceLevel}）`,
    `- 效率层：${result.efficiency}；质量层：${result.quality}`,
    `- 漏斗洞察：${result.funnelInsightLabel}（${result.funnelInsight}）`,
    `- 理由：${result.reason || '—'}`,
    result.anomalies?.length
      ? `- 异常：${result.anomalies.join('；')}`
      : null,
    '',
    '## 指标快照',
    formatRowMetrics(row),
    '',
    '## 规则证据',
    formatEvidence(result),
    '',
    '请基于以上信息完成本次单轮分析。',
  ]
    .filter((line) => line != null)
    .join('\n');
}
