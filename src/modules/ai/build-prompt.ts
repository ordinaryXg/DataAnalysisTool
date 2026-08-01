import { PORTFOLIO_DETAIL_MAX } from '../../shared/ai';
import { METRIC_FIELD_CATALOG, RATE_METRIC_KEYS } from '../../shared/schema';
import type { DiagnosisResult, MetricKey, SnapshotRow } from '../../shared/types';

export { PORTFOLIO_DETAIL_MAX };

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

function countBy<T extends string>(items: T[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const x of items) out[x] = (out[x] ?? 0) + 1;
  return out;
}

function formatDist(counts: Record<string, number>, total: number): string {
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `- ${k}：${n}（${((n / total) * 100).toFixed(1)}%）`)
    .join('\n');
}

function compactRow(result: DiagnosisResult): string {
  const { row } = result;
  const reason = (result.reason || '').slice(0, 40);
  return [
    row.creative ?? '—',
    row.project ?? '—',
    row.channel ?? '—',
    row.platform ?? '—',
    result.actionLabel,
    `${result.confidence}`,
    row.spend != null ? String(row.spend) : '—',
    row.cpi != null ? String(row.cpi) : '—',
    row.d1_cpa != null ? String(row.d1_cpa) : '—',
    row.roi_d7 != null ? String(row.roi_d7) : '—',
    result.funnelInsightLabel,
    reason || '—',
  ].join(' | ');
}

/** 花费降序 + 每类 action 保底代表 */
export function selectPortfolioDetailRows(
  results: DiagnosisResult[],
  max = PORTFOLIO_DETAIL_MAX,
): DiagnosisResult[] {
  if (results.length <= max) return results;
  const bySpend = [...results].sort(
    (a, b) => (b.row.spend ?? 0) - (a.row.spend ?? 0),
  );
  const selected = new Set<DiagnosisResult>();
  const perAction = new Map<string, number>();
  const minPerAction = 2;
  for (const r of bySpend) {
    const n = perAction.get(r.action) ?? 0;
    if (n < minPerAction) {
      selected.add(r);
      perAction.set(r.action, n + 1);
    }
  }
  for (const r of bySpend) {
    if (selected.size >= max) break;
    selected.add(r);
  }
  return bySpend.filter((r) => selected.has(r)).slice(0, max);
}

export function buildPortfolioUserPrompt(
  results: DiagnosisResult[],
  options?: { templateName?: string },
): string {
  const total = results.length;
  const detail = selectPortfolioDetailRows(results);
  const sampled = detail.length < total;
  const actionDist = countBy(results.map((r) => r.actionLabel));
  const confDist = countBy(results.map((r) => r.confidenceLevel));
  const funnelDist = countBy(results.map((r) => r.funnelInsightLabel));
  const spends = results.map((r) => r.row.spend).filter((v): v is number => v != null && !Number.isNaN(v));
  const totalSpend = spends.reduce((s, v) => s + v, 0);

  return [
    '## 任务：整表组合分析',
    options?.templateName ? `策略模板：${options.templateName}` : null,
    `全量行数：${total}`,
    sampled
      ? `明细已抽样 ${detail.length}/${total} 行；下方分布统计基于全量 ${total} 行。`
      : '明细未抽样（全量）。',
    '',
    '## 动作分布（全量）',
    formatDist(actionDist, total),
    '',
    '## 置信度分布（全量）',
    formatDist(confDist, total),
    '',
    '## 漏斗洞察分布（全量）',
    formatDist(funnelDist, total),
    '',
    '## 花费（全量有值行）',
    spends.length
      ? `- 总花费：${totalSpend.toFixed(2)}；有花费行数：${spends.length}；均值：${(totalSpend / spends.length).toFixed(2)}`
      : '- （无花费数据）',
    '',
    '## 压缩明细',
    '列：素材 | 项目 | 渠道 | 平台 | 动作 | 置信度 | 花费 | CPI | D1CPA | ROI_D7 | 漏斗 | 理由摘要',
    ...detail.map(compactRow),
    '',
    '请基于全量分布与明细，输出组合级诊断（含代表性素材），不要逐条机械复述。',
  ]
    .filter((line) => line != null)
    .join('\n');
}
