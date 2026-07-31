# 素材投放诊断

面向手游发行同学的 **素材投放结果诊断** Electron 桌面应用：导入汇总快照（xlsx/csv），按内置/自定义策略模板给出每条素材的动作建议（加投 / 观察 / 停投 / 换素材 / 无法诊断）与简短理由。

## 环境要求

- Node.js 18+（建议 LTS）
- Windows / macOS / Linux（Electron）

## 快速开始

```bash
npm install
npm start
```

## 常用命令

| 命令 | 说明 |
|------|------|
| `npm install` | 安装依赖 |
| `npm start` | 启动 Electron 开发态应用 |
| `npm test` | 运行 Jest（含引擎单测与 §11 程序化验收 smoke） |
| `npm run package` | 打包应用（Electron Forge） |

端到端 smoke 会读取样例表（可通过环境变量覆盖）：

```bash
# 默认路径见 tests/e2e/acceptance-smoke.test.ts
set SAMPLE_XLSX=你的样例.xlsx
npm test -- tests/e2e/acceptance-smoke.test.ts
```

## 导入格式

支持 **`.xlsx` / `.xls` / `.csv`**，可通过**拖拽**或点击选择导入；单文件不超过 **20MB**。表头需能映射到标准字段；样例日报表可自动识别。

**必填维度：** 素材列（别名如 `广告素材`）——缺失则无法自动导入（提示使用含广告素材列的表）。

**常用别名（节选，完整见 `src/shared/schema.ts`）：**

| 表头示例 | 标准字段 |
|----------|----------|
| 项目英文简称 | project |
| 渠道名称 | channel |
| 设备平台 | platform |
| 广告素材 | creative |
| 新增设备成本 | cpi |
| 点击率 / 转化率 | ctr / cvr |
| 7日包含变现ROI | roi_d7 |
| 新增设备次日留存 | retain_d1 |

比率列支持百分数或小数；导入时会规范化。部分行缺指标不阻断整表，行级降级为观察/无法诊断等。

分析结果支持 **列表**（含详情页）与 **看板**（图表组合）。

## 内置策略模板

| 模板 | 说明（阈值可另存为后调整） |
|------|---------------------------|
| 通用手游（汇总） | CPI≤30，CTR/CVR 与 D7ROI、次留均衡门槛 |
| SLG（汇总） | 更高 CPI 上限、更低 D7ROI、强调次留/七留 |
| 二合三消/休闲（汇总） | 更低 CPI、更高早期 ROI 与次留 |

可在「策略模板」页编辑阈值、启停指标、另存为自定义模板。

动作矩阵：效率+质量都达标 → 加投；效率达标质量不达标 → 换素材；效率不达标质量达标 → 观察；双不达标 → 停投；关键层无法判定 → 无法诊断 / 观察（见设计文档）。

## 代码结构

```text
src/
  main/           # Electron 主进程：ipc、preload、stores/、io/
  modules/
    diagnosis/    # 诊断引擎（解析、分层、动作、置信度）
    creative/     # 创意矩阵与脚本生成
    results/      # 结果分布与看板图数据
  shared/         # 跨进程契约与字段 schema
  renderer/       # React UI：pages / components / store
config/           # Webpack 配置（Forge 引用）
tests/modules/    # 与 modules 对齐的单测
```

## 文档

| 文档 | 说明 |
|------|------|
| [产品 PRD](docs/PRD.md) | 需求、范围、验收与路线图 |
| [架构 ADR](docs/ADR.md) | 技术决策、模块边界与代码地图 |
| [用户手册](docs/user-manual.md) | 安装、导入、结果解读与模板使用 |

历史设计稿与实现计划（superpowers）：

- [产品设计](docs/superpowers/specs/2026-07-30-creative-placement-diagnosis-design.md)
- [工作台体验增强](docs/superpowers/specs/2026-07-30-workbench-ux-enhancement-design.md)
- [结果多视图看板](docs/superpowers/specs/2026-07-31-results-dashboard-views-design.md)
- [实现计划](docs/superpowers/plans/2026-07-30-creative-placement-diagnosis.md)

## 非目标（MVP）

不做分日趋势、综合打分、服务端拉数、多人协作等（见设计文档 §1.4）。
