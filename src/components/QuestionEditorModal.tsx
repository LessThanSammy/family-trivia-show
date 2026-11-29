import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cloud,
  FileEdit,
  Home,
  Image,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Question, QuestionType, ThemeConfig } from '../../shared/types.js';
import { MediaPickerModal } from './MediaPickerModal.js';

type PickerSlot = 'media' | 'background' | null;

interface SingleFactCheckItem {
  questionId: string;
  status: 'verified' | 'heads_up' | 'family_lore';
  reason: string;
  suggestedQuestion?: string;
  suggestedOptions?: string[];
  suggestedAnswer?: string;
  suggestedExplanation?: string;
}

type SyncBadge =
  | { state: 'idle' }
  | { state: 'syncing'; text: string }
  | { state: 'synced'; text: string }
  | { state: 'local'; text: string }
  | { state: 'error'; text: string };

const QUESTION_TYPES: Array<{ id: QuestionType; label: string }> = [
  { id: 'multiple_choice', label: 'Multiple Choice (A–D)' },
  { id: 'true_false', label: 'True / False' },
  { id: 'short_answer', label: 'Short Answer' },
  { id: 'picture_emoji', label: 'Picture / GIF / Emoji' },
];

function isImageUrl(val?: string): boolean {
  if (!val) return false;
  return val.startsWith('http://') || val.startsWith('https://') || val.startsWith('data:image/');
}

interface Props {
  open: boolean;
  onClose: () => void;
  roomCode: string;
  activeDeckName: string;
  activeTheme: ThemeConfig;
  questions: Question[];
}

