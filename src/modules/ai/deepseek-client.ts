import type { AiReasoningEffort } from '../../shared/ai';

export type DeepSeekChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type DeepSeekClientOptions = {
  apiKey: string;
  baseUrl: string;
  model: string;
  reasoningEffort: AiReasoningEffort;
  /** 毫秒 */
  timeoutMs?: number;
  /** 流式增量回调 */
  onStreamDelta?: (delta: {
    content?: string;
    reasoningContent?: string;
    model?: string;
  }) => void;
};

export type DeepSeekCompletionResult = {
  text: string;
  reasoningContent?: string;
  model: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
};

type DeepSeekApiResponse = {
  model?: string;
  choices?: Array<{
    message?: {
      content?: string | null;
      reasoning_content?: string | null;
    };
    delta?: {
      content?: string | null;
      reasoning_content?: string | null;
      role?: string;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  error?: { message?: string; type?: string };
};

function assertApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    throw new Error('未配置 DeepSeek API Key，请先在设置中填写');
  }
  return trimmed;
}

function completionsUrl(baseUrl: string): string {
  const base = baseUrl.replace(/\/+$/, '') || 'https://api.deepseek.com';
  return `${base}/chat/completions`;
}

/**
 * DeepSeek Chat Completions（OpenAI 兼容）。
 * 默认开启 thinking + reasoning_effort（产品默认 max）。
 */
export async function deepseekChatCompletion(
  messages: DeepSeekChatMessage[],
  options: DeepSeekClientOptions,
): Promise<DeepSeekCompletionResult> {
  const apiKey = assertApiKey(options.apiKey);
  const url = completionsUrl(options.baseUrl);
  const timeoutMs = options.timeoutMs ?? 180_000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: options.model,
        messages,
        stream: false,
        thinking: { type: 'enabled' },
        reasoning_effort: options.reasoningEffort,
      }),
      signal: controller.signal,
    });

    const rawText = await res.text();
    let data: DeepSeekApiResponse;
    try {
      data = JSON.parse(rawText) as DeepSeekApiResponse;
    } catch {
      throw new Error(
        `DeepSeek 返回非 JSON（HTTP ${res.status}）：${rawText.slice(0, 200)}`,
      );
    }

    if (!res.ok) {
      const msg = data.error?.message || rawText.slice(0, 300) || res.statusText;
      throw new Error(`DeepSeek API 错误（HTTP ${res.status}）：${msg}`);
    }

    const message = data.choices?.[0]?.message;
    const text = (message?.content ?? '').trim();
    const reasoningContent = (message?.reasoning_content ?? undefined)?.trim() || undefined;

    if (!text && !reasoningContent) {
      throw new Error('DeepSeek 返回空内容');
    }

    return {
      text: text || '（模型仅返回思考过程，无最终正文）',
      reasoningContent,
      model: data.model || options.model,
      usage: data.usage
        ? {
            promptTokens: data.usage.prompt_tokens,
            completionTokens: data.usage.completion_tokens,
            totalTokens: data.usage.total_tokens,
          }
        : undefined,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`DeepSeek 请求超时（>${Math.round(timeoutMs / 1000)}s）`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** 流式 Chat Completions：边收边回调，最终返回完整结果 */
export async function deepseekChatCompletionStream(
  messages: DeepSeekChatMessage[],
  options: DeepSeekClientOptions,
): Promise<DeepSeekCompletionResult> {
  const apiKey = assertApiKey(options.apiKey);
  const url = completionsUrl(options.baseUrl);
  const timeoutMs = options.timeoutMs ?? 180_000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        Accept: 'text/event-stream',
      },
      body: JSON.stringify({
        model: options.model,
        messages,
        stream: true,
        thinking: { type: 'enabled' },
        reasoning_effort: options.reasoningEffort,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const rawText = await res.text();
      let msg = rawText.slice(0, 300) || res.statusText;
      try {
        const data = JSON.parse(rawText) as DeepSeekApiResponse;
        msg = data.error?.message || msg;
      } catch {
        /* keep msg */
      }
      throw new Error(`DeepSeek API 错误（HTTP ${res.status}）：${msg}`);
    }

    if (!res.body) {
      throw new Error('DeepSeek 流式响应无 body');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let text = '';
    let reasoningContent = '';
    let model = options.model;

    const consumeDataLine = (payload: string) => {
      const trimmed = payload.trim();
      if (!trimmed || trimmed === '[DONE]') return;
      let chunk: DeepSeekApiResponse;
      try {
        chunk = JSON.parse(trimmed) as DeepSeekApiResponse;
      } catch {
        return;
      }
      if (chunk.model) model = chunk.model;
      const delta = chunk.choices?.[0]?.delta;
      if (!delta) return;
      const dReason = delta.reasoning_content ?? '';
      const dContent = delta.content ?? '';
      if (dReason) {
        reasoningContent += dReason;
        options.onStreamDelta?.({
          reasoningContent: dReason,
          model,
        });
      }
      if (dContent) {
        text += dContent;
        options.onStreamDelta?.({
          content: dContent,
          model,
        });
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split(/\r?\n/);
      buffer = parts.pop() ?? '';
      for (const line of parts) {
        if (line.startsWith('data:')) {
          consumeDataLine(line.slice(5));
        }
      }
    }
    if (buffer.startsWith('data:')) {
      consumeDataLine(buffer.slice(5));
    }

    const finalText = text.trim();
    const finalReasoning = reasoningContent.trim() || undefined;
    if (!finalText && !finalReasoning) {
      throw new Error('DeepSeek 返回空内容');
    }

    return {
      text: finalText || '（模型仅返回思考过程，无最终正文）',
      reasoningContent: finalReasoning,
      model,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`DeepSeek 请求超时（>${Math.round(timeoutMs / 1000)}s）`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
