import express from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { Server } from 'socket.io';
import { GameEngine } from './gameEngine.js';
import { DeckStore } from './deckStore.js';
import {
  buildExportMasterWorkbookBuffer,
  buildMasterTemplateBuffer,
  fetchGoogleSheetDeck,
  parseWorkbookBuffer,
} from './deckParser.js';
import { factCheckQuestions } from './factChecker.js';
import type {
  AvatarConfig,
  ExpressionType,
  Question,
  RoomSettings,
  ThemeConfig,
} from '../shared/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load local .env file if present (without overriding env vars already set by Render/shell)
const envPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '16mb' }));

// Optional IP allowlist when ALLOWED_IPS env var is configured (e.g. "73.12.34.56,127.0.0.1")
const allowedIps = (process.env.ALLOWED_IPS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
if (allowedIps.length > 0) {
  app.use((req, res, next) => {
    const forwarded = String(req.headers['x-forwarded-for'] ?? '').split(',')[0].trim();
    const ip = forwarded || req.socket.remoteAddress || '';
    if (allowedIps.some((allowed) => ip.includes(allowed))) {
      next();
      return;
    }
    res.status(403).send('Access restricted to approved home IP addresses.');
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
});

const engine = new GameEngine(
  (roomCode) => broadcastRoom(roomCode),
  (roomCode, event, payload) => {
    io.to(`room:${roomCode}`).emit(event, payload);
    io.to(`host:${roomCode}`).emit(event, payload);
  }
);

// Option A Master Workbook persistent cache: stores all selectable Question Deck tabs on disk (data/decks.json)
const deckStore = new DeckStore();
const activeDeckNameByRoom: Record<string, string> = {};

export interface SheetSyncResult {
  synced: boolean;
  updated: string[];
  reason?: 'local_only' | 'error';
  error?: string;
}

async function uploadImageToDriveViaWebhook(
  dataUrl: string,
  filename?: string
): Promise<{ url: string; hosted: 'drive' | 'local'; error?: string }> {
  const webhookUrl = (process.env.SHEET_WEBHOOK_URL ?? '').trim();
  if (!webhookUrl || !dataUrl.startsWith('data:image/')) {
    return { url: dataUrl, hosted: 'local' };
  }
  try {
    const resp = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: (process.env.SHEET_WEBHOOK_SECRET ?? '').trim(),
        action: 'upload_image',
        dataUrl,
        filename: filename || `trivia-${Date.now()}.png`,
      }),
      signal: AbortSignal.timeout(20000),
    });
    const data = (await resp.json()) as { ok?: boolean; url?: string; error?: string };
    if (resp.ok && data.ok && data.url) {
      return { url: data.url, hosted: 'drive' };
    }
    return { url: dataUrl, hosted: 'local', error: data.error ?? `HTTP ${resp.status}` };
  } catch (err) {
    return {
      url: dataUrl,
      hosted: 'local',
      error: err instanceof Error ? err.message : 'Drive upload failed',
    };
  }
}

