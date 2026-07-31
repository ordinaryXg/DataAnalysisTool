import { diagnoseRow } from '../../../src/modules/diagnosis/diagnose';
import { getDefaultTemplate } from '../../../src/modules/diagnosis/default-template';

const baseTemplate = getDefaultTemplate();

test('效率+质量都达标 → 加投', () => {
  const r = diagnoseRow(
    { creative: 'A', cpi: 10, ctr: 0.03, cvr: 0.08, roi_d7: 0.3, retain_d1: 0.4 },
    baseTemplate,
  );
  expect(r.action).toBe('scale_up');
  expect(r.reason.length).toBeGreaterThan(0);
});

test('效率达标质量不达标 → 换素材', () => {
  const r = diagnoseRow(
    { creative: 'B', cpi: 10, ctr: 0.03, cvr: 0.08, roi_d7: 0.05, retain_d1: 0.1 },
    baseTemplate,
  );
  expect(r.action).toBe('replace');
});

test('效率不达标质量达标 → 观察', () => {
  const r = diagnoseRow(
    { creative: 'C', cpi: 80, ctr: 0.01, cvr: 0.02, roi_d7: 0.3, retain_d1: 0.4 },
    baseTemplate,
  );
  expect(r.action).toBe('watch');
});

test('双不达标 → 停投', () => {
  const r = diagnoseRow(
    { creative: 'D', cpi: 80, ctr: 0.01, cvr: 0.02, roi_d7: 0.05, retain_d1: 0.1 },
    baseTemplate,
  );
  expect(r.action).toBe('pause');
});

test('缺 creative → 无法诊断', () => {
  const r = diagnoseRow({ cpi: 10, ctr: 0.03, cvr: 0.08, roi_d7: 0.3, retain_d1: 0.4 }, baseTemplate);
  expect(r.action).toBe('undetermined');
});

test('效率 pass 但质量指标全缺 → 观察且理由含质量不足', () => {
  const r = diagnoseRow({ creative: 'E', cpi: 10, ctr: 0.03, cvr: 0.08 }, baseTemplate);
  expect(r.action).toBe('watch');
  expect(r.reason).toMatch(/质量/);
});

test('质量部分缺失（roi_d7 达标、retain_d1 缺）+ 效率 pass → 观察且理由含质量', () => {
  const r = diagnoseRow(
    { creative: 'F', cpi: 10, ctr: 0.03, cvr: 0.08, roi_d7: 0.3 },
    baseTemplate,
  );
  expect(r.action).toBe('watch');
  expect(r.quality).toBe('unknown');
  expect(r.reason).toMatch(/质量/);
});

test('效率 fail + 质量全缺 → 停投', () => {
  const r = diagnoseRow({ creative: 'G', cpi: 80, ctr: 0.01, cvr: 0.02 }, baseTemplate);
  expect(r.action).toBe('pause');
  expect(r.efficiency).toBe('fail');
  expect(r.quality).toBe('unknown');
});

test('效率指标全缺 → 无法诊断', () => {
  const r = diagnoseRow({ creative: 'H', roi_d7: 0.3, retain_d1: 0.4 }, baseTemplate);
  expect(r.action).toBe('undetermined');
  expect(r.efficiency).toBe('unknown');
});
