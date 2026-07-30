# 素材投放结果诊断工具 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 交付一个 Electron 桌面应用：手动导入手游素材汇总表后，按分层阈值策略为每条素材输出「加投/观察/停投/换素材/无法诊断」及理由。

**Architecture:** 纯 TypeScript 核心（schema / 映射 / 引擎）可 Jest 单测；Electron main 负责读文件、模板持久化、导出；renderer（React + antd）负责工作台与模板配置；经 preload IPC 通信。不引入 ClawFlow 的 workspace/agent/sqlite。

**Tech Stack:** Electron Forge + Webpack、React 19、TypeScript、Ant Design 5、Zustand、xlsx、papaparse、Jest

**Spec:** `docs/superpowers/specs/2026-07-30-creative-placement-diagnosis-design.md`

## Global Constraints

- MVP 只做汇总快照诊断，不做分日趋势、打分、服务端拉数、多素材相对排名
- 动作枚举固定：`scale_up` | `watch` | `pause` | `replace` | `undetermined`
- 比率字段统一存 0–1；模板配置仅为指标启用 + 比较符 + 阈值
- 用户模板存 `app.getPath('userData')` 下 JSON；分析逻辑放 `src/core` 纯函数
- 参考 ClawFlow 技术栈，但工程保持精简；中文 UI 文案
- 未经用户明确要求不要 `git commit`（计划中的 Commit 步骤改为「暂存说明」，执行时跳过或询问）

---

## File Structure

```text
package.json
forge.config.ts
webpack.main.config.ts
webpack.renderer.config.ts
webpack.rules.ts
tsconfig.json
jest.config.js
src/
  shared/
    schema.ts              # 字段 key、层、默认别名
    types.ts               # SnapshotRow、Template、DiagnosisResult 等
  core/
    normalize.ts           # 比率规范化、数值解析
    map-headers.ts         # 表头 → 标准字段
    parse-table.ts         # xlsx/csv → 原始二维表
    evaluate-layer.ts      # 单层 pass/fail/unknown
    map-action.ts          # 两层 → 动作
    build-reason.ts        # 理由句式
    diagnose.ts            # 单行/批量诊断入口
    default-template.ts    # 内置「通用手游（汇总）」
    validate-template.ts   # 模板保存校验
  main/
    index.ts
    preload.ts
    ipc.ts
    template-store.ts
    import-file.ts
    export-results.ts
  renderer/
    index.tsx
    App.tsx
    global.d.ts
    store/analysis-store.ts
    pages/WorkbenchPage.tsx
    pages/TemplatesPage.tsx
    components/ActionTag.tsx
    components/MappingModal.tsx
tests/
  core/normalize.test.ts
  core/map-headers.test.ts
  core/diagnose.test.ts
  core/validate-template.test.ts
```

---

### Task 1: Electron + React 脚手架可启动

**Files:**
- Create: `package.json`, `forge.config.ts`, `webpack.main.config.ts`, `webpack.renderer.config.ts`, `webpack.rules.ts`, `tsconfig.json`, `src/main/index.ts`, `src/main/preload.ts`, `src/renderer/index.tsx`, `src/renderer/App.tsx`, `src/renderer/index.html`（若 Forge 模板需要）
- Test: 手工 `npm start` 看到窗口

**Interfaces:**
- Consumes: 无
- Produces: 可启动的 Electron 壳；preload 暴露空 `window.api` 占位

- [ ] **Step 1: 用 Electron Forge 生成 TypeScript + Webpack 模板**

在 `E:\DataAnalysisTool` 下（若目录非空，在当前目录手工写入等价文件，勿覆盖已有 `docs/`）：

```bash
npx create-electron-app@latest . --template=webpack-typescript
```

若因非空目录失败：在临时目录生成后，把 Forge 配置与 `src` 骨架拷入本仓库，保留 `docs/`。

- [ ] **Step 2: 安装 UI 与解析依赖**

```bash
npm install react react-dom antd @ant-design/icons zustand xlsx papaparse react-router-dom
npm install -D @types/react @types/react-dom @types/papaparse jest ts-jest @types/jest
```

