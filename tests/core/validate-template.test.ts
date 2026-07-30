import { validateTemplate } from '../../src/core/validate-template';
import { getDefaultTemplate } from '../../src/core/default-template';

test('默认模板合法', () => {
  expect(validateTemplate(getDefaultTemplate()).ok).toBe(true);
});

test('无启用规则非法', () => {
  const t = getDefaultTemplate();
  t.rules = t.rules.map((r) => ({ ...r, enabled: false }));
  expect(validateTemplate(t).ok).toBe(false);
});
