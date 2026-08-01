import { buildPortfolioUserPrompt, buildUserPrompt } from '../../../src/modules/ai/build-prompt';
import { getSystemPrompt } from '../../../src/modules/ai/prompts/roles';
import { PORTFOLIO_DETAIL_MAX } from '../../../src/shared/ai';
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
    expect(getSystemPrompt('storyboard_writer')).toContain('分镜');
  });

  it('portfolio system prompt asks for combo report structure', () => {
    const ua = getSystemPrompt('ua_placement', 'portfolio');
    expect(ua).toContain('整体结论摘要');
    expect(ua).toContain('代表性素材');
    const cp = getSystemPrompt('creative_planner', 'portfolio');
    expect(cp).toContain('代表性素材');
    // single 仍含原结构
    expect(getSystemPrompt('ua_placement', 'single')).toContain('结论摘要');
  });

  it('builds user prompt with metrics and engine verdict', () => {
    const text = buildUserPrompt(sampleResult, { templateName: '默认模板' });
    expect(text).toContain('机甲开场A');
    expect(text).toContain('观察');
    expect(text).toContain('默认模板');
    expect(text).toContain('广告花费');
    expect(text).toContain('规则证据');
  });

  it('portfolio prompt includes distribution and all creatives when small', () => {
    const a = { ...sampleResult, action: 'scale_up' as const, actionLabel: '加投', row: { ...sampleResult.row, creative: 'A', spend: 100 } };
    const b = { ...sampleResult, action: 'pause' as const, actionLabel: '停投', row: { ...sampleResult.row, creative: 'B', spend: 50 } };
    const text = buildPortfolioUserPrompt([a, b], { templateName: 'SLG' });
    expect(text).toContain('整表组合分析');
    expect(text).toContain('全量行数：');
    expect(text).toContain('加投');
    expect(text).toContain('停投');
    expect(text).toContain('A');
    expect(text).toContain('B');
    expect(text).toContain('SLG');
    expect(text).not.toContain('已抽样');
  });

  it('portfolio prompt samples detail but keeps full count in stats', () => {
    const many = Array.from({ length: PORTFOLIO_DETAIL_MAX + 5 }, (_, i) => ({
      ...sampleResult,
      action: (i % 2 === 0 ? 'watch' : 'pause') as DiagnosisResult['action'],
      actionLabel: i % 2 === 0 ? '观察' : '停投',
      row: { ...sampleResult.row, creative: `c-${i}`, spend: 1000 - i },
    }));
    const text = buildPortfolioUserPrompt(many);
    expect(text).toContain(`全量行数：${many.length}`);
    expect(text).toMatch(/已抽样/);
    expect(text).toContain('c-0'); // 高花费优先
  });

  it('defaults AI settings to DeepSeek flash + high thinking', () => {
    const s = mergeAppSettings({});
    expect(s.aiProvider).toBe('deepseek');
    expect(s.aiModel).toBe('deepseek-v4-flash');
    expect(s.aiReasoningEffort).toBe('high');
    expect(s.aiDefaultRole).toBe('ua_placement');
    expect(s.aiBaseUrl).toContain('deepseek.com');
    expect(s.aiRolePrompts).toEqual({});
  });

  it('merges aiRolePrompts and drops invalid role keys', () => {
    const s = mergeAppSettings({
      aiRolePrompts: {
        ua_placement: { single: ' 自定义UA ', portfolio: '' },
        // @ts-expect-error intentional invalid key
        bogus: { single: 'x', portfolio: 'y' },
      },
    });
    expect(s.aiRolePrompts.ua_placement?.single).toBe(' 自定义UA ');
    expect(s.aiRolePrompts.ua_placement?.portfolio).toBe('');
    expect((s.aiRolePrompts as Record<string, unknown>).bogus).toBeUndefined();
  });

  it('getSystemPrompt prefers non-empty overrides then falls back', () => {
    const overrides = {
      ua_placement: { single: 'OVERRIDE_SINGLE', portfolio: 'OVERRIDE_PORTFOLIO' },
    };
    expect(getSystemPrompt('ua_placement', 'single', overrides)).toBe('OVERRIDE_SINGLE');
    expect(getSystemPrompt('ua_placement', 'portfolio', overrides)).toBe('OVERRIDE_PORTFOLIO');
    expect(
      getSystemPrompt('ua_placement', 'single', {
        ua_placement: { single: '   ', portfolio: 'P' },
      }),
    ).toContain('发行投放');
    expect(getSystemPrompt('creative_planner', 'single', overrides)).toContain('创意策划');
  });
});
