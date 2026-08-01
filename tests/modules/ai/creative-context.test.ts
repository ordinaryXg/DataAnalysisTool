import {
  CREATIVE_AI_TIMEOUT_MS,
  buildCreativePipelineUserPrompt,
  formatPositioningSection,
} from '../../../src/modules/ai/creative-context';

describe('creative AI context', () => {
  it('uses at least 6 minutes timeout for creative generation', () => {
    expect(CREATIVE_AI_TIMEOUT_MS).toBeGreaterThanOrEqual(180_000);
    expect(CREATIVE_AI_TIMEOUT_MS).toBeGreaterThan(180_000);
  });

  it('formats positioning with Chinese dimension labels', () => {
    const text = formatPositioningSection({
      market: '北美',
      audience: '大众',
      theme: '末日',
    });
    expect(text).toContain('市场：北美');
    expect(text).toContain('受众：大众');
    expect(text).toContain('题材：末日');
    expect(text).toContain('玩法：（未选）');
  });

  it('builds pipeline prompt with positioning + planning + storyboard', () => {
    const prompt = buildCreativePipelineUserPrompt(
      {
        conceptName: '测试概念',
        durationSec: 60,
        positioningSnapshot: { market: '北美', art_style: '写实' },
        hookDirection: '冲突开场',
        interactionDirection: '点击拼装',
        conversionDirection: '掉装反馈',
        ctaDirection: '下载',
        competitorRef: '竞品A',
        creativeBrief: '一句话 brief',
        storyboard: [
          {
            index: 1,
            timeRange: '0–3s',
            action: '无',
            description: '开场',
            note: '',
            phase: 'hook',
          },
        ],
      },
      '请综合定位与策划拆解资产',
    );
    expect(prompt).toContain('一、创意定位');
    expect(prompt).toContain('二、创意策划');
    expect(prompt).toContain('三、分镜脚本');
    expect(prompt).toContain('市场：北美');
    expect(prompt).toContain('钩子：冲突开场');
    expect(prompt).toContain('竞品A');
    expect(prompt).toContain('一句话 brief');
    expect(prompt).toContain('0–3s');
  });
});