- [ ] **Step 3: 主进程最小窗口 + preload 占位**

`src/main/index.ts` 核心：

```typescript
import { app, BrowserWindow } from 'electron';

declare const MAIN_WINDOW_WEBPACK_ENTRY: string;
declare const MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY: string;

const createWindow = (): void => {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadURL(MAIN_WINDOW_WEBPACK_ENTRY);
};

app.whenReady().then(createWindow);
```

`src/main/preload.ts`：

```typescript
import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('api', {
  // Task 6 填充
});
```

`src/renderer/App.tsx`：渲染标题「素材投放诊断」占位即可。

- [ ] **Step 4: 验证启动**

Run: `npm start`  
Expected: 打开桌面窗口，可见占位标题，无白屏报错。

---

### Task 2: 共享类型与 schema

**Files:**
- Create: `src/shared/types.ts`, `src/shared/schema.ts`
- Test: 类型被后续任务引用（本任务可无独立测试）

**Interfaces:**
- Produces:
  - `MetricKey`, `DimensionKey`, `SnapshotRow`, `LayerName`, `CompareOp`, `MetricRule`, `StrategyTemplate`, `LayerVerdict`, `ActionCode`, `DiagnosisResult`
  - `DEFAULT_HEADER_ALIASES: Record<string, MetricKey | DimensionKey>`
  - `RATE_METRIC_KEYS: ReadonlySet<string>`

- [ ] **Step 1: 写入 `src/shared/types.ts`**

```typescript
export type DimensionKey = 'project' | 'channel' | 'platform' | 'creative';

export type MetricKey =
  | 'spend' | 'new_devices' | 'cpi' | 'd1_cpa' | 'clicks' | 'installs'
  | 'ctr' | 'cvr'
  | 'roi_d0' | 'roi_d7' | 'roi_d14' | 'roi_d21'
  | 'retain_d1' | 'retain_d7'
  | 'pay_rate_d0' | 'pay_rate_d7'
  | 'arppu_d0' | 'arppu_d7'
  | 'value_score';

export type LayerName = 'efficiency' | 'quality';
export type CompareOp = '>=' | '<=' | '>' | '<';
export type LayerVerdict = 'pass' | 'fail' | 'unknown';
export type ActionCode = 'scale_up' | 'watch' | 'pause' | 'replace' | 'undetermined';

export type SnapshotRow = {
  project?: string;
  channel?: string;
  platform?: string;
  creative?: string;
} & Partial<Record<MetricKey, number>>;

export type MetricRule = {
  metric: MetricKey;
  layer: LayerName;
  enabled: boolean;
  op: CompareOp;
  value: number;
};

export type StrategyTemplate = {
  id: string;
  name: string;
  builtin?: boolean;
  rules: MetricRule[];
  // 扩展位，MVP 不用
  weights?: Partial<Record<MetricKey, number>>;
};

export type MetricEvidence = {
  metric: MetricKey;
  actual: number | null;
  op: CompareOp;
  threshold: number;
  passed: boolean | null;
};

export type DiagnosisResult = {
  row: SnapshotRow;
  action: ActionCode;
  actionLabel: string;
  reason: string;
  efficiency: LayerVerdict;
  quality: LayerVerdict;
  evidence: MetricEvidence[];
};
```

- [ ] **Step 2: 写入 `src/shared/schema.ts`**

按 spec §5.3 填充 `DEFAULT_HEADER_ALIASES`（中文表头 → key），并定义：

```typescript
export const RATE_METRIC_KEYS = new Set<MetricKey>([
  'ctr', 'cvr', 'roi_d0', 'roi_d7', 'roi_d14', 'roi_d21',
  'retain_d1', 'retain_d7', 'pay_rate_d0', 'pay_rate_d7',
]);

export const ACTION_LABELS: Record<ActionCode, string> = {
  scale_up: '加投',
  watch: '观察',
  pause: '停投',
  replace: '换素材',
  undetermined: '无法诊断',
};
```

（`MetricKey` / `ActionCode` 从 `./types` 导入。）

---

### Task 3: 规范化与表头映射（TDD）

