import type { AppDatabase } from '../db/database';
import { mergeAppSettings, type AppSettings } from '../../shared/settings';

export class SettingsStore {
  private readonly db: AppDatabase;
  private data: AppSettings;

  constructor(db: AppDatabase) {
    this.db = db;
    this.data = mergeAppSettings();
  }

  load(): AppSettings {
    const row = this.db
      .prepare('SELECT payload_json FROM app_settings WHERE id = 1')
      .get() as { payload_json: string } | undefined;
    if (!row) {
      this.persist();
      return this.get();
    }
    try {
      const raw = JSON.parse(row.payload_json) as Partial<AppSettings>;
      this.data = mergeAppSettings(raw);
    } catch {
      this.data = mergeAppSettings();
      this.persist();
    }
    return this.get();
  }

  get(): AppSettings {
    return { ...this.data };
  }

  /** 标签池相关轻量切片（避免 IPC 克隆整份 settings） */
  getTagPoolSlice(): {
    enabledTagIds: string[];
    customTags: AppSettings['customTags'];
    removedTagIds: string[];
    creativeExportTemplate: string;
  } {
    return {
      enabledTagIds: this.data.enabledTagIds,
      customTags: this.data.customTags,
      removedTagIds: this.data.removedTagIds,
      creativeExportTemplate: this.data.creativeExportTemplate,
    };
  }

  save(next: AppSettings | Partial<AppSettings>): AppSettings {
    this.data = mergeAppSettings({ ...this.data, ...next });
    this.persist();
    return this.get();
  }

  /** 局部合并写入（调用方只传脏字段） */
  patch(partial: Partial<AppSettings>): AppSettings {
    return this.save(partial);
  }

  private persist(): void {
    this.db
      .prepare(
        `INSERT INTO app_settings (id, payload_json) VALUES (1, ?)
         ON CONFLICT(id) DO UPDATE SET payload_json = excluded.payload_json`,
      )
      .run(JSON.stringify(this.data));
  }
}
