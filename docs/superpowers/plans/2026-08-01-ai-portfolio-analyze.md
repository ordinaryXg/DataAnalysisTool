# AI Portfolio（整表）Analyze Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 「全体 AI 分析」改为一次 API 的整表组合诊断（整体结论 + 代表性素材）；行内「AI」仍为单素材深挖。

**Architecture:** `AiAnalyzeRequest.mode` 区分 `single` / `portfolio`。portfolio 路径：本地聚合全量分布 + 压缩/抽样明细 → 一次 `deepseekChatCompletion` → `items` 仅 1 条整篇报告。UI 去掉逐条确认与进度。

**Tech Stack:** TypeScript、Jest、Electron IPC、现有 DeepSeek client、antd Modal。

## Global Constraints

- 响应语言与产品 UI：中文
- portfolio：**恰好 1 次** Chat Completions
- 聚合统计基于**全量** `results`；明细超 `PORTFOLIO_DETAIL_MAX = 80` 时抽样并标注
- 行内 AI：`mode: 'single'`（或默认），行为保持单条深挖
- 不引入流式输出、多轮对话、云端会话
- 遵循现有目录：`src/modules/ai/*`、`src/shared/ai.ts`、`tests/modules/ai/*`

## File Map

| File | Responsibility |
|------|----------------|
| `src/shared/ai.ts` | `mode` 类型 |
| `src/modules/ai/build-prompt.ts` | `buildPortfolioUserPrompt` + 抽样/聚合 |
| `src/modules/ai/prompts/ua-placement.ts` | 增加 portfolio 输出约定（或独立常量） |
| `src/modules/ai/prompts/creative-planner.ts` | 同上 |
| `src/modules/ai/prompts/roles.ts` | `getSystemPrompt(role, mode?)` |
| `src/modules/ai/analyze.ts` | portfolio 分支；导出 `PORTFOLIO_DETAIL_MAX` |
| `src/modules/ai/index.ts` | 导出新符号 |
| `src/renderer/pages/WorkbenchPage.tsx` | 全体传 `mode: 'portfolio'`；简化确认 |
| `src/renderer/components/AiAnalysisModal.tsx` | 整表进度文案；单篇展示 |
| `tests/modules/ai/ai-prompt.test.ts` | portfolio prompt 测试 |
| `tests/modules/ai/ai-analyze-guards.test.ts` / 新文件 | portfolio 只调一次 mock |

---

### Task 1: Request mode + portfolio user prompt

**Files:**
- Modify: `src/shared/ai.ts`
- Modify: `src/modules/ai/build-prompt.ts`
- Modify: `src/modules/ai/index.ts`
- Test: `tests/modules/ai/ai-prompt.test.ts`

**Interfaces:**
- Produces:
  - `AiAnalyzeMode = 'single' | 'portfolio'`
  - `AiAnalyzeRequest.mode?: AiAnalyzeMode`（默认按 `single` 处理）
  - `PORTFOLIO_DETAIL_MAX = 80`（可放 `build-prompt.ts` 或 `analyze.ts`，测试从同一处 import）
  - `buildPortfolioUserPrompt(results: DiagnosisResult[], options?: { templateName?: string }): string`

- [ ] **Step 1: Write failing tests**

在 `tests/modules/ai/ai-prompt.test.ts` 追加：

```ts
import {
  buildPortfolioUserPrompt,
  PORTFOLIO_DETAIL_MAX,
} from '../../../src/modules/ai/build-prompt';

it('portfolio prompt includes distribution and all creatives when small', () => {
  const a = { ...sampleResult, action: 'scale' as const, actionLabel: '加投', row: { ...sampleResult.row, creative: 'A', spend: 100 } };
  const b = { ...sampleResult, action: 'stop' as const, actionLabel: '停投', row: { ...sampleResult.row, creative: 'B', spend: 50 } };
  const text = buildPortfolioUserPrompt([a, b], { templateName: 'SLG' });
  expect(text).toContain('整表组合分析');
  expect(text).toContain('全量行数：2');
  expect(text).toContain('加投');
  expect(text).toContain('停投');
  expect(text).toContain('A');
  expect(text).toContain('B');
  expect(text).toContain('SLG');
  expect(text).not.toContain('已抽样');
});

it('portfolio prompt samples detail but keeps full count in stats', () => {
  const many = Array.from({ length: PORTFOLIO_DETAIL_MAX + 5 }, (_, i) => ({
    ...sampleResult,
    action: (i % 2 === 0 ? 'watch' : 'stop') as DiagnosisResult['action'],
    actionLabel: i % 2 === 0 ? '观察' : '停投',
    row: { ...sampleResult.row, creative: `c-${i}`, spend: 1000 - i },
  }));
  const text = buildPortfolioUserPrompt(many);
  expect(text).toContain(`全量行数：${many.length}`);
  expect(text).toMatch(/已抽样/);
  expect(text).toContain('c-0'); // 高花费优先
});
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
npm test --prefix "E:\DataAnalysisTool" -- tests/modules/ai/ai-prompt.test.ts
```

