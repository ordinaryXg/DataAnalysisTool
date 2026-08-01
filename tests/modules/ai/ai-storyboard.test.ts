import { parseStoryboardAiText } from '../../../src/modules/ai/storyboard';
import { getSystemPrompt } from '../../../src/modules/ai/prompts/roles';

describe('ai storyboard writer', () => {
  it('loads storyboard system prompt', () => {
    const p = getSystemPrompt('storyboard_writer', 'single');
    expect(p).toContain('分镜');
    expect(p).toContain('JSON');
    expect(p).toContain('phase');
  });

  it('parses fenced JSON storyboard', () => {
    const text = `\`\`\`json
[
  {
    "index": 1,
    "timeRange": "0–3s",
    "action": "无",
    "description": "开场冲突",
    "note": "AD_IMPRESSION",
    "phase": "hook"
  },
  {
    "index": 2,
    "timeRange": "3–8s",
    "action": "点击",
    "description": "引导首次点击",
    "note": "",
    "phase": "interact"
  }
]
\`\`\``;
    const beats = parseStoryboardAiText(text);
    expect(beats).toHaveLength(2);
    expect(beats[0].phase).toBe('hook');
    expect(beats[1].action).toBe('点击');
    expect(beats[1].index).toBe(2);
  });

  it('rejects empty arrays', () => {
    expect(() => parseStoryboardAiText('[]')).toThrow(/空/);
  });
});
