import * as XLSX from 'xlsx';
import type { Question, QuestionType, RoomSettings } from '../shared/types.js';
import { SAMPLE_CHRISTMAS_DECK } from './sampleDeck.js';

export interface ParsedDeck {
  questions: Question[];
  settings: Partial<RoomSettings>;
  themeOverride?: Partial<{
    name: string;
    showTitle: string;
    subtitle: string;
    logoEmoji: string;
    logoImageUrl: string;
    backgroundImageUrl: string;
    bgPrimary: string;
    accent: string;
    accentSecondary: string;
    fontDisplay: string;
    backgroundStyle: 'snow' | 'leaves' | 'confetti' | 'warm-studio';
    teamColors: string[];
  }>;
}

function toBool(v: unknown): boolean {
  if (typeof v === 'boolean') return v;
  const s = String(v ?? '').trim().toLowerCase();
  return s === 'true' || s === 'yes' || s === '1';
}

function normalizeType(raw: unknown): QuestionType {
  const s = String(raw ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (s === 'true_false' || s === 'tf' || s === 'boolean') return 'true_false';
  if (s === 'short_answer' || s === 'short' || s === 'text') return 'short_answer';
  if (s === 'picture_emoji' || s === 'picture' || s === 'emoji' || s === 'image') return 'picture_emoji';
  return 'multiple_choice';
}

export function extractGoogleSheetId(input: string): string | null {
  const match = input.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : null;
}

export function parseWorkbookBuffer(buffer: Buffer): ParsedDeck {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const settings: Partial<RoomSettings> = {};
  const themeOverride: NonNullable<ParsedDeck['themeOverride']> = {};

  // Optional Settings tab (carries game rules + durable Theme config!)
  const settingsSheetName = wb.SheetNames.find((n) => n.toLowerCase() === 'settings');
  if (settingsSheetName) {
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[settingsSheetName]);
    for (const row of rows) {
      const key = String(row.key ?? row.setting ?? Object.values(row)[0] ?? '')
        .trim()
        .toLowerCase();
      const val = row.value ?? Object.values(row)[1];
      const strVal = String(val ?? '').trim();
      if (!key || !strVal) continue;
      if (key === 'theme_name' || key === 'theme_id') {
        settings.themeId = strVal.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
        themeOverride.name = strVal;
      }
      if (key === 'scoreboard_every_n_rounds') {
        const n = Number(val);
        if (Number.isFinite(n) && n > 0) settings.scoreboardEveryNRounds = Math.round(n);
      }
      if (key === 'auto_reveal_when_all_answered') settings.autoRevealWhenAllIn = toBool(val);
      if (key === 'enable_speed_bonus') settings.enableSpeedBonus = toBool(val);
      if (key === 'enable_streaks') settings.enableStreaks = toBool(val);
      if (key === 'show_title') themeOverride.showTitle = strVal;
      if (key === 'subtitle') themeOverride.subtitle = strVal;
      if (key === 'logo_emoji') themeOverride.logoEmoji = strVal;
      if (key === 'logo_image_url') themeOverride.logoImageUrl = strVal;
      if (key === 'overall_background') themeOverride.backgroundImageUrl = strVal;
      if (key === 'bg_primary') themeOverride.bgPrimary = strVal;
      if (key === 'accent') themeOverride.accent = strVal;
      if (key === 'accent_secondary') themeOverride.accentSecondary = strVal;
      if (key === 'font_display') themeOverride.fontDisplay = strVal;
      if (key === 'background_style' && ['snow', 'leaves', 'confetti', 'warm-studio'].includes(strVal)) {
        themeOverride.backgroundStyle = strVal as 'snow' | 'leaves' | 'confetti' | 'warm-studio';
      }
      if (key === 'team_colors') {
        const cols = strVal.split(',').map((c) => c.trim()).filter(Boolean);
        if (cols.length >= 2) themeOverride.teamColors = cols;
      }
    }
  }

  // Questions tab (or first sheet if CSV / single-tab workbook)
  const qSheetName =
    wb.SheetNames.find((n) => n.toLowerCase() === 'questions') ?? wb.SheetNames[0];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[qSheetName]);

  const questions: Question[] = [];
  rawRows.forEach((raw, idx) => {
    // Normalize header keys to lowercase snake_case
    const r: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
      r[k.trim().toLowerCase().replace(/\s+/g, '_')] = v;
    }

    const questionText = String(r.question ?? '').trim();
    const correctAnswer = String(r.correct_answer ?? r.answer ?? '').trim();
    if (!questionText || !correctAnswer) return;

    const type = normalizeType(r.type);
    const opts = [r.option_a, r.option_b, r.option_c, r.option_d]
      .map((x) => String(x ?? '').trim())
      .filter(Boolean);

    const options =
      type === 'true_false'
        ? ['True', 'False']
        : type === 'short_answer'
        ? undefined
        : opts.length > 0
        ? opts
        : undefined;

    const timerSec = Number(r.timer_sec ?? r.timer ?? 25);
    const round = Number(r.round ?? idx + 1);

    questions.push({
      id: `q${idx + 1}`,
      round: Number.isFinite(round) && round > 0 ? Math.round(round) : idx + 1,
      type,
      question: questionText,
      media: String(r.media ?? '').trim() || undefined,
      options,
      correctAnswer,
      answerExplanation: String(r.answer_explanation ?? r.explanation ?? '').trim(),
      timerSec: Number.isFinite(timerSec) && timerSec >= 5 ? Math.round(timerSec) : 25,
      doublePoints: toBool(r.double_points),
      finalWager: toBool(r.final_wager),
      questionBackground: String(r.question_background ?? '').trim() || undefined,
      hostNote: String(r.host_note ?? '').trim() || undefined,
      familyInsider: toBool(r.family_insider),
    });
  });

  if (questions.length === 0) {
    throw new Error('No valid questions found. Make sure columns include "question" and "correct_answer".');
  }

  return {
    questions,
    settings,
    themeOverride: Object.keys(themeOverride).length > 0 ? themeOverride : undefined,
  };
}

