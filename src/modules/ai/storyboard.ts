import type {
  AiAnalyzeStreamEvent,
  AiReasoningEffort,
  AiRolePromptOverrides,
} from '../../shared/ai';
import type { CreativeScriptDoc, StoryPhase, StoryboardBeat } from '../creative';
import {
  CREATIVE_AI_TIMEOUT_MS,
  buildCreativePipelineUserPrompt,
} from './creative-context';
import { deepseekChatCompletionStream } from './deepseek-client';
import { getSystemPrompt } from './prompts/roles';

export type AiStoryboardContext = {
  conceptName: string;
  durationSec: number;
  hookDirection: string;
  interactionDirection: string;
  conversionDirection: string;
  ctaDirection: string;
  positioningSnapshot: Record<string, string>;
  competitorRef: string;
  creativeBrief: string;
  /** 可选：现有分镜，供改写参考 */
  existingStoryboard?: StoryboardBeat[];
};

export type AiStoryboardResult = {
  storyboard: StoryboardBeat[];
  model: string;
  rawText: string;
};

export type GenerateStoryboardConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
  reasoningEffort: AiReasoningEffort;
  promptOverrides?: AiRolePromptOverrides | null;
  timeoutMs?: number;
  onStream?: (event: AiAnalyzeStreamEvent) => void;
};

const PHASES: StoryPhase[] = ['hook', 'interact', 'feedback', 'cta'];

function buildUserPrompt(ctx: AiStoryboardContext): string {
  const existing =
    ctx.existingStoryboard?.length ?
      `\n## 三、当前分镜（可参考改写，输出须仍为完整新数组）\n${JSON.stringify(
        ctx.existingStoryboard,
        null,
        2,
      )}\n`
    : '';

  return buildCreativePipelineUserPrompt(
    {
      conceptName: ctx.conceptName,
      durationSec: ctx.durationSec || 60,
      positioningSnapshot: ctx.positioningSnapshot,
      hookDirection: ctx.hookDirection,
      interactionDirection: ctx.interactionDirection,
      conversionDirection: ctx.conversionDirection,
      ctaDirection: ctx.ctaDirection,
      competitorRef: ctx.competitorRef,
      creativeBrief: ctx.creativeBrief,
    },
    `请综合以下「创意定位」与「创意策划」全部信息，编写完整的 ${ctx.durationSec || 60}s 分镜脚本，并只输出 JSON 数组。
分镜必须落实定位中的题材/美术/玩法/受众，以及策划中的钩子·交互·转化·号召与 Brief，不要只根据某一两项标签空写。`,
    existing,
  );
}

function extractJsonArray(text: string): unknown {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fence?.[1] ?? trimmed).trim();
  const start = candidate.indexOf('[');
  const end = candidate.lastIndexOf(']');
  if (start < 0 || end <= start) {
    throw new Error('AI 未返回分镜 JSON 数组，请重试或检查角色 Prompt');
  }
  return JSON.parse(candidate.slice(start, end + 1)) as unknown;
}

function asPhase(v: unknown): StoryPhase {
  if (typeof v === 'string' && (PHASES as string[]).includes(v)) {
    return v as StoryPhase;
  }
  return 'interact';
}

/** 将模型输出规范为 StoryboardBeat[] */
export function parseStoryboardAiText(text: string): StoryboardBeat[] {
  let parsed: unknown;
  try {
    parsed = extractJsonArray(text);
  } catch (e) {
    if (e instanceof SyntaxError) {
      throw new Error('AI 返回的分镜 JSON 无法解析，请重试');
    }
    throw e;
  }
  if (!Array.isArray(parsed) || !parsed.length) {
    throw new Error('AI 分镜结果为空');
  }
  const beats: StoryboardBeat[] = parsed.map((item, i) => {
    const row = (item && typeof item === 'object' ? item : {}) as Record<
      string,
      unknown
    >;
    return {
      index: typeof row.index === 'number' && row.index > 0 ? row.index : i + 1,
      timeRange: String(row.timeRange ?? '').trim() || `${i * 5}–${(i + 1) * 5}s`,
      action: String(row.action ?? '').trim() || '无',
      description: String(row.description ?? '').trim() || '（待补充描述）',
      note: String(row.note ?? '').trim(),
      phase: asPhase(row.phase),
    };
  });
  return beats.map((b, i) => ({ ...b, index: i + 1 }));
}

export function buildStoryboardContextFromDoc(
  doc: CreativeScriptDoc,
): AiStoryboardContext {
  return {
    conceptName: doc.conceptName,
    durationSec: doc.durationSec || 60,
    hookDirection: doc.hookDirection,
    interactionDirection: doc.interactionDirection,
    conversionDirection: doc.conversionDirection,
    ctaDirection: doc.ctaDirection,
    positioningSnapshot: doc.positioningSnapshot ?? {},
    competitorRef: doc.brief?.competitorRef ?? '',
    creativeBrief: doc.brief?.creativeBrief ?? '',
    existingStoryboard: doc.storyboard,
  };
}

export async function generateStoryboardWithDeepSeek(
  ctx: AiStoryboardContext,
  config: GenerateStoryboardConfig,
): Promise<AiStoryboardResult> {
  if (!config.apiKey?.trim()) {
    throw new Error('未配置 DeepSeek API Key，请先在「设置 → AI 接口」中填写并保存');
  }
  const system = getSystemPrompt('storyboard_writer', 'single', config.promptOverrides);
  const user = buildUserPrompt(ctx);
  config.onStream?.({ phase: 'reasoning' });
  const result = await deepseekChatCompletionStream(
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    {
      apiKey: config.apiKey,
      baseUrl: config.baseUrl,
      model: config.model,
      reasoningEffort: config.reasoningEffort,
      timeoutMs: config.timeoutMs ?? CREATIVE_AI_TIMEOUT_MS,
      onStreamDelta: (delta) => {
        if (delta.reasoningContent) {
          config.onStream?.({
            deltaReasoning: delta.reasoningContent,
            phase: 'reasoning',
            model: delta.model,
          });
        }
        if (delta.content) {
          config.onStream?.({
            deltaText: delta.content,
            phase: 'content',
            model: delta.model,
          });
        }
      },
    },
  );
  config.onStream?.({ phase: 'done', model: result.model });
  const storyboard = parseStoryboardAiText(result.text);
  return {
    storyboard,
    model: result.model,
    rawText: result.text,
  };
}