Expected: `buildPortfolioUserPrompt` / `PORTFOLIO_DETAIL_MAX` 未定义。

- [ ] **Step 3: Implement**

`src/shared/ai.ts` — 在 `AiAnalyzeRequest` 增加：

```ts
export type AiAnalyzeMode = 'single' | 'portfolio';

export type AiAnalyzeRequest = {
  results: DiagnosisResult[];
  role: AiRoleId;
  templateName?: string;
  /** 默认 single；全体分析传 portfolio */
  mode?: AiAnalyzeMode;
};
```

`src/modules/ai/build-prompt.ts` — 增加：

```ts
export const PORTFOLIO_DETAIL_MAX = 80;

function countBy<T extends string>(items: T[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const x of items) out[x] = (out[x] ?? 0) + 1;
  return out;
}

function formatDist(counts: Record<string, number>, total: number): string {
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `- ${k}：${n}（${((n / total) * 100).toFixed(1)}%）`)
    .join('\n');
}

function compactRow(result: DiagnosisResult): string {
  const { row } = result;
  const reason = (result.reason || '').slice(0, 40);
  return [
    row.creative ?? '—',
    row.project ?? '—',
    row.channel ?? '—',
    row.platform ?? '—',
    result.actionLabel,
    `${result.confidence}`,
    row.spend != null ? String(row.spend) : '—',
    row.cpi != null ? String(row.cpi) : '—',
    row.d1_cpa != null ? String(row.d1_cpa) : '—',
    row.roi_d7 != null ? String(row.roi_d7) : '—',
    result.funnelInsightLabel,
    reason || '—',
  ].join(' | ');
}

/** 花费降序 + 每类 action 保底代表 */
export function selectPortfolioDetailRows(
  results: DiagnosisResult[],
  max = PORTFOLIO_DETAIL_MAX,
): DiagnosisResult[] {
  if (results.length <= max) return results;
  const bySpend = [...results].sort(
    (a, b) => (b.row.spend ?? 0) - (a.row.spend ?? 0),
  );
  const selected = new Set<DiagnosisResult>();
  const perAction = new Map<string, number>();
  const minPerAction = 2;
  for (const r of bySpend) {
    const n = perAction.get(r.action) ?? 0;
    if (n < minPerAction) {
      selected.add(r);
      perAction.set(r.action, n + 1);
    }
  }
  for (const r of bySpend) {
    if (selected.size >= max) break;
    selected.add(r);
  }
  return bySpend.filter((r) => selected.has(r)).slice(0, max);
}

export function buildPortfolioUserPrompt(
  results: DiagnosisResult[],
  options?: { templateName?: string },
): string {
  const total = results.length;
  const detail = selectPortfolioDetailRows(results);
  const sampled = detail.length < total;
  const actionDist = countBy(results.map((r) => r.actionLabel));
  const confDist = countBy(results.map((r) => r.confidenceLevel));
  const funnelDist = countBy(results.map((r) => r.funnelInsightLabel));
  const spends = results.map((r) => r.row.spend).filter((v): v is number => v != null && !Number.isNaN(v));
  const totalSpend = spends.reduce((s, v) => s + v, 0);

  return [
    '## 任务：整表组合分析',
    options?.templateName ? `策略模板：${options.templateName}` : null,
    `全量行数：${total}`,
    sampled
      ? `明细已抽样 ${detail.length}/${total} 行；下方分布统计基于全量 ${total} 行。`
      : '明细未抽样（全量）。',
    '',
    '## 动作分布（全量）',
    formatDist(actionDist, total),
    '',
    '## 置信度分布（全量）',
    formatDist(confDist, total),
    '',
    '## 漏斗洞察分布（全量）',
    formatDist(funnelDist, total),
    '',
    '## 花费（全量有值行）',
    spends.length
      ? `- 总花费：${totalSpend.toFixed(2)}；有花费行数：${spends.length}；均值：${(totalSpend / spends.length).toFixed(2)}`
      : '- （无花费数据）',
    '',
    '## 压缩明细',
    '列：素材 | 项目 | 渠道 | 平台 | 动作 | 置信度 | 花费 | CPI | D1CPA | ROI_D7 | 漏斗 | 理由摘要',
    ...detail.map(compactRow),
    '',
    '请基于全量分布与明细，输出组合级诊断（含代表性素材），不要逐条机械复述。',
  ]
    .filter((line) => line != null)
    .join('\n');
}
```

