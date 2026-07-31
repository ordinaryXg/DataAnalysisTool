import type {
  CompareOp,
  LayerName,
  LayerVerdict,
  MetricEvidence,
  SnapshotRow,
  StrategyTemplate,
} from '../../shared/types';

export function compare(actual: number, op: CompareOp, threshold: number): boolean {
  switch (op) {
    case '>=':
      return actual >= threshold;
    case '<=':
      return actual <= threshold;
    case '>':
      return actual > threshold;
    case '<':
      return actual < threshold;
  }
}

export type LayerEvaluation = {
  verdict: LayerVerdict;
  evidence: MetricEvidence[];
};

export function evaluateLayer(
  row: SnapshotRow,
  template: StrategyTemplate,
  layer: LayerName,
): LayerEvaluation {
  const rules = template.rules.filter((r) => r.layer === layer && r.enabled);
  const evidence: MetricEvidence[] = [];

  if (rules.length === 0) {
    return { verdict: 'unknown', evidence };
  }

  let hasMissing = false;
  let failed = false;

  for (const rule of rules) {
    const actual = row[rule.metric];
    if (actual === undefined) {
      hasMissing = true;
      evidence.push({
        metric: rule.metric,
        actual: null,
        op: rule.op,
        threshold: rule.value,
        passed: null,
      });
      continue;
    }

    const passed = compare(actual, rule.op, rule.value);
    if (!passed) failed = true;
    evidence.push({
      metric: rule.metric,
      actual,
      op: rule.op,
      threshold: rule.value,
      passed,
    });
  }

  // Any compare-false → fail; else any missing → unknown; else pass
  if (failed) {
    return { verdict: 'fail', evidence };
  }
  if (hasMissing) {
    return { verdict: 'unknown', evidence };
  }
  return { verdict: 'pass', evidence };
}
