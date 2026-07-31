import type { ActionCode, LayerVerdict, MetricEvidence } from '../../shared/types';

function formatEvidence(items: MetricEvidence[]): string {
  return items
    .map((e) => {
      if (e.actual === null) return `${e.metric}=缺${e.op}${e.threshold}`;
      return `${e.metric}=${e.actual}${e.op}${e.threshold}`;
    })
    .join('，');
}

export function buildReason(params: {
  action: ActionCode;
  efficiency: LayerVerdict;
  quality: LayerVerdict;
  efficiencyEvidence: MetricEvidence[];
  qualityEvidence: MetricEvidence[];
  missingFields?: string[];
}): string {
  const {
    action,
    efficiency,
    quality,
    efficiencyEvidence,
    qualityEvidence,
    missingFields,
  } = params;

  const effSummary = formatEvidence(efficiencyEvidence);
  const qualSummary = formatEvidence(qualityEvidence);

  if (action === 'undetermined') {
    if (missingFields && missingFields.length > 0) {
      return `缺少必要字段：${missingFields.join('、')}`;
    }
    return `缺少效率关键字段，无法诊断（${effSummary || '无可用效率指标'}）`;
  }

  if (quality === 'unknown' && (efficiency === 'pass' || efficiency === 'fail')) {
    if (efficiency === 'pass') {
      return `效率达标（${effSummary}），但质量指标不足，暂建议观察。`;
    }
    return `效率未达标（${effSummary}），且质量指标不足，建议停投。`;
  }

  switch (action) {
    case 'scale_up':
      return `效率达标（${effSummary}）且质量达标（${qualSummary}），建议加预算。`;
    case 'replace':
      return `能起量但回收/留存未达标（${qualSummary}），建议换创意方向。`;
    case 'watch':
      return `质量尚可但效率未达标（${effSummary}），建议小预算观察。`;
    case 'pause':
      return `效率与质量均未达标（效率：${effSummary}；质量：${qualSummary}），建议停投。`;
    default:
      return '无法诊断。';
  }
}