`index.ts` 增加导出 `buildPortfolioUserPrompt`、`PORTFOLIO_DETAIL_MAX`（若放 build-prompt）。

- [ ] **Step 4: Run tests — expect PASS**

```bash
npm test --prefix "E:\DataAnalysisTool" -- tests/modules/ai/ai-prompt.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add src/shared/ai.ts src/modules/ai/build-prompt.ts src/modules/ai/index.ts tests/modules/ai/ai-prompt.test.ts
git commit -m "feat(ai): portfolio user prompt with full stats and detail sample"
```

---

### Task 2: Portfolio system prompts + getSystemPrompt(mode)

**Files:**
- Modify: `src/modules/ai/prompts/ua-placement.ts`
- Modify: `src/modules/ai/prompts/creative-planner.ts`
- Modify: `src/modules/ai/prompts/roles.ts`
- Test: `tests/modules/ai/ai-prompt.test.ts`

**Interfaces:**
- Consumes: `AiAnalyzeMode` from `shared/ai`
- Produces: `getSystemPrompt(role: AiRoleId, mode?: AiAnalyzeMode): string`

- [ ] **Step 1: Failing test**

```ts
it('portfolio system prompt asks for combo report structure', () => {
  const ua = getSystemPrompt('ua_placement', 'portfolio');
  expect(ua).toContain('整体结论摘要');
  expect(ua).toContain('代表性素材');
  const cp = getSystemPrompt('creative_planner', 'portfolio');
  expect(cp).toContain('代表性素材');
  // single 仍含原结构
  expect(getSystemPrompt('ua_placement', 'single')).toContain('结论摘要');
});
```

- [ ] **Step 2: Run — expect FAIL**（第二参未支持或文案缺失）

- [ ] **Step 3: Implement**

在 `ua-placement.ts` 末尾导出：

```ts
export const UA_PLACEMENT_PORTFOLIO_SYSTEM_PROMPT = `# 角色：发行投放分析师（整表组合）

你是资深手游/应用**发行投放（UA）**专家。本次任务是对**一批素材的组合表现**做单轮诊断，不是逐条复述。

## 任务边界
- 单轮：只根据本次提供的全量分布与明细作答。
- 不编造未出现的素材名或指标；明细若标注已抽样，结论须同时依据全量分布。
- 优先服务组合决策：预算倾斜、汰换优先级、风险。

## 输出格式（Markdown）
### 整体结论摘要
### 组合结构解读
### 预算与优先级建议
### 值得关注的代表性素材
（各动作或问题类型约 2～3 条，引用具体素材名与指标）
### 风险与下一观察窗口

不要输出 JSON。`;
```

在 `creative-planner.ts` 末尾类似导出 `CREATIVE_PLANNER_PORTFOLIO_SYSTEM_PROMPT`，章节为：创意组合诊断摘要 / 表现结构解读 / 改版优先级 / 代表性素材与改法线索 / 测试建议。

`roles.ts`：

```ts
import type { AiAnalyzeMode, AiRoleId } from '../../../shared/ai';
import {
  CREATIVE_PLANNER_SYSTEM_PROMPT,
  CREATIVE_PLANNER_PORTFOLIO_SYSTEM_PROMPT,
} from './creative-planner';
import {
  UA_PLACEMENT_SYSTEM_PROMPT,
  UA_PLACEMENT_PORTFOLIO_SYSTEM_PROMPT,
} from './ua-placement';

export function getSystemPrompt(role: AiRoleId, mode: AiAnalyzeMode = 'single'): string {
  if (mode === 'portfolio') {
    return role === 'ua_placement'
      ? UA_PLACEMENT_PORTFOLIO_SYSTEM_PROMPT
      : CREATIVE_PLANNER_PORTFOLIO_SYSTEM_PROMPT;
  }
  return role === 'ua_placement'
    ? UA_PLACEMENT_SYSTEM_PROMPT
    : CREATIVE_PLANNER_SYSTEM_PROMPT;
}
```

