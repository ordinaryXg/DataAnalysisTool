import { parseAssetBreakdownAiText } from '../../../src/modules/ai/asset-breakdown';
import { getSystemPrompt } from '../../../src/modules/ai/prompts/roles';

describe('ai asset breakdown', () => {
  it('loads asset breakdown system prompt', () => {
    const p = getSystemPrompt('asset_breakdown', 'single');
    expect(p).toContain('资产拆解');
    expect(p).toContain('scenes');
    expect(p).toContain('characters');
  });

  it('parses fenced JSON asset skeleton', () => {
    const text = `\`\`\`json
{
  "scenes": [{ "name": "主场景", "refImage": "（待补参考图）", "note": "钩子" }],
  "characters": [{
    "name": "主角",
    "refImage": "（待补）",
    "polyCount": "10k",
    "animation": "待机",
    "totalSize": "≤3MB",
    "note": ""
  }],
  "ui": [{ "name": "CTA按钮", "format": "png", "resolution": "@2x", "note": "" }],
  "vfx": [{ "name": "闪光", "format": "粒子", "resolution": "", "note": "" }],
  "audio": [{ "name": "BGM", "type": "BGM", "duration": "8s", "note": "" }]
}
\`\`\``;
    const sk = parseAssetBreakdownAiText(text);
    expect(sk.scenes).toHaveLength(1);
    expect(sk.characters[0].name).toBe('主角');
    expect(sk.ui[0].format).toBe('png');
    expect(sk.audio[0].type).toBe('BGM');
  });

  it('rejects empty object', () => {
    expect(() =>
      parseAssetBreakdownAiText(
        '{"scenes":[],"characters":[],"ui":[],"vfx":[],"audio":[]}',
      ),
    ).toThrow(/空/);
  });
});
