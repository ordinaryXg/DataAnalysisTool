import { ACTION_LABELS } from '../shared/schema';
import type { DiagnosisResult, SnapshotRow, StrategyTemplate } from '../shared/types';
import { buildReason } from './build-reason';
import { computeConfidence, CONFIDENCE_LABELS } from './confidence';
import { evaluateLayer } from './evaluate-layer';
import {
  evaluateFunnelInsight,
  FUNNEL_INSIGHT_LABELS,
} from './funnel-insight';
import { mapAction } from './map-action';

function hasCreative(row: SnapshotRow): boolean {
  return typeof row.creative === 'string' && row.creative.trim().length > 0;
}

function withConfidencePrefix(
  reason: string,
  confidenceLevel: 'high' | 'medium' | 'low',
  anomalies: string[],
  missingCount: number,
): string {
  if (confidenceLevel === 'high' && anomalies.length === 0 && missingCount === 0) {
    return reason;
  }
  const bits: string[] = [];
  if (confidenceLevel === 'low') bits.push('置信度低');
  else if (confidenceLevel === 'medium') bits.push('置信度中等');
  if (missingCount > 0) bits.push('字段不完整');
  if (anomalies.length > 0) bits.push(`数据异常：${anomalies.join('、')}`);
  bits.push('结论仅供参考');
  return `【${bits.join('；')}】${reason}`;
}

export function diagnoseRow(row: SnapshotRow, template: StrategyTemplate): DiagnosisResult {
  if (!hasCreative(row)) {
    const conf = computeConfidence(row, template, { missingCreative: true });
    const funnelInsight = evaluateFunnelInsight(row, template);
    const reason = buildReason({
      action: 'undetermined',
      efficiency: 'unknown',
      quality: 'unknown',
      efficiencyEvidence: [],
      qualityEvidence: [],
      missingFields: ['creative'],
    });
    return {
      row,
      action: 'undetermined',
      actionLabel: ACTION_LABELS.undetermined,
      reason: withConfidencePrefix(reason, conf.level, conf.anomalies, 1),
      efficiency: 'unknown',
      quality: 'unknown',
      evidence: [],
      confidence: conf.score,
      confidenceLevel: conf.level,
      funnelInsight,
      funnelInsightLabel: FUNNEL_INSIGHT_LABELS[funnelInsight],
      anomalies: conf.anomalies,
    };
  }

  const efficiencyEval = evaluateLayer(row, template, 'efficiency');
  const qualityEval = evaluateLayer(row, template, 'quality');
  const action = mapAction(efficiencyEval.verdict, qualityEval.verdict);
  const evidence = [...efficiencyEval.evidence, ...qualityEval.evidence];
  const conf = computeConfidence(row, template);
  const funnelInsight = evaluateFunnelInsight(row, template);

  const baseReason = buildReason({
    action,
    efficiency: efficiencyEval.verdict,
    quality: qualityEval.verdict,
    efficiencyEvidence: efficiencyEval.evidence,
    qualityEvidence: qualityEval.evidence,
  });

  const funnelHint =
    funnelInsight === 'hook_weak'
      ? '漏斗提示：CTR 偏弱、CVR 尚可，优先优化前 3 秒/首屏钩子。'
      : funnelInsight === 'bait_mismatch'
        ? '漏斗提示：CTR 尚可但 CVR 偏弱，关注素材预期与落地转化匹配。'
        : funnelInsight === 'both_weak'
          ? '漏斗提示：CTR 与 CVR 均偏弱，建议整体换方向。'
          : '';

  const reasonParts = [
    withConfidencePrefix(
      baseReason,
      conf.level,
      conf.anomalies,
      conf.missingEnabledMetrics.length,
    ),
  ];
  if (funnelHint) reasonParts.push(funnelHint);

  return {
    row,
    action,
    actionLabel: ACTION_LABELS[action],
    reason: reasonParts.join(' '),
    efficiency: efficiencyEval.verdict,
    quality: qualityEval.verdict,
    evidence,
    confidence: conf.score,
    confidenceLevel: conf.level,
    funnelInsight,
    funnelInsightLabel: FUNNEL_INSIGHT_LABELS[funnelInsight],
    anomalies: conf.anomalies,
  };
}

export function diagnoseRows(
  rows: SnapshotRow[],
  template: StrategyTemplate,
): DiagnosisResult[] {
  return rows.map((row) => diagnoseRow(row, template));
}

export { CONFIDENCE_LABELS };
