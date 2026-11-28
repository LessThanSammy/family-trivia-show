import React, { useEffect, useState } from 'react';
import { Image, Palette, Save, Search, Upload } from 'lucide-react';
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

interface MediaResult {
  title: string;
  url: string;
  kind: 'photo' | 'gif';
}

interface Props {
  activeTheme: ThemeConfig;
  savedThemes: ThemeConfig[];
  allQuestions: Array<{ id: string; round: number; question: string; questionBackground?: string }>;
  onSelectTheme: (themeId: string) => void;
  onSaveTheme: (theme: ThemeConfig) => void;
  onSetQuestionBackground: (questionId: string, bg: string) => void;
}

export const ThemeStudio: React.FC<Props> = ({
  activeTheme,
  savedThemes,
  allQuestions,
  onSelectTheme,
  onSaveTheme,
  onSetQuestionBackground,
}) => {
  const [draft, setDraft] = useState<ThemeConfig>(activeTheme);
  const [searchQuery, setSearchQuery] = useState('');
  const [mediaResults, setMediaResults] = useState<MediaResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedQId, setSelectedQId] = useState(allQuestions[0]?.id ?? 'q1');

  useEffect(() => {
    setDraft(activeTheme);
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
    runMediaSearch('');
  }, []);

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'logo' | 'contestBg' | 'questionBg'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      if (!dataUrl) return;
      if (target === 'logo') setDraft((d) => ({ ...d, logoImageUrl: dataUrl }));
      else if (target === 'contestBg') setDraft((d) => ({ ...d, backgroundImageUrl: dataUrl }));
      else onSetQuestionBackground(selectedQId, dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAsNew = () => {
    const name = draft.name.trim() || 'My Custom Theme';
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    onSaveTheme({ ...draft, id, name, isCustom: true });
  };

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Palette size={19} /> Stella’s Theme &amp; Media Studio
        </h3>
        <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveAsNew}>
          <Save size={15} /> Save &amp; Apply Theme
        </button>
      </div>

      {/* Saved Theme Picker */}
      <div>
        <div style={{ fontWeight: 700, fontSize: '0.84rem', marginBottom: 6 }}>
          Load Saved Theme (Presets + Custom):
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {savedThemes.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`btn btn-sm ${activeTheme.id === t.id ? 'btn-primary' : 'btn-light'}`}
              onClick={() => onSelectTheme(t.id)}
            >
              {t.logoEmoji} {t.name}
            </button>
          ))}
        </div>
      </div>

      {/* Title, Subtitle, Theme Name, Logo */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
        <div>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Theme Save Name</label>
          <input
            className="input"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          />
        </div>
        <div>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Show Title on TV</label>
          <input
            className="input"
            value={draft.showTitle}
            onChange={(e) => setDraft({ ...draft, showTitle: e.target.value })}
          />
        </div>
        <div>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Logo Emoji</label>
          <input
            className="input"
            value={draft.logoEmoji}
            onChange={(e) => setDraft({ ...draft, logoEmoji: e.target.value })}
          />
        </div>
        <div>
          <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Display Font</label>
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

      {/* Colors & Animated Scene */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
        <label style={{ fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
          Background
          <input
            type="color"
            value={draft.bgPrimary}
            onChange={(e) => setDraft({ ...draft, bgPrimary: e.target.value })}
          />
        </label>
        <label style={{ fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
          Accent
          <input
            type="color"
            value={draft.accent}
            onChange={(e) => setDraft({ ...draft, accent: e.target.value })}
          />
        </label>
        <label style={{ fontSize: '0.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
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

      {/* Photo & GIF Upload + In-App Search */}
      <div style={{ background: '#f7f1e7', padding: 12, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 800, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Image size={16} /> Photos &amp; GIFs (Upload or Search)
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <label className="btn btn-light btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> Upload Logo
            <input type="file" accept="image/*" hidden onChange={(e) => handleFileUpload(e, 'logo')} />
          </label>
          <label className="btn btn-light btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> Upload Contest BG
            <input type="file" accept="image/*" hidden onChange={(e) => handleFileUpload(e, 'contestBg')} />
          </label>
          {draft.backgroundImageUrl && (
            <button
              type="button"
              className="btn btn-light btn-sm"
              onClick={() => setDraft({ ...draft, backgroundImageUrl: undefined })}
            >
              Clear Contest BG
            </button>
          )}
          <select
            className="input"
            style={{ width: 'auto', fontSize: '0.82rem', padding: '6px 10px' }}
            value={selectedQId}
            onChange={(e) => setSelectedQId(e.target.value)}
          >
            {allQuestions.map((q) => (
              <option key={q.id} value={q.id}>
                Q{q.round}: {q.question.slice(0, 28)}...
              </option>
            ))}
          </select>
          <label className="btn btn-light btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> Upload Q{allQuestions.find((q) => q.id === selectedQId)?.round ?? ''} BG
            <input type="file" accept="image/*" hidden onChange={(e) => handleFileUpload(e, 'questionBg')} />
          </label>
        </div>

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
            placeholder="Search photos & GIFs (e.g. christmas, fireworks, puppy, autumn)..."
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={searching}>
            <Search size={14} /> {searching ? 'Searching...' : 'Search'}
          </button>
        </form>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))', gap: 8 }}>
          {mediaResults.map((m) => (
            <div
              key={m.url}
              style={{
                background: '#fff',
                borderRadius: 10,
                overflow: 'hidden',
                border: '1px solid #e5ddd0',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <img
                src={m.url}
                alt={m.title}
                style={{ width: '100%', height: 74, objectFit: 'cover', display: 'block' }}
              />
              <div style={{ padding: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {m.title}
                </div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    style={{ fontSize: '0.68rem', padding: '3px 6px' }}
                    onClick={() => setDraft((d) => ({ ...d, backgroundImageUrl: m.url }))}
                  >
                    Contest BG
                  </button>
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    style={{ fontSize: '0.68rem', padding: '3px 6px' }}
                    onClick={() => onSetQuestionBackground(selectedQId, m.url)}
                  >
                    Q BG
                  </button>
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    style={{ fontSize: '0.68rem', padding: '3px 6px' }}
                    onClick={() => setDraft((d) => ({ ...d, logoImageUrl: m.url }))}
                  >
                    Logo
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