**Files:**
- Create: `src/core/normalize.ts`, `src/core/map-headers.ts`, `jest.config.js`
- Test: `tests/core/normalize.test.ts`, `tests/core/map-headers.test.ts`

**Interfaces:**
- Produces:
  - `normalizeRate(metric: MetricKey, raw: number): number`
  - `parseNumber(raw: unknown): number | undefined`
  - `mapHeaders(headers: string[]): { mapping: Record<number, DimensionKey | MetricKey>; unmapped: string[] }`
  - `rowsFromMatrix(headers: string[], body: unknown[][]): SnapshotRow[]`

- [ ] **Step 1: 配置 Jest**

`jest.config.js`：

```javascript
/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  moduleFileExtensions: ['ts', 'js'],
};
```

`package.json` scripts 增加：`"test": "jest"`。

- [ ] **Step 2: 写失败测试 `tests/core/normalize.test.ts`**

```typescript
import { normalizeRate, parseNumber } from '../../src/core/normalize';

test('比率 >1 时按百分数换算', () => {
  expect(normalizeRate('ctr', 6.62)).toBeCloseTo(0.0662);
});

test('比率已是 0-1 时保持', () => {
  expect(normalizeRate('ctr', 0.0662)).toBeCloseTo(0.0662);
});

test('非比率字段不换算', () => {
  expect(normalizeRate('cpi', 17.34)).toBe(17.34);
});

test('parseNumber 解析数字与空', () => {
  expect(parseNumber('12.5')).toBe(12.5);
  expect(parseNumber('')).toBeUndefined();
  expect(parseNumber(null)).toBeUndefined();
});
```

- [ ] **Step 3: 实现 `src/core/normalize.ts` 使测试通过**

```typescript
import { MetricKey } from '../shared/types';
import { RATE_METRIC_KEYS } from '../shared/schema';

export function parseNumber(raw: unknown): number | undefined {
  if (raw === null || raw === undefined || raw === '') return undefined;
  const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : undefined;
}

export function normalizeRate(metric: MetricKey, raw: number): number {
  if (RATE_METRIC_KEYS.has(metric) && raw > 1) return raw / 100;
  return raw;
}
```

Run: `npm test -- tests/core/normalize.test.ts`  
Expected: PASS

- [ ] **Step 4: 写失败测试 `tests/core/map-headers.test.ts`**

```typescript
import { mapHeaders, rowsFromMatrix } from '../../src/core/map-headers';

test('映射样例中文表头', () => {
  const { mapping } = mapHeaders(['广告素材', '点击率', '7日包含变现ROI']);
  expect(Object.values(mapping)).toEqual(expect.arrayContaining(['creative', 'ctr', 'roi_d7']));
});

test('rowsFromMatrix 产出 SnapshotRow 并规范化比率', () => {
  const rows = rowsFromMatrix(
    ['广告素材', '点击率', '新增设备成本'],
    [['素材A', 6.62, 17.34]],
  );
  expect(rows[0].creative).toBe('素材A');
  expect(rows[0].ctr).toBeCloseTo(0.0662);
  expect(rows[0].cpi).toBe(17.34);
});
```

- [ ] **Step 5: 实现 `map-headers.ts` 使测试通过**

逻辑：用 `DEFAULT_HEADER_ALIASES` 精确匹配表头 trim 后字符串；维度字段转 string；指标走 `parseNumber` + `normalizeRate`。

Run: `npm test -- tests/core/map-headers.test.ts`  
Expected: PASS

---

### Task 4: 分层诊断引擎（TDD）

**Files:**
- Create: `src/core/evaluate-layer.ts`, `src/core/map-action.ts`, `src/core/build-reason.ts`, `src/core/diagnose.ts`, `src/core/default-template.ts`, `src/core/validate-template.ts`
- Test: `tests/core/diagnose.test.ts`, `tests/core/validate-template.test.ts`

**Interfaces:**
- Consumes: `SnapshotRow`, `StrategyTemplate`, types from Task 2
- Produces:
  - `getDefaultTemplate(): StrategyTemplate`
  - `validateTemplate(t: StrategyTemplate): { ok: true } | { ok: false; message: string }`
  - `diagnoseRow(row: SnapshotRow, template: StrategyTemplate): DiagnosisResult`
  - `diagnoseRows(rows: SnapshotRow[], template: StrategyTemplate): DiagnosisResult[]`
  - `compare(actual: number, op: CompareOp, threshold: number): boolean`

