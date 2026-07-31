import {
  type AiAnalyzeRequest,
  type AiAnalyzeResponse,
  type AiAnalyzeItemResult,
  type AiReasoningEffort,
} from '../../shared/ai';
import { buildUserPrompt } from './build-prompt';
import { deepseekChatCompletion } from './deepseek-client';
import { getSystemPrompt } from './prompts/roles';

/** 单次请求硬上限，防止误点「全体」卡死 */
export const AI_ANALYZE_HARD_MAX_ITEMS = 20;

export type AnalyzeWithDeepSeekConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
  reasoningEffort: AiReasoningEffort;
  /** 批量时每条之间的间隔，降低限流风险 */
  pauseMs?: number;
  /** 单条超时（毫秒） */
  timeoutMs?: number;
  onProgress?: (info: {
    current: number;
    total: number;
    creative?: string;
    phase: 'start' | 'done' | 'error';
    error?: string;
  }) => void;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 单轮分析：对每条素材各调用一次 Chat Completions（无多轮历史） */
export async function analyzeMaterialsWithDeepSeek(
  request: AiAnalyzeRequest,
  config: AnalyzeWithDeepSeekConfig,
): Promise<AiAnalyzeResponse> {
  if (!config.apiKey?.trim()) {
    throw new Error('未配置 DeepSeek API Key，请先在「设置 → AI 接口」中填写并保存');
  }
  if (!request.results?.length) {
    throw new Error('没有可分析的素材');
  }

  const slice = request.results.slice(0, AI_ANALYZE_HARD_MAX_ITEMS);
  const truncated = request.results.length > slice.length;

  const system = getSystemPrompt(request.role);
  const items: AiAnalyzeItemResult[] = [];
  const pauseMs = config.pauseMs ?? 300;
  const timeoutMs =
    config.timeoutMs ??
    (config.reasoningEffort === 'max' ? 300_000 : 120_000);
  let lastModel = config.model;

  for (let i = 0; i < slice.length; i += 1) {
    const result = slice[i];
    const user = buildUserPrompt(result, {
      templateName: request.templateName,
      batchIndex: i,
      batchTotal: slice.length,
    });

    const baseMeta = {
      index: i,
      creative: result.row.creative,
      project: result.row.project,
      channel: result.row.channel,
      platform: result.row.platform,
    };

    config.onProgress?.({
      current: i + 1,
      total: slice.length,
      creative: result.row.creative,
      phase: 'start',
    });

    try {
      const completion = await deepseekChatCompletion(
        [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        {
          apiKey: config.apiKey,
          baseUrl: config.baseUrl,
          model: config.model,
          reasoningEffort: config.reasoningEffort,
          timeoutMs,
        },
      );
      lastModel = completion.model;
      items.push({
        ...baseMeta,
        text: completion.text,
        reasoningContent: completion.reasoningContent,
      });
      config.onProgress?.({
        current: i + 1,
        total: slice.length,
        creative: result.row.creative,
        phase: 'done',
      });
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      items.push({
        ...baseMeta,
        text: '',
        error,
      });
      config.onProgress?.({
        current: i + 1,
        total: slice.length,
        creative: result.row.creative,
        phase: 'error',
        error,
      });
    }

    if (i < slice.length - 1 && pauseMs > 0) {
      await sleep(pauseMs);
    }
  }

  if (truncated) {
    items.push({
      index: items.length,
      creative: '（未分析）',
      text: '',
      error: `本次仅分析前 ${AI_ANALYZE_HARD_MAX_ITEMS} 条（共 ${request.results.length} 条）。请筛选后分批，或对单条点「AI」。`,
    });
  }

  return {
    role: request.role,
    model: lastModel,
    items,
  };
}