async function syncToGoogleSheet(opts: {
  themes?: ThemeConfig[];
  deckName?: string;
  questions?: Question[];
}): Promise<SheetSyncResult> {
  const webhookUrl = (process.env.SHEET_WEBHOOK_URL ?? '').trim();
  if (!webhookUrl) {
    return { synced: false, updated: [], reason: 'local_only' };
  }

  try {
    // Auto-host any remaining local data:image URLs in Google Drive before writing to Sheets
    let themesToSend = opts.themes;
    if (themesToSend && themesToSend.length > 0) {
      const hostedThemes: ThemeConfig[] = [];
      for (const t of themesToSend) {
        let updatedTheme = t;
        if (t.logoImageUrl?.startsWith('data:image/')) {
          const up = await uploadImageToDriveViaWebhook(t.logoImageUrl, `logo-${t.id}.png`);
          if (up.hosted === 'drive') {
            updatedTheme = { ...updatedTheme, logoImageUrl: up.url };
            engine.themeStore.saveTheme(updatedTheme);
          }
        }
        if (updatedTheme.backgroundImageUrl?.startsWith('data:image/')) {
          const up = await uploadImageToDriveViaWebhook(
            updatedTheme.backgroundImageUrl,
            `theme-bg-${t.id}.png`
          );
          if (up.hosted === 'drive') {
            updatedTheme = { ...updatedTheme, backgroundImageUrl: up.url };
            engine.themeStore.saveTheme(updatedTheme);
          }
        }
        hostedThemes.push(updatedTheme);
      }
      themesToSend = hostedThemes;
    }

    let questionsToSend = opts.questions;
    if (questionsToSend && questionsToSend.length > 0 && opts.deckName) {
      let anyHosted = false;
      const hostedQuestions: Question[] = [];
      for (const q of questionsToSend) {
        let nextQ = q;
        if (q.media?.startsWith('data:image/')) {
          const up = await uploadImageToDriveViaWebhook(q.media, `clue-${q.id}.png`);
          if (up.hosted === 'drive') {
            nextQ = { ...nextQ, media: up.url };
            anyHosted = true;
          }
        }
        if (nextQ.questionBackground?.startsWith('data:image/')) {
          const up = await uploadImageToDriveViaWebhook(
            nextQ.questionBackground,
            `qbg-${q.id}.png`
          );
          if (up.hosted === 'drive') {
            nextQ = { ...nextQ, questionBackground: up.url };
            anyHosted = true;
          }
        }
        hostedQuestions.push(nextQ);
      }
      questionsToSend = hostedQuestions;
      if (anyHosted) {
        deckStore.saveDeck(opts.deckName, hostedQuestions);
      }
    }

    const resp = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: (process.env.SHEET_WEBHOOK_SECRET ?? '').trim(),
        ...(themesToSend ? { themes: themesToSend } : {}),
        ...(opts.deckName && questionsToSend ? { deckName: opts.deckName, questions: questionsToSend } : {}),
      }),
      signal: AbortSignal.timeout(15000),
    });
    const data = (await resp.json()) as { ok?: boolean; updated?: string[]; error?: string };
    if (!resp.ok || !data.ok) {
      throw new Error(data.error ?? `Webhook returned HTTP ${resp.status}`);
    }
    return { synced: true, updated: data.updated ?? [] };
  } catch (err) {
    return {
      synced: false,
      updated: [],
      reason: 'error',
      error: err instanceof Error ? err.message : 'Sheet sync failed',
    };
  }
}

async function syncMasterSheetOnBoot() {
  const masterUrl = (process.env.MASTER_SHEET_URL ?? '').trim();
  if (!masterUrl) return;
  try {
    const parsed = await fetchGoogleSheetDeck(masterUrl);
    if (parsed.themes.length > 0) {
      engine.themeStore.importThemes(parsed.themes);
    }
    if (parsed.deckNames.length > 0) {
      deckStore.mergeDecks(parsed.decks);
    }
    console.log(
      `[master-sheet] Auto-loaded ${parsed.themes.length} themes & ${parsed.deckNames.length} decks (${parsed.deckNames.join(', ')})`
    );
  } catch (err) {
    console.warn('[master-sheet] Startup sync skipped:', err instanceof Error ? err.message : err);
  }
}
void syncMasterSheetOnBoot();

function broadcastRoom(roomCode: string) {
  const room = engine.getRoom(roomCode);
  if (!room) return;
  io.to(`room:${roomCode}`).emit('room_state', engine.getPublicState(room));
  io.to(`host:${roomCode}`).emit('host_state', engine.getHostState(room));
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'family-trivia-show' });
});

const NETWORK_CONFIG_PATH = path.resolve(__dirname, '../data/network.json');

function loadLanIpOverride(): string | null {
  try {
    if (!fs.existsSync(NETWORK_CONFIG_PATH)) return null;
    const raw = JSON.parse(fs.readFileSync(NETWORK_CONFIG_PATH, 'utf8')) as { lanIpOverride?: string };
    const val = String(raw?.lanIpOverride ?? '').trim();
    return val || null;
  } catch {
    return null;
  }
}

function saveLanIpOverride(lanIp: string | null): void {
  const dir = path.dirname(NETWORK_CONFIG_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    NETWORK_CONFIG_PATH,
    JSON.stringify({ lanIpOverride: lanIp ?? '' }, null, 2),
    'utf8'
  );
}

function getNetworkInfo() {
  const nets = os.networkInterfaces();
  const ipv4Addrs: string[] = [];
  for (const addrs of Object.values(nets)) {
    for (const addr of addrs ?? []) {
      if (addr.family === 'IPv4' && !addr.internal) {
        ipv4Addrs.push(addr.address);
      }
    }
  }
  const nonCrostini = ipv4Addrs.find((ip) => !ip.startsWith('100.115.92.')) ?? null;
  const detectedIp = nonCrostini ?? ipv4Addrs[0] ?? null;
  const isCrostini =
    fs.existsSync('/dev/.cros_milestone') ||
    (ipv4Addrs.length > 0 && ipv4Addrs.every((ip) => ip.startsWith('100.115.92.')));

  const savedOverride = loadLanIpOverride();
  const envOverride = (process.env.LAN_IP ?? '').trim() || null;
  const lanIpOverride = savedOverride ?? envOverride;
  const lanIp = lanIpOverride ?? (isCrostini ? null : detectedIp);

  return {
    lanIp,
    detectedIp,
    isCrostini,
    lanIpOverride,
    port: Number(process.env.PORT ?? 3001),
  };
}

