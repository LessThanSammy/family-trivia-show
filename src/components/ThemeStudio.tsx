import React, { useEffect, useState } from 'react';
import {
  CopyPlus,
  Image,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ThemeConfig } from '../../shared/types.js';

const FONT_OPTIONS = [
  { label: 'Playful (Fredoka)', value: "'Fredoka', sans-serif" },
  { label: 'Clean Modern', value: "'Plus Jakarta Sans', sans-serif" },
  { label: 'Classic Serif', value: "Georgia, 'Times New Roman', serif" },
  { label: 'Bold Game Show', value: "'Trebuchet MS', 'Arial Black', sans-serif" },
];

const ANIM_OPTIONS: Array<{ id: ThemeConfig['backgroundStyle']; label: string }> = [
  { id: 'snow', label: '❄️ Falling Snow' },
  { id: 'leaves', label: '🍂 Autumn Leaves' },
  { id: 'confetti', label: '🎉 Floating Confetti' },
  { id: 'warm-studio', label: '🎙️ Studio Glow' },
];

const QUICK_CHIPS = ['Christmas', 'Thanksgiving', 'Birthday', 'Fireworks', 'Winter', 'Game Show'];

interface MediaResult {
  title: string;
  url: string;
  kind: 'photo' | 'gif';
}

type PickerTarget =
  | { kind: 'logo' }
  | { kind: 'contestBg' }
  | { kind: 'questionBg'; questionId: string };

interface Props {
  open: boolean;
  onClose: () => void;
  roomCode: string;
  activeTheme: ThemeConfig;
  savedThemes: ThemeConfig[];
  allQuestions: Array<{ id: string; round: number; question: string; questionBackground?: string }>;
  onSelectTheme: (themeId: string) => void;
  onSaveTheme: (theme: ThemeConfig) => void;
  onDeleteTheme: (themeId: string) => void;
  onResetTheme: (themeId: string) => void;
  onSetQuestionBackground: (questionId: string, bg: string) => void;
}

