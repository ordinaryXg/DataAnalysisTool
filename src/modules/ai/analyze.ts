import {
  type AiAnalyzeRequest,
  type AiAnalyzeResponse,
  type AiAnalyzeItemResult,
  type AiReasoningEffort,
} from '../../shared/ai';
import { buildUserPrompt } from './build-prompt';
import { deepseekChatCompletion } from './deepseek-client';
import { getSystemPrompt } from './prompts/roles';

export type AnalyzeWithDeepSeekConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
  reasoningEffort: AiReasoningEffort;
  /** 批量时每条之间的间隔，降低限流风险 */
  pauseMs?: number;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 单轮分析：对每条素材各调用一次 Chat Completions（无多轮历史） */
export async function analyzeMaterialsWithDeepSeek(
  request: AiAnalyzeRequest,
  config: AnalyzeWithDeepSeekConfig,
): Promise<AiAnalyzeResponse> {
  if (!request.results?.length) {
    throw new Error('没有可分析的素材');
  }

  const system = getSystemPrompt(request.role);
  const items: AiAnalyzeItemResult[] = [];
  const pauseMs = config.pauseMs ?? 300;
  let lastModel = config.model;

  for (let i = 0; i < request.results.length; i += 1) {
    const result = request.results[i];
    const user = buildUserPrompt(result, {
      templateName: request.templateName,
      batchIndex: i,
      batchTotal: request.results.length,
    });

    const baseMeta = {
      index: i,
      creative: result.row.creative,
      project: result.row.project,
      channel: result.row.channel,
      platform: result.row.platform,
    };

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
        },
      );
      lastModel = completion.model;
      items.push({
        ...baseMeta,
        text: completion.text,
        reasoningContent: completion.reasoningContent,
      });
    } catch (err) {
      items.push({
        ...baseMeta,
        text: '',
        error: err instanceof Error ? err.message : String(err),
      });
    }

    if (i < request.results.length - 1 && pauseMs > 0) {
      await sleep(pauseMs);
    }
  }

  return {
    role: request.role,
    model: lastModel,
    items,
  };
}
