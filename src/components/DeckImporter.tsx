import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Home,
  Link as LinkIcon,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { Question } from '../../shared/types.js';

interface FactCheckItem {
  questionId: string;
  status: 'verified' | 'heads_up' | 'family_lore';
  reason: string;
  suggestedAnswer?: string;
  suggestedExplanation?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  roomCode: string;
  onApplyFix: (questionId: string, suggestedAnswer?: string, suggestedExplanation?: string) => void;
}

export const DeckImporter: React.FC<Props> = ({ open, onClose, roomCode, onApplyFix }) => {
  const [sheetUrl, setSheetUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [usedGemini, setUsedGemini] = useState(false);
  const [deckNames, setDeckNames] = useState<string[]>([]);
  const [selectedDeckName, setSelectedDeckName] = useState('');
  const [checkedQuestions, setCheckedQuestions] = useState<Question[]>([]);
  const [factItems, setFactItems] = useState<FactCheckItem[]>([]);
  const [resolvedIds, setResolvedIds] = useState<Record<string, 'accepted' | 'kept'>>({});

  useEffect(() => {
    if (!open) return;
    fetch('/api/decks')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.deckNames)) setDeckNames(d.deckNames);
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const handleSelectDeck = async (deckName: string) => {
    setLoading(true);
    setError('');
    setStatusMsg('');
    try {
      const resp = await fetch('/api/decks/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, deckName }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error ?? 'Failed to switch deck');
      setSelectedDeckName(data.selectedDeckName ?? deckName);
      if (Array.isArray(data.deckNames)) setDeckNames(data.deckNames);
      setCheckedQuestions(data.questions ?? []);
      setFactItems(data.factCheck?.items ?? []);
      setUsedGemini(Boolean(data.factCheck?.usedGemini));
      setResolvedIds({});
      setStatusMsg(`Switched to "${deckName}" (${data.count} questions)!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deck switch failed');
    } finally {
      setLoading(false);
    }
  };

  const handleImportSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetUrl.trim()) return;
    setLoading(true);
    setError('');
    setStatusMsg('');
    try {
      const resp = await fetch('/api/decks/import-sheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, url: sheetUrl }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error ?? 'Failed to import Google Sheet');
      if (Array.isArray(data.deckNames)) setDeckNames(data.deckNames);
      setSelectedDeckName(data.selectedDeckName ?? '');
      setCheckedQuestions(data.questions ?? []);
      setFactItems(data.factCheck?.items ?? []);
      setUsedGemini(Boolean(data.factCheck?.usedGemini));
      setResolvedIds({});
      const parts: string[] = [];
      if (data.themesLoaded) parts.push(`${data.themesLoaded} themes`);
      if (data.count) parts.push(`${data.count} questions from "${data.selectedDeckName || 'Sheet'}"`);
      if ((data.deckNames?.length ?? 0) > 1) parts.push(`${data.deckNames.length} decks available`);
      setStatusMsg(`Loaded ${parts.join(' • ')}!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError('');
    setStatusMsg('');
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      const base64 = btoa(binary);

      const resp = await fetch('/api/decks/import-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode, base64 }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error ?? 'Failed to parse spreadsheet');
      if (Array.isArray(data.deckNames)) setDeckNames(data.deckNames);
      setSelectedDeckName(data.selectedDeckName ?? '');
      setCheckedQuestions(data.questions ?? []);
      setFactItems(data.factCheck?.items ?? []);
      setUsedGemini(Boolean(data.factCheck?.usedGemini));
      setResolvedIds({});
      setStatusMsg(`Loaded ${data.count} questions from ${file.name}!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  const handleFactCheckCurrent = async () => {
    setLoading(true);
    setError('');
    try {
      const resp = await fetch('/api/decks/factcheck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomCode }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) throw new Error(data.error ?? 'Fact-check failed');
      setCheckedQuestions(data.questions ?? []);
      setFactItems(data.factCheck?.items ?? []);
      setUsedGemini(Boolean(data.factCheck?.usedGemini));
      setResolvedIds({});
      setStatusMsg('Fact-check complete!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fact-check failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(6, 14, 10, 0.74)',
        zIndex: 75,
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
          maxWidth: 820,
          maxHeight: '90vh',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileSpreadsheet size={22} /> Master Google Sheet &amp; AI Fact-Check
          </h2>
          <button type="button" className="btn btn-light btn-sm" onClick={onClose}>
            <X size={16} /> Close
          </button>
        </div>

        {/* Master Starter Template Download */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
            background: '#f7f1e7',
            padding: '12px 14px',
            borderRadius: 12,
          }}
        >
          <div style={{ fontSize: '0.88rem' }}>
            <strong>Master Google Sheet Template:</strong> Includes 1 reusable <code>Themes</code> tab
            + multiple selectable Question Deck tabs (<code>Christmas 2026</code>, <code>Family Classics</code>).
          </div>
          <a href="/api/template.xlsx" className="btn btn-secondary btn-sm">
            <Download size={15} /> Download Master Template (.xlsx)
          </a>
        </div>

        {/* Paste Master Google Sheet URL */}
        <form onSubmit={handleImportSheet} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label style={{ fontWeight: 700, fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <LinkIcon size={15} /> Paste Master Google Sheet Link (Shared as “Anyone with the link can view”)
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              value={sheetUrl}
              onChange={(e) => setSheetUrl(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/..."
            />
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Loading...' : 'Sync Sheet'}
            </button>
          </div>
        </form>

        {/* Question Deck Switcher (every non-Themes tab in the Master Sheet) */}
        {deckNames.length > 0 && (
          <div
            style={{
              background: '#f7f1e7',
              padding: '10px 14px',
              borderRadius: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <strong style={{ fontSize: '0.86rem' }}>
              Choose Question Deck Tab ({deckNames.length} available):
            </strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {deckNames.map((name) => (
                <button
                  key={name}
                  type="button"
                  disabled={loading}
                  className={`btn btn-sm ${selectedDeckName === name ? 'btn-primary' : 'btn-light'}`}
                  onClick={() => handleSelectDeck(name)}
                >
                  📋 {name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Or Upload File / Fact-Check Current */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <label className="btn btn-light btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={15} /> Upload .xlsx or .csv File
            <input type="file" accept=".xlsx,.xls,.csv" hidden onChange={handleFileUpload} />
          </label>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={loading}
            onClick={handleFactCheckCurrent}
          >
            <Sparkles size={15} /> Run AI Fact-Check on Current Deck
          </button>
        </div>

        {error && (
          <div style={{ background: '#fee2e2', color: '#991b1b', padding: '10px 12px', borderRadius: 10, fontWeight: 700, fontSize: '0.88rem' }}>
            {error}
          </div>
        )}
        {statusMsg && (
          <div style={{ background: '#dcfce7', color: '#14532d', padding: '10px 12px', borderRadius: 10, fontWeight: 700, fontSize: '0.88rem' }}>
            {statusMsg} {usedGemini ? '• Verified with Gemini AI ✨' : '• Local format check (add GEMINI_API_KEY for full AI fact-checking)'}
          </div>
        )}

        {/* Fact-Check Review List */}
        {factItems.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: '4px 0 0' }}>AI Fact-Check Review (Q&amp;A + Explanations)</h3>
            {factItems.map((item) => {
              const q = checkedQuestions.find((x) => x.id === item.questionId);
              const res = resolvedIds[item.questionId];
              return (
                <div
                  key={item.questionId}
                  style={{
                    background:
                      item.status === 'heads_up' && !res
                        ? '#fffbeb'
                        : item.status === 'family_lore'
                        ? '#f3f4f6'
                        : '#f0fdf4',
                    border:
                      item.status === 'heads_up' && !res
                        ? '2px solid #f59e0b'
                        : '1px solid #d1d5db',
                    borderRadius: 12,
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong>
                      Q{q?.round ?? ''}: {q?.question ?? item.questionId}
                    </strong>
                    {item.status === 'verified' && (
                      <span className="badge badge-green">
                        <CheckCircle2 size={13} /> Verified
                      </span>
                    )}
                    {item.status === 'family_lore' && (
                      <span className="badge" style={{ background: '#475569', color: '#fff' }}>
                        <Home size={13} /> Family Lore
                      </span>
                    )}
                    {item.status === 'heads_up' && (
                      <span className="badge badge-gold">
                        <AlertTriangle size={13} /> {res === 'accepted' ? 'Fixed' : res === 'kept' ? 'Kept Yours' : 'Heads-Up'}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.86rem', color: '#374151' }}>{item.reason}</div>
                  {item.status === 'heads_up' && !res && (item.suggestedAnswer || item.suggestedExplanation) && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          onApplyFix(item.questionId, item.suggestedAnswer, item.suggestedExplanation);
                          setResolvedIds((prev) => ({ ...prev, [item.questionId]: 'accepted' }));
                        }}
                      >
                        Accept Suggested Fix
                      </button>
                      <button
                        type="button"
                        className="btn btn-light btn-sm"
                        onClick={() =>
                          setResolvedIds((prev) => ({ ...prev, [item.questionId]: 'kept' }))
                        }
                      >
                        Keep Mine
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