export const ThemeStudio: React.FC<Props> = ({
  open,
  onClose,
  roomCode,
  activeTheme,
  savedThemes,
  allQuestions,
  onSelectTheme,
  onSaveTheme,
  onDeleteTheme,
  onResetTheme,
  onSetQuestionBackground,
}) => {
  const [tab, setTab] = useState<'style' | 'branding' | 'questions'>('style');
  const [draft, setDraft] = useState<ThemeConfig>(activeTheme);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [saveAsName, setSaveAsName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Shared Media Picker Modal state
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [pickerTab, setPickerTab] = useState<'search' | 'upload'>('search');
  const [pickerQuestionId, setPickerQuestionId] = useState(allQuestions[0]?.id ?? 'q1');
  const [searchQuery, setSearchQuery] = useState('');
  const [mediaResults, setMediaResults] = useState<MediaResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedUrl, setSelectedUrl] = useState('');
  const [pasteUrl, setPasteUrl] = useState('');

  useEffect(() => {
    setDraft(activeTheme);
    setConfirmDelete(false);
    setSaveAsOpen(false);
  }, [activeTheme]);

  const runMediaSearch = async (q: string) => {
    setSearching(true);
    try {
      const resp = await fetch(`/api/media/search?q=${encodeURIComponent(q)}`);
      if (resp.ok) {
        const data = (await resp.json()) as { results: MediaResult[] };
        setMediaResults(data.results ?? []);
      }
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (pickerTarget) {
      setSelectedUrl('');
      setPasteUrl('');
      runMediaSearch(searchQuery);
    }
  }, [pickerTarget]);

  if (!open) return null;

  const isPreset = !draft.isCustom;
  const presets = savedThemes.filter((t) => !t.isCustom);
  const customs = savedThemes.filter((t) => t.isCustom);

  const openPicker = (target: PickerTarget) => {
    if (target.kind === 'questionBg') {
      setPickerQuestionId(target.questionId);
    }
    setPickerTab('search');
    setPickerTarget(target);
  };

  const handleApplyMedia = () => {
    const url = selectedUrl || pasteUrl.trim();
    if (!url || !pickerTarget) return;
    if (pickerTarget.kind === 'logo') {
      const next = { ...draft, logoImageUrl: url };
      setDraft(next);
      onSaveTheme(next);
    } else if (pickerTarget.kind === 'contestBg') {
      const next = { ...draft, backgroundImageUrl: url };
      setDraft(next);
      onSaveTheme(next);
    } else {
      onSetQuestionBackground(pickerQuestionId, url);
    }
    setPickerTarget(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      if (dataUrl) setSelectedUrl(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleCreateBlank = () => {
    const id = `custom-${Date.now().toString(36)}`;
    const fresh: ThemeConfig = {
      ...draft,
      id,
      name: 'New Custom Theme',
      showTitle: "Stella's New Trivia Show",
      logoEmoji: '✨',
      logoImageUrl: undefined,
      backgroundImageUrl: undefined,
      isCustom: true,
    };
    onSaveTheme(fresh);
  };

  const handleSaveAsNew = (e: React.FormEvent) => {
    e.preventDefault();
    const name = saveAsName.trim();
    if (!name) return;
    const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-3)}`;
    onSaveTheme({ ...draft, id, name, isCustom: true });
    setSaveAsOpen(false);
    setSaveAsName('');
  };

  const previewBg = draft.backgroundImageUrl
    ? `linear-gradient(rgba(10,18,15,0.48), rgba(10,18,15,0.62)), url("${draft.backgroundImageUrl}") center/cover no-repeat`
    : draft.bgPrimary;

  const pickerQNum = allQuestions.find((q) => q.id === pickerQuestionId)?.round ?? 1;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(6, 14, 10, 0.72)',
        zIndex: 70,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 920,
          maxHeight: '92vh',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        {/* Top Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Palette size={22} /> Stella’s Theme &amp; Media Studio
          </h2>
          <button type="button" className="btn btn-light btn-sm" onClick={onClose}>
            <X size={16} /> Close Studio
          </button>
        </div>

        {/* Live 16:9 TV Mini-Preview */}
        <div
          style={{
            borderRadius: 16,
            padding: '18px 22px',
            background: previewBg,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            minHeight: 112,
            border: '2px solid rgba(0,0,0,0.14)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {draft.logoImageUrl ? (
              <img
                src={draft.logoImageUrl}
                alt="Show logo"
                style={{ width: 56, height: 56, borderRadius: 14, objectFit: 'cover', border: '2px solid rgba(255,255,255,0.35)' }}
              />
            ) : (
              <span style={{ fontSize: '2.4rem' }}>{draft.logoEmoji}</span>
            )}
            <div>
              <div style={{ fontFamily: draft.fontDisplay, fontSize: '1.45rem', fontWeight: 700 }}>
                {draft.showTitle}
              </div>
              <div style={{ fontSize: '0.84rem', opacity: 0.85 }}>{draft.subtitle}</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="badge" style={{ background: draft.accent, color: '#fff' }}>
              Accent
            </span>
            <span className="badge" style={{ background: draft.accentSecondary, color: '#1c1917' }}>
              Highlight
            </span>
          </div>
        </div>

        {/* 3 Studio Tabs */}
        <div style={{ display: 'flex', gap: 8, borderBottom: '2px solid #ece3d5', paddingBottom: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'style' ? 'btn-primary' : 'btn-light'}`}
            onClick={() => setTab('style')}
          >
            1. Themes &amp; Style
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'branding' ? 'btn-primary' : 'btn-light'}`}
            onClick={() => setTab('branding')}
          >
            2. Logo &amp; Contest Background
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'questions' ? 'btn-primary' : 'btn-light'}`}
            onClick={() => setTab('questions')}
          >
            3. Per-Question Backgrounds ({allQuestions.length})
          </button>
        </div>

        {/* TAB 1: THEMES & STYLE */}
        {tab === 'style' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Theme Library */}
            <div style={{ background: '#f7f1e7', padding: 14, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ fontSize: '0.9rem' }}>Theme Library</strong>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <a href="/api/themes/export" className="btn btn-light btn-sm">
                    Export JSON
                  </a>
                  <label className="btn btn-light btn-sm" style={{ cursor: 'pointer' }}>
                    Import JSON
                    <input
                      type="file"
                      accept=".json"
                      hidden
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const themes = JSON.parse(await file.text());
                          await fetch('/api/themes/import', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ roomCode, themes }),
                          });
                        } catch {}
                      }}
                    />
                  </label>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleCreateBlank}>
                    <Plus size={14} /> New Custom Theme
                  </button>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {presets.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`btn btn-sm ${activeTheme.id === t.id ? 'btn-primary' : 'btn-light'}`}
                    onClick={() => onSelectTheme(t.id)}
                  >
                    {t.logoEmoji} {t.name}
                  </button>
                ))}
                {customs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`btn btn-sm ${activeTheme.id === t.id ? 'btn-primary' : 'btn-light'}`}
                    onClick={() => onSelectTheme(t.id)}
                  >
                    ⭐ {t.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Style Fields */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Theme Name</label>
                <input
                  className="input"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Show Title on TV</label>
                <input
                  className="input"
                  value={draft.showTitle}
                  onChange={(e) => setDraft({ ...draft, showTitle: e.target.value })}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Subtitle</label>
                <input
                  className="input"
                  value={draft.subtitle}
                  onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>Display Font</label>
                <select
                  className="input"
                  value={draft.fontDisplay}
                  onChange={(e) => setDraft({ ...draft, fontDisplay: e.target.value })}
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Colors & Animation */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
              <label style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                Background
                <input type="color" value={draft.bgPrimary} onChange={(e) => setDraft({ ...draft, bgPrimary: e.target.value })} />
              </label>
              <label style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                Accent
                <input type="color" value={draft.accent} onChange={(e) => setDraft({ ...draft, accent: e.target.value })} />
              </label>
              <label style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                Highlight
                <input type="color" value={draft.accentSecondary} onChange={(e) => setDraft({ ...draft, accentSecondary: e.target.value })} />
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ANIM_OPTIONS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    className={`btn btn-sm ${draft.backgroundStyle === a.id ? 'btn-secondary' : 'btn-light'}`}
                    onClick={() => setDraft({ ...draft, backgroundStyle: a.id })}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Explicit Save / Save As New / Delete / Reset Bar */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', borderTop: '1px solid #ece3d5', paddingTop: 14 }}>
              <button type="button" className="btn btn-primary" onClick={() => onSaveTheme(draft)}>
                <Save size={16} /> Save Changes to “{draft.name}”
              </button>
              <button
                type="button"
                className="btn btn-light"
                onClick={() => {
                  setSaveAsName(`${draft.name} Copy`);
                  setSaveAsOpen(true);
                }}
              >
                <CopyPlus size={16} /> Save as New Theme
              </button>
              {isPreset ? (
                <button
                  type="button"
                  className="btn btn-light"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => onResetTheme(draft.id)}
                >
                  <RotateCcw size={15} /> Reset Preset
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-light"
                  style={{ marginLeft: 'auto', color: '#b91c1c' }}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={15} /> Delete Theme
                </button>
              )}
            </div>

            {saveAsOpen && (
              <form onSubmit={handleSaveAsNew} style={{ display: 'flex', gap: 8, background: '#f7f1e7', padding: 12, borderRadius: 12 }}>
                <input
                  className="input"
                  value={saveAsName}
                  onChange={(e) => setSaveAsName(e.target.value)}
                  placeholder="Enter new theme name (e.g. Christmas 2026)..."
                  autoFocus
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  Create
                </button>
                <button type="button" className="btn btn-light btn-sm" onClick={() => setSaveAsOpen(false)}>
                  Cancel
                </button>
              </form>
            )}

            {confirmDelete && (
              <div className="confirm-bar">
                <span>
                  <strong>Are you sure?</strong> Permanently delete custom theme “{draft.name}”?
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      onDeleteTheme(draft.id);
                      setConfirmDelete(false);
                    }}
                  >
                    Yes, Delete
                  </button>
                  <button type="button" className="btn btn-light btn-sm" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: LOGO & CONTEST BACKGROUND (SLOT-FIRST) */}
        {tab === 'branding' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
            {/* Show Logo Slot */}
            <div style={{ background: '#f7f1e7', padding: 16, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 style={{ margin: 0 }}>Show Logo</h3>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                Appears in the top-left of the TV Display and Join screens.
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 16,
                    background: draft.bgPrimary,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    fontSize: '2.2rem',
                  }}
                >
                  {draft.logoImageUrl ? (
                    <img src={draft.logoImageUrl} alt="Logo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    draft.logoEmoji
                  )}
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Emoji Logo</label>
                  <input
                    className="input"
                    value={draft.logoEmoji}
                    onChange={(e) => {
                      const next = { ...draft, logoEmoji: e.target.value, logoImageUrl: undefined };
                      setDraft(next);
                      onSaveTheme(next);
                    }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openPicker({ kind: 'logo' })}>
                  <Image size={15} /> Choose Image / GIF...
                </button>
                {draft.logoImageUrl && (
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    onClick={() => {
                      const next = { ...draft, logoImageUrl: undefined };
                      setDraft(next);
                      onSaveTheme(next);
                    }}
                  >
                    Reset to Emoji
                  </button>
                )}
              </div>
            </div>

            {/* Contest-Wide Background Slot */}
            <div style={{ background: '#f7f1e7', padding: 16, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 style={{ margin: 0 }}>Contest-Wide Background</h3>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                Default TV background for Lobby, Scoreboard, and all questions without a custom override.
              </p>
              <div
                style={{
                  width: '100%',
                  aspectRatio: '16 / 9',
                  borderRadius: 12,
                  background: previewBg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                }}
              >
                {draft.backgroundImageUrl ? '' : 'Using Solid Theme Color'}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openPicker({ kind: 'contestBg' })}>
                  <Image size={15} /> Choose Photo / GIF...
                </button>
                {draft.backgroundImageUrl && (
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    onClick={() => {
                      const next = { ...draft, backgroundImageUrl: undefined };
                      setDraft(next);
                      onSaveTheme(next);
                    }}
                  >
                    Use Solid Color
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PER-QUESTION BACKGROUNDS */}
        {tab === 'questions' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              Give any individual question its own unique TV background — or leave it blank to inherit the Contest Background.
            </p>
            {allQuestions.map((q) => {
              const hasImg = q.questionBackground && (q.questionBackground.startsWith('http') || q.questionBackground.startsWith('data:'));
              return (
                <div
                  key={q.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    background: '#f7f1e7',
                    padding: '10px 14px',
                    borderRadius: 14,
                    flexWrap: 'wrap',
                  }}
                >
                  <div
                    style={{
                      width: 88,
                      aspectRatio: '16 / 9',
                      borderRadius: 8,
                      overflow: 'hidden',
                      background: q.questionBackground && !hasImg ? q.questionBackground : '#ded6c8',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      color: '#56645c',
                      flexShrink: 0,
                    }}
                  >
                    {hasImg ? (
                      <img src={q.questionBackground} alt={`Q${q.round}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : q.questionBackground ? (
                      ''
                    ) : (
                      'Default'
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 180 }}>
                    <strong>Question {q.round}</strong>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>{q.question}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => openPicker({ kind: 'questionBg', questionId: q.id })}
                    >
                      <Image size={14} /> {q.questionBackground ? 'Change...' : 'Choose Background...'}
                    </button>
                    {q.questionBackground && (
                      <button
                        type="button"
                        className="btn btn-light btn-sm"
                        onClick={() => onSetQuestionBackground(q.id, '')}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SHARED MEDIA PICKER MODAL (Proper 16:9 Previews + Question Number Dropdown!) */}
      {pickerTarget && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.72)',
            zIndex: 85,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: 760,
              maxHeight: '88vh',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0 }}>
                {pickerTarget.kind === 'logo'
                  ? 'Choose Show Logo'
                  : pickerTarget.kind === 'contestBg'
                  ? 'Choose Contest-Wide Background'
                  : `Choose Background for Question ${pickerQNum}`}
              </h3>
              <button type="button" className="btn btn-light btn-sm" onClick={() => setPickerTarget(null)}>
                <X size={15} /> Cancel
              </button>
            </div>

            {/* Target Question Dropdown when choosing a Question Background */}
            {pickerTarget.kind === 'questionBg' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#f7f1e7', padding: '8px 12px', borderRadius: 10 }}>
                <label style={{ fontWeight: 700, fontSize: '0.86rem' }}>Apply to Question:</label>
                <select
                  className="input"
                  style={{ width: 'auto', flex: 1 }}
                  value={pickerQuestionId}
                  onChange={(e) => setPickerQuestionId(e.target.value)}
                >
                  {allQuestions.map((q) => (
                    <option key={q.id} value={q.id}>
                      Question {q.round} — {q.question.slice(0, 48)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Picker Tabs */}
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={`btn btn-sm ${pickerTab === 'search' ? 'btn-primary' : 'btn-light'}`}
                onClick={() => setPickerTab('search')}
              >
                <Search size={14} /> Search Photos &amp; GIFs
              </button>
              <button
                type="button"
                className={`btn btn-sm ${pickerTab === 'upload' ? 'btn-primary' : 'btn-light'}`}
                onClick={() => setPickerTab('upload')}
              >
                <Upload size={14} /> Upload from Computer / URL
              </button>
            </div>

            {pickerTab === 'search' ? (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runMediaSearch(searchQuery);
                  }}
                  style={{ display: 'flex', gap: 8 }}
                >
                  <input
                    className="input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search photos & GIFs (e.g. snowy cabin, fireworks, puppies)..."
                  />
                  <button type="submit" className="btn btn-primary btn-sm" disabled={searching}>
                    {searching ? 'Searching...' : 'Search'}
                  </button>
                </form>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {QUICK_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      className="btn btn-light btn-sm"
                      onClick={() => {
                        setSearchQuery(chip);
                        runMediaSearch(chip);
                      }}
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                {/* Proper 16:9 Unsquished Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 }}>
                  {mediaResults.map((m) => {
                    const isSel = selectedUrl === m.url;
                    return (
                      <button
                        key={m.url}
                        type="button"
                        onClick={() => setSelectedUrl(m.url)}
                        style={{
                          padding: 0,
                          border: isSel ? '3px solid var(--accent)' : '2px solid #e2d9cb',
                          borderRadius: 12,
                          overflow: 'hidden',
                          background: '#fff',
                          cursor: 'pointer',
                          textAlign: 'left',
                          boxShadow: isSel ? '0 0 0 3px rgba(200,52,43,0.2)' : 'none',
                        }}
                      >
                        <div style={{ width: '100%', aspectRatio: '16 / 9', overflow: 'hidden', background: '#111' }}>
                          <img src={m.url} alt={m.title} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                        </div>
                        <div style={{ padding: '7px 10px', fontSize: '0.8rem', fontWeight: 700, color: '#1c2420', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {m.title}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <label className="btn btn-secondary" style={{ cursor: 'pointer', alignSelf: 'flex-start' }}>
                  <Upload size={16} /> Choose Photo or GIF from Computer
                  <input type="file" accept="image/*" hidden onChange={handleFileUpload} />
                </label>
                <div>
                  <label style={{ fontSize: '0.82rem', fontWeight: 700 }}>Or Paste an Image / GIF URL:</label>
                  <input
                    className="input"
                    value={pasteUrl}
                    onChange={(e) => {
                      setPasteUrl(e.target.value);
                      setSelectedUrl(e.target.value);
                    }}
                    placeholder="https://..."
                  />
                </div>
                {selectedUrl && (
                  <div style={{ width: '100%', maxWidth: 420, aspectRatio: '16 / 9', borderRadius: 12, overflow: 'hidden', border: '2px solid var(--accent)' }}>
                    <img src={selectedUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, borderTop: '1px solid #ece3d5', paddingTop: 12 }}>
              <button type="button" className="btn btn-light" onClick={() => setPickerTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!selectedUrl && !pasteUrl.trim()}
                onClick={handleApplyMedia}
              >
                {pickerTarget.kind === 'logo'
                  ? 'Apply as Show Logo'
                  : pickerTarget.kind === 'contestBg'
                  ? 'Apply as Contest Background'
                  : `Apply to Question ${pickerQNum}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
