import { buildUserPrompt } from '../../../src/modules/ai/build-prompt';
import { getSystemPrompt } from '../../../src/modules/ai/prompts/roles';
import { mergeAppSettings } from '../../../src/shared/settings';
import type { DiagnosisResult } from '../../../src/shared/types';

const sampleResult: DiagnosisResult = {
  row: {
    creative: '机甲开场A',
    project: 'DEMO',
    channel: 'Meta',
    platform: 'iOS',
    spend: 1200,
    cpi: 2.5,
    ctr: 0.03,
    cvr: 0.08,
    roi_d7: 0.18,
  },
  action: 'watch',
  actionLabel: '观察',
  reason: '效率尚可、质量略弱',
  efficiency: 'pass',
  quality: 'fail',
  evidence: [
    {
      metric: 'cpi',
      actual: 2.5,
      op: '<=',
      threshold: 3,
      passed: true,
    },
    {
      metric: 'roi_d7',
      actual: 0.18,
      op: '>=',
      threshold: 0.2,
      passed: false,
    },
  ],
  confidence: 72,
  confidenceLevel: 'medium',
  funnelInsight: 'funnel_ok',
  funnelInsightLabel: '漏斗正常',
  anomalies: [],
};

describe('ai prompts & settings', () => {
  it('loads both role system prompts', () => {
    expect(getSystemPrompt('ua_placement')).toContain('发行投放');
    expect(getSystemPrompt('creative_planner')).toContain('创意策划');
    expect(getSystemPrompt('ua_placement')).toContain('单轮分析');
  });

  it('builds user prompt with metrics and engine verdict', () => {
    const text = buildUserPrompt(sampleResult, { templateName: '默认模板' });
    expect(text).toContain('机甲开场A');
    expect(text).toContain('观察');
    expect(text).toContain('默认模板');
    expect(text).toContain('广告花费');
    expect(text).toContain('规则证据');
  });

  it('defaults AI settings to DeepSeek flash + high thinking', () => {
    const s = mergeAppSettings({});
    expect(s.aiProvider).toBe('deepseek');
    expect(s.aiModel).toBe('deepseek-v4-flash');
    expect(s.aiReasoningEffort).toBe('high');
    expect(s.aiDefaultRole).toBe('ua_placement');
    expect(s.aiBaseUrl).toContain('deepseek.com');
  });
});