- [ ] **Step 1: 写失败测试覆盖动作矩阵与缺字段**

`tests/core/diagnose.test.ts`：

```typescript
import { diagnoseRow } from '../../src/core/diagnose';
import { getDefaultTemplate } from '../../src/core/default-template';

const baseTemplate = getDefaultTemplate();

test('效率+质量都达标 → 加投', () => {
  const r = diagnoseRow(
    { creative: 'A', cpi: 10, ctr: 0.03, cvr: 0.08, roi_d7: 0.3, retain_d1: 0.4 },
    baseTemplate,
  );
  expect(r.action).toBe('scale_up');
  expect(r.reason.length).toBeGreaterThan(0);
});

test('效率达标质量不达标 → 换素材', () => {
  const r = diagnoseRow(
    { creative: 'B', cpi: 10, ctr: 0.03, cvr: 0.08, roi_d7: 0.05, retain_d1: 0.1 },
    baseTemplate,
  );
  expect(r.action).toBe('replace');
});

test('效率不达标质量达标 → 观察', () => {
  const r = diagnoseRow(
    { creative: 'C', cpi: 80, ctr: 0.01, cvr: 0.02, roi_d7: 0.3, retain_d1: 0.4 },
    baseTemplate,
  );
  expect(r.action).toBe('watch');
});

test('双不达标 → 停投', () => {
  const r = diagnoseRow(
    { creative: 'D', cpi: 80, ctr: 0.01, cvr: 0.02, roi_d7: 0.05, retain_d1: 0.1 },
    baseTemplate,
  );
  expect(r.action).toBe('pause');
});

test('缺 creative → 无法诊断', () => {
  const r = diagnoseRow({ cpi: 10, ctr: 0.03, cvr: 0.08, roi_d7: 0.3, retain_d1: 0.4 }, baseTemplate);
  expect(r.action).toBe('undetermined');
});

test('效率 pass 但质量指标全缺 → 观察且理由含质量不足', () => {
  const r = diagnoseRow({ creative: 'E', cpi: 10, ctr: 0.03, cvr: 0.08 }, baseTemplate);
  expect(r.action).toBe('watch');
  expect(r.reason).toMatch(/质量/);
});
```

- [ ] **Step 2: 实现引擎使测试通过**

`evaluate-layer.ts`：对启用规则，若 `row[metric]` 为 `undefined` 则该规则计为 missing；若全部 missing 或无启用规则 → `unknown`；任一 `compare` 为 false → `fail`；否则 `pass`。收集 `MetricEvidence`。

`map-action.ts`：严格按 spec §6.2 表映射。

`build-reason.ts`：按动作拼中文句，附带证据摘要（如 `cpi=10<=30`）。

`default-template.ts`：

```typescript
export function getDefaultTemplate(): StrategyTemplate {
  return {
    id: 'builtin-general-mobile',
    name: '通用手游（汇总）',
    builtin: true,
    rules: [
      { metric: 'cpi', layer: 'efficiency', enabled: true, op: '<=', value: 30 },
      { metric: 'ctr', layer: 'efficiency', enabled: true, op: '>=', value: 0.02 },
      { metric: 'cvr', layer: 'efficiency', enabled: true, op: '>=', value: 0.05 },
      { metric: 'roi_d7', layer: 'quality', enabled: true, op: '>=', value: 0.2 },
      { metric: 'retain_d1', layer: 'quality', enabled: true, op: '>=', value: 0.25 },
    ],
  };
}
```

`diagnose.ts`：先查 `creative`；再评两层；再 map action + reason。

- [ ] **Step 3: 模板校验测试与实现**

```typescript
// tests/core/validate-template.test.ts
import { validateTemplate } from '../../src/core/validate-template';
import { getDefaultTemplate } from '../../src/core/default-template';

test('默认模板合法', () => {
  expect(validateTemplate(getDefaultTemplate()).ok).toBe(true);
});

test('无启用规则非法', () => {
  const t = getDefaultTemplate();
  t.rules = t.rules.map((r) => ({ ...r, enabled: false }));
  expect(validateTemplate(t).ok).toBe(false);
});
```

