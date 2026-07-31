import { app } from 'electron';
import fs from 'fs';
import path from 'path';
import { mergeAppSettings, type AppSettings } from '../../shared/settings';

export class SettingsStore {
  private readonly filePath: string;
  private data: AppSettings;

  constructor(filePath?: string) {
    this.filePath = filePath ?? path.join(app.getPath('userData'), 'app-settings.json');
    this.data = mergeAppSettings();
  }

  load(): AppSettings {
    if (!fs.existsSync(this.filePath)) {
      this.persist();
      return this.get();
    }
    try {
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Partial<AppSettings>;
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
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
  }
}
