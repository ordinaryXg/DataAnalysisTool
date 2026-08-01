# SQLite 本地持久化设计

> 日期：2026-08-01  
> 状态：已批准（A + 1）

## 目标

将现有 JSON 文件持久化迁移为 **better-sqlite3** 单库存储，**IPC / preload / shared 类型不变**。

## 非目标

- 不拆分 workbench rows/results 为规范化表（本期整包 JSON）
- 不改渲染进程 API
- 不做云同步

## 存储位置

`{userData}/app.db`

## Schema

```sql
CREATE TABLE IF NOT EXISTS kv (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS app_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  payload_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS strategy_templates (
  id TEXT PRIMARY KEY,
  builtin INTEGER NOT NULL DEFAULT 0,
  payload_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workbench_sessions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  source_file_name TEXT NOT NULL DEFAULT '',
  template_id TEXT NOT NULL DEFAULT '',
  row_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  payload_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS creative_sessions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  has_script INTEGER NOT NULL DEFAULT 0,
  concept_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  payload_json TEXT NOT NULL
);
```

`kv` keys：`active_workbench_id`、`active_creative_id`、`active_template_id`。

## Store 边界

四个 Store 构造改为注入 `Database`（或打开同一 `app.db`）。对外方法签名保持不变。

## JSON → SQLite 迁移

启动时：若库中无业务数据且存在旧 JSON 路径，则导入后将旧文件移至 `{userData}/legacy-json-backup/`。

## 打包

- 依赖 `better-sqlite3`
- Webpack main external + AutoUnpackNatives
