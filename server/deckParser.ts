import * as XLSX from 'xlsx';
import { formatFontForSheet, normalizeFontDisplay } from '../shared/themes.js';
import type { Question, QuestionType, ThemeConfig } from '../shared/types.js';
import { SAMPLE_CHRISTMAS_DECK } from './sampleDeck.js';

export interface ParsedWorkbook {
  themes: ThemeConfig[];
  decks: Record<string, Question[]>;
  deckNames: string[];
  selectedDeckName: string;
  questions: Question[];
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

async function fetchGoogleSheetBuffer(sheetUrl: string): Promise<Buffer> {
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
  return Buffer.from(await resp.arrayBuffer());
}

function parseThemesSheet(sheet: XLSX.WorkSheet): ThemeConfig[] {
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
  const themes: ThemeConfig[] = [];

  rawRows.forEach((raw) => {
    const r: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
      r[k.trim().toLowerCase().replace(/\s+/g, '_')] = v;
    }
    const name = String(r.theme_name ?? r.name ?? '').trim();
    const rawId = String(r.theme_id ?? r.id ?? '').trim();
    if (!name && !rawId) return;

    const id = (rawId || name).toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    const bgStyleRaw = String(r.background_style ?? 'warm-studio').trim();
    const backgroundStyle: ThemeConfig['backgroundStyle'] =
      bgStyleRaw === 'snow' || bgStyleRaw === 'leaves' || bgStyleRaw === 'confetti' || bgStyleRaw === 'warm-studio'
        ? bgStyleRaw
        : 'warm-studio';

    const teamColors = String(r.team_colors ?? '')
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    themes.push({
      id,
      name: name || id,
      showTitle: String(r.show_title ?? name ?? 'Family Trivia Show').trim(),
      subtitle: String(r.subtitle ?? 'Family Trivia Night').trim(),
      logoEmoji: String(r.logo_emoji ?? '✨').trim(),
      logoImageUrl: String(r.logo_image_url ?? '').trim() || undefined,
      backgroundImageUrl: String(r.contest_background_url ?? r.overall_background ?? '').trim() || undefined,
      bgPrimary: String(r.bg_primary ?? '#16324f').trim(),
      bgSurface: String(r.bg_surface ?? '#20456b').trim(),
      bgCard: String(r.bg_card ?? '#fffdf9').trim(),
      textPrimary: String(r.text_primary ?? '#1c2420').trim(),
      textMuted: String(r.text_muted ?? '#56645c').trim(),
      accent: String(r.accent ?? '#e85d4a').trim(),
      accentSecondary: String(r.accent_secondary ?? '#f2b705').trim(),
      fontDisplay: normalizeFontDisplay(r.font_display),
      backgroundStyle,
      teamColors: teamColors.length >= 2 ? teamColors : ['#e85d4a', '#0284c7', '#f2b705', '#10b981'],
      isCustom: !['christmas', 'thanksgiving', 'birthday', 'classic'].includes(id),
    });
  });

  return themes;
}