- [ ] **Step 4: Tests PASS**

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(ai): portfolio system prompts for UA and creative roles"
```

---

### Task 3: analyzeMaterialsWithDeepSeek portfolio branch

**Files:**
- Modify: `src/modules/ai/analyze.ts`
- Modify: `tests/modules/ai/ai-analyze-guards.test.ts`（或新建 `ai-analyze-portfolio.test.ts`）

**Interfaces:**
- Consumes: `buildPortfolioUserPrompt`, `getSystemPrompt(role, mode)`, `request.mode`
- Produces: portfolio 时 `items.length === 1`，`creative === '整表组合分析'`；`deepseekChatCompletion` 仅调用 1 次

- [ ] **Step 1: Failing test（mock client）**

若 `deepseek-client` 难 mock，用 jest.mock：

```ts
const chatMock = jest.fn().mockResolvedValue({
  text: '### 整体结论摘要\nok',
  model: 'deepseek-v4-flash',
  reasoningContent: undefined,
});

jest.mock('../../../src/modules/ai/deepseek-client', () => ({
  deepseekChatCompletion: (...args: unknown[]) => chatMock(...args),
}));

import { analyzeMaterialsWithDeepSeek } from '../../../src/modules/ai/analyze';

test('portfolio mode calls DeepSeek once', async () => {
  chatMock.mockClear();
  const results = [stubResult(0), stubResult(1), stubResult(2)];
  const res = await analyzeMaterialsWithDeepSeek(
    { results, role: 'ua_placement', mode: 'portfolio', templateName: 'T' },
    {
      apiKey: 'sk-test',
      baseUrl: 'https://api.deepseek.com',
      model: 'deepseek-v4-flash',
      reasoningEffort: 'high',
    },
  );
  expect(chatMock).toHaveBeenCalledTimes(1);
  expect(res.items).toHaveLength(1);
  expect(res.items[0].creative).toBe('整表组合分析');
  expect(res.items[0].text).toContain('整体结论摘要');
});
```

注意：若与现有 guards 同文件，确保 mock 在 import 前；必要时单独文件。

- [ ] **Step 2: Run — FAIL**（仍逐条调用）

- [ ] **Step 3: Implement analyze branch**

在 `analyze.ts` 开头分支：

```ts
const mode = request.mode ?? 'single';

if (mode === 'portfolio') {
  config.onProgress?.({ current: 1, total: 1, creative: '整表组合分析', phase: 'start' });
  const system = getSystemPrompt(request.role, 'portfolio');
  const user = buildPortfolioUserPrompt(request.results, {
    templateName: request.templateName,
  });
  const timeoutMs =
    config.timeoutMs ??
    (config.reasoningEffort === 'max' ? 300_000 : 180_000);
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
    config.onProgress?.({ current: 1, total: 1, creative: '整表组合分析', phase: 'done' });
    return {
      role: request.role,
      model: completion.model,
      items: [
        {
          index: 0,
          creative: '整表组合分析',
          text: completion.text,
          reasoningContent: completion.reasoningContent,
        },
      ],
    };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    config.onProgress?.({
      current: 1,
      total: 1,
      creative: '整表组合分析',
      phase: 'error',
      error,
    });
    return {
      role: request.role,
      model: config.model,
      items: [{ index: 0, creative: '整表组合分析', text: '', error }],
    };
  }
}

// 以下保留现有 single 逐条逻辑（行内 AI / 兼容）
```

`single` 路径继续用 `getSystemPrompt(request.role, 'single')` 与 `buildUserPrompt`。

可保留 `AI_ANALYZE_HARD_MAX_ITEMS` 仅用于 single 多条兼容；portfolio **不再**截断到 20。

- [ ] **Step 4: Tests PASS**（含原 guards）

```bash
npm test --prefix "E:\DataAnalysisTool" -- tests/modules/ai
```

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(ai): single-call portfolio analyze path"
```

---

### Task 4: Workbench + Modal UX

**Files:**
- Modify: `src/renderer/pages/WorkbenchPage.tsx`
- Modify: `src/renderer/components/AiAnalysisModal.tsx`
- Modify: `src/main/ipc.ts`（日志带上 mode，可选）

