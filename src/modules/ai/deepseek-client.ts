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
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  error?: { message?: string; type?: string };
};

/**
 * DeepSeek Chat Completions（OpenAI 兼容）。
 * 默认开启 thinking + reasoning_effort（产品默认 max）。
 */
export async function deepseekChatCompletion(
  messages: DeepSeekChatMessage[],
  options: DeepSeekClientOptions,
): Promise<DeepSeekCompletionResult> {
  const apiKey = options.apiKey.trim();
  if (!apiKey) {
    throw new Error('未配置 DeepSeek API Key，请先在设置中填写');
  }

  const base = options.baseUrl.replace(/\/+$/, '') || 'https://api.deepseek.com';
  const url = `${base}/chat/completions`;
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
