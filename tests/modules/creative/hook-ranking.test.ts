import {
  CREATIVE_MATRIX,
  listAllCreativeHooks,
  rankHooksForContext,
} from '../../../src/modules/creative/matrix';

describe('hook ranking', () => {
  it('lists all unique hooks from the matrix', () => {
    const all = listAllCreativeHooks();
    expect(all.length).toBeGreaterThan(16);
    expect(new Set(all).size).toBe(all.length);
    expect(all).toContain(CREATIVE_MATRIX.sea.casual.hook);
    expect(all).toContain(CREATIVE_MATRIX.na.hardcore.variants[0]);
  });

  it('ranks exact-cell hook highest for current genre×market', () => {
    const ranked = rankHooksForContext('sea', 'casual');
    expect(ranked[0].hook).toBe(CREATIVE_MATRIX.sea.casual.hook);
    expect(ranked[0].score).toBe(100);
    expect(ranked).toHaveLength(listAllCreativeHooks().length);

    const scores = ranked.map((r) => r.score);
    for (let i = 1; i < scores.length; i += 1) {
      expect(scores[i - 1]).toBeGreaterThanOrEqual(scores[i]);
    }

    const sameGenreOther = ranked.find((r) => r.hook === CREATIVE_MATRIX.na.casual.hook);
    const unrelated = ranked.find((r) => r.hook === CREATIVE_MATRIX.mena.hardcore.hook);
    expect(sameGenreOther?.score).toBeGreaterThan(unrelated?.score ?? 0);
  });
});
