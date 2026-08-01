import {
  BASIC_CONFIG_DIMENSION_ORDER,
  CONVERSION_GROUP_ORDER,
  CORE_GROUP_ORDER,
  CTA_GROUP_ORDER,
  HOOK_GROUP_ORDER,
  INTERACTION_GROUP_ORDER,
  POSITIONING_DIMENSION_ORDER,
  POSITIONING_MODULE_ORDER,
  TAG_DIMENSION_ORDER,
  THEME_GROUP_ORDER,
  FUNNEL_DIMENSION_ORDER,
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
    expect(tags.length).toBeGreaterThanOrEqual(400);
    expect(tags.every((t) => t.builtin)).toBe(true);
    for (const dim of TAG_DIMENSION_ORDER) {
      expect(tags.some((t) => t.dimension === dim)).toBe(true);
    }
    for (const g of CORE_GROUP_ORDER) {
      expect(tags.some((t) => t.dimension === 'core_genre' && t.group === g)).toBe(true);
    }
    const ids = new Set(tags.map((t) => t.id));
    expect(ids.size).toBe(tags.length);
    expect(tags.some((t) => (t.dimension as string) === 'platform')).toBe(false);
    expect(tags.some((t) => (t.dimension as string) === 'intensity')).toBe(false);
  });

  it('includes funnel pools and themed groups', () => {
    const tags = listBuiltinTags();
    expect(tags.filter((t) => t.dimension === 'hook').length).toBe(120);
    expect(tags.filter((t) => t.dimension === 'interaction').length).toBe(97);
    expect(tags.filter((t) => t.dimension === 'conversion').length).toBe(80);
    expect(tags.filter((t) => t.dimension === 'cta').length).toBe(90);
    expect(tags.filter((t) => t.dimension === 'market')).toHaveLength(12);
    expect(tags.filter((t) => t.dimension === 'audience')).toHaveLength(12);
    expect(tags.filter((t) => t.dimension === 'theme' && t.group === 'ip').length).toBeGreaterThanOrEqual(30);
    for (const g of HOOK_GROUP_ORDER) {
      expect(tags.some((t) => t.dimension === 'hook' && t.group === g)).toBe(true);
    }
    for (const g of THEME_GROUP_ORDER) {
      expect(tags.some((t) => t.dimension === 'theme' && t.group === g)).toBe(true);
    }
    for (const g of INTERACTION_GROUP_ORDER) {
      expect(tags.some((t) => t.dimension === 'interaction' && t.group === g)).toBe(true);
    }
    for (const g of CONVERSION_GROUP_ORDER) {
      expect(tags.some((t) => t.dimension === 'conversion' && t.group === g)).toBe(true);
    }
    for (const g of CTA_GROUP_ORDER) {
      expect(tags.some((t) => t.dimension === 'cta' && t.group === g)).toBe(true);
    }
  });

  it('positioning is basic-only; funnel dims are for planning', () => {
    expect(POSITIONING_MODULE_ORDER).toEqual(['basic']);
    expect(POSITIONING_DIMENSION_ORDER).toEqual(BASIC_CONFIG_DIMENSION_ORDER);
    expect(FUNNEL_DIMENSION_ORDER).toEqual([
      'hook',
      'interaction',
      'conversion',
      'cta',
    ]);
    expect(BASIC_CONFIG_DIMENSION_ORDER).toEqual([
      'market',
      'audience',
      'channel',
      'language',
      'theme',
      'art_style',
      'core_genre',
    ]);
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
        'channel.applovin',
        'language.en',
        'interact.g01_01',
        'convert.g01_01',
        'cta.g01_01',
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
    expect(tags).toHaveLength(POSITIONING_DIMENSION_ORDER.length);
  });

  it('syncSelectedWithEnabledPool drops disabled and fills missing basic dims', () => {
    const enabled = getPresetEnabledTagIds();
    const synced = syncSelectedWithEnabledPool(
      ['hook.g08_07', 'not-enabled', 'channel.applovin'],
      enabled,
    );
    expect(synced).not.toContain('not-enabled');
    expect(synced).toContain('hook.g08_07');
    expect(synced).toContain('channel.applovin');
    const tags = getEnabledTags(synced, []);
    for (const dim of POSITIONING_DIMENSION_ORDER) {
      expect(tags.some((t) => t.dimension === dim)).toBe(true);
    }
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

  it('normalizeCustomTags filters invalid and remaps legacy ip dim', () => {
    expect(
      normalizeCustomTags([
        { id: 'custom.a', label: ' 甲 ', dimension: 'theme' },
        { id: 'custom.a', label: '重复', dimension: 'theme' },
        { id: 'x', label: '', dimension: 'theme' },
        { id: 'y', label: '坏维', dimension: 'nope' },
        { id: 'custom.ip', label: '旧IP', dimension: 'ip' },
        { id: 'custom.plat', label: '旧平台', dimension: 'platform' },
      ]),
    ).toEqual([
      { id: 'custom.a', label: '甲', dimension: 'theme' },
      { id: 'custom.ip', label: '旧IP', dimension: 'theme' },
    ]);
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
