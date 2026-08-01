const chatMock = jest.fn().mockResolvedValue({
  text: '### 整体结论摘要\nok',
  model: 'deepseek-v4-flash',
  reasoningContent: undefined,
});

jest.mock('../../../src/modules/ai/deepseek-client', () => ({
  deepseekChatCompletion: (...args: unknown[]) => chatMock(...args),
  deepseekChatCompletionStream: (...args: unknown[]) => chatMock(...args),
}));

import { analyzeMaterialsWithDeepSeek } from '../../../src/modules/ai/analyze';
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

describe('analyzeMaterialsWithDeepSeek portfolio', () => {
  test('portfolio mode calls DeepSeek once', async () => {
    chatMock.mockClear();
    const results = [stubResult(0), stubResult(1), stubResult(2)];
    const res = await analyzeMaterialsWithDeepSeek(
      { results, role: 'ua_placement', mode: 'portfolio', templateName: 'T' },
      {
        apiKey: 'sk-test',
        baseUrl: 'https://api.deepseek.com',
        model: 'deepseek-v4-flash',
        reasoningEffort: 'high',
      },
    );
    expect(chatMock).toHaveBeenCalledTimes(1);
    expect(res.items).toHaveLength(1);
    expect(res.items[0].creative).toBe('整表组合分析');
    expect(res.items[0].text).toContain('整体结论摘要');
  });
});
