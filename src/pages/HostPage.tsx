import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  Lock,
  MessageSquare,
  Pause,
  Play,
  Send,
  SkipForward,
  Trash2,
  Trophy,
  Unlock,
  Volume2,
} from 'lucide-react';
import { createGameSocket } from '../lib/socket.js';
import { ThemeStage } from '../components/ThemeStage.js';
import { AnimalAvatar } from '../components/AnimalAvatar.js';
import { ThemeStudio } from '../components/ThemeStudio.js';
import { DeckImporter } from '../components/DeckImporter.js';
import { DEFAULT_THEME_ID, STARTER_THEMES } from '../../shared/themes.js';
import { SOUNDBOARD_ITEMS, type HostRoomState } from '../../shared/types.js';
import type { Socket } from 'socket.io-client';

export const HostPage: React.FC = () => {
  const { roomCode: paramCode } = useParams();
  const navigate = useNavigate();
  const socketRef = useRef<Socket | null>(null);
  const [state, setState] = useState<HostRoomState | null>(null);
  const [error, setError] = useState('');

  // Manual Score Override with "Are you sure?" confirmation state
  const [overrideTeamId, setOverrideTeamId] = useState('');
  const [overrideDelta, setOverrideDelta] = useState('100');
  const [pendingConfirm, setPendingConfirm] = useState<{
    teamId: string;
    teamName: string;
    delta: number;
  } | null>(null);

  // Host Chat, Color Modal, Theme Studio Modal, Deck Importer & PIN Gate
  const [chatText, setChatText] = useState('');
  const [colorModalOpen, setColorModalOpen] = useState(false);
  const [newColorHex, setNewColorHex] = useState('#2563eb');
  const [studioOpen, setStudioOpen] = useState(false);
  const [importerOpen, setImporterOpen] = useState(false);
  const [hostUnlocked, setHostUnlocked] = useState(() => {
    if (typeof window === 'undefined') return true;
    // Automatically unlock inside /sim iframe or when unlocked earlier in this browser session
    return window.self !== window.top || sessionStorage.getItem('host_pin_ok') === '1';
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const handleUnlockHost = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    try {
      const resp = await fetch('/api/host/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setPinError(data.error ?? 'Incorrect PIN');
        return;
      }
      sessionStorage.setItem('host_pin_ok', '1');
      setHostUnlocked(true);
    } catch {
      setPinError('Could not verify PIN');
    }
  };

  useEffect(() => {
    const socket = createGameSocket();
    socketRef.current = socket;

    if (paramCode) {
      socket.emit(
        'join_host',
        { roomCode: paramCode },
        (res: { ok: boolean; error?: string; hostState?: HostRoomState }) => {
          if (!res.ok || !res.hostState) {
            setError(res.error ?? 'Room not found');
            return;
          }
          setState(res.hostState);
        }
      );
    } else {
      socket.emit(
        'create_room',
        { themeId: DEFAULT_THEME_ID },
        (res: { roomCode: string; hostState: HostRoomState }) => {
          setState(res.hostState);
          navigate(`/host/${res.roomCode}`, { replace: true });
        }
      );
    }

    socket.on('host_state', (next: HostRoomState) => setState(next));
    return () => {
      socket.disconnect();
    };
  }, [paramCode, navigate]);

  const emit = (event: string, payload: Record<string, unknown> = {}) => {
    if (!state || !socketRef.current) return;
    socketRef.current.emit(event, { roomCode: state.roomCode, ...payload });
  };

  const requestOverride = (teamId: string, deltaStr: string) => {
    if (!state) return;
    const team = state.teams.find((t) => t.id === teamId);
    const delta = Number(deltaStr);
    if (!team || !Number.isFinite(delta) || delta === 0) return;
    setPendingConfirm({ teamId, teamName: team.name, delta });
  };

  const confirmOverride = () => {
    if (!pendingConfirm) return;
    emit('adjust_score', { teamId: pendingConfirm.teamId, delta: pendingConfirm.delta });
    setPendingConfirm(null);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    emit('send_chat', {
      senderId: 'host',
      senderName: 'Stella (Host)',
      isHost: true,
      text: chatText,
    });
    setChatText('');
  };

  const theme = state?.theme ?? STARTER_THEMES[DEFAULT_THEME_ID];

  if (!hostUnlocked) {
    return (
      <ThemeStage theme={theme}>
        <div style={{ maxWidth: 400, margin: '80px auto', padding: 16 }}>
          <form className="card" onSubmit={handleUnlockHost} style={{ display: 'flex', flexDirection: 'column', gap: 14, textAlign: 'center' }}>
            <div style={{ display: 'inline-flex', margin: '0 auto', padding: 12, borderRadius: '50%', background: '#f7f1e7', color: 'var(--accent)' }}>
              <Lock size={28} />
            </div>
            <h2 style={{ margin: 0 }}>Host Controller PIN</h2>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              Enter Stella’s Host PIN to access private answers, themes, and game controls (default dev PIN: <code>1234</code>).
            </p>
            {pinError && (
              <div style={{ background: '#fee2e2', color: '#991b1b', padding: 8, borderRadius: 8, fontWeight: 700, fontSize: '0.85rem' }}>
                {pinError}
              </div>
            )}
            <input
              className="input"
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter Host PIN"
              style={{ textAlign: 'center', letterSpacing: '0.2em', fontSize: '1.2rem' }}
              autoFocus
            />
            <button type="submit" className="btn btn-primary btn-lg">
              Unlock Host Screen
            </button>
          </form>
        </div>
      </ThemeStage>
    );
  }

  if (error) {
    return (
      <ThemeStage theme={theme}>
        <div style={{ padding: 32 }}>
          <div className="card" style={{ maxWidth: 440, margin: '0 auto' }}>
            <h2>Host Controller</h2>
            <p>{error}</p>
          </div>
        </div>
      </ThemeStage>
    );
  }

  if (!state) {
    return (
      <ThemeStage theme={theme}>
        <div style={{ padding: 32, textAlign: 'center' }}>Setting up your Host Controller...</div>
      </ThemeStage>
    );
  }

  const hq = state.hostQuestion;
  const timerSec = Math.ceil(state.timerRemainingMs / 1000);
  const isLastQ = state.currentQuestionIndex >= state.totalQuestions - 1;
  const isScoreboardNext =
    hq &&
    !isLastQ &&
    state.settings.scoreboardEveryNRounds > 0 &&
    hq.round % state.settings.scoreboardEveryNRounds === 0;

  return (
    <ThemeStage theme={theme}>
      <div
        style={{
          maxWidth: 960,
          margin: '0 auto',
          padding: '18px 20px 42px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        {/* Header */}
        <header
          className="card-dark"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: '0.8rem', opacity: 0.8, fontWeight: 700 }}>
              HOST CONTROLLER (PRIVATE — DO NOT CAST)
            </div>
            <h1 style={{ margin: '2px 0 0', fontSize: '1.35rem' }}>
              Room {state.roomCode} • {state.teams.length}{' '}
              {state.teams.length === 1 ? 'Team' : 'Teams'}
            </h1>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${state.settings.roomLocked ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() =>
                emit('update_settings', {
                  settings: { roomLocked: !state.settings.roomLocked },
                })
              }
            >
              {state.settings.roomLocked ? <Lock size={15} /> : <Unlock size={15} />}
              {state.settings.roomLocked ? 'Room Locked' : 'Lock Room'}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => emit('spawn_bot_team')}
            >
              <Bot size={16} /> Add Bot Team
            </button>
            <a
              href={`/tv/${state.roomCode}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary btn-sm"
            >
              Open TV Screen <ExternalLink size={15} />
            </a>
          </div>
        </header>

        {/* Lobby Setup Controls */}
        {state.phase === 'lobby' && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={{ margin: 0 }}>Show Setup</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {Object.values(STARTER_THEMES).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`btn btn-sm ${state.settings.themeId === t.id ? 'btn-primary' : 'btn-light'}`}
                  onClick={() =>
                    emit('update_settings', {
                      settings: { themeId: t.id, customThemeColors: undefined },
                    })
                  }
                >
                  {t.logoEmoji} {t.name}
                </button>
              ))}
            </div>

            <div>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: 6 }}>
                Theme Team Colors (Unique per team):
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                {(state.settings.customThemeColors ?? state.theme.teamColors).map((hex) => (
                  <span
                    key={hex}
                    title={hex}
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      background: hex,
                      border: '2px solid #18181b',
                      display: 'inline-block',
                    }}
                  />
                ))}
                <button
                  type="button"
                  className="btn btn-light btn-sm"
                  onClick={() => setColorModalOpen(true)}
                >
                  Edit Colors
                </button>
              </div>
            </div>

            {colorModalOpen && (
              <div
                style={{
                  position: 'fixed',
                  inset: 0,
                  background: 'rgba(0,0,0,0.6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 60,
                  padding: 16,
                }}
              >
                <div className="card" style={{ maxWidth: 420, width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ margin: 0 }}>Edit Theme Team Colors</h3>
                    <button
                      type="button"
                      className="btn btn-light btn-sm"
                      onClick={() => setColorModalOpen(false)}
                    >
                      Done
                    </button>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {(state.settings.customThemeColors ?? state.theme.teamColors).map((hex) => {
                      const cur = state.settings.customThemeColors ?? state.theme.teamColors;
                      return (
                        <div
                          key={hex}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            background: '#f7f1e7',
                            padding: '8px 12px',
                            borderRadius: 10,
                          }}
                        >
                          <span
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: '50%',
                              background: hex,
                              border: '2px solid #18181b',
                              flexShrink: 0,
                            }}
                          />
                          <span style={{ flex: 1, fontWeight: 700, fontFamily: 'monospace' }}>{hex}</span>
                          <button
                            type="button"
                            className="btn btn-light btn-sm"
                            disabled={cur.length <= 2}
                            onClick={() =>
                              emit('update_settings', {
                                settings: { customThemeColors: cur.filter((c) => c !== hex) },
                              })
                            }
                          >
                            <Trash2 size={14} /> Remove
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      type="color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      style={{ width: 44, height: 38, border: 'none', background: 'transparent', cursor: 'pointer' }}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        const cur = state.settings.customThemeColors ?? state.theme.teamColors;
                        if (!cur.includes(newColorHex)) {
                          emit('update_settings', {
                            settings: { customThemeColors: [...cur, newColorHex] },
                          });
                        }
                      }}
                    >
                      + Add Color
                    </button>
                    <button
                      type="button"
                      className="btn btn-light btn-sm"
                      style={{ marginLeft: 'auto' }}
                      onClick={() =>
                        emit('update_settings', { settings: { customThemeColors: undefined } })
                      }
                    >
                      Reset Defaults
                    </button>
                  </div>
                </div>
              </div>
            )}

            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={state.settings.autoRevealWhenAllIn}
                onChange={(e) =>
                  emit('update_settings', {
                    settings: { autoRevealWhenAllIn: e.target.checked },
                  })
                }
              />
              Auto-reveal answer after “All Answers In!”
            </label>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setStudioOpen(true)}
                >
                  🎨 Theme &amp; Media Studio
                </button>
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setImporterOpen(true)}
                >
                  <FileSpreadsheet size={16} /> Load Sheet &amp; AI Fact-Check
                </button>
              </div>
              <button
                type="button"
                id="btn-host-start"
                className="btn btn-primary btn-lg"
                onClick={() => emit('start_next_question')}
              >
                <Play size={18} /> Start Show ({state.totalQuestions} Qs)
              </button>
            </div>
          </section>
        )}

        <DeckImporter
          open={importerOpen}
          onClose={() => setImporterOpen(false)}
          roomCode={state.roomCode}
          onApplyFix={(questionId, suggestedAnswer, suggestedExplanation) =>
            emit('apply_factcheck_fix', { questionId, suggestedAnswer, suggestedExplanation })
          }
        />

        <ThemeStudio
          open={studioOpen}
          onClose={() => setStudioOpen(false)}
          roomCode={state.roomCode}
          activeTheme={state.theme}
          savedThemes={state.savedThemes}
          allQuestions={state.allQuestions}
          onSelectTheme={(themeId) =>
            emit('update_settings', { settings: { themeId, customThemeColors: undefined } })
          }
          onSaveTheme={(theme) => emit('save_theme', { theme })}
          onDeleteTheme={(themeId) => emit('delete_theme', { themeId })}
          onResetTheme={(themeId) => emit('reset_theme', { themeId })}
          onSetQuestionBackground={(questionId, background) =>
            emit('set_question_background', { questionId, background })
          }
        />

        {/* WAGER PHASE HOST CONTROLS */}
        {state.phase === 'wager' && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0 }}>💰 Final Wager Round</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              Teams are locking in their wagers ({state.wagersLocked.length} / {state.teams.length}).
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {state.teams.map((t) => (
                <span key={t.id} className="badge" style={{ background: '#ede6da', color: '#1c2420' }}>
                  {t.name}: {state.wagers[t.id] !== undefined ? `${state.wagers[t.id]} pts ✅` : 'betting...'}
                </span>
              ))}
            </div>
            <div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => emit('begin_wager_question')}
              >
                <Play size={16} /> Start Final Question Now
              </button>
            </div>
          </section>
        )}

        {/* HOST FINAL REVIEW GATE */}
        {state.phase === 'final_review' && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14, border: '3px solid var(--accent-secondary)' }}>
            <div>
              <span className="badge badge-gold">FINAL REVIEW GATE</span>
              <h2 style={{ margin: '8px 0 4px' }}>Review Final Scores Before Publishing Podium</h2>
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                The TV and phones are holding on “Drumroll Please...”. Make any last-minute score
                adjustments below, then publish the Final Podium!
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {state.teams.map((t, idx) => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    background: '#f7f1e7',
                    padding: '10px 14px',
                    borderRadius: 12,
                  }}
                >
                  <strong>#{idx + 1}</strong>
                  <AnimalAvatar avatar={t.avatar} size={38} />
                  <span style={{ flex: 1, fontWeight: 800 }}>{t.name}</span>
                  <strong style={{ fontSize: '1.15rem', color: 'var(--accent)' }}>
                    {t.score.toLocaleString()} pts
                  </strong>
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    onClick={() => requestOverride(t.id, '100')}
                  >
                    +100
                  </button>
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    onClick={() => requestOverride(t.id, '-100')}
                  >
                    -100
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              id="btn-publish-podium"
              className="btn btn-primary btn-lg"
              onClick={() => emit('publish_final_podium')}
            >
              <Trophy size={20} /> Publish Final Podium to TV &amp; Phones!
            </button>
          </section>
        )}

        {/* Active Question Host Controls */}
        {(state.phase === 'question' ||
          state.phase === 'all_in' ||
          state.phase === 'reveal' ||
          state.phase === 'scoreboard') &&
          hq && (
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span className="badge" style={{ background: '#ede6da', color: 'var(--text-primary)' }}>
                  Round {hq.round} • Q{state.currentQuestionIndex + 1}/{state.totalQuestions} •{' '}
                  {state.phase.toUpperCase()}
                </span>
                {state.phase === 'question' && (
                  <span style={{ fontWeight: 800, color: 'var(--accent)' }}>
                    {state.timerPaused ? 'PAUSED' : `${timerSec}s left`}
                  </span>
                )}
              </div>

              <h2 style={{ margin: 0, fontSize: '1.22rem' }}>{hq.question}</h2>

              <div style={{ background: '#edf7ed', borderRadius: 12, padding: '12px 14px', color: '#14532d' }}>
                <strong>Correct Answer:</strong> {hq.correctAnswer}
                {hq.hostNote && (
                  <div style={{ marginTop: 6, fontSize: '0.9rem', color: '#1e3a2f' }}>
                    <strong>Host Note:</strong> {hq.hostNote}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {state.phase === 'question' && (
                  <>
                    <button type="button" className="btn btn-light" onClick={() => emit('toggle_pause')}>
                      {state.timerPaused ? <Play size={16} /> : <Pause size={16} />}
                      {state.timerPaused ? 'Resume' : 'Pause'}
                    </button>
                    <button type="button" className="btn btn-light" onClick={() => emit('add_time', { seconds: 15 })}>
                      <Clock size={16} /> +15s
                    </button>
                    <button type="button" className="btn btn-primary" onClick={() => emit('reveal_answer')}>
                      <Eye size={16} /> Reveal Answer
                    </button>
                  </>
                )}

                {state.phase === 'all_in' && (
                  <button type="button" className="btn btn-primary" onClick={() => emit('reveal_answer')}>
                    <Eye size={16} /> Reveal Answer Now
                  </button>
                )}

                {state.phase === 'reveal' && (
                  <>
                    <button
                      type="button"
                      id="btn-host-advance"
                      className="btn btn-primary"
                      onClick={() => emit('advance_from_reveal')}
                    >
                      <SkipForward size={16} />
                      {isLastQ
                        ? 'Go to Final Review'
                        : isScoreboardNext
                        ? 'Show Round Scoreboard'
                        : 'Next Question'}
                    </button>
                    <button type="button" className="btn btn-light" onClick={() => emit('show_scoreboard')}>
                      <Trophy size={16} /> Scoreboard
                    </button>
                  </>
                )}

                {state.phase === 'scoreboard' && (
                  <button
                    type="button"
                    id="btn-host-next-from-board"
                    className="btn btn-primary"
                    onClick={() => emit('start_next_question')}
                  >
                    <SkipForward size={16} /> Next Question
                  </button>
                )}
              </div>

              {/* Live Submissions */}
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 8 }}>
                  Team Submissions ({state.hostSubmissions.length} / {state.teams.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {state.hostSubmissions.map((sub) => (
                    <div
                      key={sub.teamId}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: '#f7f1e7',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <strong>{sub.teamName}</strong>{' '}
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                          ({(sub.elapsedMs / 1000).toFixed(1)}s)
                        </span>
                        <div style={{ fontSize: '0.92rem', marginTop: 2 }}>“{sub.answer}”</div>
                      </div>

                      {hq.type === 'short_answer' && state.phase !== 'reveal' ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          {(['correct', 'partial', 'wrong'] as const).map((g) => (
                            <button
                              key={g}
                              type="button"
                              className={`btn btn-sm ${sub.grade === g ? 'btn-primary' : 'btn-light'}`}
                              onClick={() => emit('grade_short_answer', { teamId: sub.teamId, grade: g })}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span
                          className={`badge ${
                            sub.grade === 'correct'
                              ? 'badge-green'
                              : sub.grade === 'partial'
                              ? 'badge-gold'
                              : 'badge-red'
                          }`}
                        >
                          <CheckCircle2 size={13} /> {sub.grade ?? 'pending'}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

        {/* TV SOUNDBOARD */}
        <section className="card-dark">
          <div style={{ fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Volume2 size={17} /> Host Soundboard (Plays Through Living Room TV)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {SOUNDBOARD_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => emit('trigger_sound', { soundId: item.id })}
              >
                {item.emoji} {item.label}
              </button>
            ))}
          </div>
        </section>

        {/* MANUAL SCORE OVERRIDE WITH "ARE YOU SURE?" SAFETY GUARD */}
        {state.teams.length > 0 && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: 0 }}>Manual Score Override</h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                className="input"
                style={{ width: 'auto', minWidth: 180 }}
                value={overrideTeamId || state.teams[0].id}
                onChange={(e) => setOverrideTeamId(e.target.value)}
              >
                {state.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.score} pts)
                  </option>
                ))}
              </select>
              <input
                className="input"
                type="number"
                style={{ width: 120 }}
                value={overrideDelta}
                onChange={(e) => setOverrideDelta(e.target.value)}
                placeholder="+/- pts"
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  requestOverride(overrideTeamId || state.teams[0].id, overrideDelta)
                }
              >
                Apply Override
              </button>
            </div>

            {pendingConfirm && (
              <div className="confirm-bar">
                <div>
                  <strong>Are you sure?</strong> Adjust <strong>{pendingConfirm.teamName}</strong> by{' '}
                  <strong>
                    {pendingConfirm.delta > 0 ? `+${pendingConfirm.delta}` : pendingConfirm.delta} pts
                  </strong>
                  ?
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={confirmOverride}>
                    Yes, I’m Sure
                  </button>
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    onClick={() => setPendingConfirm(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* HOST CHAT & MODERATION */}
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
              <MessageSquare size={18} /> Post-Answer Chat (Host Moderation)
            </h3>
            <label style={{ fontSize: '0.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                type="checkbox"
                checked={state.settings.chatEnabled}
                onChange={(e) =>
                  emit('update_settings', { settings: { chatEnabled: e.target.checked } })
                }
              />
              Chat Enabled
            </label>
          </div>

          <div className="chat-log">
            {state.chatMessages.length === 0 ? (
              <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                No messages yet. Teams can chat here after answering!
              </div>
            ) : (
              state.chatMessages.map((m) => (
                <div key={m.id} className={`chat-msg ${m.isHost ? 'host-msg' : ''}`}>
                  <div>
                    <strong>{m.senderName}:</strong> {m.text}
                  </div>
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    aria-label="Delete message"
                    onClick={() => emit('delete_chat', { messageId: m.id })}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSendChat} style={{ display: 'flex', gap: 8 }}>
            <input
              className="input"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Send a message as Host..."
            />
            <button type="submit" className="btn btn-primary">
              <Send size={15} /> Send
            </button>
          </form>
        </section>
      </div>
    </ThemeStage>
  );
};
