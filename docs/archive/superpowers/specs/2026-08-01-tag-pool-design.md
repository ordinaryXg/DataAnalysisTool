# 设置：游戏品类标签池管理

> 日期：2026-08-01  
> 状态：已实现  


> 参考：`e:\工作信息\游戏品类标签池.md`  
> 入口：设置 → 标签池

## 问题

创意生成器后续将从「固定四档品类」演进为「多维度标签驱动」。当前应用内没有可启用/扩展的品类标签目录，无法为重构提供稳定数据源。

## 目标

在设置中建设**标签池**：

1. 内置目录覆盖参考文档中的主要维度与标签；
2. 用户可**启用/禁用**标签（默认启用一份手游买量常用预置子集）；
3. 用户可**新增/编辑/删除自定义标签**（名称 + 维度）；
4. 持久化到本机设置，并暴露只读查询 API（如 `getEnabledTags()`），供后续创意生成器重构接入。

成功标准：设置页可浏览全库、勾选启用、恢复预置、管理自定义标签；保存后重启仍生效；创意生成器本期行为不变。

## 非目标

- 本期不改创意生成器选型 / 矩阵逻辑
- 内置标签不可改名、不可删除
- 不同义词、代表产品编辑、从 Markdown 热更新导入
- 主品类唯一性校验、标注工作流
- 云同步 / 多用户共享标签库

## 方案（已选：设置内嵌）

| 方案 | 说明 | 结论 |
|------|------|------|
| **A. 设置内嵌** | 内置目录为代码常量；启用 id + 自定义标签写入 `AppSettings` | **采用** |
| B. 独立 JSON 库 | 单独 `tag-pool.json` + IPC | 本期不必要 |
| C. 仅静态目录 | 无自定义 | 与需求不符 |

## 数据模型

### 维度 `TagDimension`

与参考文档对齐（稳定英文 id，中文展示名）：

| id | 展示名 | 说明 |
|----|--------|------|
| `core_genre` | 核心品类 | 玩法大类；可有子分组 |
| `theme` | 题材 | 世界观/文化题材 |
| `art_style` | 美术风格 | |
| `ip` | IP 题材 | |
| `platform` | 平台/终端 | |
| `mechanic` | 玩法机制 | |
| `monetization` | 商业化 | |
| `intensity` | 强度/画像 | |
| `emerging` | 新兴/细分 | |

核心品类下的子分组 `group`（可选）：`rpg` / `strategy` / `shooter` / `action` / `adventure` / `sim` / `casual` / `sports` / `sandbox` / `social`，展示名与文档一致。

### 标签项

```ts
type TagPoolItem = {
  id: string;           // 稳定，如 core.slg / custom.xxx
  label: string;        // 2–5 字简称（展示）
  dimension: TagDimension;
  group?: string;       // 仅 core_genre 常用
  description?: string; // 内置可有；UI 本期可不展示
  builtin: boolean;
};
```

### 设置持久化（`AppSettings` 增量）

```ts
/** 已启用标签 id；缺省/非法时回落到预置启用集 */
enabledTagIds: string[];
/** 用户自定义标签（不含 builtin） */
customTags: Array<{
  id: string;
  label: string;
  dimension: TagDimension;
}>;
```

归一化规则：

- `customTags`：去重 id；过滤未知 dimension；`label` trim 后非空；
- `enabledTagIds`：只保留「内置 id ∪ 自定义 id」中存在的项；
- `DEFAULT_APP_SETTINGS.enabledTagIds` = 预置启用集副本（首次安装即预置）；
- 用户保存「全部禁用」后可为 `[]`，再次加载必须保留空数组，不得悄悄回填预置（仅「恢复预置」按钮可写回预置）。

### 模块 API（`src/modules/tag-pool/`）

