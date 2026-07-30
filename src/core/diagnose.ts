import { ACTION_LABELS } from '../shared/schema';
import type { DiagnosisResult, SnapshotRow, StrategyTemplate } from '../shared/types';
import { buildReason } from './build-reason';
import { evaluateLayer } from './evaluate-layer';
import { mapAction } from './map-action';

function hasCreative(row: SnapshotRow): boolean {
  return typeof row.creative === 'string' && row.creative.trim().length > 0;
}

export function diagnoseRow(row: SnapshotRow, template: StrategyTemplate): DiagnosisResult {
  if (!hasCreative(row)) {
    return {
      row,
      action: 'undetermined',
      actionLabel: ACTION_LABELS.undetermined,
      reason: buildReason({
        action: 'undetermined',
        efficiency: 'unknown',
        quality: 'unknown',
        efficiencyEvidence: [],
        qualityEvidence: [],
        missingFields: ['creative'],
      }),
      efficiency: 'unknown',
      quality: 'unknown',
      evidence: [],
    };
  }

  const efficiencyEval = evaluateLayer(row, template, 'efficiency');
  const qualityEval = evaluateLayer(row, template, 'quality');
  const action = mapAction(efficiencyEval.verdict, qualityEval.verdict);
  const evidence = [...efficiencyEval.evidence, ...qualityEval.evidence];

  return {
    row,
    action,
    actionLabel: ACTION_LABELS[action],
    reason: buildReason({
      action,
      efficiency: efficiencyEval.verdict,
      quality: qualityEval.verdict,
      efficiencyEvidence: efficiencyEval.evidence,
      qualityEvidence: qualityEval.evidence,
    }),
    efficiency: efficiencyEval.verdict,
    quality: qualityEval.verdict,
    evidence,
  };
}

export function diagnoseRows(
  rows: SnapshotRow[],
  template: StrategyTemplate,
): DiagnosisResult[] {
  return rows.map((row) => diagnoseRow(row, template));
}
