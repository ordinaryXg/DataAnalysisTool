import { validateTemplate } from '../../../src/modules/diagnosis/validate-template';
import { getDefaultTemplate } from '../../../src/modules/diagnosis/default-template';

test('默认模板合法', () => {
  expect(validateTemplate(getDefaultTemplate()).ok).toBe(true);
});

test('无启用规则非法', () => {
  const t = getDefaultTemplate();
  t.rules = t.rules.map((r) => ({ ...r, enabled: false }));
  expect(validateTemplate(t).ok).toBe(false);
});
