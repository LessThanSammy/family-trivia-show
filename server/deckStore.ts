import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Question } from '../shared/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '../data');
const DECKS_FILE = path.join(DATA_DIR, 'decks.json');

export class DeckStore {
  private decks: Record<string, Question[]> = {};

  constructor() {
    this.load();
  }

  private load() {
    try {
      if (!fs.existsSync(DECKS_FILE)) return;
      const raw = fs.readFileSync(DECKS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, Question[]>;
      if (parsed && typeof parsed === 'object') {
        for (const [name, qs] of Object.entries(parsed)) {
          if (name && Array.isArray(qs) && qs.length > 0) {
            this.decks[name] = qs;
          }
        }
      }
    } catch {
      // Ignore corrupt file on first boot
    }
  }

  private persist() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DECKS_FILE, JSON.stringify(this.decks, null, 2), 'utf8');
  }

  getAllDecks(): Record<string, Question[]> {
    return { ...this.decks };
  }

  listDeckNames(): string[] {
    return Object.keys(this.decks);
  }

  getDeck(name: string): Question[] | undefined {
    const qs = this.decks[name];
    return qs ? qs.map((q) => ({ ...q, options: q.options ? [...q.options] : undefined })) : undefined;
  }

  saveDeck(name: string, questions: Question[]) {
    const cleanName = name.trim() || 'Custom Deck';
    this.decks[cleanName] = questions.map((q) => ({
      ...q,
      options: q.options ? [...q.options] : undefined,
    }));
    this.persist();
  }

  mergeDecks(incoming: Record<string, Question[]>) {
    let changed = false;
    for (const [name, qs] of Object.entries(incoming)) {
      if (name && Array.isArray(qs) && qs.length > 0) {
        this.decks[name] = qs.map((q) => ({
          ...q,
          options: q.options ? [...q.options] : undefined,
        }));
        changed = true;
      }
    }
    if (changed) this.persist();
  }
}
