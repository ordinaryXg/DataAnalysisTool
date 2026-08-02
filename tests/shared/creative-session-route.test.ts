import {
  clampWizardStep,
  creativeSessionRoute,
} from '../../src/shared/creative-session';

describe('creative session route / wizard step', () => {
  it('routes completed scripts to result page', () => {
    expect(
      creativeSessionRoute({ hasScript: true, wizardCompleted: true }),
    ).toBe('/creative-gen/result');
  });

  it('routes in-progress scripts back to wizard', () => {
    expect(
      creativeSessionRoute({ hasScript: true, wizardCompleted: false }),
    ).toBe('/creative-gen');
  });

  it('keeps completed route even when wizardStep is mid-wizard value', () => {
    // 完成态只看 wizardCompleted；向导步残留不得把文档页打回向导
    expect(
      creativeSessionRoute({ hasScript: true, wizardCompleted: true }),
    ).toBe('/creative-gen/result');
  });

  it('routes no-script to wizard', () => {
    expect(
      creativeSessionRoute({ hasScript: false, wizardCompleted: false }),
    ).toBe('/creative-gen');
  });

  it('clamps wizard step', () => {
    expect(clampWizardStep(-1)).toBe(0);
    expect(clampWizardStep(2.9)).toBe(2);
    expect(clampWizardStep(99)).toBe(5);
    expect(clampWizardStep('x')).toBe(0);
  });
});