export const QuestionEditorModal: React.FC<Props> = ({
  open,
  onClose,
  roomCode,
  activeDeckName,
  activeTheme,
  questions,
}) => {
  const [list, setList] = useState<Question[]>(questions);
  const [selectedId, setSelectedId] = useState<string>(questions[0]?.id ?? '');
  const [tab, setTab] = useState<'details' | 'media'>('details');
  const [pickerSlot, setPickerSlot] = useState<PickerSlot>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [syncBadge, setSyncBadge] = useState<SyncBadge>({ state: 'idle' });
  const [dirty, setDirty] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    usedGemini: boolean;
    item: SingleFactCheckItem;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setList(questions.map((q) => ({ ...q, options: q.options ? [...q.options] : undefined })));
      setSelectedId((prev) =>
        questions.some((q) => q.id === prev) ? prev : questions[0]?.id ?? ''
      );
      setConfirmDelete(false);
      setDirty(false);
      setSyncBadge({ state: 'idle' });
      setVerifyResult(null);
    }
  }, [open, questions]);

  useEffect(() => {
    setVerifyResult(null);
  }, [selectedId]);

  if (!open) return null;

  const selectedIndex = Math.max(
    0,
    list.findIndex((q) => q.id === selectedId)
  );
  const current = list[selectedIndex] ?? list[0];

  const persistQuestions = async (nextList: Question[], actionLabel = 'Saving & syncing') => {
    setSyncBadge({ state: 'syncing', text: `${actionLabel} "${activeDeckName}"...` });
    try {
      const resp = await fetch('/api/questions/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomCode,
          deckName: activeDeckName,
          questions: nextList,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setSyncBadge({ state: 'error', text: data.error ?? 'Save failed' });
        return;
      }
      if (Array.isArray(data.questions)) {
        setList(data.questions);
      }
      setDirty(false);
      if (data.sync?.synced) {
        setSyncBadge({
          state: 'synced',
          text: `Saved & synced to Google Sheet (${activeDeckName})`,
        });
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
      setSyncBadge({ state: 'error', text: 'Could not reach server to save questions.' });
    }
  };

  const updateCurrent = (patch: Partial<Question>) => {
    if (!current) return;
    setList((prev) =>
      prev.map((q) => (q.id === current.id ? { ...q, ...patch } : q))
    );
    setDirty(true);
  };

  const handleTypeChange = (nextType: QuestionType) => {
    if (!current) return;
    let nextOptions = current.options;
    let nextCorrect = current.correctAnswer;
    if (nextType === 'true_false') {
      nextOptions = ['True', 'False'];
      if (nextCorrect !== 'True' && nextCorrect !== 'False') nextCorrect = 'True';
    } else if (nextType === 'short_answer') {
      nextOptions = undefined;
    } else if (!nextOptions || nextOptions.length < 2) {
      nextOptions = ['Option A', 'Option B', 'Option C', 'Option D'];
      if (!nextCorrect) nextCorrect = 'Option A';
    }
    updateCurrent({ type: nextType, options: nextOptions, correctAnswer: nextCorrect });
  };

  const handleOptionChange = (idx: number, value: string) => {
    if (!current) return;
    const base = [...(current.options ?? ['', '', '', ''])];
    while (base.length < 4) base.push('');
    const prevVal = base[idx];
    base[idx] = value;
    const nextCorrect = current.correctAnswer === prevVal ? value : current.correctAnswer;
    updateCurrent({ options: base, correctAnswer: nextCorrect });
  };

  const handleAddQuestion = () => {
    const newId = `q-${Date.now().toString(36)}`;
    const nextRound = list.length + 1;
    const fresh: Question = {
      id: newId,
      round: nextRound,
      type: 'multiple_choice',
      question: 'New Trivia Question',
      options: ['Option A', 'Option B', 'Option C', 'Option D'],
      correctAnswer: 'Option A',
      answerExplanation: '',
      timerSec: 25,
      doublePoints: false,
      finalWager: false,
      familyInsider: false,
    };
    const nextList = [...list, fresh];
    setList(nextList);
    setSelectedId(newId);
    setTab('details');
    setConfirmDelete(false);
    void persistQuestions(nextList, 'Adding question & syncing');
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const nextList = [...list];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(target, 0, moved);
    // Keep sequential round numbers aligned with order
    const renumbered = nextList.map((q, i) => ({ ...q, round: i + 1 }));
    setList(renumbered);
    void persistQuestions(renumbered, 'Reordering & syncing');
  };

  const handleDeleteCurrent = () => {
    if (!current || list.length <= 1) return;
    const nextList = list
      .filter((q) => q.id !== current.id)
      .map((q, i) => ({ ...q, round: i + 1 }));
    setList(nextList);
    setSelectedId(nextList[Math.max(0, selectedIndex - 1)]?.id ?? nextList[0].id);
    setConfirmDelete(false);
    void persistQuestions(nextList, 'Deleting question & syncing');
  };

  const handleApplyMedia = (url: string) => {
    if (!current || !pickerSlot) return;
    const nextList = list.map((q) =>
      q.id === current.id
        ? pickerSlot === 'media'
          ? { ...q, media: url }
          : { ...q, questionBackground: url }
        : q
    );
    setList(nextList);
    setPickerSlot(null);
    void persistQuestions(nextList, 'Saving image & syncing');
  };

  const clearSlot = (slot: 'media' | 'background') => {
    if (!current) return;
    const nextList = list.map((q) =>
      q.id === current.id
        ? slot === 'media'
          ? { ...q, media: undefined }
          : { ...q, questionBackground: undefined }
        : q
    );
    setList(nextList);
    void persistQuestions(nextList, 'Clearing image & syncing');
  };

  // Compute live 16:9 TV Question Preview background
  const activeBgUrl = current?.questionBackground || activeTheme.backgroundImageUrl;
  const previewBg = isImageUrl(activeBgUrl)
    ? `linear-gradient(rgba(10,18,15,0.52), rgba(10,18,15,0.68)), url("${activeBgUrl}") center/cover no-repeat`
    : current?.questionBackground || activeTheme.bgPrimary;

  const optsForForm = (() => {
    const arr = [...(current?.options ?? [])];
    while (arr.length < 4) arr.push('');
    return arr.slice(0, 4);
  })();
  const nonEmptyOptions = optsForForm.map((o) => o.trim()).filter(Boolean);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(6, 14, 10, 0.72)',
        zIndex: 72,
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
          maxWidth: 1040,
          maxHeight: '92vh',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {/* Top Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileEdit size={22} /> Stella’s Question Editor
            </h2>
            <span className="badge" style={{ background: '#ede6da', color: '#1c2420' }}>
              Deck Tab: {activeDeckName} ({list.length} Qs)
            </span>
          </div>
          <button type="button" className="btn btn-light btn-sm" onClick={onClose}>
            <X size={16} /> Close Editor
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

        {/* Live 16:9 TV Question Mini-Preview */}
        {current && (
          <div
            style={{
              borderRadius: 16,
              padding: '16px 20px',
              background: previewBg,
              color: '#fff',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              border: '2px solid rgba(0,0,0,0.18)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="badge" style={{ background: activeTheme.accent, color: '#fff' }}>
                  Q{selectedIndex + 1} • Round {current.round}
                </span>
                <span className="badge" style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}>
                  ⏱ {current.timerSec}s
                </span>
                {current.doublePoints && (
                  <span className="badge" style={{ background: activeTheme.accentSecondary, color: '#1c1917' }}>
                    ✨ 2× Double Points
                  </span>
                )}
                {current.finalWager && (
                  <span className="badge" style={{ background: '#f59e0b', color: '#1c1917' }}>
                    💰 Final Wager
                  </span>
                )}
              </div>
              <span style={{ fontSize: '0.75rem', opacity: 0.8 }}>
                Live TV Question Preview {current.questionBackground ? '• Custom Background' : '• Contest Background'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ fontFamily: activeTheme.fontDisplay, fontSize: '1.25rem', fontWeight: 700, lineHeight: 1.25 }}>
                  {current.question || 'Enter your question text...'}
                </div>
                {current.type !== 'short_answer' && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6, marginTop: 10 }}>
                    {(current.type === 'true_false' ? ['True', 'False'] : nonEmptyOptions).map((opt, i) => (
                      <div
                        key={i}
                        style={{
                          background: 'rgba(255,255,255,0.16)',
                          border:
                            opt === current.correctAnswer
                              ? `2px solid ${activeTheme.accentSecondary}`
                              : '1px solid rgba(255,255,255,0.2)',
                          borderRadius: 8,
                          padding: '5px 10px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {String.fromCharCode(65 + i)}. {opt}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {current.media && (
                <div
                  style={{
                    flexShrink: 0,
                    borderRadius: 12,
                    overflow: 'hidden',
                    background: 'rgba(0,0,0,0.25)',
                    border: '2px solid rgba(255,255,255,0.25)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minWidth: 110,
                    maxWidth: 180,
                    minHeight: 74,
                  }}
                >
                  {isImageUrl(current.media) ? (
                    <img
                      src={current.media}
                      alt="Clue media"
                      style={{ width: 150, aspectRatio: '16 / 9', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    <span style={{ fontSize: '2.1rem', padding: '8px 14px' }}>{current.media}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Main 2-Column Workspace */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(220px, 270px) minmax(0, 1fr)',
            gap: 16,
            alignItems: 'start',
          }}
        >
          {/* LEFT: Question Navigator + Add / Reorder */}
          <div
            style={{
              background: '#f7f1e7',
              padding: 12,
              borderRadius: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              maxHeight: 500,
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <strong style={{ fontSize: '0.88rem' }}>Questions ({list.length})</strong>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddQuestion}>
                <Plus size={14} /> Add
              </button>
            </div>

            {list.map((q, idx) => {
              const isSelected = current?.id === q.id;
              return (
                <div
                  key={q.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: isSelected ? '#fff' : 'rgba(255,255,255,0.55)',
                    border: isSelected ? '2px solid var(--accent)' : '1px solid #e2d9cb',
                    cursor: 'pointer',
                  }}
                  onClick={() => {
                    setSelectedId(q.id);
                    setConfirmDelete(false);
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.78rem', fontWeight: 800 }}>
                      <span>Q{idx + 1}</span>
                      {q.questionBackground && <span title="Custom TV Background">🖼️</span>}
                      {q.media && <span title="Has Clue Media">📎</span>}
                      {q.doublePoints && <span title="Double Points">2×</span>}
                      {q.finalWager && <span title="Final Wager">💰</span>}
                      {q.familyInsider && <span title="Family Insider">🏠</span>}
                    </div>
                    <div
                      style={{
                        fontSize: '0.78rem',
                        color: 'var(--text-muted)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {q.question}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <button
                      type="button"
                      className="btn btn-light btn-sm"
                      style={{ padding: '2px 4px' }}
                      disabled={idx === 0}
                      title="Move up"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMove(idx, -1);
                      }}
                    >
                      <ArrowUp size={11} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-light btn-sm"
                      style={{ padding: '2px 4px' }}
                      disabled={idx === list.length - 1}
                      title="Move down"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMove(idx, 1);
                      }}
                    >
                      <ArrowDown size={11} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* RIGHT: Selected Question Form */}
          {current && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* 2 Clean Sub-Tabs */}
              <div style={{ display: 'flex', gap: 8, borderBottom: '2px solid #ece3d5', paddingBottom: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${tab === 'details' ? 'btn-primary' : 'btn-light'}`}
                  onClick={() => setTab('details')}
                >
                  1. Question, Options &amp; Metadata
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${tab === 'media' ? 'btn-primary' : 'btn-light'}`}
                  onClick={() => setTab('media')}
                >
                  2. Clue Media &amp; TV Background
                </button>
              </div>

              {tab === 'details' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {/* Row 1: Type, Round, Timer */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(160px, 1.6fr) 90px 100px', gap: 10 }}>
                    <div>
                      <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Question Type</label>
                      <select
                        className="input"
                        value={current.type}
                        onChange={(e) => handleTypeChange(e.target.value as QuestionType)}
                      >
                        {QUESTION_TYPES.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Round</label>
                      <input
                        className="input"
                        type="number"
                        min={1}
                        value={current.round}
                        onChange={(e) => updateCurrent({ round: Math.max(1, Number(e.target.value) || 1) })}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Timer (sec)</label>
                      <input
                        className="input"
                        type="number"
                        min={5}
                        max={180}
                        value={current.timerSec}
                        onChange={(e) => updateCurrent({ timerSec: Math.max(5, Number(e.target.value) || 25) })}
                      />
                    </div>
                  </div>

                  {/* Question Text */}
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Question Text</label>
                    <textarea
                      className="input"
                      rows={2}
                      value={current.question}
                      onChange={(e) => updateCurrent({ question: e.target.value })}
                      placeholder="What question appears on the TV and phones?"
                    />
                  </div>

                  {/* Options A–D for multiple_choice or picture_emoji */}
                  {(current.type === 'multiple_choice' || current.type === 'picture_emoji') && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8 }}>
                      {['A', 'B', 'C', 'D'].map((letter, idx) => (
                        <div key={letter}>
                          <label style={{ fontSize: '0.76rem', fontWeight: 700 }}>Option {letter}</label>
                          <input
                            className="input"
                            value={optsForForm[idx]}
                            onChange={(e) => handleOptionChange(idx, e.target.value)}
                            placeholder={`Choice ${letter}...`}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Correct Answer */}
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>Correct Answer (Host Only Until Reveal)</label>
                    {current.type === 'true_false' ? (
                      <select
                        className="input"
                        value={current.correctAnswer || 'True'}
                        onChange={(e) => updateCurrent({ correctAnswer: e.target.value })}
                      >
                        <option value="True">True</option>
                        <option value="False">False</option>
                      </select>
                    ) : current.type === 'multiple_choice' && nonEmptyOptions.length > 0 ? (
                      <select
                        className="input"
                        value={
                          nonEmptyOptions.includes(current.correctAnswer)
                            ? current.correctAnswer
                            : nonEmptyOptions[0]
                        }
                        onChange={(e) => updateCurrent({ correctAnswer: e.target.value })}
                      >
                        {nonEmptyOptions.map((opt, idx) => (
                          <option key={idx} value={opt}>
                            {String.fromCharCode(65 + idx)}. {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        className="input"
                        value={current.correctAnswer}
                        onChange={(e) => updateCurrent({ correctAnswer: e.target.value })}
                        placeholder="Type the correct answer..."
                      />
                    )}
                  </div>

                  {/* Answer Explanation */}
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                      Answer Explanation / Fun Fact (Shown on TV &amp; Phones on Reveal)
                    </label>
                    <textarea
                      className="input"
                      rows={2}
                      value={current.answerExplanation}
                      onChange={(e) => updateCurrent({ answerExplanation: e.target.value })}
                      placeholder="Short story, history, or fun fact revealed with the answer..."
                    />
                  </div>

                  {/* Private Host Note */}
                  <div>
                    <label style={{ fontSize: '0.78rem', fontWeight: 700 }}>
                      Private Host Note (Stella Only — Never Shown on TV)
                    </label>
                    <input
                      className="input"
                      value={current.hostNote ?? ''}
                      onChange={(e) => updateCurrent({ hostNote: e.target.value || undefined })}
                      placeholder="e.g. Ask Grandpa if he remembers this!"
                    />
                  </div>

                  {/* Gameplay Flags */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, background: '#f7f1e7', padding: '10px 14px', borderRadius: 12 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 700 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(current.doublePoints)}
                        onChange={(e) => updateCurrent({ doublePoints: e.target.checked })}
                      />
                      ✨ Double Points (2×)
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 700 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(current.finalWager)}
                        onChange={(e) => updateCurrent({ finalWager: e.target.checked })}
                      />
                      💰 Final Wager Round
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', fontWeight: 700 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(current.familyInsider)}
                        onChange={(e) => updateCurrent({ familyInsider: e.target.checked })}
                      />
                      🏠 Family Insider (Skip AI Fact-Check)
                    </label>
                  </div>
                </div>
              ) : (
                /* TAB 2: CLUE MEDIA & PER-QUESTION TV BACKGROUND */
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 14 }}>
                  {/* Clue Media Slot */}
                  <div style={{ background: '#f7f1e7', padding: 14, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <h3 style={{ margin: 0, fontSize: '1rem' }}>Question Clue Media</h3>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      Optional photo, GIF, or emoji clue displayed alongside this question.
                    </p>
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '16 / 9',
                        borderRadius: 10,
                        background: '#e7dfd2',
                        overflow: 'hidden',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '2.4rem',
                        color: '#56645c',
                        fontWeight: 700,
                      }}
                    >
                      {isImageUrl(current.media) ? (
                        <img src={current.media} alt="Clue" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : current.media ? (
                        <span>{current.media}</span>
                      ) : (
                        <span style={{ fontSize: '0.84rem' }}>No Clue Media</span>
                      )}
                    </div>
                    <div>
                      <label style={{ fontSize: '0.76rem', fontWeight: 700 }}>Emoji Clue or Image URL</label>
                      <input
                        className="input"
                        value={current.media ?? ''}
                        onChange={(e) => updateCurrent({ media: e.target.value || undefined })}
                        placeholder="e.g. 🦌🔴✨ or https://..."
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setPickerSlot('media')}>
                        <Image size={14} /> Choose Photo / GIF...
                      </button>
                      {current.media && (
                        <button type="button" className="btn btn-light btn-sm" onClick={() => clearSlot('media')}>
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Per-Question TV Background Slot */}
                  <div style={{ background: '#f7f1e7', padding: 14, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <h3 style={{ margin: 0, fontSize: '1rem' }}>Per-Question TV Background</h3>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      Optional unique background for this question only — otherwise inherits the Theme’s Contest Background.
                    </p>
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '16 / 9',
                        borderRadius: 10,
                        background: isImageUrl(current.questionBackground)
                          ? '#111'
                          : current.questionBackground || '#e7dfd2',
                        overflow: 'hidden',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.84rem',
                        fontWeight: 700,
                        color: '#56645c',
                      }}
                    >
                      {isImageUrl(current.questionBackground) ? (
                        <img
                          src={current.questionBackground}
                          alt="Question background"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : current.questionBackground ? (
                        ''
                      ) : (
                        'Inherits Contest Background'
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setPickerSlot('background')}>
                        <Image size={14} /> {current.questionBackground ? 'Change Background...' : 'Choose Background...'}
                      </button>
                      {current.questionBackground && (
                        <button type="button" className="btn btn-light btn-sm" onClick={() => clearSlot('background')}>
                          Reset to Default
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Inline AI Verification Result Card */}
              {verifyResult && (
                <div
                  style={{
                    borderRadius: 12,
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    background:
                      verifyResult.item.status === 'verified'
                        ? '#dcfce7'
                        : verifyResult.item.status === 'family_lore'
                        ? '#f3ede2'
                        : '#fef3c7',
                    border:
                      verifyResult.item.status === 'verified'
                        ? '1px solid #86efac'
                        : verifyResult.item.status === 'family_lore'
                        ? '1px solid #d6cbb8'
                        : '1px solid #f59e0b',
                    color: '#1c2420',
                    fontSize: '0.84rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {verifyResult.item.status === 'verified' ? (
                        <>
                          <CheckCircle2 size={16} color="#15803d" /> Verified
                          {verifyResult.usedGemini ? ' by Gemini AI' : ' Locally'}
                        </>
                      ) : verifyResult.item.status === 'family_lore' ? (
                        <>
                          <Home size={16} /> Family Insider (Skipped)
                        </>
                      ) : (
                        <>
                          <AlertTriangle size={16} color="#b45309" /> Heads-Up — Suggested Alternative
                        </>
                      )}
                    </strong>
                    <button
                      type="button"
                      className="btn btn-light btn-sm"
                      onClick={() => setVerifyResult(null)}
                    >
                      Dismiss
                    </button>
                  </div>
                  <div>{verifyResult.item.reason}</div>

                  {verifyResult.item.status === 'heads_up' &&
                    (verifyResult.item.suggestedQuestion ||
                      verifyResult.item.suggestedAnswer ||
                      verifyResult.item.suggestedExplanation ||
                      (verifyResult.item.suggestedOptions && verifyResult.item.suggestedOptions.length > 0)) && (
                      <div
                        style={{
                          background: 'rgba(255,255,255,0.75)',
                          padding: '10px 12px',
                          borderRadius: 10,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4,
                          fontSize: '0.82rem',
                        }}
                      >
                        {verifyResult.item.suggestedQuestion && (
                          <div>
                            <strong>Suggested Question:</strong> {verifyResult.item.suggestedQuestion}
                          </div>
                        )}
                        {verifyResult.item.suggestedOptions &&
                          verifyResult.item.suggestedOptions.length > 0 && (
                            <div>
                              <strong>Suggested Options:</strong>{' '}
                              {verifyResult.item.suggestedOptions.join(' • ')}
                            </div>
                          )}
                        {verifyResult.item.suggestedAnswer && (
                          <div>
                            <strong>Suggested Answer:</strong> {verifyResult.item.suggestedAnswer}
                          </div>
                        )}
                        {verifyResult.item.suggestedExplanation && (
                          <div>
                            <strong>Suggested Explanation:</strong>{' '}
                            {verifyResult.item.suggestedExplanation}
                          </div>
                        )}
                        <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              const s = verifyResult.item;
                              const patch: Partial<Question> = {};
                              if (s.suggestedQuestion) patch.question = s.suggestedQuestion;
                              if (
                                Array.isArray(s.suggestedOptions) &&
                                s.suggestedOptions.length > 0 &&
                                (current.type === 'multiple_choice' || current.type === 'picture_emoji')
                              ) {
                                patch.options = s.suggestedOptions;
                              }
                              if (s.suggestedAnswer) patch.correctAnswer = s.suggestedAnswer;
                              if (s.suggestedExplanation) patch.answerExplanation = s.suggestedExplanation;
                              updateCurrent(patch);
                              setVerifyResult(null);
                            }}
                          >
                            <Sparkles size={14} /> Apply Suggested Alternative
                          </button>
                          <button
                            type="button"
                            className="btn btn-light btn-sm"
                            onClick={() => setVerifyResult(null)}
                          >
                            Keep Mine
                          </button>
                        </div>
                      </div>
                    )}
                </div>
              )}

              {/* Bottom Save, Verify & Delete Bar */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 10,
                  alignItems: 'center',
                  borderTop: '1px solid #ece3d5',
                  paddingTop: 12,
                }}
              >
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void persistQuestions(list)}
                >
                  <Save size={16} /> {dirty ? 'Save & Sync Changes*' : 'Save & Sync to Sheet'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={verifying || !current.question.trim()}
                  onClick={async () => {
                    setVerifying(true);
                    setVerifyResult(null);
                    try {
                      const resp = await fetch('/api/questions/factcheck', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ question: current }),
                      });
                      const data = await resp.json();
                      if (resp.ok && data.ok && data.item) {
                        setVerifyResult({
                          usedGemini: Boolean(data.usedGemini),
                          item: data.item,
                        });
                      } else {
                        setVerifyResult({
                          usedGemini: false,
                          item: {
                            questionId: current.id,
                            status: 'heads_up',
                            reason: data.error ?? 'Could not verify this question.',
                          },
                        });
                      }
                    } catch {
                      setVerifyResult({
                        usedGemini: false,
                        item: {
                          questionId: current.id,
                          status: 'heads_up',
                          reason: 'Could not reach server for AI verification.',
                        },
                      });
                    } finally {
                      setVerifying(false);
                    }
                  }}
                >
                  <Sparkles size={15} /> {verifying ? 'Verifying with AI...' : 'Verify with AI'}
                </button>
                <button
                  type="button"
                  className="btn btn-light"
                  style={{ marginLeft: 'auto', color: '#b91c1c' }}
                  disabled={list.length <= 1}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={15} /> Delete Q{selectedIndex + 1}
                </button>
              </div>

              {confirmDelete && (
                <div className="confirm-bar">
                  <span>
                    <strong>Are you sure?</strong> Delete Question {selectedIndex + 1} from “{activeDeckName}”?
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleDeleteCurrent}>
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
        </div>
      </div>

      <MediaPickerModal
        open={pickerSlot !== null}
        title={
          pickerSlot === 'media'
            ? `Choose Clue Photo / GIF for Question ${selectedIndex + 1}`
            : `Choose TV Background for Question ${selectedIndex + 1}`
        }
        onClose={() => setPickerSlot(null)}
        onApply={handleApplyMedia}
      />
    </div>
  );
};