app.get('/api/network-info', (_req, res) => {
  res.json(getNetworkInfo());
});

app.post('/api/network-info', (req, res) => {
  const raw = String(req.body?.lanIp ?? '').trim();
  if (raw && !/^[a-zA-Z0-9.-]+$/.test(raw)) {
    res.status(400).json({ ok: false, error: 'Please enter a valid IP address (for example: 192.168.1.42).' });
    return;
  }
  saveLanIpOverride(raw || null);
  const info = getNetworkInfo();
  io.emit('network_info_updated', info);
  res.json({ ok: true, ...info });
});

app.post('/api/host/auth', (req, res) => {
  const expectedPin = (process.env.HOST_PIN ?? '1234').trim();
  const submitted = String(req.body?.pin ?? '').trim();
  if (!expectedPin || submitted === expectedPin) {
    res.json({ ok: true });
    return;
  }
  res.status(401).json({ ok: false, error: 'Incorrect Host PIN.' });
});

app.get('/api/template.xlsx', (_req, res) => {
  const buf = buildMasterTemplateBuffer(engine.themeStore.listThemes());
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="family-trivia-master-template.xlsx"'
  );
  res.send(buf);
});

app.get('/api/export-master.xlsx', (req, res) => {
  const roomCode = String(req.query.roomCode ?? '').toUpperCase();
  const room = roomCode ? engine.getRoom(roomCode) : undefined;
  const activeDeckName =
    (roomCode ? activeDeckNameByRoom[roomCode] : undefined) || room?.activeDeckName;
  const buf = buildExportMasterWorkbookBuffer(
    engine.themeStore.listThemes(),
    deckStore.getAllDecks(),
    activeDeckName,
    room?.questions
  );
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="Stellas-Family-Trivia-Updated.xlsx"'
  );
  res.send(buf);
});

app.get('/api/decks', (req, res) => {
  const roomCode = String(req.query.roomCode ?? '').toUpperCase();
  const room = roomCode ? engine.getRoom(roomCode) : undefined;
  res.json({
    ok: true,
    deckNames: deckStore.listDeckNames(),
    selectedDeckName:
      (roomCode ? activeDeckNameByRoom[roomCode] : '') || room?.activeDeckName || '',
    webhookConfigured: Boolean((process.env.SHEET_WEBHOOK_URL ?? '').trim()),
    masterSheetUrl: (process.env.MASTER_SHEET_URL ?? '').trim(),
  });
});

app.post('/api/decks/select', async (req, res) => {
  const roomCode = String(req.body?.roomCode ?? '').toUpperCase();
  const deckName = String(req.body?.deckName ?? '').trim();
  const qs = deckStore.getDeck(deckName);
  if (!qs || qs.length === 0) {
    res.status(404).json({ ok: false, error: `Deck "${deckName}" not found.` });
    return;
  }
  if (roomCode && engine.loadDeck(roomCode, qs, undefined, deckName)) {
    activeDeckNameByRoom[roomCode] = deckName;
    broadcastRoom(roomCode);
  }
  const factCheck = await factCheckQuestions(qs);
  res.json({
    ok: true,
    selectedDeckName: deckName,
    deckNames: deckStore.listDeckNames(),
    count: qs.length,
    questions: qs,
    factCheck,
  });
});

app.post('/api/decks/import-sheet', async (req, res) => {
  try {
    const roomCode = String(req.body?.roomCode ?? '').toUpperCase();
    const url = String(req.body?.url ?? '').trim();
    const deckName = String(req.body?.deckName ?? '').trim() || undefined;
    const overwriteThemes = Boolean(req.body?.importThemes);
    const parsed = await fetchGoogleSheetDeck(url, deckName);
    const themesLoaded =
      overwriteThemes && parsed.themes.length > 0
        ? engine.themeStore.importThemes(parsed.themes)
        : 0;
    if (parsed.deckNames.length > 0) {
      deckStore.mergeDecks(parsed.decks);
    }
    if (roomCode && parsed.questions.length > 0) {
      engine.loadDeck(roomCode, parsed.questions, undefined, parsed.selectedDeckName);
      if (parsed.selectedDeckName) activeDeckNameByRoom[roomCode] = parsed.selectedDeckName;
    }
    if (roomCode) broadcastRoom(roomCode);
    const factCheck =
      parsed.questions.length > 0
        ? await factCheckQuestions(parsed.questions)
        : { usedGemini: false, items: [] };
    res.json({
      ok: true,
      themesLoaded,
      deckNames: deckStore.listDeckNames(),
      selectedDeckName: parsed.selectedDeckName,
      count: parsed.questions.length,
      questions: parsed.questions,
      factCheck,
    });
  } catch (err) {
    res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'Import failed' });
  }
});

