import {
  buildChannelActionSeries,
  buildGanttLanes,
  buildPieData,
  buildProjectActionStacks,
} from '../../../src/modules/results/chart-dashboard';
import type { DiagnosisResult } from '../../../src/shared/types';

function fakeResult(
  partial: Partial<DiagnosisResult> & Pick<DiagnosisResult, 'action'>,
): DiagnosisResult {
  return {
    row: {},
    actionLabel: partial.action,
    reason: 'x',
    efficiency: 'pass',
    quality: 'pass',
    evidence: [],
    confidence: 80,
    confidenceLevel: 'high',
    funnelInsight: 'funnel_ok',
    funnelInsightLabel: '漏斗正常',
    anomalies: [],
    ...partial,
  };
}

describe('chart-dashboard builders', () => {
  const results = [
    fakeResult({ action: 'scale_up', confidence: 90, row: { channel: 'A', project: 'P1', creative: 'c1' } }),
    fakeResult({ action: 'pause', confidence: 40, row: { channel: 'A', project: 'P1', creative: 'c2' } }),
    fakeResult({ action: 'watch', confidence: 70, row: { channel: 'B', project: 'P2', creative: 'c3' } }),
  ];

  it('builds pie distribution', () => {
    const pie = buildPieData(results);
    expect(pie.find((d) => d.action === 'scale_up')?.count).toBe(1);
    expect(pie.reduce((s, d) => s + d.count, 0)).toBe(3);
  });

  it('builds channel series', () => {
    const series = buildChannelActionSeries(results);
    expect(series.find((s) => s.channel === 'A')).toMatchObject({ scale_up: 1, pause: 1, total: 2 });
  });

  it('builds project stacks', () => {
    const stacks = buildProjectActionStacks(results);
    expect(stacks.find((s) => s.project === 'P1')?.total).toBe(2);
  });

  it('builds gantt lanes ordered by confidence', () => {
    const lanes = buildGanttLanes(results, 2);
    expect(lanes).toHaveLength(2);
    expect(lanes[0].confidence).toBeGreaterThanOrEqual(lanes[1].confidence);
    expect(lanes[0].end).toBe(90);
  });
});
