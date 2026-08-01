# 素材投放诊断

本地 Electron 桌面工具：一面做 **素材投放结果诊断**，一面做 **创意脚本生成**（标签池驱动）。数据保存在本机 SQLite，不依赖服务端。

## 环境

- Node.js 18+（建议 LTS）
- Windows / macOS / Linux

## 快速开始

```bash
npm install
npm start
```

| 命令 | 说明 |
|------|------|
| `npm start` | 开发启动 |
| `npm test` | Jest 单测 |
| `npm run lint` | ESLint |
| `npm run package` | Forge 打包 |
| `npm run make` | 生成安装包 |

端到端样例（可选）：

```bash
set SAMPLE_XLSX=你的样例.xlsx
npm test -- tests/e2e/acceptance-smoke.test.ts
```

## 功能概览

| 模块 | 说明 |
|------|------|
| **创意生成** | 标签定位 → 策划 / 分镜 / 资产 / 投放埋点 → 导出；完成后进可编辑文档页 |
| **分析工作** | 导入 xlsx/csv，按策略模板给出加投 / 观察 / 停投 / 换素材 / 无法诊断 |
| **标签池** | 钩子 / 市场 / 受众 / 渠道 / 语言等；启用集驱动创意页选项 |
| **策略模板** | 内置三套 + 自定义阈值 |
| **设置** | 皮肤、AI、导出模板、本地数据目录 |

侧栏顺序：**创意生成 → 分析工作 → 标签池 → 策略模板**（设置在底栏）。

## 导入格式（分析工作）

支持 `.xlsx` / `.xls` / `.csv`，单文件 ≤ **20MB**。必填维度：广告素材列（`creative`）。字段别名见 `src/shared/schema.ts`。

## 本地数据

路径：`app.getPath('userData')` 下的 **`app.db`**（SQLite）。  
设置 → 数据与存储 → 可打开目录。旧版 JSON 会在首次启动时迁移并备份到 `legacy-json-backup/`。

## 代码结构

```text
src/
  main/           # Electron 主进程：ipc、preload、db/、stores/、io/
  modules/
    diagnosis/    # 诊断引擎
    creative/     # 创意脚本生成
    tag-pool/     # 标签目录与启用集
    ai/           # DeepSeek 分析
    results/      # 结果分布 / 看板数据
  shared/         # 跨进程类型与 schema
  renderer/       # React：pages / components / store / theme
config/           # Webpack（Forge）
tests/            # modules / main / e2e
docs/             # PRD · ADR · 用户手册（历史稿在 archive/）
```

## 文档

| 文档 | 说明 |
|------|------|
| [docs/README.md](docs/README.md) | 文档索引 |
| [docs/PRD.md](docs/PRD.md) | 产品需求 |
| [docs/ADR.md](docs/ADR.md) | 架构决策 |
| [docs/user-manual.md](docs/user-manual.md) | 用户手册 |

## 非目标

不做分日趋势疲劳预警、综合打分、云端同步、多人协作、手动列映射向导（详见 PRD）。