app.post('/api/decks/import-file', async (req, res) => {
  try {
    const roomCode = String(req.body?.roomCode ?? '').toUpperCase();
    const base64 = String(req.body?.base64 ?? '');
    const deckName = String(req.body?.deckName ?? '').trim() || undefined;
    const overwriteThemes = Boolean(req.body?.importThemes);
    if (!base64) throw new Error('No file data provided.');
    const parsed = parseWorkbookBuffer(Buffer.from(base64, 'base64'), deckName);
    const themesLoaded =
      overwriteThemes && parsed.themes.length > 0
        ? engine.themeStore.importThemes(parsed.themes)
        : 0;
    if (parsed.deckNames.length > 0) {
      deckStore.mergeDecks(parsed.decks);
    }
    if (roomCode && parsed.questions.length > 0) {
      engine.loadDeck(roomCode, parsed.questions, undefined, parsed.selectedDeckName);
      if (parsed.selectedDeckName) activeDeckNameByRoom[roomCode] = parsed.selectedDeckName;
    }
    if (roomCode) broadcastRoom(roomCode);
    const factCheck =
      parsed.questions.length > 0
        ? await factCheckQuestions(parsed.questions)
        : { usedGemini: false, items: [] };
    res.json({
      ok: true,
      themesLoaded,
      deckNames: deckStore.listDeckNames(),
      selectedDeckName: parsed.selectedDeckName,
      count: parsed.questions.length,
      questions: parsed.questions,
      factCheck,
    });
  } catch (err) {
    res.status(400).json({ ok: false, error: err instanceof Error ? err.message : 'File parse failed' });
  }
});

app.post('/api/sheets/push', async (req, res) => {
  const webhookUrl = (process.env.SHEET_WEBHOOK_URL ?? '').trim();
  if (!webhookUrl) {
    res.status(400).json({
      ok: false,
      error:
        'SHEET_WEBHOOK_URL is not configured yet. Deploy google-apps-script/Code.gs in your Google Sheet and set SHEET_WEBHOOK_URL in .env.',
    });
    return;
  }
  const roomCode = String(req.body?.roomCode ?? '').toUpperCase();
  const room = roomCode ? engine.getRoom(roomCode) : undefined;
  const deckName =
    String(req.body?.deckName ?? '').trim() ||
    (roomCode ? activeDeckNameByRoom[roomCode] : '') ||
    room?.activeDeckName ||
    deckStore.listDeckNames()[0] ||
    '';

  const sync = await syncToGoogleSheet({
    themes: engine.themeStore.listThemes(),
    deckName,
    questions: room?.questions ?? [],
  });
  if (!sync.synced) {
    res.status(500).json({ ok: false, error: sync.error ?? 'Push failed' });
    return;
  }
  if (roomCode) broadcastRoom(roomCode);
  res.json({ ok: true, updated: sync.updated });
});

app.post('/api/media/upload', async (req, res) => {
  const dataUrl = String(req.body?.dataUrl ?? '').trim();
  const filename = String(req.body?.filename ?? '').trim() || undefined;
  if (!dataUrl.startsWith('data:image/')) {
    res.status(400).json({ ok: false, error: 'Invalid image data URL.' });
    return;
  }
  const result = await uploadImageToDriveViaWebhook(dataUrl, filename);
  res.json({ ok: true, ...result });
});

app.post('/api/themes/save', async (req, res) => {
  const roomCode = String(req.body?.roomCode ?? '').toUpperCase();
  const theme = req.body?.theme as ThemeConfig | undefined;
  if (!theme || !theme.name) {
    res.status(400).json({ ok: false, error: 'Missing theme payload.' });
    return;
  }
  const saved = roomCode
    ? engine.saveAndApplyTheme(roomCode, theme)
    : engine.themeStore.saveTheme(theme);
  if (!saved) {
    res.status(404).json({ ok: false, error: 'Room not found.' });
    return;
  }
  if (roomCode) broadcastRoom(roomCode);
  const sync = await syncToGoogleSheet({ themes: engine.themeStore.listThemes() });
  if (roomCode && sync.synced) broadcastRoom(roomCode);
  res.json({ ok: true, theme: engine.themeStore.getTheme(saved.id), sync });
});