**Interfaces:**
- Consumes: `mode: 'portfolio' | 'single'`
- Produces: 全体一次整表；行内仍 single

- [ ] **Step 1: Workbench**

拆分调用：

```ts
const runAiAnalyze = useCallback(
  async (targets: DiagnosisResult[], mode: 'single' | 'portfolio' = 'single') => {
    if (!targets.length) {
      message.warning('没有可分析的素材');
      return;
    }

    if (mode === 'portfolio' && targets.length > PORTFOLIO_DETAIL_MAX) {
      const ok = await new Promise<boolean>((resolve) => {
        Modal.confirm({
          title: '整表 AI 分析',
          content: `当前共 ${targets.length} 条。将进行一次整表组合分析（明细可能抽样至约 ${PORTFOLIO_DETAIL_MAX} 行，分布统计仍基于全量）。`,
          okText: '开始分析',
          cancelText: '取消',
          onOk: () => resolve(true),
          onCancel: () => resolve(false),
        });
      });
      if (!ok) return;
    }

    // 删除「逐条调用 / 前 20 条」确认逻辑

    const templateName = templates.find((t) => t.id === activeTemplateId)?.name;
    setAiOpen(true);
    setAiLoading(true);
    setAiError(null);
    setAiResponse(null);
    setAiProgress(
      mode === 'portfolio'
        ? { current: 1, total: 1, creative: '整表组合分析', phase: 'start' }
        : { current: 1, total: 1, phase: 'start' },
    );

    const off = window.api.onAiAnalyzeProgress((info) => setAiProgress(info));
    try {
      const res = await window.api.aiAnalyze({
        results: targets,
        role: aiRole,
        templateName,
        mode,
      });
      setAiResponse(res);
      // 错误处理：portfolio 看 items[0].error
      ...
    } finally {
      off();
      setAiLoading(false);
      setAiProgress(null);
    }
  },
  [...],
);
```

按钮：

```tsx
onClick={() => void runAiAnalyze(results, 'portfolio')}
```

行内 AI：

```tsx
onClick={() => void runAiAnalyze([record], 'single')}
```

从 `build-prompt` 或 `modules/ai` 引入 `PORTFOLIO_DETAIL_MAX`（renderer 可经 shared 常量：若避免跨层，把常量放到 `src/shared/ai.ts`）。

**建议：** 将 `PORTFOLIO_DETAIL_MAX` 放到 `src/shared/ai.ts`，build-prompt 与 Workbench 共用，避免 renderer 直接依赖 modules 深层路径若项目惯例不允许。若现有已从 `modules/ai` import `AI_ANALYZE_HARD_MAX_ITEMS`，可同样导出。

- [ ] **Step 2: Modal**

loading 文案：当 `progress.total === 1` 且 creative 为整表时显示「正在进行整表 AI 分析…」。

结果区：若仅 1 条且无 error，直接 `SimpleMarkdown`，不必 Collapse 多段（可保留思考链 Collapse）。

- [ ] **Step 3: ipc 日志**

```ts
console.log(
  `[ai-analyze] mode=${request.mode ?? 'single'} model=... items=${request.results.length}`,
);
```

- [ ] **Step 4: 手动冒烟**（有 Key 时）：全体 → 一篇报告；行内 → 单素材结构。

- [ ] **Step 5: Commit**

```bash
git commit -m "feat(ai): wire portfolio mode to workbench and modal"
```

---

### Task 5: Spec status + regression

- [ ] **Step 1:** 更新设计文档状态为「已实现」一行（可选）

- [ ] **Step 2:** 全量 AI 测试 + tsc

```bash
npm test --prefix "E:\DataAnalysisTool" -- tests/modules/ai
npx tsc --noEmit -p "E:\DataAnalysisTool"
```

Expected: 全绿、无类型错误。

- [ ] **Step 3: Commit / push**（若用户要求再 push）

```bash
git commit -m "chore: mark portfolio AI analyze complete"
```

---

## Spec coverage check

| Spec 项 | Task |
|---------|------|
| mode portfolio / single | 1, 3, 4 |
| 一次 API | 3 |
| 全量聚合 + 80 抽样 | 1 |
| 输出结构 UA/创意 | 2 |
| 单篇 UI / 整表进度 | 4 |
| 行内不变 | 3, 4 |
| 测试 | 1–3, 5 |

## Placeholder scan

无 TBD；常量与函数名已定。