export async function fetchGoogleSheetDeck(sheetUrl: string): Promise<ParsedDeck> {
  const id = extractGoogleSheetId(sheetUrl);
  if (!id) {
    throw new Error('Invalid Google Sheets URL. Copy the full link containing /spreadsheets/d/<ID>.');
  }
  const exportUrl = `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`;
  const resp = await fetch(exportUrl, { signal: AbortSignal.timeout(10000) });
  if (!resp.ok) {
    throw new Error(
      `Could not download Google Sheet (HTTP ${resp.status}). Make sure sharing is set to "Anyone with the link can view".`
    );
  }
  const arrayBuf = await resp.arrayBuffer();
  return parseWorkbookBuffer(Buffer.from(arrayBuf));
}

export function buildStarterTemplateBuffer(): Buffer {
  const wb = XLSX.utils.book_new();

  const settingsData = [
    { key: 'show_title', value: "Stella's Christmas Trivia" },
    { key: 'subtitle', value: 'Cozy Holiday Family Showdown' },
    { key: 'theme_name', value: 'christmas' },
    { key: 'logo_emoji', value: '🎄' },
    { key: 'logo_image_url', value: '' },
    { key: 'overall_background', value: '' },
    { key: 'bg_primary', value: '#132a1e' },
    { key: 'accent', value: '#c8342b' },
    { key: 'accent_secondary', value: '#d99b26' },
    { key: 'background_style', value: 'snow' },
    { key: 'team_colors', value: '#15803d,#c8342b,#f3f4f6,#94a3b8,#d99b26' },
    { key: 'scoreboard_every_n_rounds', value: 3 },
    { key: 'auto_reveal_when_all_answered', value: 'TRUE' },
    { key: 'enable_speed_bonus', value: 'TRUE' },
    { key: 'enable_streaks', value: 'TRUE' },
  ];
  const wsSettings = XLSX.utils.json_to_sheet(settingsData);
  XLSX.utils.book_append_sheet(wb, wsSettings, 'Settings');

  const qData = SAMPLE_CHRISTMAS_DECK.map((q) => ({
    round: q.round,
    type: q.type,
    question: q.question,
    media: q.media ?? '',
    option_a: q.options?.[0] ?? '',
    option_b: q.options?.[1] ?? '',
    option_c: q.options?.[2] ?? '',
    option_d: q.options?.[3] ?? '',
    correct_answer: q.correctAnswer,
    answer_explanation: q.answerExplanation,
    timer_sec: q.timerSec,
    double_points: q.doublePoints ? 'TRUE' : 'FALSE',
    final_wager: q.finalWager ? 'TRUE' : 'FALSE',
    question_background: q.questionBackground ?? '',
    host_note: q.hostNote ?? '',
    family_insider: q.familyInsider ? 'TRUE' : 'FALSE',
  }));
  const wsQuestions = XLSX.utils.json_to_sheet(qData);
  XLSX.utils.book_append_sheet(wb, wsQuestions, 'Questions');

  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
}