app.post('/api/themes/delete', async (req, res) => {
  const roomCode = String(req.body?.roomCode ?? '').toUpperCase();
  const themeId = String(req.body?.themeId ?? '').trim();
  const ok = roomCode
    ? engine.deleteTheme(roomCode, themeId)
    : engine.themeStore.deleteTheme(themeId);
  if (!ok) {
    res.status(400).json({ ok: false, error: 'Could not delete theme.' });
    return;
  }
  if (roomCode) broadcastRoom(roomCode);
  const sync = await syncToGoogleSheet({ themes: engine.themeStore.listThemes() });
  res.json({ ok: true, sync });
});

app.post('/api/themes/reset', async (req, res) => {
  const roomCode = String(req.body?.roomCode ?? '').toUpperCase();
  const themeId = String(req.body?.themeId ?? '').trim();
  const ok = roomCode
    ? engine.resetTheme(roomCode, themeId)
    : Boolean(engine.themeStore.resetPresetTheme(themeId));
  if (!ok) {
    res.status(400).json({ ok: false, error: 'Could not reset preset theme.' });
    return;
  }
  if (roomCode) broadcastRoom(roomCode);
  const sync = await syncToGoogleSheet({ themes: engine.themeStore.listThemes() });
  res.json({ ok: true, sync });
});

app.post('/api/questions/save', async (req, res) => {
  const roomCode = String(req.body?.roomCode ?? '').toUpperCase();
  const questions = req.body?.questions as Question[] | undefined;
  if (!roomCode || !Array.isArray(questions) || questions.length === 0) {
    res.status(400).json({ ok: false, error: 'Room code and at least one question are required.' });
    return;
  }
  const updated = engine.updateQuestions(roomCode, questions);
  if (!updated) {
    res.status(404).json({ ok: false, error: 'Room not found.' });
    return;
  }
  const room = engine.getRoom(roomCode);
  const deckName =
    String(req.body?.deckName ?? '').trim() ||
    activeDeckNameByRoom[roomCode] ||
    room?.activeDeckName ||
    'Sample Christmas Deck';

  deckStore.saveDeck(deckName, updated);
  activeDeckNameByRoom[roomCode] = deckName;
  broadcastRoom(roomCode);

  const sync = await syncToGoogleSheet({ deckName, questions: updated });
  if (sync.synced) {
    // Re-read in case any data: URLs were upgraded to Google Drive URLs
    const hosted = deckStore.getDeck(deckName);
    if (hosted) {
      engine.updateQuestions(roomCode, hosted);
      broadcastRoom(roomCode);
    }
  }
  res.json({ ok: true, deckName, questions: room?.questions ?? updated, sync });
});

app.post('/api/questions/factcheck', async (req, res) => {
  const question = req.body?.question as Question | undefined;
  if (!question || !question.question?.trim()) {
    res.status(400).json({ ok: false, error: 'Please enter a question to verify.' });
    return;
  }
  const factCheck = await factCheckQuestions([
    {
      ...question,
      id: question.id || 'draft-q',
    },
  ]);
  res.json({
    ok: true,
    usedGemini: factCheck.usedGemini,
    item: factCheck.items[0] ?? null,
  });
});

app.post('/api/decks/factcheck', async (req, res) => {
  const roomCode = String(req.body?.roomCode ?? '').toUpperCase();
  const room = engine.getRoom(roomCode);
  if (!room) {
    res.status(404).json({ ok: false, error: 'Room not found' });
    return;
  }
  const factCheck = await factCheckQuestions(room.questions);
  res.json({ ok: true, questions: room.questions, factCheck });
});

app.get('/api/themes', (_req, res) => {
  res.json(engine.themeStore.listThemes());
});

app.get('/api/themes/export', (_req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="family-trivia-themes.json"');
  res.send(JSON.stringify(engine.themeStore.listThemes(), null, 2));
});

app.post('/api/themes/import', async (req, res) => {
  const roomCode = String(req.body?.roomCode ?? '').toUpperCase();
  const themes = Array.isArray(req.body?.themes) ? req.body.themes : [];
  const count = engine.themeStore.importThemes(themes);
  if (roomCode) broadcastRoom(roomCode);
  const sync = await syncToGoogleSheet({ themes: engine.themeStore.listThemes() });
  res.json({ ok: true, count, sync });
});

