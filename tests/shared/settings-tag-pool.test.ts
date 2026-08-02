import { getPresetEnabledTagIds } from '../../src/modules/tag-pool';
import { DEFAULT_APP_SETTINGS, mergeAppSettings } from '../../src/shared/settings';

describe('settings tag-pool fields', () => {
  it('defaults to preset enabled ids and empty customTags', () => {
    expect(DEFAULT_APP_SETTINGS.customTags).toEqual([]);
    expect(DEFAULT_APP_SETTINGS.enabledTagIds).toEqual(getPresetEnabledTagIds());
  });

  it('merge keeps empty enabledTagIds', () => {
    const m = mergeAppSettings({ enabledTagIds: [], customTags: [] });
    expect(m.enabledTagIds).toEqual([]);
  });

  it('merge drops unknown enabled ids and keeps valid custom', () => {
    const m = mergeAppSettings({
      enabledTagIds: ['core.slg', 'nope', 'custom.x', 'market.sea'],
      customTags: [{ id: 'custom.x', label: '甲', dimension: 'theme' }],
    });
    expect(m.enabledTagIds).toEqual(
      expect.arrayContaining(['core.slg', 'custom.x', 'market.sea']),
    );
    expect(m.enabledTagIds).not.toContain('nope');
    expect(m.customTags).toEqual([{ id: 'custom.x', label: '甲', dimension: 'theme' }]);
  });

  it('merge missing enabledTagIds falls back to preset', () => {
    expect(mergeAppSettings(undefined).enabledTagIds).toEqual(getPresetEnabledTagIds());
  });

  it('merge remaps legacy creative.* ids', () => {
    const m = mergeAppSettings({
      enabledTagIds: ['creative.market_sea', 'creative.audience_mass', 'core.slg'],
      customTags: [],
    });
    expect(m.enabledTagIds).toEqual(
      expect.arrayContaining(['market.sea', 'audience.mass', 'core.slg']),
    );
    expect(m.enabledTagIds.some((id) => id.startsWith('creative.'))).toBe(false);
  });

  it('merge keeps removedTagIds and drops them from enabled/catalog validity', () => {
    const m = mergeAppSettings({
      enabledTagIds: ['hook.g01_01', 'market.sea', 'audience.mass', 'core.casual'],
      customTags: [],
      removedTagIds: ['hook.g01_01'],
    });
    expect(m.removedTagIds).toContain('hook.g01_01');
    expect(m.enabledTagIds).not.toContain('hook.g01_01');
  });
});