`validateTemplate`：至少有一条 `enabled`；每个 enabled 的 `value` 为有限数字。

Run: `npm test`  
Expected: 全部 PASS

---

### Task 5: 解析文件 + 模板本地存储 + 导出

**Files:**
- Create: `src/core/parse-table.ts`, `src/main/template-store.ts`, `src/main/import-file.ts`, `src/main/export-results.ts`
- Test: 可用对 `parse-table` 的轻量单测（可选）；模板 store 可手工验证

**Interfaces:**
- Produces:
  - `parseTableBuffer(filename: string, buffer: Buffer): { headers: string[]; body: unknown[][] }`
  - `TemplateStore`：`list()`, `get(id)`, `save(template)`, `remove(id)`, `ensureDefaults()`
  - `exportDiagnosisToXlsx(results: DiagnosisResult[], destPath: string): void`

- [ ] **Step 1: `parse-table.ts`**

- `.csv`：`papaparse.parse`，第一行 headers  
- `.xlsx/.xls`：`xlsx.read`；取第一张表；跳过纯说明行：若首行合并标题且第二行才是表头（样例文件形态），检测第二行是否含「广告素材」等别名，若是则用第二行作 headers、从第三行起 body  

样例逻辑伪代码：

```typescript
if (sheetRow0LooksLikeTitle && row1HasKnownHeaders) {
  headers = row1;
  body = rows.slice(2);
} else {
  headers = row0;
  body = rows.slice(1);
}
```

行数 > 20000 时 throw 带中文消息的 Error。

- [ ] **Step 2: `template-store.ts`**

路径：`path.join(app.getPath('userData'), 'strategy-templates.json')`  
结构：`{ templates: StrategyTemplate[], activeId: string }`  
启动时若不存在，写入 `[getDefaultTemplate()]`，`activeId` 为内置 id。  
禁止删除 `builtin: true` 模板；可「另存为」非 builtin 副本。

- [ ] **Step 3: `export-results.ts`**

用 `xlsx` 写表，列至少包含：项目、渠道、平台、素材、动作、理由、efficiency、quality。

---

### Task 6: IPC 与 preload API

**Files:**
- Create: `src/main/ipc.ts`
- Modify: `src/main/index.ts`, `src/main/preload.ts`, `src/renderer/global.d.ts`

**Interfaces:**
- Produces `window.api`:
  - `importFile(): Promise<{ rows: SnapshotRow[]; warnings: string[] } | { needMapping: true; headers: string[]; preview: unknown[][] }>`
  - `diagnose(rows: SnapshotRow[], templateId: string): Promise<DiagnosisResult[]>`
  - `listTemplates(): Promise<StrategyTemplate[]>`
  - `getActiveTemplateId(): Promise<string>`
  - `setActiveTemplateId(id: string): Promise<void>`
  - `saveTemplate(t: StrategyTemplate): Promise<void>`
  - `exportResults(results: DiagnosisResult[]): Promise<string | null>` // 保存路径或取消

- [ ] **Step 1: 在 main 注册 ipcMain.handle**

使用 `dialog.showOpenDialog` / `showSaveDialog`；导入成功路径：`parseTableBuffer` → `rowsFromMatrix`；若 mapping 缺少 `creative` 列，返回 `needMapping`（MVP 可先强制要求自动映射成功，失败则中文 error；MappingModal 在 Task 7）。

- [ ] **Step 2: preload 暴露上述 API**

- [ ] **Step 3: `global.d.ts` 声明 `Window['api']`**

---

### Task 7: 工作台 UI（导入 / 分析 / 结果 / 导出）

**Files:**
- Create: `src/renderer/store/analysis-store.ts`, `src/renderer/pages/WorkbenchPage.tsx`, `src/renderer/components/ActionTag.tsx`, `src/renderer/components/MappingModal.tsx`
- Modify: `src/renderer/App.tsx`（路由）

