import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  Pause,
  Play,
  SkipForward,
  Trophy,
} from 'lucide-react';
import { createGameSocket } from '../lib/socket.js';
import { ThemeStage } from '../components/ThemeStage.js';
import { AnimalAvatar } from '../components/AnimalAvatar.js';
import { DEFAULT_THEME_ID, STARTER_THEMES } from '../../shared/themes.js';
import type { HostRoomState } from '../../shared/types.js';
import type { Socket } from 'socket.io-client';

export const HostPage: React.FC = () => {
  const { roomCode: paramCode } = useParams();
  const navigate = useNavigate();
  const socketRef = useRef<Socket | null>(null);
  const [state, setState] = useState<HostRoomState | null>(null);
  const [error, setError] = useState('');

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

  const theme = state?.theme ?? STARTER_THEMES[DEFAULT_THEME_ID];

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
  const isScoreboardNext =
    hq &&
    state.settings.scoreboardEveryNRounds > 0 &&
    hq.round % state.settings.scoreboardEveryNRounds === 0;

  return (
    <ThemeStage theme={theme}>
      <div style={{ maxWidth: 940, margin: '0 auto', padding: '18px 20px 36px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Header */}
        <header className="card-dark" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ fontSize: '0.8rem', opacity: 0.8, fontWeight: 700 }}>
              HOST CONTROLLER (PRIVATE — DO NOT CAST)
            </div>
            <h1 style={{ margin: '2px 0 0', fontSize: '1.35rem' }}>
              Room {state.roomCode} • {state.teams.length} {state.teams.length === 1 ? 'Team' : 'Teams'}
            </h1>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <h2 style={{ margin: '0 0 6px' }}>Show Setup</h2>
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                Pick a starter theme, wait for family teams to join, then hit Start Show!
              </p>
            </div>

            <div>
              <div style={{ fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>Theme Preset</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {Object.values(STARTER_THEMES).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`btn btn-sm ${state.settings.themeId === t.id ? 'btn-primary' : 'btn-light'}`}
                    onClick={() => emit('update_settings', { settings: { themeId: t.id } })}
                  >
                    {t.logoEmoji} {t.name}
                  </button>
                ))}
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600, cursor: 'pointer' }}>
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
              <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                Loaded deck: <strong>Christmas Starter Pack ({state.totalQuestions} questions)</strong>
              </div>
              <button
                type="button"
                id="btn-host-start"
                className="btn btn-primary btn-lg"
                onClick={() => emit('start_next_question')}
              >
                <Play size={18} /> Start Show
              </button>
            </div>
          </section>
        )}

        {/* Active Question Host Controls */}
        {state.phase !== 'lobby' && hq && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <span className="badge" style={{ background: '#ede6da', color: 'var(--text-primary)' }}>
                Round {hq.round} • Q{state.currentQuestionIndex + 1}/{state.totalQuestions} • {state.phase.toUpperCase()}
              </span>
              {state.phase === 'question' && (
                <span style={{ fontWeight: 800, color: 'var(--accent)' }}>
                  {state.timerPaused ? 'PAUSED' : `${timerSec}s left`}
                </span>
              )}
            </div>

            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>{hq.question}</h2>

            {/* Private Answer Key + Host Note */}
            <div style={{ background: '#edf7ed', borderRadius: 12, padding: '12px 14px', color: '#14532d' }}>
              <strong>Correct Answer:</strong> {hq.correctAnswer}
              {hq.hostNote && (
                <div style={{ marginTop: 6, fontSize: '0.9rem', color: '#1e3a2f' }}>
                  <strong>Host Note:</strong> {hq.hostNote}
                </div>
              )}
            </div>

            {/* Primary Control Buttons */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {state.phase === 'question' && (
                <>
                  <button
                    type="button"
                    className="btn btn-light"
                    onClick={() => emit('toggle_pause')}
                  >
                    {state.timerPaused ? <Play size={16} /> : <Pause size={16} />}
                    {state.timerPaused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-light"
                    onClick={() => emit('add_time', { seconds: 15 })}
                  >
                    <Clock size={16} /> +15s
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => emit('reveal_answer')}
                  >
                    <Eye size={16} /> Reveal Answer
                  </button>
                </>
              )}

              {state.phase === 'all_in' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => emit('reveal_answer')}
                >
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
                    {isScoreboardNext ? 'Show Round Scoreboard' : 'Next Question'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-light"
                    onClick={() => emit('show_scoreboard')}
                  >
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

            {/* Live Submissions & Short-Answer Grading */}
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 8 }}>
                Team Submissions ({state.hostSubmissions.length} / {state.teams.length})
              </div>
              {state.hostSubmissions.length === 0 ? (
                <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  No answers yet...
                </div>
              ) : (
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
                              onClick={() =>
                                emit('grade_short_answer', { teamId: sub.teamId, grade: g })
                              }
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
              )}
            </div>
          </section>
        )}

        {/* Team Roster */}
        <section className="card-dark">
          <div style={{ fontWeight: 700, marginBottom: 10 }}>
            Teams &amp; Scores
          </div>
          {state.teams.length === 0 ? (
            <div style={{ opacity: 0.75, fontSize: '0.9rem' }}>
              No teams joined yet. Click “Add Bot Team” or join from a phone!
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {state.teams.map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    background: 'rgba(255,255,255,0.09)',
                    padding: '8px 12px',
                    borderRadius: 12,
                  }}
                >
                  <AnimalAvatar avatar={t.avatar} size={34} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{t.name}</div>
                    <div style={{ fontSize: '0.8rem', opacity: 0.8 }}>
                      {t.score.toLocaleString()} pts {t.streak >= 2 ? `• 🔥${t.streak}` : ''}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </ThemeStage>
  );
};