const CURATED_MEDIA: Array<{ title: string; url: string; tags: string; kind: 'photo' | 'gif' }> = [
  {
    title: 'Snowy Christmas Tree Lights',
    url: 'https://images.unsplash.com/photo-1512389142860-9c449e58a543?auto=format&fit=crop&w=900&q=75',
    tags: 'christmas snow tree lights holiday winter',
    kind: 'photo',
  },
  {
    title: 'Cozy Holiday Fireplace',
    url: 'https://images.unsplash.com/photo-1543589077-47d81606c1bf?auto=format&fit=crop&w=900&q=75',
    tags: 'christmas fireplace cozy red ornaments',
    kind: 'photo',
  },
  {
    title: 'Autumn Leaves & Pumpkins',
    url: 'https://images.unsplash.com/photo-1507041957456-9c397ce39c97?auto=format&fit=crop&w=900&q=75',
    tags: 'thanksgiving autumn fall leaves pumpkin harvest',
    kind: 'photo',
  },
  {
    title: 'Birthday Balloons Celebration',
    url: 'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=900&q=75',
    tags: 'birthday party balloons confetti cake celebration',
    kind: 'photo',
  },
  {
    title: 'Festive Fireworks Night',
    url: 'https://images.unsplash.com/photo-1467810563316-b5476525c0f9?auto=format&fit=crop&w=900&q=75',
    tags: 'fireworks celebration party new year birthday',
    kind: 'photo',
  },
  {
    title: 'Game Show Stage Lights',
    url: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=900&q=75',
    tags: 'trivia game show stage lights spotlight classic',
    kind: 'photo',
  },
];

