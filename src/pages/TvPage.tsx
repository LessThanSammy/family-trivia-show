import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Flame, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';
import { createGameSocket } from '../lib/socket.js';
import { isAudioUnlocked, onAudioUnlocked, tvSounds, unlockAudio } from '../lib/sound.js';
import { ThemeStage } from '../components/ThemeStage.js';
import { AnimalAvatar } from '../components/AnimalAvatar.js';
import { ConfettiBurst } from '../components/ConfettiBurst.js';
import { DEFAULT_THEME_ID, STARTER_THEMES } from '../../shared/themes.js';
import { EXPRESSIONS, type PublicRoomState, type SoundEffectId } from '../../shared/types.js';

const LETTERS = ['A', 'B', 'C', 'D'];

export const TvPage: React.FC = () => {
  const { roomCode = '' } = useParams();
  const [state, setState] = useState<PublicRoomState | null>(null);
  const [error, setError] = useState('');
  const [muted, setMuted] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState(() => isAudioUnlocked());
  const [confettiKey, setConfettiKey] = useState(0);
  const [lanIp, setLanIp] = useState<string | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  useEffect(() => {
    return onAudioUnlocked(() => setAudioUnlocked(true));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      fetch('/api/network-info')
        .then((r) => r.json())
        .then((d: { lanIp?: string | null }) => {
          if (d.lanIp) setLanIp(d.lanIp);
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    const socket = createGameSocket();
    socket.emit(
      'join_tv',
      { roomCode },
      (res: { ok: boolean; error?: string; roomState?: PublicRoomState }) => {
        if (!res.ok || !res.roomState) {
          setError(res.error ?? 'Room not found');
          return;
        }
        setState(res.roomState);
      }
    );

    socket.on('room_state', (next: PublicRoomState) => setState(next));
    socket.on('answer_submitted', () => {
      if (!mutedRef.current) tvSounds.lockIn();
    });
    socket.on('all_answers_in', () => {
      if (!mutedRef.current) tvSounds.allAnswersIn();
    });
    socket.on('answer_revealed', () => {
      if (!mutedRef.current) tvSounds.reveal();
    });
    socket.on('scoreboard_shown', () => {
      if (!mutedRef.current) tvSounds.scoreboard();
    });
    socket.on('sound_effect', (payload: { soundId: SoundEffectId }) => {
      if (!mutedRef.current && payload?.soundId) {
        tvSounds.playEffect(payload.soundId);
      }
    });
    socket.on('confetti_burst', () => {
      setConfettiKey((k) => k + 1);
    });
    socket.on('mascot_reacted', () => {
      if (!mutedRef.current) tvSounds.lockIn();
    });

    return () => {
      socket.disconnect();
    };
  }, [roomCode]);

  const theme = state?.theme ?? STARTER_THEMES[DEFAULT_THEME_ID];
  const originForQr =
    typeof window === 'undefined'
      ? ''
      : lanIp && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
      ? `${window.location.protocol}//${lanIp}${window.location.port ? ':' + window.location.port : ''}`
      : window.location.origin;
  const joinUrl = originForQr ? `${originForQr}/play/${roomCode.toUpperCase()}` : '';

  if (error) {
    return (
      <ThemeStage theme={theme}>
        <div className="tv-shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ maxWidth: 420, textAlign: 'center' }}>
            <h2>TV Display</h2>
            <p>{error}</p>
          </div>
        </div>
      </ThemeStage>
    );
  }

  if (!state) {
    return (
      <ThemeStage theme={theme}>
        <div className="tv-shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
          <div className="card-dark">Connecting to Room {roomCode.toUpperCase()}...</div>
        </div>
      </ThemeStage>
    );
  }

  const q = state.currentQuestion;
  const timerPct =
    state.timerTotalMs > 0 ? Math.max(0, (state.timerRemainingMs / state.timerTotalMs) * 100) : 0;
  const timerSec = Math.ceil(state.timerRemainingMs / 1000);
  const bgOverride =
    state.phase === 'question' || state.phase === 'all_in' || state.phase === 'reveal'
      ? q?.questionBackground
      : undefined;

  return (
    <ThemeStage theme={theme} backgroundOverride={bgOverride}>
      <ConfettiBurst burstKey={confettiKey} />
      <div className="tv-shell">
        {/* Top Bar */}
        <header className="tv-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {theme.logoImageUrl ? (
              <img
                src={theme.logoImageUrl}
                alt="Show logo"
                style={{ width: 46, height: 46, borderRadius: 12, objectFit: 'cover', border: '2px solid rgba(255,255,255,0.25)' }}
              />
            ) : (
              <span style={{ fontSize: '2.1rem' }}>{theme.logoEmoji}</span>
            )}
            <div>
              <h1 style={{ margin: 0, fontSize: 'clamp(1.3rem, 2.5vw, 1.9rem)' }}>
                {theme.showTitle}
              </h1>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-on-dark-muted)' }}>
                {q
                  ? `Round ${q.round} • Question ${state.currentQuestionIndex + 1} of ${state.totalQuestions}`
                  : theme.subtitle}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {state.reviewingPrior && (
              <span className="badge badge-gold">🔎 REVIEWING PRIOR QUESTION</span>
            )}
            {q?.doublePoints && state.phase !== 'lobby' && (
              <span className="badge badge-gold">2X DOUBLE POINTS</span>
            )}
            {q?.finalWager && state.phase !== 'lobby' && (
              <span className="badge badge-gold">💰 FINAL WAGER</span>
            )}
            <div className="tv-room-pill">
              <span style={{ fontSize: '0.78rem', opacity: 0.75, letterSpacing: '0.04em' }}>CODE</span>
              <span>{state.roomCode}</span>
            </div>
            {!muted && !audioUnlocked && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={async () => {
                  const ok = await unlockAudio();
                  if (ok) {
                    setAudioUnlocked(true);
                    tvSounds.lockIn();
                  }
                }}
              >
                <Volume2 size={16} /> Click to Enable TV Audio
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setMuted((m) => {
                  const next = !m;
                  if (!next) {
                    void unlockAudio().then((ok) => {
                      if (ok) setAudioUnlocked(true);
                    });
                  }
                  return next;
                });
              }}
              aria-label={muted ? 'Unmute TV audio' : 'Mute TV audio'}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
          </div>
        </header>

        {/* LOBBY */}
        {state.phase === 'lobby' && (
          <section className="tv-lobby-grid">
            <div className="card" style={{ textAlign: 'center' }}>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', marginBottom: 12 }}>
                Scan to Join on Your Phone
              </div>
              <div
                style={{
                  background: '#fff',
                  padding: 14,
                  borderRadius: 16,
                  display: 'inline-block',
                  border: '2px solid #ece3d5',
                }}
              >
                <QRCodeSVG value={joinUrl} size={180} />
              </div>
              <div
                style={{
                  marginTop: 14,
                  fontFamily: 'var(--font-display)',
                  fontSize: '2rem',
                  letterSpacing: '0.16em',
                  color: 'var(--accent)',
                }}
              >
                {state.roomCode}
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>
                {state.teams.length} {state.teams.length === 1 ? 'team' : 'teams'} ready
              </div>
            </div>

            <div>
              <h2 style={{ margin: '0 0 14px', fontSize: '1.5rem' }}>
                Teams in the Living Room
              </h2>
              {state.teams.length === 0 ? (
                <div className="card-dark" style={{ textAlign: 'center', padding: 36 }}>
                  <p style={{ margin: 0, fontSize: '1.1rem', opacity: 0.85 }}>
                    Waiting for teams to pick their animal mascots and join...
                  </p>
                </div>
              ) : (
                <div className="team-roster-grid">
                  {state.teams.map((team) => (
                    <div key={team.id} className="team-chip-card">
                      <AnimalAvatar avatar={team.avatar} size={78} />
                      <div style={{ fontWeight: 800, fontSize: '1rem' }}>{team.name}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* FINAL WAGER PHASE */}
        {state.phase === 'wager' && (
          <section className="card" style={{ textAlign: 'center', padding: 36, maxWidth: 720, margin: '24px auto' }}>
            <div style={{ fontSize: '3rem' }}>💰</div>
            <h2 style={{ fontSize: '2.2rem', margin: '8px 0' }}>Final Wager Round!</h2>
            <p style={{ fontSize: '1.1rem', color: 'var(--text-muted)', margin: '0 0 20px' }}>
              Place your bets on your phones before the final question appears!
            </p>
            <div className="speed-feed" style={{ justifyContent: 'center' }}>
              {state.teams.map((t) => {
                const locked = state.wagersLocked.includes(t.id);
                return (
                  <div
                    key={t.id}
                    className="speed-pill"
                    style={{
                      background: locked ? '#dcfce7' : '#f3ede2',
                      color: locked ? '#14532d' : '#56645c',
                    }}
                  >
                    <AnimalAvatar avatar={t.avatar} size={30} />
                    <span>{t.name}</span>
                    <span>{locked ? '✅ Bet Locked' : '⏳ Betting...'}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* HOST FINAL REVIEW SUSPENSE SCREEN */}
        {state.phase === 'final_review' && (
          <section className="all-in-banner" style={{ maxWidth: 720, margin: '40px auto', padding: 44 }}>
            <div style={{ fontSize: '3.2rem' }}>🥁</div>
            <h2>Drumroll Please...</h2>
            <div style={{ fontSize: '1.15rem', fontWeight: 700, marginTop: 8 }}>
              Stella is reviewing the final scores before unveiling the Final Podium!
            </div>
          </section>
        )}

        {/* LIVE QUESTION / ALL ANSWERS IN / REVEAL */}
        {(state.phase === 'question' || state.phase === 'all_in' || state.phase === 'reveal') && q && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 18, flex: 1 }}>
            {state.phase === 'question' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div className="timer-track" style={{ flex: 1 }}>
                  <div
                    className={`timer-fill ${timerSec <= 5 ? 'urgent' : ''}`}
                    style={{ width: `${timerPct}%` }}
                  />
                </div>
                <div
                  className="font-display"
                  style={{
                    minWidth: 58,
                    textAlign: 'right',
                    fontSize: '1.6rem',
                    color: timerSec <= 5 ? '#fca5a5' : '#fff',
                  }}
                >
                  {state.timerPaused ? 'PAUSED' : `${timerSec}s`}
                </div>
              </div>
            )}

            {state.phase === 'all_in' && (
              <div className="all-in-banner">
                <h2>🎉 All Answers In!</h2>
                <div style={{ fontWeight: 700, marginTop: 4 }}>
                  Get ready for the reveal...
                </div>
              </div>
            )}

            <div className="card" style={{ padding: '26px 28px' }}>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                <span
                  className="badge"
                  style={{ background: '#ede6da', color: 'var(--text-primary)' }}
                >
                  {q.type.replace('_', ' ').toUpperCase()}
                </span>
                {q.doublePoints && <span className="badge badge-gold">2X POINTS</span>}
                {q.finalWager && <span className="badge badge-gold">💰 FINAL WAGER</span>}
              </div>

              <h2
                style={{
                  margin: 0,
                  fontSize: 'clamp(1.45rem, 3vw, 2.25rem)',
                  lineHeight: 1.25,
                }}
              >
                {q.question}
              </h2>

              {q.media && (
                <div
                  style={{
                    marginTop: 18,
                    textAlign: 'center',
                    padding: 16,
                    background: '#f7f1e7',
                    borderRadius: 16,
                  }}
                >
                  {q.media.startsWith('http') ? (
                    <img
                      src={q.media}
                      alt="Question clue"
                      style={{ maxHeight: 220, maxWidth: '100%', borderRadius: 12 }}
                    />
                  ) : (
                    <div style={{ fontSize: 'clamp(2.4rem, 5vw, 3.8rem)', letterSpacing: '0.18em' }}>
                      {q.media}
                    </div>
                  )}
                </div>
              )}

              {q.options && q.options.length > 0 && (
                <div className="options-grid" style={{ marginTop: 22 }}>
                  {q.options.map((opt, idx) => {
                    const isCorrect =
                      state.phase === 'reveal' &&
                      q.correctAnswer?.toLowerCase() === opt.toLowerCase();
                    const isDimmed = state.phase === 'reveal' && !isCorrect;
                    return (
                      <div
                        key={opt}
                        className={`option-tile tile-${idx % 4} ${isCorrect ? 'correct-highlight' : ''} ${isDimmed ? 'dimmed' : ''}`}
                        style={{ cursor: 'default' }}
                      >
                        <span className="option-letter">{LETTERS[idx]}</span>
                        <span>{opt}</span>
                      </div>
                    );
                  })}
                </div>
              )}

              {state.phase === 'reveal' && (!q.options || q.options.length === 0) && (
                <div
                  style={{
                    marginTop: 20,
                    padding: '16px 20px',
                    borderRadius: 14,
                    background: '#15803d',
                    color: '#fff',
                    fontSize: '1.35rem',
                    fontWeight: 800,
                  }}
                >
                  Answer: {q.correctAnswer}
                </div>
              )}

              {state.phase === 'reveal' && q.answerExplanation && (
                <div className="explanation-box" style={{ marginTop: 18 }}>
                  <strong>Did You Know?</strong> {q.answerExplanation}
                </div>
              )}
            </div>

            {/* Live Answer Speed Feed */}
            <div className="card-dark">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 10,
                }}
              >
                <span style={{ fontWeight: 700, fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Zap size={16} />
                  Live Speed Feed ({state.submissions.length} / {state.teams.length})
                </span>
              </div>

              {state.submissions.length === 0 ? (
                <div style={{ fontSize: '0.92rem', opacity: 0.72 }}>
                  Waiting for teams to buzz in...
                </div>
              ) : (
                <div className="speed-feed">
                  {state.submissions.map((sub) => {
                    const team = state.teams.find((t) => t.id === sub.teamId);
                    const secs = (sub.elapsedMs / 1000).toFixed(1);
                    return (
                      <div key={sub.teamId} className="speed-pill">
                        {team && <AnimalAvatar avatar={team.avatar} size={30} />}
                        <span>{sub.teamName}</span>
                        <span style={{ color: 'var(--accent)', fontWeight: 800 }}>{secs}s</span>
                        {state.phase === 'reveal' && sub.pointsAwarded !== undefined && (
                          <span
                            className={`badge ${sub.pointsAwarded > 0 ? 'badge-green' : 'badge-red'}`}
                          >
                            {sub.pointsAwarded > 0 ? `+${sub.pointsAwarded}` : sub.pointsAwarded}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live Team Mascot Reaction Strip */}
            {state.teams.length > 0 && (
              <div className="card-dark">
                <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 10, opacity: 0.85 }}>
                  🎭 Live Team Mascots
                </div>
                <div className="mascot-strip">
                  {state.teams.map((t) => {
                    const exObj = EXPRESSIONS.find((e) => e.id === t.avatar.expression) ?? EXPRESSIONS[0];
                    const isReacting = Boolean(t.lastReactAt && Date.now() - t.lastReactAt < 2500);
                    return (
                      <div key={t.id} className={`mascot-badge ${isReacting ? 'reacting' : ''}`}>
                        {isReacting && <span className="react-bubble">{exObj.emoji}</span>}
                        <AnimalAvatar avatar={t.avatar} size={56} />
                        <span>{t.name}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* SCOREBOARD (Every 3 Rounds) & FINAL PODIUM */}
        {(state.phase === 'scoreboard' || state.phase === 'finished') && (
          <section style={{ maxWidth: 820, width: '100%', margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <Trophy size={44} color="#f59e0b" />
              <h2 style={{ margin: '8px 0 4px', fontSize: 'clamp(1.8rem, 3.5vw, 2.7rem)' }}>
                {state.phase === 'finished' ? 'Final Podium!' : `Scoreboard — After Round ${q?.round ?? ''}`}
              </h2>
            </div>
            <div className="scoreboard-list">
              {state.teams.map((team, idx) => (
                <div key={team.id} className={`scoreboard-row ${idx === 0 ? 'rank-1' : ''}`}>
                  <div className="scoreboard-rank">#{idx + 1}</div>
                  <AnimalAvatar avatar={team.avatar} size={58} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 800, fontSize: '1.18rem' }}>{team.name}</div>
                    {team.streak >= 2 && (
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          color: '#c85a17',
                        }}
                      >
                        <Flame size={14} /> {team.streak}x Win Streak
                      </div>
                    )}
                  </div>
                  <div
                    className="font-display"
                    style={{ fontSize: '1.65rem', color: 'var(--accent)', fontWeight: 700 }}
                  >
                    {team.score.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </ThemeStage>
  );
};