function parseQuestionsSheet(sheet: XLSX.WorkSheet): Question[] {
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
  const questions: Question[] = [];

  rawRows.forEach((raw, idx) => {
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

  return questions;
}

/**
 * Option A Master Workbook Parser:
 * - Reads a `Themes` tab (1 row per theme) if present.
 * - Reads EVERY other tab containing valid questions as a selectable Question Deck!
 * - Also works seamlessly with standalone single-tab Questions spreadsheets / CSVs.
 */
export function parseWorkbookBuffer(buffer: Buffer, preferredDeckName?: string): ParsedWorkbook {
  const wb = XLSX.read(buffer, { type: 'buffer' });
  let themes: ThemeConfig[] = [];
  const decks: Record<string, Question[]> = {};
  const deckNames: string[] = [];

  for (const sheetName of wb.SheetNames) {
    const lower = sheetName.trim().toLowerCase();
    if (lower === 'themes' || lower === 'theme' || lower === 'settings') {
      const parsedThemes = parseThemesSheet(wb.Sheets[sheetName]);
      if (parsedThemes.length > 0) {
        themes = themes.concat(parsedThemes);
        continue;
      }
    }
    const qs = parseQuestionsSheet(wb.Sheets[sheetName]);
    if (qs.length > 0) {
      decks[sheetName] = qs;
      deckNames.push(sheetName);
    }
  }

  if (deckNames.length === 0 && themes.length === 0) {
    throw new Error(
      'No valid Themes or Question tabs found. Question tabs need "question" and "correct_answer" columns.'
    );
  }

  const selectedDeckName =
    (preferredDeckName && decks[preferredDeckName] ? preferredDeckName : deckNames[0]) ?? '';
  const questions = selectedDeckName ? decks[selectedDeckName] : [];

  return {
    themes,
    decks,
    deckNames,
    selectedDeckName,
    questions,
  };
}

export async function fetchGoogleSheetDeck(
  sheetUrl: string,
  preferredDeckName?: string
): Promise<ParsedWorkbook> {
  const buf = await fetchGoogleSheetBuffer(sheetUrl);
  return parseWorkbookBuffer(buf, preferredDeckName);
}

const SAMPLE_FAMILY_CLASSICS_ROWS = [
  {
    round: 1,
    type: 'multiple_choice',
    question: 'Which planet in our solar system has the most moons?',
    media: '🪐',
    option_a: 'Jupiter',
    option_b: 'Saturn',
    option_c: 'Uranus',
    option_d: 'Neptune',
    correct_answer: 'Saturn',
    answer_explanation: 'Saturn leads the solar system with over 140 confirmed moons, including Titan and Enceladus!',
    timer_sec: 25,
    double_points: 'FALSE',
    final_wager: 'FALSE',
    question_background: '',
    host_note: 'Science warm-up!',
    family_insider: 'FALSE',
  },
  {
    round: 2,
    type: 'true_false',
    question: 'True or False: Octopuses have three hearts.',
    media: '🐙',
    option_a: 'True',
    option_b: 'False',
    option_c: '',
    option_d: '',
    correct_answer: 'True',
    answer_explanation: 'Two hearts pump blood to the gills, and a third pumps it to the rest of the body!',
    timer_sec: 20,
    double_points: 'FALSE',
    final_wager: 'FALSE',
    question_background: '',
    host_note: 'Fun ocean fact!',
    family_insider: 'FALSE',
  },
  {
    round: 3,
    type: 'short_answer',
    question: 'What is our family’s favorite Friday night dinner?',
    media: '🍕',
    option_a: '',
    option_b: '',
    option_c: '',
    option_d: '',
    correct_answer: 'Pizza',
    answer_explanation: 'Marked as a Family Insider question so AI Fact-Check skips it!',
    timer_sec: 30,
    double_points: 'TRUE',
    final_wager: 'FALSE',
    question_background: '',
    host_note: 'Customize this with your own family lore!',
    family_insider: 'TRUE',
  },
];

export function buildMasterTemplateBuffer(themes: ThemeConfig[]): Buffer {
  const wb = XLSX.utils.book_new();

  // Tab 1: Reusable Themes Library (1 row per theme)
  const themeRows = themes.map((t) => ({
    theme_id: t.id,
    theme_name: t.name,
    show_title: t.showTitle,
    subtitle: t.subtitle,
    logo_emoji: t.logoEmoji,
    logo_image_url: t.logoImageUrl ?? '',
    contest_background_url: t.backgroundImageUrl ?? '',
    bg_primary: t.bgPrimary,
    bg_surface: t.bgSurface,
    accent: t.accent,
    accent_secondary: t.accentSecondary,
    font_display: formatFontForSheet(t.fontDisplay),
    background_style: t.backgroundStyle,
    team_colors: t.teamColors.join(','),
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(themeRows), 'Themes');

  // Tab 2: Sample Question Deck #1
  const xmasRows = SAMPLE_CHRISTMAS_DECK.map((q) => ({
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
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(xmasRows), 'Christmas 2026');

  // Tab 3: Sample Question Deck #2
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(SAMPLE_FAMILY_CLASSICS_ROWS),
    'Family Classics'
  );

  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
}

export function buildExportMasterWorkbookBuffer(
  themes: ThemeConfig[],
  decks: Record<string, Question[]>,
  activeDeckName?: string,
  activeQuestions?: Question[]
): Buffer {
  const wb = XLSX.utils.book_new();

  const themeRows = themes.map((t) => ({
    theme_id: t.id,
    theme_name: t.name,
    show_title: t.showTitle,
    subtitle: t.subtitle,
    logo_emoji: t.logoEmoji,
    logo_image_url: t.logoImageUrl ?? '',
    contest_background_url: t.backgroundImageUrl ?? '',
    bg_primary: t.bgPrimary,
    bg_surface: t.bgSurface,
    accent: t.accent,
    accent_secondary: t.accentSecondary,
    font_display: formatFontForSheet(t.fontDisplay),
    background_style: t.backgroundStyle,
    team_colors: t.teamColors.join(','),
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(themeRows), 'Themes');

  const mergedDecks: Record<string, Question[]> = { ...decks };
  if (activeQuestions && activeQuestions.length > 0) {
    const tabName = activeDeckName || Object.keys(mergedDecks)[0] || 'Questions';
    mergedDecks[tabName] = activeQuestions;
  }

  for (const [tabName, qs] of Object.entries(mergedDecks)) {
    const rows = qs.map((q) => ({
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
    const safeName = tabName.slice(0, 31);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), safeName);
  }

  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
}