app.get('/api/media/search', async (req, res) => {
  const q = String(req.query.q ?? '').trim().toLowerCase();
  const kind = String(req.query.kind ?? 'all');
  const results = CURATED_MEDIA.filter(
    (m) =>
      (kind === 'all' || m.kind === kind) &&
      (!q || m.title.toLowerCase().includes(q) || m.tags.includes(q))
  );

  // Also query Wikimedia Commons (free, safe, no API key required) when a search query is entered
  if (q && kind !== 'gif') {
    try {
      const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(q)}&gsrlimit=8&prop=imageinfo&iiprop=url&iiurlwidth=640&format=json&origin=*`;
      const resp = await fetch(apiUrl, { signal: AbortSignal.timeout(4000) });
      if (resp.ok) {
        const data = (await resp.json()) as {
          query?: { pages?: Record<string, { title?: string; imageinfo?: Array<{ thumburl?: string; url?: string }> }> };
        };
        const pages = Object.values(data.query?.pages ?? {});
        for (const p of pages) {
          const url = p.imageinfo?.[0]?.thumburl ?? p.imageinfo?.[0]?.url;
          if (url && /\.(jpg|jpeg|png|gif|webp)/i.test(url)) {
            results.push({
              title: (p.title ?? 'Photo').replace(/^File:/, '').replace(/\.[^.]+$/, ''),
              url,
              tags: q,
              kind: url.toLowerCase().endsWith('.gif') ? 'gif' : 'photo',
            });
          }
        }
      }
    } catch {
      // Fallback to curated results if offline
    }
  }

  res.json({ results: results.slice(0, 12) });
});

app.get('/api/rooms/:code', (req, res) => {
  const room = engine.getRoom(req.params.code);
  if (!room) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }
  res.json(engine.getPublicState(room));
});

io.on('connection', (socket) => {
  socket.on(
    'create_room',
    (
      payload: { themeId?: string } | undefined,
      cb?: (res: { roomCode: string; hostState: unknown }) => void
    ) => {
      const room = engine.createRoom(socket.id, payload?.themeId);
      const savedDeckNames = deckStore.listDeckNames();
      if (savedDeckNames.length > 0) {
        const firstName = savedDeckNames[0];
        const savedQs = deckStore.getDeck(firstName);
        if (savedQs && savedQs.length > 0) {
          engine.loadDeck(room.roomCode, savedQs, undefined, firstName);
          activeDeckNameByRoom[room.roomCode] = firstName;
        }
      }
      socket.join(`host:${room.roomCode}`);
      const hostState = engine.getHostState(room);
      cb?.({ roomCode: room.roomCode, hostState });
      broadcastRoom(room.roomCode);
    }
  );

  socket.on(
    'join_host',
    (
      payload: { roomCode: string },
      cb?: (res: { ok: boolean; error?: string; hostState?: unknown }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const room = engine.attachHost(code, socket.id);
      if (!room) {
        cb?.({ ok: false, error: 'Room not found' });
        return;
      }
      socket.join(`host:${code}`);
      cb?.({ ok: true, hostState: engine.getHostState(room) });
      broadcastRoom(code);
    }
  );

  socket.on(
    'join_tv',
    (
      payload: { roomCode: string },
      cb?: (res: { ok: boolean; error?: string; roomState?: unknown }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const room = engine.getRoom(code);
      if (!room) {
        cb?.({ ok: false, error: 'Room not found' });
        return;
      }
      socket.join(`room:${code}`);
      cb?.({ ok: true, roomState: engine.getPublicState(room) });
    }
  );

  socket.on(
    'watch_lobby',
    (
      payload: { roomCode: string },
      cb?: (res: { ok: boolean; error?: string; roomState?: unknown }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const room = engine.getRoom(code);
      if (!room) {
        cb?.({ ok: false, error: 'Room not found' });
        return;
      }
      socket.join(`room:${code}`);
      cb?.({ ok: true, roomState: engine.getPublicState(room) });
    }
  );

  socket.on(
    'join_team',
    (
      payload: {
        roomCode: string;
        teamName: string;
        avatar: AvatarConfig;
        existingTeamId?: string;
      },
      cb?: (res: { ok: boolean; team?: unknown; error?: string; roomState?: unknown }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const result = engine.joinTeam(
        code,
        socket.id,
        payload.teamName,
        payload.avatar,
        payload.existingTeamId
      );
      if (result.error || !result.team) {
        cb?.({ ok: false, error: result.error ?? 'Could not join team' });
        return;
      }
      socket.join(`room:${code}`);
      const room = engine.getRoom(code)!;
      cb?.({ ok: true, team: result.team, roomState: engine.getPublicState(room) });
      broadcastRoom(code);
    }
  );

  socket.on('spawn_bot_team', (payload: { roomCode: string }, cb?: (res: { ok: boolean; error?: string }) => void) => {
    const code = payload.roomCode.toUpperCase();
    const res = engine.spawnBotTeam(code);
    if (res.error) {
      cb?.({ ok: false, error: res.error });
      return;
    }
    cb?.({ ok: true });
    broadcastRoom(code);
  });

  socket.on('update_settings', (payload: { roomCode: string; settings: Partial<RoomSettings> }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.updateSettings(code, payload.settings)) {
      broadcastRoom(code);
    }
  });

  socket.on('start_next_question', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.startNextQuestion(code)) {
      broadcastRoom(code);
    }
  });

  socket.on('toggle_pause', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.togglePause(code)) {
      broadcastRoom(code);
    }
  });

  socket.on('add_time', (payload: { roomCode: string; seconds?: number }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.addTime(code, payload.seconds ?? 15)) {
      broadcastRoom(code);
    }
  });

  socket.on(
    'submit_answer',
    (
      payload: { roomCode: string; teamId: string; answer: string },
      cb?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const res = engine.submitAnswer(code, payload.teamId, payload.answer);
      cb?.({ ok: res.ok, error: res.error });
      if (res.ok) broadcastRoom(code);
    }
  );

  socket.on(
    'grade_short_answer',
    (payload: { roomCode: string; teamId: string; grade: 'correct' | 'partial' | 'wrong' }) => {
      const code = payload.roomCode.toUpperCase();
      if (engine.gradeShortAnswer(code, payload.teamId, payload.grade)) {
        broadcastRoom(code);
      }
    }
  );

  socket.on('reveal_answer', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.revealAnswer(code)) {
      broadcastRoom(code);
    }
  });

  socket.on('advance_from_reveal', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.advanceFromReveal(code)) {
      broadcastRoom(code);
    }
  });

  socket.on('show_scoreboard', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.showScoreboard(code)) {
      broadcastRoom(code);
    }
  });

  socket.on('begin_wager_question', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.beginWagerQuestion(code)) {
      broadcastRoom(code);
    }
  });

  socket.on(
    'submit_wager',
    (
      payload: { roomCode: string; teamId: string; amount: number },
      cb?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const res = engine.submitWager(code, payload.teamId, payload.amount);
      cb?.(res);
      if (res.ok) broadcastRoom(code);
    }
  );

  socket.on(
    'host_set_wager',
    (payload: { roomCode: string; teamId: string; amount: number }) => {
      const code = payload.roomCode.toUpperCase();
      if (engine.setHostWager(code, payload.teamId, payload.amount)) {
        broadcastRoom(code);
      }
    }
  );

  socket.on(
    'host_clear_wager',
    (payload: { roomCode: string; teamId: string }) => {
      const code = payload.roomCode.toUpperCase();
      if (engine.clearHostWager(code, payload.teamId)) {
        broadcastRoom(code);
      }
    }
  );

  socket.on('publish_final_podium', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.publishFinalPodium(code)) {
      broadcastRoom(code);
    }
  });

  socket.on(
    'rejoin_team',
    (
      payload: { roomCode: string; teamId: string },
      cb?: (res: { ok: boolean; team?: unknown; error?: string; roomState?: unknown }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const result = engine.rejoinTeam(code, socket.id, payload.teamId);
      if (result.error || !result.team) {
        cb?.({ ok: false, error: result.error ?? 'Could not rejoin team' });
        return;
      }
      socket.join(`room:${code}`);
      const room = engine.getRoom(code);
      cb?.({
        ok: true,
        team: result.team,
        roomState: room ? engine.getPublicState(room) : undefined,
      });
      broadcastRoom(code);
    }
  );

  socket.on('remove_team', (payload: { roomCode: string; teamId: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.removeTeam(code, payload.teamId)) {
      broadcastRoom(code);
    }
  });

  socket.on('reset_game', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.resetGame(code)) {
      broadcastRoom(code);
    }
  });

  socket.on('end_game', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.endGame(code)) {
      broadcastRoom(code);
    }
  });

  socket.on('adjust_score', (payload: { roomCode: string; teamId: string; delta: number }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.adjustScore(code, payload.teamId, payload.delta)) {
      broadcastRoom(code);
    }
  });

  socket.on(
    'send_chat',
    (
      payload: { roomCode: string; senderId: string; senderName: string; isHost: boolean; text: string },
      cb?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const code = payload.roomCode.toUpperCase();
      const res = engine.sendChatMessage(
        code,
        payload.senderId,
        payload.senderName,
        payload.isHost,
        payload.text
      );
      cb?.(res);
      if (res.ok) broadcastRoom(code);
    }
  );

  socket.on('delete_chat', (payload: { roomCode: string; messageId: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.deleteChatMessage(code, payload.messageId)) {
      broadcastRoom(code);
    }
  });

  socket.on('trigger_sound', (payload: { roomCode: string; soundId: 'drumroll' | 'applause' | 'buzzer' | 'airhorn' | 'fanfare' | 'confetti' }) => {
    const code = payload.roomCode.toUpperCase();
    engine.triggerSound(code, payload.soundId);
  });

  socket.on('trigger_confetti', (payload: { roomCode: string; from: string }) => {
    const code = payload.roomCode.toUpperCase();
    engine.triggerConfetti(code, payload.from);
  });

  socket.on('review_question', (payload: { roomCode: string; questionIndex: number }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.reviewQuestion(code, payload.questionIndex)) {
      broadcastRoom(code);
    }
  });

  socket.on('exit_review', (payload: { roomCode: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.exitReview(code)) {
      broadcastRoom(code);
    }
  });

  socket.on('return_to_lobby', (payload: { roomCode: string; resetScores?: boolean }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.returnToLobby(code, payload.resetScores !== false)) {
      broadcastRoom(code);
    }
  });

  socket.on(
    'update_expression',
    (payload: { roomCode: string; teamId: string; expression: ExpressionType }) => {
      const code = payload.roomCode.toUpperCase();
      if (engine.updateTeamExpression(code, payload.teamId, payload.expression)) {
        broadcastRoom(code);
      }
    }
  );

  socket.on('save_theme', (payload: { roomCode: string; theme: unknown }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.saveAndApplyTheme(code, payload.theme as never)) {
      broadcastRoom(code);
    }
  });

  socket.on('delete_theme', (payload: { roomCode: string; themeId: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.deleteTheme(code, payload.themeId)) {
      broadcastRoom(code);
    }
  });

  socket.on('reset_theme', (payload: { roomCode: string; themeId: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.resetTheme(code, payload.themeId)) {
      broadcastRoom(code);
    }
  });

  socket.on('set_question_background', (payload: { roomCode: string; questionId: string; background: string }) => {
    const code = payload.roomCode.toUpperCase();
    if (engine.setQuestionBackground(code, payload.questionId, payload.background)) {
      broadcastRoom(code);
    }
  });

  socket.on(
    'apply_factcheck_fix',
    (payload: {
      roomCode: string;
      questionId: string;
      suggestedAnswer?: string;
      suggestedExplanation?: string;
    }) => {
      const code = payload.roomCode.toUpperCase();
      if (
        engine.applyFactCheckFix(
          code,
          payload.questionId,
          payload.suggestedAnswer,
          payload.suggestedExplanation
        )
      ) {
        broadcastRoom(code);
      }
    }
  );

  socket.on('disconnect', () => {
    const code = engine.handleDisconnect(socket.id);
    if (code) broadcastRoom(code);
  });
});

// Serve production build if running in production
if (process.env.NODE_ENV === 'production') {
  const distDir = path.resolve(__dirname, '../dist');
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path.startsWith('/socket.io')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT ?? 3001);
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Family Trivia Show server listening on http://localhost:${PORT}`);
});
