import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { normalizeFontDisplay, STARTER_THEMES } from '../shared/themes.js';
import type { ThemeConfig } from '../shared/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');
const THEMES_FILE = path.join(DATA_DIR, 'themes.json');

export class ThemeStore {
  private customThemes = new Map<string, ThemeConfig>();

  constructor() {
    this.load();
  }

  private load() {
    try {
      if (!fs.existsSync(THEMES_FILE)) return;
      const raw = fs.readFileSync(THEMES_FILE, 'utf8');
      const parsed = JSON.parse(raw) as ThemeConfig[];
      for (const t of parsed) {
        if (t?.id) {
          this.customThemes.set(t.id, {
            ...t,
            fontDisplay: normalizeFontDisplay(t.fontDisplay),
            isCustom: true,
          });
        }
      }
    } catch {
      // Ignore corrupt file on first boot
    }
  }

  private persist() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(
      THEMES_FILE,
      JSON.stringify(Array.from(this.customThemes.values()), null, 2),
      'utf8'
    );
  }

  listThemes(): ThemeConfig[] {
    const merged = new Map<string, ThemeConfig>();
    for (const t of Object.values(STARTER_THEMES)) {
      merged.set(t.id, t);
    }
    for (const t of this.customThemes.values()) {
      merged.set(t.id, t);
    }
    return Array.from(merged.values());
  }

  getTheme(id: string): ThemeConfig {
    return (
      this.customThemes.get(id) ??
      STARTER_THEMES[id] ??
      STARTER_THEMES.christmas
    );
  }

  saveTheme(theme: ThemeConfig): ThemeConfig {
    const cleanId =
      theme.id
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .slice(0, 40) || `custom-${Date.now()}`;
    const saved: ThemeConfig = {
      ...theme,
      id: cleanId,
      fontDisplay: normalizeFontDisplay(theme.fontDisplay),
      isCustom: !STARTER_THEMES[cleanId],
    };
    this.customThemes.set(cleanId, saved);
    this.persist();
    return saved;
  }

  deleteTheme(id: string): boolean {
    if (STARTER_THEMES[id]) return false;
    const ok = this.customThemes.delete(id);
    if (ok) this.persist();
    return ok;
  }

  resetPresetTheme(id: string): ThemeConfig | undefined {
    if (!STARTER_THEMES[id]) return undefined;
    this.customThemes.delete(id);
    this.persist();
    return STARTER_THEMES[id];
  }

  importThemes(themes: ThemeConfig[]): number {
    let count = 0;
    for (const t of themes) {
      if (t && t.id && t.name) {
        this.saveTheme(t);
        count++;
      }
    }
    return count;
  }
}
