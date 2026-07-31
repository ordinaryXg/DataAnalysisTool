# 全体 AI 分析：整表组合诊断

> 日期：2026-08-01  
> 状态：待用户审阅  
> 入口：工作台「全体 AI 分析」；行内「AI」保持单素材深挖

## 问题

当前「全体 AI 分析」对每条诊断结果**串行调用** DeepSeek，体验慢、易误判为无结果，且产品语义应为**整表一次组合诊断**，而非批量单条。

## 目标

| 入口 | 行为 | API 次数 |
|------|------|----------|
| 行内「AI」 | 单素材深挖（现有逻辑） | 1 |
| 「全体 AI 分析」 | 整表组合报告：整体结论 + 代表性素材 | **1** |

成功标准：点「全体 AI 分析」后一次等待，弹窗展示**单篇** Markdown 报告；不再按素材折叠多段结果。

## 非目标

- 多轮对话 / Agent 工具调用
- 流式打字机输出（可后续加）
- 自动写回规则引擎动作
- 云端历史会话

## 方案（已选 A）

单次 Chat Completions：本地聚合摘要 + 压缩明细表 → 一次模型调用 → 单篇报告。

行数过大时**抽样明细**，并在 prompt 中标注「已抽样」，聚合统计仍覆盖全量。

## 请求与响应

### 模式

`AiAnalyzeRequest` 增加：

```ts
mode?: 'single' | 'portfolio'; // 默认 single；全体按钮传 portfolio
```

- `single`：现有逐条/单条路径（行内 AI 只传 1 条）
- `portfolio`：整表路径，忽略逐条循环

### 响应

`portfolio` 成功时 `items` 长度为 **1**：

| 字段 | 含义 |
|------|------|
| `index` | `0` |
| `creative` | 固定文案如「整表组合分析」 |
| `text` | 整篇 Markdown 报告 |
| `reasoningContent` | 若接口返回思考链则附上 |
| `error` | 失败信息 |

UI 对 `mode === 'portfolio'` 或 `items.length === 1 && creative === '整表组合分析'` 按**单篇报告**渲染（不强制多段 Collapse）。

## Prompt 结构

### System（portfolio 变体）

在现有角色 system prompt 上，或并行增加 `*-portfolio` 变体，明确：

- 任务是**组合级**诊断，不是逐条复述
- 输出必须含整体结论与**代表性素材**（各动作约 2～3 条，或 Top 问题清单）
- 不得编造未出现的素材名/指标；抽样时说明依据聚合统计

`ua_placement` / `creative_planner` 各有一套 portfolio 输出小节（见下）。

### User：本地聚合（全量）

- 模板名、角色、总行数、是否抽样
- **动作分布**（加投/观察/停投/换素材/无法诊断 计数与占比）
- **置信度 / 漏斗洞察**分布
- 有数据时：**总花费**、关键效率/质量指标的均值或简单分位（实现可选简化为总和+均值）

### User：压缩明细

每行一行文本，字段示例：

`素材 | 项目 | 渠道 | 平台 | 动作 | 置信度 | 花费 | CPI | D1CPA | ROI相关 | 漏斗 | 理由摘要`

### 抽样规则（明细）

当行数超过阈值（建议 **80**，可配置常量）：

1. 聚合统计仍用**全部** `results`
2. 明细优先：按花费降序取头部 + 每个 `action` 至少保留若干代表（不足则全取）
3. Prompt 明确写出：`明细已抽样 N/M 行，分布统计基于全量 M 行`

单次请求仍只调 API **一次**；不再使用「最多 20 条逐条分析」的全体逻辑。

## 输出格式（Markdown）

### 发行投放（portfolio）

1. **整体结论摘要** — 一句话组合判断 + 信心  
2. **组合结构解读** — 动作/漏斗/效率质量结构  
3. **预算与优先级建议** — 钱往哪类倾斜、先处理什么  
4. **值得关注的代表性素材** — 各动作或问题类型各 2～3 条，引用具体名与指标  
5. **风险与下一观察窗口**

### 创意策划（portfolio）

1. **创意组合诊断摘要**  
2. **表现结构解读**（钩子/兑现/承接在组合上的共性）  
3. **改版优先级**  
4. **代表性素材与改法线索**  
5. **测试建议**

## UI / UX

| 点 | 行为 |
|----|------|
| 全体按钮 | `mode: 'portfolio'`，传入当前筛选后的全部诊断结果 |
| 确认框 | 去掉「逐条调用」文案；大表可提示「将做一次整表分析（明细可能抽样）」 |
| 进度 | 「正在进行整表 AI 分析…」+ Spin；无逐条进度条 |
| 弹窗 | 单篇 Markdown；可选折叠「思考过程」 |
| 行内 AI | 不变，`mode: 'single'` |

## 超时与错误

- portfolio 单次超时建议与思考强度挂钩（如 high 180s / max 300s）
- Key 为空：立即报错（沿用现有校验）
- 失败：弹窗展示错误，不假装部分成功列表

## 测试要点

- `buildPortfolioUserPrompt`：含分布统计；超阈值时标注抽样且统计基数为全量  
- `analyzeMaterialsWithDeepSeek`：`portfolio` 只发起一次 completion mock  
- 行内 single 路径行为不被破坏  

## 实现触及文件（预期）

- `src/shared/ai.ts` — request mode  
- `src/modules/ai/build-prompt.ts` — portfolio prompt  
- `src/modules/ai/analyze.ts` — 分支 portfolio / single  
- `src/modules/ai/prompts/*` — portfolio system 变体  
- `src/main/ipc.ts` / preload — 进度语义简化（可选）  
- `WorkbenchPage.tsx` / `AiAnalysisModal.tsx` — 入口与展示  
- `tests/modules/ai/*`
