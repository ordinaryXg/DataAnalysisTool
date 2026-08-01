import type {
  AiAnalyzeStreamEvent,
  AiReasoningEffort,
  AiRolePromptOverrides,
} from '../../shared/ai';
import type {
  AssetSkeleton,
  AudioAssetRow,
  CharAssetRow,
  CreativeScriptDoc,
  SceneAssetRow,
  SpecAssetRow,
  StoryboardBeat,
} from '../creative';
import {
  emptyAudioAssetRow,
  emptyCharAssetRow,
  emptySceneAssetRow,
  emptySpecAssetRow,
} from '../creative';
import {
  CREATIVE_AI_TIMEOUT_MS,
  buildCreativePipelineUserPrompt,
} from './creative-context';
import { deepseekChatCompletionStream } from './deepseek-client';
import { getSystemPrompt } from './prompts/roles';

export type AiAssetBreakdownContext = {
  conceptName: string;
  durationSec: number;
  hookDirection: string;
  interactionDirection: string;
  conversionDirection: string;
  ctaDirection: string;
  positioningSnapshot: Record<string, string>;
  competitorRef: string;
  creativeBrief: string;
  storyboard: StoryboardBeat[];
  /** 可选：现有资产清单，供改写参考 */
  existingAssets?: AssetSkeleton;
};

export type AiAssetBreakdownResult = {
  assetSkeleton: AssetSkeleton;
  model: string;
  rawText: string;
};

export type GenerateAssetBreakdownConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
  reasoningEffort: AiReasoningEffort;
  promptOverrides?: AiRolePromptOverrides | null;
  timeoutMs?: number;
  onStream?: (event: AiAnalyzeStreamEvent) => void;
};

function buildUserPrompt(ctx: AiAssetBreakdownContext): string {
  const existing =
    ctx.existingAssets ?
      `\n## 四、当前资产清单（可参考改写，输出须仍为完整新对象）\n${JSON.stringify(
        ctx.existingAssets,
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
      storyboard: ctx.storyboard,
    },
    `请综合以下「创意定位」「创意策划」「分镜脚本」全部信息，输出完整资产拆解 JSON 对象（scenes/characters/ui/vfx/audio）。
资产必须同时服务：定位中的题材/美术/玩法/受众、策划中的钩子·交互·转化·号召，以及分镜中的具体镜头与引导动作。不要只看分镜而忽略定位与策划。`,
    existing,
  );
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fence?.[1] ?? trimmed).trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new Error('AI 未返回资产拆解 JSON 对象，请重试或检查角色 Prompt');
  }
  return JSON.parse(candidate.slice(start, end + 1)) as unknown;
}

function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v.trim() : fallback;
}

function parseScenes(list: unknown): SceneAssetRow[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((item, i) => {
      const row = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const name = asString(row.name) || `场景 ${i + 1}`;
      const base = emptySceneAssetRow(name, asString(row.note));
      return {
        ...base,
        refImage: asString(row.refImage) || base.refImage,
      };
    })
    .filter((r) => r.name);
}

function parseCharacters(list: unknown): CharAssetRow[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((item, i) => {
      const row = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const name = asString(row.name) || `角色 ${i + 1}`;
      const base = emptyCharAssetRow(name);
      return {
        ...base,
        refImage: asString(row.refImage) || base.refImage,
        polyCount: asString(row.polyCount),
        animation: asString(row.animation),
        totalSize: asString(row.totalSize),
        note: asString(row.note),
      };
    })
    .filter((r) => r.name);
}

function parseSpecs(list: unknown, fallbackName: string): SpecAssetRow[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((item, i) => {
      const row = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const name = asString(row.name) || `${fallbackName} ${i + 1}`;
      const base = emptySpecAssetRow(name, asString(row.format) || '（待定）');
      return {
        ...base,
        format: asString(row.format) || base.format,
        resolution: asString(row.resolution),
        note: asString(row.note),
      };
    })
    .filter((r) => r.name);
}

function parseAudio(list: unknown): AudioAssetRow[] {
  if (!Array.isArray(list)) return [];
  return list
    .map((item, i) => {
      const row = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const name = asString(row.name) || `音频 ${i + 1}`;
      const base = emptyAudioAssetRow(
        name,
        asString(row.type),
        asString(row.duration),
      );
      return {
        ...base,
        note: asString(row.note),
      };
    })
    .filter((r) => r.name);
}

/** 将模型输出规范为 AssetSkeleton */
export function parseAssetBreakdownAiText(text: string): AssetSkeleton {
  let parsed: unknown;
  try {
    parsed = extractJsonObject(text);
  } catch (e) {
    if (e instanceof SyntaxError) {
      throw new Error('AI 返回的资产拆解 JSON 无法解析，请重试');
    }
    throw e;
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI 资产拆解结果无效');
  }
  const obj = parsed as Record<string, unknown>;
  const skeleton: AssetSkeleton = {
    scenes: parseScenes(obj.scenes),
    characters: parseCharacters(obj.characters),
    ui: parseSpecs(obj.ui, 'UI'),
    vfx: parseSpecs(obj.vfx, '特效'),
    audio: parseAudio(obj.audio),
  };
  const total =
    skeleton.scenes.length +
    skeleton.characters.length +
    skeleton.ui.length +
    skeleton.vfx.length +
    skeleton.audio.length;
  if (!total) {
    throw new Error('AI 资产拆解结果为空');
  }
  return skeleton;
}

export function buildAssetBreakdownContextFromDoc(
  doc: CreativeScriptDoc,
): AiAssetBreakdownContext {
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
    storyboard: doc.storyboard ?? [],
    existingAssets: doc.assetSkeleton,
  };
}

export async function generateAssetBreakdownWithDeepSeek(
  ctx: AiAssetBreakdownContext,
  config: GenerateAssetBreakdownConfig,
): Promise<AiAssetBreakdownResult> {
  if (!config.apiKey?.trim()) {
    throw new Error('未配置 DeepSeek API Key，请先在「设置 → AI 接口」中填写并保存');
  }
  const system = getSystemPrompt('asset_breakdown', 'single', config.promptOverrides);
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
  const assetSkeleton = parseAssetBreakdownAiText(result.text);
  return {
    assetSkeleton,
    model: result.model,
    rawText: result.text,
  };
}