| 函数 | 职责 |
|------|------|
| `listBuiltinTags()` | 返回内置全量 |
| `getPresetEnabledTagIds()` | 预置启用 id 列表 |
| `resolveTagCatalog(settings)` | 内置 ⊕ 自定义 → 完整目录 |
| `getEnabledTags(settings)` | 目录中 `enabledTagIds` 对应项 |
| `restorePresetEnabledState(customTags)` | 启用 = 预置 ∩ 内置；**所有自定义 id 禁用**（标签保留） |

标签 id 约定：

- 内置：`{dimensionShort}.{slug}`，如 `core.slg`、`theme.xianxia`、`platform.mobile`
- 自定义：`custom.{nanoid或时间戳}`

## 默认预置启用集

面向手游买量常见标签（实现时固化为常量，可微调但需测）。建议至少包含：

**核心品类：** SLG、沙盘策略、MOBA、大逃杀、FPS、三消、合成消除、超休闲、放置RPG、卡牌RPG、塔防、自走棋、派对游戏、吸血鬼幸存者Like（或割草/Roguelite 中与买量相关的子集）、跑酷、恋爱养成  

**题材：** 二次元、仙侠、武侠、三国、奇幻、军事、末日/废土、国漫风  

**平台：** 手游、小游戏、跨平台  

**强度/画像：** 重度、中度、轻度、超休闲、女性向、二次元向  

**商业化：** IAP、IAA、混合变现、赛季通行证、抽卡付费  

**机制：** PVE、PVP、抽卡/扭蛋、养成、赛季制、UGC/DIY（若文档有对应项）  

**新兴（少量）：** 蛋仔派对Like、三消+X、放置+X  

未列入预置的内置标签默认**禁用**，仍可在 UI 中开启。

## 设置 UI

### 导航

设置左侧一级菜单新增 **标签池**（建议放在「创意生成器」附近），`SettingsSectionId = 'tag-pool'`。

### 面板行为

- 顶栏：搜索（按 label / id）、已启用数量、`全选当前筛选`、`全部禁用`、`恢复预置`
- **恢复预置（方案 B）**：
  - 内置：启用状态 = 预置集；
  - 自定义：标签保留，全部改为禁用；
  - 需保存后才持久化（与导出模板「填入后保存」一致），或面板内直接改 form 字段并提示「请保存设置生效」
- 主体：按维度 `Collapse`；核心品类内再按 `group` 分组
- 每项：Switch（启用）+ 标签名；自定义项额外提供编辑名称、删除
- **新增标签**：Modal/抽屉 — 名称 + 维度；创建后默认**启用**并加入 `customTags`
- 与设置页统一「保存设置」按钮提交（`enabledTagIds` + `customTags` 走现有 `saveSettings`）

### 校验

- 自定义名称非空、建议 ≤ 12 字（软提示即可）
- 同维度下与已有 label 重名时警告（允许保存，避免过严）

## 与现有系统关系

| 系统 | 关系 |
|------|------|
| 创意生成器 `CreativeGenre` 四档 | 本期不动；重构时改为读取 `getEnabledTags` |
| 导出模板 / AI 设置 | 无关 |
| `AppSettings` | 增加两字段并在 `mergeAppSettings` 中归一化 |

## 测试要点

- 内置目录非空，预置 id 均存在于内置集
- `mergeAppSettings`：非法 id 剔除；缺省启用 = 预置
- `restorePresetEnabledState`：自定义保留且不在启用列表
- 自定义增删后 `resolveTagCatalog` / `getEnabledTags` 正确

## 实现顺序（摘要）

1. `tag-pool` 模块：类型、内置数据（自文档整理）、预置集、查询与恢复函数  
2. `AppSettings` + merge 归一化  
3. 设置页「标签池」面板  
4. 单测覆盖预置与恢复逻辑  

## 决策记录

| 项 | 结论 |
|----|------|
| 默认启用 | 预置常用子集（方案 C） |
| 自定义 | 允许；字段仅名称 + 维度（方案 A） |
| 内置可变性 | 仅启用/禁用（方案 A） |
| 恢复预置 | 内置回预置；自定义保留但全部禁用（方案 B） |
| 存储 | 设置内嵌（方案 A） |
