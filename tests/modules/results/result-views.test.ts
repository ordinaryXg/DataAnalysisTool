import {
  BOARD_ACTION_ORDER,
  UNLABELED_COLUMN,
  computeActionDistribution,
  groupResultsByDimension,
} from '../../../src/modules/results/result-views';
import type { DiagnosisResult } from '../../../src/shared/types';

function fakeResult(partial: Partial<DiagnosisResult> & Pick<DiagnosisResult, 'action'>): DiagnosisResult {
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

describe('computeActionDistribution', () => {
  it('returns zeros when empty', () => {
    const dist = computeActionDistribution([]);
    expect(dist).toHaveLength(5);
    expect(dist.every((d) => d.count === 0 && d.percent === 0)).toBe(true);
  });

  it('counts and percentages sum correctly', () => {
    const results = [
      fakeResult({ action: 'scale_up' }),
      fakeResult({ action: 'scale_up' }),
      fakeResult({ action: 'pause' }),
      fakeResult({ action: 'watch' }),
    ];
    const dist = computeActionDistribution(results);
    expect(dist.map((d) => d.action)).toEqual(BOARD_ACTION_ORDER);
    expect(dist.find((d) => d.action === 'scale_up')).toMatchObject({ count: 2, percent: 50 });
    expect(dist.find((d) => d.action === 'pause')).toMatchObject({ count: 1, percent: 25 });
    expect(dist.find((d) => d.action === 'watch')).toMatchObject({ count: 1, percent: 25 });
    const sumCount = dist.reduce((s, d) => s + d.count, 0);
    expect(sumCount).toBe(4);
  });
});

describe('groupResultsByDimension', () => {
  it('groups by action in fixed order', () => {
    const results = [
      fakeResult({ action: 'pause', row: { creative: 'a' } }),
      fakeResult({ action: 'scale_up', row: { creative: 'b' } }),
    ];
    const cols = groupResultsByDimension(results, 'action');
    expect(cols.map((c) => c.key)).toEqual(BOARD_ACTION_ORDER);
    expect(cols.find((c) => c.key === 'scale_up')?.items).toHaveLength(1);
    expect(cols.find((c) => c.key === 'pause')?.items).toHaveLength(1);
  });

  it('groups by channel with unlabeled last', () => {
    const results = [
      fakeResult({ action: 'watch', row: { channel: 'Facebook', creative: '1' } }),
      fakeResult({ action: 'watch', row: { creative: '2' } }),
      fakeResult({ action: 'watch', row: { channel: '  ', creative: '3' } }),
      fakeResult({ action: 'watch', row: { channel: 'Apple', creative: '4' } }),
    ];
    const cols = groupResultsByDimension(results, 'channel');
    expect(cols.map((c) => c.key)).toEqual(['Apple', 'Facebook', UNLABELED_COLUMN]);
    expect(cols.find((c) => c.key === UNLABELED_COLUMN)?.items).toHaveLength(2);
  });

  it('groups by project', () => {
    const results = [
      fakeResult({ action: 'replace', row: { project: 'game-b' } }),
      fakeResult({ action: 'replace', row: { project: 'game-a' } }),
    ];
    const cols = groupResultsByDimension(results, 'project');
    expect(cols.map((c) => c.key)).toEqual(['game-a', 'game-b']);
  });
});
