import type {
  CompareOp,
  LayerName,
  LayerVerdict,
  MetricEvidence,
  SnapshotRow,
  StrategyTemplate,
} from '../shared/types';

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

  let missingCount = 0;
  let failed = false;

  for (const rule of rules) {
    const actual = row[rule.metric];
    if (actual === undefined) {
      missingCount += 1;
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

  if (missingCount === rules.length) {
    return { verdict: 'unknown', evidence };
  }
  if (failed) {
    return { verdict: 'fail', evidence };
  }
  return { verdict: 'pass', evidence };
}
