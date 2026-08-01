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

  save(next: AppSettings): AppSettings {
    this.data = mergeAppSettings(next);
    this.persist();
    return this.get();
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
