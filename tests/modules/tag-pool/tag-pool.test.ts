import {
  CORE_GROUP_ORDER,
  HOOK_GROUP_ORDER,
  POSITIONING_DIMENSION_ORDER,
  TAG_DIMENSION_ORDER,
  createCustomTagId,
  getEnabledTags,
  getPresetEnabledTagIds,
  listBuiltinTags,
  normalizeCustomTags,
  normalizeEnabledTagIds,
  pickDefaultSelectedTagIds,
  resolveTagCatalog,
  restorePresetEnabledState,
  syncSelectedWithEnabledPool,
} from '../../../src/modules/tag-pool';

describe('tag-pool catalog', () => {
  it('lists builtin tags covering all dimensions and core groups', () => {
    const tags = listBuiltinTags();
    expect(tags.length).toBeGreaterThanOrEqual(150);
    expect(tags.every((t) => t.builtin)).toBe(true);
    for (const dim of TAG_DIMENSION_ORDER) {
      expect(tags.some((t) => t.dimension === dim)).toBe(true);
    }
    for (const g of CORE_GROUP_ORDER) {
      expect(tags.some((t) => t.dimension === 'core_genre' && t.group === g)).toBe(true);
    }
    const ids = new Set(tags.map((t) => t.id));
    expect(ids.size).toBe(tags.length);
  });

  it('includes expanded market / audience / ip / hook pools', () => {
    const tags = listBuiltinTags();
    expect(tags.filter((t) => t.dimension === 'hook').length).toBe(120);
    expect(tags.filter((t) => t.dimension === 'market')).toHaveLength(12);
    expect(tags.filter((t) => t.dimension === 'audience')).toHaveLength(12);
    expect(tags.filter((t) => t.dimension === 'channel')).toHaveLength(12);
    expect(tags.filter((t) => t.dimension === 'language')).toHaveLength(12);
    expect(tags.filter((t) => t.dimension === 'ip').length).toBeGreaterThanOrEqual(30);
    expect(tags.some((t) => (t.dimension as string) === 'gesture')).toBe(false);
    const hooks = tags.filter((t) => t.dimension === 'hook');
    for (const h of hooks) {
      expect(h.label.length).toBeGreaterThanOrEqual(4);
      expect(h.label.length).toBeLessThanOrEqual(12);
      expect(h.group).toBeTruthy();
    }
    for (const g of HOOK_GROUP_ORDER) {
      expect(hooks.some((h) => h.group === g)).toBe(true);
    }
  });

  it('preset covers every dimension with generic tags', () => {
    const ids = new Set(listBuiltinTags().map((t) => t.id));
    const preset = getPresetEnabledTagIds();
    expect(preset.length).toBeGreaterThanOrEqual(30);
    for (const id of preset) {
      expect(ids.has(id)).toBe(true);
    }
    const presetTags = listBuiltinTags().filter((t) => preset.includes(t.id));
    for (const dim of TAG_DIMENSION_ORDER) {
      expect(presetTags.some((t) => t.dimension === dim)).toBe(true);
    }
    expect(preset).toEqual(
      expect.arrayContaining([
        'hook.g08_07',
        'market.sea',
        'audience.mass',
        'core.casual',
        'art.cartoon',
        'ip.original',
        'platform.mobile',
        'monetization.iap',
        'intensity.casual',
      ]),
    );
  });

  it('pickDefaultSelectedTagIds picks one per positioning dimension', () => {
    const selected = pickDefaultSelectedTagIds(getPresetEnabledTagIds());
    const tags = getEnabledTags(selected, []);
    const dims = new Set(tags.map((t) => t.dimension));
    for (const dim of POSITIONING_DIMENSION_ORDER) {
      expect(dims.has(dim)).toBe(true);
    }
    expect(dims.has('channel')).toBe(false);
    expect(dims.has('language')).toBe(false);
    expect(tags).toHaveLength(POSITIONING_DIMENSION_ORDER.length);
  });

  it('syncSelectedWithEnabledPool drops disabled and fills missing dims', () => {
    const enabled = getPresetEnabledTagIds();
    const synced = syncSelectedWithEnabledPool(
      ['hook.g08_07', 'not-enabled', 'channel.applovin'],
      enabled,
    );
    expect(synced).not.toContain('not-enabled');
    expect(synced).not.toContain('channel.applovin');
    expect(synced).toContain('hook.g08_07');
    expect(synced.length).toBe(POSITIONING_DIMENSION_ORDER.length);
  });

  it('resolveTagCatalog merges custom tags', () => {
    const custom = [{ id: 'custom.1', label: '战法道', dimension: 'theme' as const }];
    const catalog = resolveTagCatalog(custom);
    expect(catalog.some((t) => t.id === 'custom.1' && !t.builtin)).toBe(true);
    expect(catalog.filter((t) => t.builtin).length).toBe(listBuiltinTags().length);
  });

  it('getEnabledTags respects enabled ids', () => {
    const custom = [{ id: 'custom.1', label: '战法道', dimension: 'theme' as const }];
    const enabled = getEnabledTags(['core.slg', 'custom.1', 'nope'], custom);
    expect(enabled.map((t) => t.id).sort()).toEqual(['core.slg', 'custom.1']);
  });

  it('restorePresetEnabledState returns only preset ids', () => {
    const restored = restorePresetEnabledState();
    expect(restored).toEqual(getPresetEnabledTagIds());
    expect(restored).not.toContain('custom.1');
  });

  it('normalizeCustomTags filters invalid', () => {
    expect(
      normalizeCustomTags([
        { id: 'custom.a', label: ' 甲 ', dimension: 'theme' },
        { id: 'custom.a', label: '重复', dimension: 'theme' },
        { id: 'x', label: '', dimension: 'theme' },
        { id: 'y', label: '坏维', dimension: 'nope' },
      ]),
    ).toEqual([{ id: 'custom.a', label: '甲', dimension: 'theme' }]);
  });

  it('normalizeEnabledTagIds drops unknown; missing uses preset when flagged', () => {
    const valid = new Set(['core.slg', 'custom.1']);
    expect(normalizeEnabledTagIds(['core.slg', 'nope'], valid, false)).toEqual(['core.slg']);
    expect(normalizeEnabledTagIds([], valid, false)).toEqual([]);
    expect(normalizeEnabledTagIds(undefined, valid, true)).toEqual(getPresetEnabledTagIds());
  });

  it('createCustomTagId is unique-ish and prefixed', () => {
    const a = createCustomTagId();
    const b = createCustomTagId();
    expect(a.startsWith('custom.')).toBe(true);
    expect(a).not.toBe(b);
  });
});
