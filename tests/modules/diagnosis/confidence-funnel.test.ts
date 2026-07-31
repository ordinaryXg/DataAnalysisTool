import { computeConfidence, detectAnomalies } from '../../../src/modules/diagnosis/confidence';
import { diagnoseRow } from '../../../src/modules/diagnosis/diagnose';
import { getDefaultTemplate } from '../../../src/modules/diagnosis/default-template';
import { evaluateFunnelInsight } from '../../../src/modules/diagnosis/funnel-insight';

const template = getDefaultTemplate();

describe('funnel insight', () => {
  test('CTR 差 CVR 好 → 钩子弱', () => {
    expect(
      evaluateFunnelInsight(
        { creative: 'a', ctr: 0.005, cvr: 0.08 },
        template,
      ),
    ).toBe('hook_weak');
  });

  test('CTR 好 CVR 差 → 货不对板', () => {
    expect(
      evaluateFunnelInsight(
        { creative: 'a', ctr: 0.03, cvr: 0.01 },
        template,
      ),
    ).toBe('bait_mismatch');
  });

  test('双侧达标 → 漏斗健康', () => {
    expect(
      evaluateFunnelInsight(
        { creative: 'a', ctr: 0.03, cvr: 0.08 },
        template,
      ),
    ).toBe('funnel_ok');
  });
});

describe('confidence', () => {
  test('字段齐全无异常 → 高置信', () => {
    const conf = computeConfidence(
      { creative: 'A', cpi: 10, ctr: 0.03, cvr: 0.08, roi_d7: 0.3, retain_d1: 0.4 },
      template,
    );
    expect(conf.level).toBe('high');
    expect(conf.score).toBeGreaterThanOrEqual(80);
  });

  test('缺失启用指标 → 置信下降', () => {
    const conf = computeConfidence({ creative: 'A', cpi: 10, ctr: 0.03 }, template);
    expect(conf.missingEnabledMetrics.length).toBeGreaterThan(0);
    expect(conf.score).toBeLessThan(100);
  });

  test('安装大于点击 → 记入异常并扣分', () => {
    const anomalies = detectAnomalies({ creative: 'A', clicks: 10, installs: 20 });
    expect(anomalies.some((a) => a.includes('安装'))).toBe(true);
    const conf = computeConfidence(
      { creative: 'A', cpi: 10, ctr: 0.03, cvr: 0.08, roi_d7: 0.3, retain_d1: 0.4, clicks: 10, installs: 20 },
      template,
    );
    expect(conf.anomalies.length).toBeGreaterThan(0);
    expect(conf.score).toBeLessThan(100);
  });

  test('diagnoseRow 输出置信度与漏斗字段', () => {
    const r = diagnoseRow(
      { creative: 'A', cpi: 10, ctr: 0.03, cvr: 0.01, roi_d7: 0.3, retain_d1: 0.4 },
      template,
    );
    expect(r.confidence).toBeGreaterThanOrEqual(0);
    expect(r.funnelInsight).toBe('bait_mismatch');
    expect(r.reason).toMatch(/货不对板|CVR/);
  });
});
