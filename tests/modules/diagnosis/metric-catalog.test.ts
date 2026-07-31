import {
  DIY_RECOMMENDED_ENABLED,
  METRIC_FIELD_CATALOG,
  createDiyPresetTemplate,
  mergePresetFields,
} from '../../../src/shared/schema';
import { validateTemplate } from '../../../src/modules/diagnosis/validate-template';

describe('DIY preset template', () => {
  it('seeds all catalog fields with recommended enabled', () => {
    const tpl = createDiyPresetTemplate('测试 DIY');
    expect(tpl.rules).toHaveLength(METRIC_FIELD_CATALOG.length);
    expect(tpl.rules.length).toBeGreaterThanOrEqual(10);
    expect(tpl.rules.length).toBeLessThanOrEqual(30);
    const enabled = tpl.rules.filter((r) => r.enabled).map((r) => r.metric);
    expect(new Set(enabled)).toEqual(DIY_RECOMMENDED_ENABLED);
    expect(validateTemplate(tpl)).toEqual({ ok: true });
  });

  it('merges missing preset fields as disabled', () => {
    const slim = {
      id: 'x',
      name: 'slim',
      rules: [METRIC_FIELD_CATALOG[0]].map((m) => ({
        metric: m.key,
        layer: m.suggestedLayer,
        enabled: true,
        op: m.defaultOp,
        value: m.defaultValue,
      })),
    };
    const merged = mergePresetFields(slim);
    expect(merged.rules).toHaveLength(METRIC_FIELD_CATALOG.length);
    expect(merged.rules.filter((r) => !r.enabled).length).toBe(METRIC_FIELD_CATALOG.length - 1);
  });
});
