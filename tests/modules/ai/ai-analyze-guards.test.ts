import { AI_ANALYZE_HARD_MAX_ITEMS, analyzeMaterialsWithDeepSeek } from '../../../src/modules/ai';
import type { DiagnosisResult } from '../../../src/shared/types';

function stubResult(i: number): DiagnosisResult {
  return {
    row: { creative: `c-${i}`, cpi: 1, ctr: 0.02, cvr: 0.05 },
    action: 'watch',
    actionLabel: '观察',
    reason: 'test',
    efficiency: 'pass',
    quality: 'unknown',
    evidence: [],
    confidence: 80,
    confidenceLevel: 'high',
    funnelInsight: 'funnel_ok',
    funnelInsightLabel: '漏斗健康',
    anomalies: [],
  };
}

describe('analyzeMaterialsWithDeepSeek guards', () => {
  test('无 API Key 立即失败', async () => {
    await expect(
      analyzeMaterialsWithDeepSeek(
        { results: [stubResult(0)], role: 'ua_placement' },
        {
          apiKey: '',
          baseUrl: 'https://api.deepseek.com',
          model: 'deepseek-v4-flash',
          reasoningEffort: 'high',
        },
      ),
    ).rejects.toThrow(/API Key/);
  });

  test('硬上限常量合理', () => {
    expect(AI_ANALYZE_HARD_MAX_ITEMS).toBeGreaterThanOrEqual(5);
    expect(AI_ANALYZE_HARD_MAX_ITEMS).toBeLessThanOrEqual(50);
  });
});
