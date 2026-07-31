import {
  creativeScriptToMarkdown,
  generateCreativeScripts,
} from '../../../src/modules/creative/generator';
import { CREATIVE_MATRIX } from '../../../src/modules/creative/matrix';

describe('generateCreativeScripts', () => {
  it('generates 3 scripts by default with 60s storyboard and matrix hook', () => {
    const docs = generateCreativeScripts({
      genre: 'casual',
      market: 'sea',
      audience: 'mass',
    });
    expect(docs).toHaveLength(3);
    expect(docs[0].durationSec).toBe(60);
    expect(docs[0].hookDirection).toBe(CREATIVE_MATRIX.sea.casual.hook);
    expect(docs[0].storyboard).toHaveLength(8);
    expect(docs[0].storyboard[0].timeRange).toBe('0–3s');
    expect(docs[0].storyboard[7].timeRange).toBe('55–60s');
    expect(docs[0].trackingEvents).toHaveLength(9);
  });

  it('respects count clamp 3–5 and batchSeed changes hooks', () => {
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
    expect(a).toHaveLength(5);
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
});

describe('creativeScriptToMarkdown', () => {
  it('includes stages ①–⑥ and 60s storyboard headers', () => {
    const [doc] = generateCreativeScripts({
      genre: 'hardcore',
      market: 'mena',
      audience: 'competitor_return',
      count: 3,
    });
    const md = creativeScriptToMarkdown(doc);
    expect(md).toContain('## ① 创意策划');
    expect(md).toContain('## ② 资产拆解');
    expect(md).toContain('## ⑥ 素材迭代');
    expect(md).toContain('概念脚本 / 分镜草图（60s）');
    expect(md).toContain(doc.hookDirection);
    expect(md).toContain('CHALLENGE_PASS_25');
  });
});
