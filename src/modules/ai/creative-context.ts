import {
  BASIC_CONFIG_DIMENSION_ORDER,
  TAG_DIMENSION_LABELS,
} from '../tag-pool';
import type { StoryboardBeat } from '../creative';

/** 创意生成类 AI 默认超时：6 分钟（思考轮次较长） */
export const CREATIVE_AI_TIMEOUT_MS = 360_000;

export type CreativePipelineContext = {
  conceptName: string;
  durationSec?: number;
  positioningSnapshot: Record<string, string>;
  hookDirection: string;
  interactionDirection: string;
  conversionDirection: string;
  ctaDirection: string;
  competitorRef: string;
  creativeBrief: string;
  storyboard?: StoryboardBeat[];
};

/** 创意定位 · 基本配置（中文维度名） */
export function formatPositioningSection(
  snapshot: Record<string, string> | undefined,
): string {
  const snap = snapshot ?? {};
  const lines = BASIC_CONFIG_DIMENSION_ORDER.map((dim) => {
    const v = typeof snap[dim] === 'string' ? snap[dim].trim() : '';
    return `- ${TAG_DIMENSION_LABELS[dim]}：${v || '（未选）'}`;
  });
  for (const [k, v] of Object.entries(snap)) {
    if ((BASIC_CONFIG_DIMENSION_ORDER as readonly string[]).includes(k)) continue;
    if (typeof v !== 'string' || !v.trim()) continue;
    const label = (TAG_DIMENSION_LABELS as Record<string, string>)[k] ?? k;
    lines.push(`- ${label}：${v.trim()}`);
  }
  return lines.join('\n') || '- （无）';
}

/** 创意策划：漏斗 + 竞品 + Brief */
export function formatPlanningSection(ctx: {
  hookDirection: string;
  interactionDirection: string;
  conversionDirection: string;
  ctaDirection: string;
  competitorRef: string;
  creativeBrief: string;
}): string {
  return `### 漏斗方向（钩子 / 交互 / 转化 / 号召）
- 钩子：${ctx.hookDirection?.trim() || '（未选）'}
- 交互：${ctx.interactionDirection?.trim() || '（未选）'}
- 转化：${ctx.conversionDirection?.trim() || '（未选）'}
- 号召：${ctx.ctaDirection?.trim() || '（未选）'}

### 参考竞品
${ctx.competitorRef?.trim() || '（无）'}

### 创意 Brief
${ctx.creativeBrief?.trim() || '（无）'}`;
}

/** 组装分镜 / 资产等生成类 user prompt 的共用前缀 */
export function buildCreativePipelineUserPrompt(
  ctx: CreativePipelineContext,
  taskInstruction: string,
  extras?: string,
): string {
  const storyboardBlock =
    ctx.storyboard?.length ?
      `\n## 三、分镜脚本\n${JSON.stringify(ctx.storyboard, null, 2)}\n`
    : '';

  return `${taskInstruction}

## 概念名
${ctx.conceptName?.trim() || '（未命名）'}
${ctx.durationSec ? `\n## 时长\n${ctx.durationSec}s\n` : ''}
## 一、创意定位 · 基本配置
${formatPositioningSection(ctx.positioningSnapshot)}

## 二、创意策划
${formatPlanningSection(ctx)}
${storyboardBlock}${extras ?? ''}`.trim();
}