**Interfaces:**
- Consumes: `window.api`
- Produces: 用户可完成主路径

- [ ] **Step 1: Zustand store**

状态：`rows`, `results`, `templates`, `activeTemplateId`, `loading`, `error`, `actionFilter`  
actions：`loadTemplates`, `importAndAnalyze`, `reAnalyze`, `export`, `setActionFilter`

- [ ] **Step 2: WorkbenchPage**

- 顶栏：`Select` 模板、`导入并分析`、`重新分析`、`导出`、动作 `Filter`
- 主区：`Table` 列：素材、项目、渠道、平台、动作（ActionTag）、理由；可展开关键指标
- `ActionTag` 颜色：加投绿 / 观察蓝 / 停投红 / 换素材橙 / 无法诊断灰

- [ ] **Step 3: MappingModal（最小）**

当 IPC 返回 `needMapping`：用 `Select` 为每个标准必填/常用字段选表头列；确认后 renderer 本地 `rowsFromMatrix` 不可行（映射在 main）——改为 IPC `importWithMapping(mapping)`。若为加快进度：Task 6 对样例文件自动映射必过，MappingModal 可延后，但须在导入失败时给出「请使用含广告素材列的表」提示。

**本任务最低验收：** 样例 xlsx 路径可通过对话框导入并出结果表。

- [ ] **Step 4: 手工验收**

用 `e:\LIVE_WorkBuddy\数据资产\日报表仓库_第四版_有价值100条.xlsx`：每行有动作与非空理由。

---

### Task 8: 模板配置页

**Files:**
- Create: `src/renderer/pages/TemplatesPage.tsx`
- Modify: `src/renderer/App.tsx`（`/` 与 `/templates` 导航）

**Interfaces:**
- Consumes: `listTemplates`, `saveTemplate`, `validateTemplate`（校验可在 renderer 复用 core，需 webpack 能打包 `src/core`；或经 IPC `validateTemplate`）

- [ ] **Step 1: 模板列表 + 编辑表单**

两栏 Form：效率 / 质量；每行 Switch、Select(op)、InputNumber(value)。  
内置模板：编辑后「另存为」新 id（`crypto.randomUUID()`），不覆盖 builtin。  
保存前 `validateTemplate`，失败 `message.error`。

- [ ] **Step 2: 导航**

Layout：侧栏或顶栏链接「分析工作台」「策略模板」。

- [ ] **Step 3: 验收**

改 `roi_d7` 阈值后回工作台重新分析，结论变化。

---

### Task 9: 端到端验收与 README

**Files:**
- Create: `README.md`
- Modify: 按验收清单扫尾 bug

- [ ] **Step 1: 对照 spec §11 验收清单逐项勾选**

- [ ] **Step 2: 写 README**

含：`npm install` / `npm start` / `npm test`；说明导入格式与默认模板；指向 design/plan 文档。

- [ ] **Step 3: 更新 design 状态（若仍有偏差，回写 spec 一小段「实现偏差」）**

---

## Spec Coverage Checklist

| Spec 项 | Task |
|---------|------|
| 手动导入 xlsx/csv | 5, 6, 7 |
| 标准字段与别名 | 2, 3 |
| 分层引擎与动作矩阵 | 4 |
| 理由文案 | 4 |
| 默认模板 + 可编辑阈值 | 4, 5, 8 |
| 工作台结果表 | 7 |
| 导出 | 5, 6, 7 |
| Electron 壳 | 1 |
| 引擎单测 | 3, 4 |
| 不做分日/打分/拉数 | 全局约束（无对应实现任务） |

## Self-Review Notes

- 无 TBD 步骤；MappingModal 允许在样例自动映射优先的前提下降级为错误提示，但 Task 7 写明了最低验收。
- 类型名在 Task 2 统一定义，后续任务与之对齐。
- Commit 步骤按用户规则改为执行时询问，不强制写入每任务末步。

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-07-30-creative-placement-diagnosis.md`.

**两种执行方式：**

1. **Subagent-Driven（推荐）** — 每任务开新子代理，任务间回顾  
2. **Inline Execution** — 本会话按 executing-plans 连续推进并设检查点  

选哪一种？确认后开始实现。
