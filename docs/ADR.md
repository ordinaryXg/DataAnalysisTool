# 架构 ADR：素材投放诊断

> ADR-001 · 状态：现行  
> 更新日期：2026-08-01  
> 说明：按当前代码校准；历史稿见 [archive/superpowers](./archive/superpowers/)

---

## 背景

交付本地桌面工具：导入素材汇总表做阈值诊断，并支持标签池驱动的创意脚本生成。技术栈选用 Electron + React，刻意裁剪网关/Agent/云同步等能力。

---

## 决策

### ADR-001.1 产品形态：Electron 本地应用

**决策：** Electron（Forge + Webpack）打包；数据本地处理，无账号与服务端。

**后果：** 需维护多平台打包；无云端同步。

---

### ADR-001.2 诊断策略：漏斗分层阈值

**决策：** 引擎按「效率层 → 质量层 → 动作矩阵」执行；模板暴露「指标启用 + 比较符 + 阈值」。

**后果：** 动作固定五类枚举；综合打分延后。

---

### ADR-001.3 进程与模块边界

```text
┌──────────────────────────────────────────────────────────────┐
│  Renderer（React + HashRouter）                                │
│  创意生成 | 分析工作 | 标签池 | 策略模板 | 设置                 │
└─────────────┬──────────────────────────────────▲─────────────┘
              │ preload IPC                       │
┌─────────────▼──────────────────────────────────┴─────────────┐
│  Main：ipc · db(SQLite) · stores · io                          │
└─────────────┬────────────────────────────────────────────────┘
              │ 纯函数
┌─────────────▼────────────────────────────────────────────────┐
│  modules：diagnosis · creative · tag-pool · ai · results       │
└──────────────────────────────────────────────────────────────┘
```

| 模块 | 职责 |
|------|------|
| `src/shared` | schema、类型、导入限制、会话/设置契约 |
| `src/modules/diagnosis` | 解析、分层诊断、模板、漏斗/置信度 |
| `src/modules/creative` | 60s 脚本生成与导出模板 |
| `src/modules/tag-pool` | 内置标签、启用集、定位默认同步 |
| `src/modules/ai` | DeepSeek 单条/组合分析 |
| `src/modules/results` | 结果分布与看板图数据 |
| `src/main/db` | SQLite 打开、schema、JSON→DB 迁移 |
| `src/main/stores` | 设置 / 模板 / 工作台 / 创意会话 |
| `src/renderer` | 页面与交互；算法不进 UI |

**刻意不做：** gateway、agent、飞书桥、向量库、云同步。

---

### ADR-001.4 技术选型

| 项 | 选择 | 说明 |
|----|------|------|
| 壳 | Electron + Forge + Webpack | 桌面打包 |
| UI | React 19 + Ant Design 5 | 中文桌面表单/表格 |
| 路由 | HashRouter | 适配 Electron |
| 状态 | Zustand | 渲染进程会话态 |
| 表格解析 | xlsx + papaparse | |
| 持久化 | better-sqlite3 → `userData/app.db` | 会话整包 JSON 列；旧 JSON 一次性迁移 |
| AI | DeepSeek HTTP API | 密钥仅存本机 |
| 测试 | Jest | modules / main / e2e |

---

### ADR-001.5 导入映射

**决策：** 默认别名自动映射；**无**手动列映射向导。无法映射 `creative` 则整表失败。

**边界：** 单文件 ≤20MB；行级缺指标不阻断整表。

---

### ADR-001.6 界面信息架构

**决策（现行）：**

| 顺序 | 入口 | 路由 |
|------|------|------|
| 1 | 创意生成（含会话列表） | `/creative-gen`、`/creative-gen/result` |
| 2 | 分析工作（含子工作台） | `/`、`/detail/:index` |
| 3 | 标签池 | `/tag-pool` |
| 4 | 策略模板 | `/templates` |
| 底栏 | 设置 | `/settings` |

创意：有脚本的会话打开完整文档页并可直接编辑；无脚本走分步向导。

---

### ADR-001.7 数据约定

- 比率字段存 **0–1**；导入时规范化百分数。  
- 动作枚举：`scale_up` | `watch` | `pause` | `replace` | `undetermined`。  
- 持久化：单库 `app.db`；表含 `kv`、`app_settings`、`strategy_templates`、`workbench_sessions`、`creative_sessions`。  
- 业务对象仍以 JSON 序列化进 `payload_json`（最小迁移成本）。  
- 内置策略模板由代码 ensure；用户模板可增删改。  
- 预留未来 remote 适配器：输出与 import 相同的标准化行。

---

## 代码地图

```text
src/
  shared/
  main/       index, preload, ipc, db/, stores/, io/
  modules/    diagnosis/, creative/, tag-pool/, ai/, results/
  renderer/   App, pages/*, components/*, store/*, theme/
tests/
  modules/  main/  e2e/
docs/
  PRD.md  ADR.md  user-manual.md  README.md
  archive/superpowers/   # 历史 specs/plans
```

---

## 相关文档

- [产品 PRD](./PRD.md)  
- [用户手册](./user-manual.md)  
- [文档索引](./README.md)  
- [历史归档](./archive/superpowers/)  
