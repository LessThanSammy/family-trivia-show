import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CopyPlus,
  Image,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { STARTER_THEMES } from '../../shared/themes.js';
import type { ThemeConfig } from '../../shared/types.js';
import { MediaPickerModal } from './MediaPickerModal.js';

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

type PickerTarget = 'logo' | 'contestBg' | null;

type SyncBadge =
  | { state: 'idle' }
  | { state: 'syncing'; text: string }
  | { state: 'synced'; text: string }
  | { state: 'local'; text: string }
  | { state: 'error'; text: string };

interface Props {
  open: boolean;
  onClose: () => void;
  roomCode: string;
  activeTheme: ThemeConfig;
  savedThemes: ThemeConfig[];
  onSelectTheme: (themeId: string) => void;
}

export const ThemeStudio: React.FC<Props> = ({
  open,
  onClose,
  roomCode,
  activeTheme,
  savedThemes,
  onSelectTheme,
}) => {
  const [tab, setTab] = useState<'style' | 'branding'>('style');
  const [draft, setDraft] = useState<ThemeConfig>(activeTheme);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [saveAsName, setSaveAsName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newTeamColor, setNewTeamColor] = useState('#2563eb');
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const [syncBadge, setSyncBadge] = useState<SyncBadge>({ state: 'idle' });

  useEffect(() => {
    setDraft(activeTheme);
    setConfirmDelete(false);
    setSaveAsOpen(false);
  }, [activeTheme]);

  if (!open) return null;

  const isPreset = !draft.isCustom;
  const presets = savedThemes.filter((t) => !t.isCustom);
  const customs = savedThemes.filter((t) => t.isCustom);

  const persistTheme = async (themeToSave: ThemeConfig) => {
    setSyncBadge({ state: 'syncing', text: 'Saving & syncing Themes tab...' });
    try {
      const resp = await fetch('/api/themes/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, theme: themeToSave }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setSyncBadge({ state: 'error', text: data.error ?? 'Save failed' });
        return;
      }
      if (data.sync?.synced) {
        setSyncBadge({ state: 'synced', text: 'Saved & synced to Google Sheet (Themes tab)' });
      } else if (data.sync?.reason === 'error') {
        setSyncBadge({
          state: 'error',
          text: `Saved locally — Sheet sync error: ${data.sync.error}`,
        });
      } else {
        setSyncBadge({
          state: 'local',
          text: 'Saved locally (set SHEET_WEBHOOK_URL to auto-sync to Google Sheet)',
        });
      }
    } catch {
      setSyncBadge({ state: 'error', text: 'Could not reach server to save theme.' });
    }
  };

  const handleDeleteTheme = async (themeId: string) => {
    setSyncBadge({ state: 'syncing', text: 'Deleting & syncing Themes tab...' });
    try {
      const resp = await fetch('/api/themes/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, themeId }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setSyncBadge({ state: 'error', text: data.error ?? 'Delete failed' });
        return;
      }
      setConfirmDelete(false);
      setSyncBadge(
        data.sync?.synced
          ? { state: 'synced', text: 'Deleted & synced to Google Sheet' }
          : { state: 'local', text: 'Deleted locally' }
      );
    } catch {
      setSyncBadge({ state: 'error', text: 'Delete failed' });
    }
  };

  const handleResetPreset = async (themeId: string) => {
    setSyncBadge({ state: 'syncing', text: 'Resetting preset & syncing...' });
    try {
      const resp = await fetch('/api/themes/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, themeId }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setSyncBadge({ state: 'error', text: data.error ?? 'Reset failed' });
        return;
      }
      setSyncBadge(
        data.sync?.synced
          ? { state: 'synced', text: 'Preset reset & synced to Google Sheet' }
          : { state: 'local', text: 'Preset reset locally' }
      );
    } catch {
      setSyncBadge({ state: 'error', text: 'Reset failed' });
    }
  };

  const handleApplyMedia = (url: string) => {
    if (pickerTarget === 'logo') {
      const next = { ...draft, logoImageUrl: url };
      setDraft(next);
      void persistTheme(next);
    } else if (pickerTarget === 'contestBg') {
      const next = { ...draft, backgroundImageUrl: url };
      setDraft(next);
      void persistTheme(next);
    }
    setPickerTarget(null);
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
    setDraft(fresh);
    void persistTheme(fresh);
  };

  const handleSaveAsNew = (e: React.FormEvent) => {
    e.preventDefault();
    const name = saveAsName.trim();
    if (!name) return;
    const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36).slice(-3)}`;
    const next: ThemeConfig = { ...draft, id, name, isCustom: true };
    setDraft(next);
    void persistTheme(next);
    setSaveAsOpen(false);
    setSaveAsName('');
  };

  const handleAddTeamColor = () => {
    if (!draft.teamColors.includes(newTeamColor)) {
      setDraft({ ...draft, teamColors: [...draft.teamColors, newTeamColor] });
    }
  };

  const handleRemoveTeamColor = (hex: string) => {
    if (draft.teamColors.length <= 2) return;
    setDraft({ ...draft, teamColors: draft.teamColors.filter((c) => c !== hex) });
  };

  const handleResetTeamColors = () => {
    const base = STARTER_THEMES[draft.id]?.teamColors ?? STARTER_THEMES.christmas.teamColors;
    setDraft({ ...draft, teamColors: [...base] });
  };

  const previewBg = draft.backgroundImageUrl
    ? `linear-gradient(rgba(10,18,15,0.48), rgba(10,18,15,0.62)), url("${draft.backgroundImageUrl}") center/cover no-repeat`
    : draft.bgPrimary;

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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Palette size={22} /> Stella’s Theme Studio
            </h2>
            <span className="badge" style={{ background: '#ede6da', color: '#1c2420' }}>
              Google Sheet: Themes Tab
            </span>
          </div>
          <button type="button" className="btn btn-light btn-sm" onClick={onClose}>
            <X size={16} /> Close Studio
          </button>
        </div>

        {/* Sync Status Banner */}
        {syncBadge.state !== 'idle' && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 10,
              fontSize: '0.84rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              background:
                syncBadge.state === 'synced'
                  ? '#dcfce7'
                  : syncBadge.state === 'error'
                  ? '#fee2e2'
                  : '#f7f1e7',
              color:
                syncBadge.state === 'synced'
                  ? '#166534'
                  : syncBadge.state === 'error'
                  ? '#991b1b'
                  : '#374151',
            }}
          >
            {syncBadge.state === 'synced' ? <CheckCircle2 size={15} /> : <Cloud size={15} />}
            {syncBadge.text}
          </div>
        )}

        {/* Live 16:9 TV Theme Mini-Preview */}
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
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {draft.logoImageUrl ? (
              <img
                src={draft.logoImageUrl}
                alt="Show logo"
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 14,
                  objectFit: 'cover',
                  border: '2px solid rgba(255,255,255,0.35)',
                }}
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
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="badge" style={{ background: draft.bgSurface, color: '#fff', border: '1px solid rgba(255,255,255,0.2)' }}>
              Surface
            </span>
            <span className="badge" style={{ background: draft.accent, color: '#fff' }}>
              Accent
            </span>
            <span className="badge" style={{ background: draft.accentSecondary, color: '#1c1917' }}>
              Highlight
            </span>
          </div>
        </div>

        {/* 2 Focused Theme Tabs (Themes Tab Only — Zero Question Controls) */}
        <div style={{ display: 'flex', gap: 8, borderBottom: '2px solid #ece3d5', paddingBottom: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'style' ? 'btn-primary' : 'btn-light'}`}
            onClick={() => setTab('style')}
          >
            1. Themes, Style &amp; Team Colors
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'branding' ? 'btn-primary' : 'btn-light'}`}
            onClick={() => setTab('branding')}
          >
            2. Show Logo &amp; Contest Background
          </button>
        </div>

        {/* TAB 1: THEMES, STYLE & TEAM COLORS */}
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
                          const resp = await fetch('/api/themes/import', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ roomCode, themes }),
                          });
                          const data = await resp.json();
                          if (data.ok) {
                            setSyncBadge(
                              data.sync?.synced
                                ? { state: 'synced', text: `Imported ${data.count} themes & synced to Sheet` }
                                : { state: 'local', text: `Imported ${data.count} themes locally` }
                            );
                          }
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

            {/* Theme Palette Colors & Animated Overlay */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
              <label style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                Background
                <input
                  type="color"
                  value={draft.bgPrimary}
                  onChange={(e) => setDraft({ ...draft, bgPrimary: e.target.value })}
                />
              </label>
              <label style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                Surface Panel
                <input
                  type="color"
                  value={draft.bgSurface}
                  onChange={(e) => setDraft({ ...draft, bgSurface: e.target.value })}
                />
              </label>
              <label style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                Accent
                <input
                  type="color"
                  value={draft.accent}
                  onChange={(e) => setDraft({ ...draft, accent: e.target.value })}
                />
              </label>
              <label style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                Highlight
                <input
                  type="color"
                  value={draft.accentSecondary}
                  onChange={(e) => setDraft({ ...draft, accentSecondary: e.target.value })}
                />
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

            {/* Team Colors Editor (team_colors column on Themes tab) */}
            <div style={{ background: '#f7f1e7', padding: 14, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <strong style={{ fontSize: '0.9rem' }}>Team Colors (Unique per team — saved to Themes tab)</strong>
                <button type="button" className="btn btn-light btn-sm" onClick={handleResetTeamColors}>
                  <RotateCcw size={13} /> Reset Colors
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {draft.teamColors.map((hex) => (
                  <div
                    key={hex}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 8,
                      background: '#fff',
                      padding: '6px 10px',
                      borderRadius: 999,
                      border: '1px solid #e2d9cb',
                    }}
                  >
                    <span
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        background: hex,
                        border: '2px solid #18181b',
                        display: 'inline-block',
                      }}
                    />
                    <span style={{ fontSize: '0.8rem', fontFamily: 'monospace', fontWeight: 700 }}>{hex}</span>
                    <button
                      type="button"
                      className="btn btn-light btn-sm"
                      style={{ padding: '2px 6px' }}
                      disabled={draft.teamColors.length <= 2}
                      title="Remove color"
                      onClick={() => handleRemoveTeamColor(hex)}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="color"
                  value={newTeamColor}
                  onChange={(e) => setNewTeamColor(e.target.value)}
                  style={{ width: 40, height: 34, border: 'none', background: 'transparent', cursor: 'pointer' }}
                />
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddTeamColor}>
                  <Plus size={14} /> Add Team Color
                </button>
              </div>
            </div>

            {/* Explicit Save / Save As New / Delete / Reset Bar */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', borderTop: '1px solid #ece3d5', paddingTop: 14 }}>
              <button type="button" className="btn btn-primary" onClick={() => void persistTheme(draft)}>
                <Save size={16} /> Save &amp; Sync “{draft.name}”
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
                  onClick={() => void handleResetPreset(draft.id)}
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
                    onClick={() => void handleDeleteTheme(draft.id)}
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

        {/* TAB 2: SHOW LOGO & CONTEST-WIDE BACKGROUND (SLOT-FIRST) */}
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
                    flexShrink: 0,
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
                      void persistTheme(next);
                    }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setPickerTarget('logo')}>
                  <Image size={15} /> Choose Image / GIF...
                </button>
                {draft.logoImageUrl && (
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    onClick={() => {
                      const next = { ...draft, logoImageUrl: undefined };
                      setDraft(next);
                      void persistTheme(next);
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
                Default TV background for Lobby, Scoreboard, and any question without its own override.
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
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setPickerTarget('contestBg')}>
                  <Image size={15} /> Choose Photo / GIF...
                </button>
                {draft.backgroundImageUrl && (
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    onClick={() => {
                      const next = { ...draft, backgroundImageUrl: undefined };
                      setDraft(next);
                      void persistTheme(next);
                    }}
                  >
                    Use Solid Color
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <MediaPickerModal
        open={pickerTarget !== null}
        title={pickerTarget === 'logo' ? 'Choose Show Logo' : 'Choose Contest-Wide Background'}
        onClose={() => setPickerTarget(null)}
        onApply={handleApplyMedia}
      />
    </div>
  );
};
