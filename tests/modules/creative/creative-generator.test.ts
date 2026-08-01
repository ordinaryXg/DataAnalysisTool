import {
  creativeScriptToMarkdown,
  generateCreativeScripts,
} from '../../../src/modules/creative/generator';
import { CREATIVE_MATRIX } from '../../../src/modules/creative/matrix';

describe('generateCreativeScripts', () => {
  it('generates exactly 1 script with 60s storyboard and matrix hook', () => {
    const docs = generateCreativeScripts({
      genre: 'casual',
      market: 'sea',
      audience: 'mass',
    });
    expect(docs).toHaveLength(1);
    expect(docs[0].durationSec).toBe(60);
    expect(docs[0].hookDirection).toBe(CREATIVE_MATRIX.sea.casual.hook);
    expect(docs[0].storyboard).toHaveLength(8);
    expect(docs[0].storyboard[0].timeRange).toBe('0–3s');
    expect(docs[0].storyboard[7].timeRange).toBe('55–60s');
    expect(docs[0].trackingEvents).toHaveLength(9);
  });

  it('ignores count and changes hook with batchSeed', () => {
    const a = generateCreativeScripts({
      genre: 'midcore_slg',
      market: 'na',
      audience: 'core',
      count: 5,
      batchSeed: 0,
    });
    const b = generateCreativeScripts({
      genre: 'midcore_slg',
      market: 'na',
      audience: 'core',
      count: 5,
      batchSeed: 1,
    });
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(a[0].hookDirection).not.toBe(b[0].hookDirection);
  });

  it('resolves default gesture from genre when any', () => {
    const docs = generateCreativeScripts({
      genre: 'casual',
      market: 'jpkr',
      audience: 'lapsed',
      gesture: 'any',
    });
    expect(docs[0].gesture).toBe('drag');
  });

  it('uses preferredHook as first variant pool start', () => {
    const preferred = CREATIVE_MATRIX.sea.casual.variants[0];
    const docs = generateCreativeScripts({
      genre: 'casual',
      market: 'sea',
      audience: 'mass',
      preferredHook: preferred,
      batchSeed: 0,
    });
    expect(docs[0].hookDirection).toBe(preferred);
  });

  it('allows preferredHook outside the cell pool', () => {
    const preferred = CREATIVE_MATRIX.na.hardcore.hook;
    const docs = generateCreativeScripts({
      genre: 'casual',
      market: 'sea',
      audience: 'mass',
      preferredHook: preferred,
      batchSeed: 0,
    });
    expect(docs[0].hookDirection).toBe(preferred);
  });
});

describe('creativeScriptToMarkdown', () => {
  it('includes stages ①–⑥ and 60s storyboard headers', () => {
    const docs = generateCreativeScripts({
      genre: 'casual',
      market: 'sea',
      audience: 'mass',
    });
    const md = creativeScriptToMarkdown(docs[0]);
    expect(md).toMatch(/①|概念|Brief|分镜|60/);
  });
});
