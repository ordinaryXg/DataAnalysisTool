# 架构 ADR：素材投放诊断

> ADR-001 · 状态：已采纳并落地  
> 日期：2026-07-30  
> 来源：从产品设计规格与实现计划抽离，按当前代码结构校准

---

## 背景

需要交付一款本地桌面工具：手动导入素材汇总表，按可配置阈值策略输出逐行动作建议。团队希望复用熟悉的 Electron + React 技术栈（参考 ClawFlow），但产品范围远小于 ClawFlow，必须刻意裁剪，避免引入无关子系统。

---

## 决策

### ADR-001.1 产品形态：Electron 本地桌面应用

**决策：** 使用 Electron（Forge + Webpack）打包桌面应用，数据与模板均本地处理，不依赖服务端。

**理由：** 发行同学日常处理本地 xlsx/csv；无需账号体系即可开箱使用；文件读写与系统对话框由 main 进程承接更自然。

**后果：** 需维护多平台打包；无云端同步；后续服务端拉数仅预留适配边界。

---

### ADR-001.2 诊断策略：漏斗分层阈值，而非综合打分

**决策：** 引擎按「效率层 → 质量层 → 动作矩阵」执行；模板只暴露「指标启用 + 比较符 + 阈值」。

**理由：** 贴合买量诊断习惯；规则可解释、可核对；避免 MVP 陷入权重调参。

**备选否决：** 纯阈值矩阵（能力被吸收进分层）；综合打分（明确延后，类型上预留 `weights` / `rules` 扩展位）。

**后果：** 动作空间固定为五类枚举；复杂布尔组合与打分需 Phase 2 再议。

---

### ADR-001.3 进程与模块边界

**决策：**

```text
┌─────────────────────────────────────────────────────────┐
│  Electron Renderer（React + HashRouter）                 │
│  分析工作台 | 策略模板 | 创意生成器 | 设置                 │
└─────────────┬──────────────────────────────▲───────────┘
              │ preload IPC                  │
┌─────────────▼──────────────────────────────┴───────────┐
│  Electron Main（ipc · stores · io）                      │
│  对话框 · 导入解析 · 模板/工作台/设置持久化 · 导出         │
└─────────────┬──────────────────────────────────────────┘
              │ 纯函数调用
┌─────────────▼──────────────────────────────────────────┐
│  src/modules                                            │
│  diagnosis · creative · results（均可 Jest 单测）        │
└────────────────────────────────────────────────────────┘
```

| 模块 | 职责 | 依赖 |
|------|------|------|
| `src/shared` | 标准字段、别名、类型、导入限制、工作台/设置契约 | 无 |
| `src/modules/diagnosis` | 解析映射、诊断引擎、模板校验、漏斗/置信度 | `shared` |
| `src/modules/creative` | 创意矩阵与 60s 策划脚本生成 | `shared` |
| `src/modules/results` | 结果分布与看板图表数据 | `shared` |
| `src/main` | IPC；`stores/` 持久化；`io/` 导入导出 | `modules/*`, `shared` |
| `src/renderer` | 页面与交互；不承载诊断算法 | 经 preload 调 main；可读 modules 纯展示函数 |
| `config/` | Webpack 构建配置（Forge 引用） | — |

**理由：** 分析逻辑与 UI 解耦，单测不依赖 Electron；按业务域分目录，避免 `core` 杂糅。

**刻意不做（相对 ClawFlow）：** gateway、workspace、agent、sqlite、飞书桥、向量库等。
---

### ADR-001.4 技术选型

| 项 | 选择 | 说明 |
|----|------|------|
| 壳 | Electron + Electron Forge + Webpack | 与参考工程对齐、可打包 |
| UI | React 19 + TypeScript + Ant Design 5 | 中文 UI；表格/表单成本低 |
| 路由 | `react-router-dom` HashRouter | 适配 `file://` / Electron 加载 |
| 状态 | Zustand | 仅会话内导入行与诊断结果 |
| 表格解析 | `xlsx` + `papaparse` | xlsx/xls 与 csv |
| 持久化 | `app.getPath('userData')` 下 JSON | MVP 不引入 sqlite |
| 测试 | Jest | `tests/modules/*` 单测 + e2e smoke |

---

### ADR-001.5 导入映射策略

**决策：** 依赖默认别名表自动映射；**不提供**手动列映射向导。无法映射出必填维度 `creative` 时，导入失败并提示使用含广告素材列的表。

**理由：** 样例日报表与常见中文表头可覆盖主路径；映射向导增加 UI 与状态复杂度，MVP 收益不足。

**后果：** 非标准表头需改表头或扩展 `schema` 别名；与早期设计稿中 MappingModal 存在偏差（以本 ADR 为准）。

**边界：** 单文件 ≤20MB；部分行缺指标不阻断整表，行级降级。

---

### ADR-001.6 界面信息架构

**决策：** 左侧栏导航；两页——分析工作台 `/`、策略模板 `/templates`。不做独立 `/settings`。工作台主操作为「导入并分析」一键路径。

**理由：** 主路径缩短；设置项过少，单独成页价值低。

**增强（已采纳）：** 拖拽导入、列宽可拖、列表/看板双模式、粘性横向滚动、判定色、漏斗洞察与置信度。

---

### ADR-001.7 数据约定

- 比率字段统一存 **0–1**；导入时对百分数做启发式规范化。  
- 动作枚举：`scale_up` | `watch` | `pause` | `replace` | `undetermined`。  
- 自定义模板存用户数据目录 JSON；内置模板由 `src/modules/diagnosis/default-template.ts` 提供并在启动时 ensure。
- 预留 `remote` 适配器边界：未来服务端拉数输出与 `import` 相同的标准化行。

---

## 代码地图（落地结构）

```text
src/
  shared/     schema.ts, types.ts, import-limits.ts
  main/       index, preload, ipc, io/*, stores/*
  modules/    diagnosis/*, creative/*, results/*
  renderer/   App, pages/Workbench|Templates, components/*, store/*
tests/
  modules/    diagnosis, creative, results 单元测试
  e2e/        acceptance-smoke（对照 PRD 验收）
```

---

## 相关文档

- [产品 PRD](./PRD.md)  
- [用户手册](./user-manual.md)  
- [实现计划（历史）](./superpowers/plans/2026-07-30-creative-placement-diagnosis.md)  
- [原始设计规格](./superpowers/specs/2026-07-30-creative-placement-diagnosis-design.md)  
