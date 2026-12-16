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
  const scoreboardListRef = useRef<HTMLDivElement | null>(null);

  const isScoreboardPhase = state?.phase === 'scoreboard' || state?.phase === 'finished';
  const teamCount = state?.teams.length ?? 0;

  useEffect(() => {
    const el = scoreboardListRef.current;
    if (!isScoreboardPhase || !el || teamCount <= 6) return;

    el.scrollTop = 0;
    let rafId = 0;
    let lastTs = 0;
    let pauseUntil = performance.now() + 2500;
    let direction: 'down' | 'up' = 'down';
    const speedPxPerSec = 38;

    const step = (ts: number) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;

      const maxScroll = el.scrollHeight - el.clientHeight;
      if (maxScroll > 2 && ts >= pauseUntil) {
        if (direction === 'down') {
          el.scrollTop = Math.min(maxScroll, el.scrollTop + speedPxPerSec * dt);
          if (el.scrollTop >= maxScroll - 1) {
            direction = 'up';
            pauseUntil = ts + 2500;
          }
        } else {
          // Smoothly return to top faster so #1-#6 come back quickly
          el.scrollTop = Math.max(0, el.scrollTop - speedPxPerSec * 2.5 * dt);
          if (el.scrollTop <= 1) {
            direction = 'down';
            pauseUntil = ts + 2500;
          }
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isScoreboardPhase, teamCount]);

  useEffect(() => {
    return onAudioUnlocked(() => setAudioUnlocked(true));
  }, []);

  const isLocalHost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.endsWith('.linux.test'));

  useEffect(() => {
    if (!isLocalHost) return;
    fetch('/api/network-info')
      .then((r) => r.json())
      .then((d: { lanIp?: string | null }) => {
        setLanIp(d.lanIp ?? null);
      })
      .catch(() => {});
  }, [isLocalHost]);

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
    socket.on('network_info_updated', (info: { lanIp?: string | null }) => {
      setLanIp(info?.lanIp ?? null);
    });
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
      : lanIp && isLocalHost
      ? `${window.location.protocol}//${lanIp}${window.location.port ? ':' + window.location.port : ''}`
      : window.location.origin;
  const joinUrl = originForQr ? `${originForQr}/play/${roomCode.toUpperCase()}` : '';

  if (error) {
    return (
      <ThemeStage theme={theme} mode="tv">
        <div className="tv-broadcast-shell" style={{ placeItems: 'center', display: 'grid' }}>
          <div className="tv-glass" style={{ maxWidth: 440, padding: 28, borderRadius: 20, textAlign: 'center' }}>
            <h2 style={{ marginTop: 0 }}>TV Display</h2>
            <p style={{ marginBottom: 0 }}>{error}</p>
          </div>
        </div>
      </ThemeStage>
    );
  }

  if (!state) {
    return (
      <ThemeStage theme={theme} mode="tv">
        <div className="tv-broadcast-shell" style={{ placeItems: 'center', display: 'grid' }}>
          <div className="tv-glass" style={{ padding: '18px 28px', borderRadius: 18, fontWeight: 700 }}>
            Connecting to Room {roomCode.toUpperCase()}...
          </div>
        </div>
      </ThemeStage>
    );
  }

  const q = state.currentQuestion;
  const timerPct =
    state.timerTotalMs > 0 ? Math.max(0, (state.timerRemainingMs / state.timerTotalMs) * 100) : 0;
  const timerSec = Math.ceil(state.timerRemainingMs / 1000);
  const isUrgent = state.phase === 'question' && !state.timerPaused && timerSec <= 5;
  const bgOverride =
    state.phase === 'intro' ||
    state.phase === 'question' ||
    state.phase === 'all_in' ||
    state.phase === 'reveal'
      ? q?.questionBackground
      : undefined;

  const introShowcase = state.phase === 'intro';
  const isQuestionFlow =
    state.phase === 'intro' ||
    state.phase === 'question' ||
    state.phase === 'all_in' ||
    state.phase === 'reveal';
  const allWagersIn =
    state.teams.length > 0 && state.wagersLocked.length >= state.teams.length;
  const podAvatarSize = state.teams.length > 5 ? 40 : 48;
  const tvTextScale = state.settings.tvTextScale ?? 1;

  return (
    <ThemeStage
      theme={theme}
      backgroundOverride={bgOverride}
      mode="tv"
      cleanBackdrop={introShowcase}
    >
      <ConfettiBurst burstKey={confettiKey} />
      <div
        className="tv-broadcast-shell"
        style={{ ['--tv-text-scale' as string]: String(tvTextScale) }}
      >
        {/* ROW 1: TOP BROADCAST BUG */}
        <header className="tv-bc-topbar">
          <div className="tv-brand-bug">
            {theme.logoImageUrl ? (
              <img src={theme.logoImageUrl} alt="Show logo" className="tv-brand-logo" />
            ) : (
              <div className="tv-brand-logo">{theme.logoEmoji}</div>
            )}
            <div>
              <h1 className="tv-brand-title">{theme.showTitle}</h1>
              <div className="tv-brand-sub">
                {q
                  ? `Round ${q.round} • Question ${state.currentQuestionIndex + 1} of ${state.totalQuestions}`
                  : theme.subtitle}
              </div>
            </div>
          </div>

          <div className="tv-topbar-right">
            {state.reviewingPrior && (
              <span className="tv-special-pill">🔎 Reviewing Prior</span>
            )}
            {q?.doublePoints && state.phase !== 'lobby' && (
              <span className="tv-special-pill">⚡ 2X Double Points</span>
            )}
            {(q?.finalWager || state.phase === 'wager') && state.phase !== 'lobby' && (
              <span className="tv-special-pill">💰 Final Wager</span>
            )}
            <div className="tv-code-pill">
              <span className="lbl">CODE</span>
              <span className="val">{state.roomCode}</span>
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
                <Volume2 size={16} /> Enable Audio
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ borderRadius: 999, background: 'rgba(8, 13, 24, 0.45)' }}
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

        {/* ROW 2: HERO STAGE */}
        <main
          className={`tv-bc-stage ${isQuestionFlow ? '' : 'centered'} tv-intro-fade ${
            introShowcase ? 'intro-hidden' : ''
          }`}
        >
          {/* LOBBY */}
          {state.phase === 'lobby' && (
            <section className="tv-bc-lobby">
              <div className="tv-bc-qr-card tv-glass">
                <div
                  style={{
                    fontWeight: 800,
                    fontSize: 'clamp(1rem, 1.3vw, 1.35rem)',
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                    color: '#fde047',
                    textShadow: '0 2px 8px rgba(0,0,0,0.75)',
                  }}
                >
                  Scan to Join on Your Phone
                </div>
                <div
                  style={{
                    background: '#fff',
                    padding: 16,
                    borderRadius: 20,
                    display: 'inline-block',
                    boxShadow: '0 12px 32px rgba(0,0,0,0.42)',
                  }}
                >
                  <QRCodeSVG
                    value={joinUrl}
                    size={280}
                    style={{
                      width: 'min(36vh, 23vw)',
                      height: 'min(36vh, 23vw)',
                      minWidth: 210,
                      minHeight: 210,
                      display: 'block',
                    }}
                  />
                </div>
                <div
                  className="font-display"
                  style={{
                    fontSize: 'clamp(1.8rem, 2.8vw, 2.8rem)',
                    letterSpacing: '0.18em',
                    color: '#ffffff',
                    textShadow: '0 3px 12px rgba(0,0,0,0.8)',
                  }}
                >
                  {state.roomCode}
                </div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'rgba(241,245,249,0.88)' }}>
                  {state.teams.length} {state.teams.length === 1 ? 'team' : 'teams'} ready
                </div>
              </div>

              <div className="tv-bc-teams-panel tv-glass">
                <h2
                  style={{
                    margin: 0,
                    fontSize: 'clamp(1.3rem, 2vw, 2rem)',
                    textShadow: '0 2px 10px rgba(0,0,0,0.75)',
                  }}
                >
                  {state.settings.largeCrowdMode ? 'Teams Ready to Play' : 'Teams in the Living Room'}
                </h2>
                {state.teams.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '5vh 2vw', opacity: 0.9, fontSize: '1.15rem' }}>
                    Waiting for teams to pick their animal mascots and join...
                  </div>
                ) : (
                  <div className="tv-bc-roster-grid">
                    {state.teams.slice(0, 12).map((team) => (
                      <div key={team.id} className="tv-bc-roster-tile">
                        <div className="tv-pod-avatar" style={{ padding: 4 }}>
                          <AnimalAvatar avatar={team.avatar} size={68} />
                        </div>
                        <div
                          style={{
                            fontWeight: 800,
                            fontSize: 'clamp(0.9rem, 1.15vw, 1.15rem)',
                            textShadow: '0 2px 8px rgba(0,0,0,0.75)',
                          }}
                        >
                          {team.name}
                        </div>
                      </div>
                    ))}
                    {state.teams.length > 12 && (
                      <div
                        className="tv-bc-roster-tile"
                        style={{
                          justifyContent: 'center',
                          background: 'rgba(253, 224, 71, 0.14)',
                          borderColor: 'rgba(253, 224, 71, 0.45)',
                        }}
                      >
                        <div
                          className="font-display"
                          style={{ fontSize: 'clamp(1.2rem, 1.8vw, 1.8rem)', color: '#fde047', fontWeight: 700 }}
                        >
                          +{state.teams.length - 12}
                        </div>
                        <div style={{ fontWeight: 700, fontSize: '0.9rem', opacity: 0.95 }}>
                          more teams
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* FINAL WAGER PHASE */}
          {state.phase === 'wager' && (
            <section className="tv-bc-wager-card tv-glass">
              <div style={{ marginBottom: '1.2vh' }}>
                <span className="tv-special-pill" style={{ fontSize: 'clamp(1.1rem, 1.65vw, 1.7rem)' }}>
                  💰 Final Wager Round
                </span>
              </div>
              <h2
                style={{
                  fontSize: 'clamp(1.9rem, 3.2vw, 3.2rem)',
                  margin: '1vh 0 0.8vh',
                  textShadow: '0 3px 16px rgba(0,0,0,0.8)',
                }}
              >
                {allWagersIn ? 'All Wagers Locked In!' : 'Place Your Bets Now!'}
              </h2>
              <p
                style={{
                  fontSize: 'clamp(1rem, 1.4vw, 1.45rem)',
                  color: '#fef3c7',
                  margin: '0 0 2.4vh',
                  fontWeight: 600,
                  textShadow: '0 2px 10px rgba(0,0,0,0.75)',
                }}
              >
                {allWagersIn
                  ? 'Waiting for the Host to review wagers and reveal the final question...'
                  : `Lock in your wager on your phone! (${state.wagersLocked.length} / ${state.teams.length} locked)`}
              </p>
              <div className="speed-feed" style={{ justifyContent: 'center', gap: '1vw' }}>
                {state.teams.slice(0, 12).map((t) => {
                  const locked = state.wagersLocked.includes(t.id);
                  return (
                    <div
                      key={t.id}
                      className="tv-glass"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '1vh 1.3vw',
                        borderRadius: 999,
                        borderColor: locked ? 'rgba(52, 211, 153, 0.85)' : 'rgba(255,255,255,0.25)',
                        background: locked ? 'rgba(16, 185, 129, 0.32)' : 'rgba(8, 13, 24, 0.45)',
                        fontWeight: 800,
                        fontSize: 'clamp(0.9rem, 1.15vw, 1.2rem)',
                      }}
                    >
                      <div className="tv-pod-avatar" style={{ borderRadius: '50%', padding: 2 }}>
                        <AnimalAvatar avatar={t.avatar} size={32} />
                      </div>
                      <span>{t.name}</span>
                      <span style={{ color: locked ? '#6ee7b7' : '#fde047' }}>
                        {locked ? '✅ Bet Locked' : '⏳ Betting...'}
                      </span>
                    </div>
                  );
                })}
                {state.teams.length > 12 && (
                  <div
                    className="tv-glass"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '1vh 1.3vw',
                      borderRadius: 999,
                      borderColor: 'rgba(253, 224, 71, 0.5)',
                      color: '#fde047',
                      fontWeight: 800,
                      fontSize: 'clamp(0.9rem, 1.15vw, 1.2rem)',
                    }}
                  >
                    +{state.teams.length - 12} more teams
                  </div>
                )}
              </div>
            </section>
          )}

          {/* HOST FINAL REVIEW SUSPENSE SCREEN */}
          {state.phase === 'final_review' && (
            <section className="tv-bc-wager-card tv-glass">
              <div style={{ fontSize: 'clamp(2.8rem, 4.5vw, 4.5rem)' }}>🥁</div>
              <h2
                style={{
                  fontSize: 'clamp(2rem, 3.4vw, 3.5rem)',
                  margin: '1vh 0',
                  textShadow: '0 3px 16px rgba(0,0,0,0.8)',
                }}
              >
                Drumroll Please...
              </h2>
              <div
                style={{
                  fontSize: 'clamp(1.05rem, 1.45vw, 1.5rem)',
                  fontWeight: 700,
                  color: '#fef3c7',
                  textShadow: '0 2px 10px rgba(0,0,0,0.75)',
                }}
              >
                Finalizing scores before unveiling the Final Podium!
              </div>
            </section>
          )}

          {/* LIVE QUESTION / ALL ANSWERS IN / REVEAL */}
          {isQuestionFlow && q && (
            <>
              {state.phase === 'question' && (
                <div className={`tv-timer-banner tv-glass ${isUrgent ? 'urgent' : ''}`}>
                  <div className="tv-timer-track">
                    <div
                      className={`tv-timer-fill ${isUrgent ? 'urgent' : ''}`}
                      style={{ width: `${timerPct}%` }}
                    />
                  </div>
                  <div className={`tv-timer-readout ${isUrgent ? 'urgent' : ''}`}>
                    {state.timerPaused ? 'PAUSED' : `${timerSec}s`}
                  </div>
                </div>
              )}

              {state.phase === 'all_in' && (
                <div className="tv-all-in-pill">🎉 All Answers In! Get Ready for the Reveal...</div>
              )}

              {q.media && (
                <div className="tv-clue-showcase tv-glass">
                  {q.media.startsWith('http') || q.media.startsWith('data:image') ? (
                    <img src={q.media} alt="Question clue" />
                  ) : (
                    <div className="tv-clue-emoji">{q.media}</div>
                  )}
                </div>
              )}

              <div className="tv-question-card tv-glass">
                <div className="tv-q-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.8vw', flexWrap: 'wrap' }}>
                    <span className="tv-q-type">
                      {state.phase === 'reveal'
                        ? 'Answer Reveal'
                        : q.type.replace('_', ' ').toUpperCase()}
                    </span>
                    {q.doublePoints && (
                      <span
                        className="tv-special-pill"
                        style={{ padding: '0.4vh 0.95vw', fontSize: 'clamp(0.8rem, 1.05vw, 1.1rem)' }}
                      >
                        ⚡ 2X POINTS
                      </span>
                    )}
                    {q.finalWager && (
                      <span
                        className="tv-special-pill"
                        style={{ padding: '0.4vh 0.95vw', fontSize: 'clamp(0.8rem, 1.05vw, 1.1rem)' }}
                      >
                        💰 FINAL WAGER
                      </span>
                    )}
                  </div>

                  <span
                    style={{
                      fontSize: 'clamp(0.82rem, 1.05vw, 1.08rem)',
                      fontWeight: 800,
                      color: state.phase === 'reveal' ? '#6ee7b7' : 'rgba(241, 245, 249, 0.92)',
                      textShadow: '0 2px 8px rgba(0,0,0,0.75)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Zap size={16} />
                    {state.submissions.length} / {state.teams.length} Answered
                  </span>
                </div>

                <h2 className="tv-q-text">{q.question}</h2>

                {q.options && q.options.length > 0 && state.phase !== 'reveal' && (
                  <div className="tv-options-grid">
                    {q.options.map((opt, idx) => (
                      <div key={opt} className={`tv-opt-lozenge opt-${idx % 4}`}>
                        <span className="tv-opt-letter">{LETTERS[idx]}</span>
                        <span>{opt}</span>
                      </div>
                    ))}
                  </div>
                )}

                {state.phase === 'reveal' && q.options && q.options.length > 0 && (() => {
                  const winIdx = q.options.findIndex(
                    (opt) => q.correctAnswer?.toLowerCase() === opt.toLowerCase()
                  );
                  const winText = winIdx >= 0 ? q.options[winIdx] : q.correctAnswer;
                  return (
                    <div className="tv-reveal-winner">
                      {winIdx >= 0 && <span className="tv-opt-letter">{LETTERS[winIdx]}</span>}
                      <span>{winText}</span>
                      <span className="tv-opt-check">✓ CORRECT ANSWER</span>
                    </div>
                  );
                })()}

                {state.phase === 'reveal' && (!q.options || q.options.length === 0) && (
                  <div className="tv-short-answer-reveal">✓ Answer: {q.correctAnswer}</div>
                )}

                {state.phase === 'reveal' && q.answerExplanation && (
                  <div className="tv-fact-spotlight">
                    <strong>💡 Did You Know?</strong>
                    <span>{q.answerExplanation}</span>
                  </div>
                )}
              </div>
            </>
          )}

          {/* SCOREBOARD (Every 3 Rounds) & FINAL PODIUM */}
          {(state.phase === 'scoreboard' || state.phase === 'finished') && (
            <section className="tv-bc-podium-wrap">
              <div style={{ textAlign: 'center' }}>
                <Trophy size={44} color="#fde047" />
                <h2
                  style={{
                    margin: '0.6vh 0 0',
                    fontSize: 'clamp(1.9rem, 3.2vw, 3.2rem)',
                    textShadow: '0 4px 18px rgba(0,0,0,0.8)',
                  }}
                >
                  {state.phase === 'finished'
                    ? 'Final Podium!'
                    : `Scoreboard — After Round ${q?.round ?? ''}`}
                </h2>
                {state.teams.length > 6 && (
                  <div
                    style={{
                      marginTop: 4,
                      fontSize: 'clamp(0.9rem, 1.25vw, 1.25rem)',
                      color: '#fef3c7',
                      fontWeight: 700,
                      textShadow: '0 2px 8px rgba(0,0,0,0.75)',
                    }}
                  >
                    All {state.teams.length} Teams
                  </div>
                )}
              </div>
              <div
                ref={scoreboardListRef}
                className={`tv-bc-podium-list ${state.teams.length > 6 ? 'scrollable' : ''}`}
              >
                {state.teams.map((team, idx) => (
                  <div
                    key={team.id}
                    className={`tv-bc-podium-row tv-glass ${
                      idx === 0 ? 'rank-1' : idx === 1 ? 'rank-2' : idx === 2 ? 'rank-3' : ''
                    }`}
                  >
                    <div className="tv-rank-medal">#{idx + 1}</div>
                    <div className="tv-pod-avatar" style={{ padding: 3 }}>
                      <AnimalAvatar avatar={team.avatar} size={50} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 800,
                          fontSize: 'clamp(1.1rem, 1.55vw, 1.65rem)',
                          textShadow: '0 2px 10px rgba(0,0,0,0.8)',
                        }}
                      >
                        {team.name}
                      </div>
                      {team.streak >= 2 && (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 'clamp(0.78rem, 0.95vw, 0.98rem)',
                            fontWeight: 800,
                            color: '#fde047',
                            textShadow: '0 1px 6px rgba(0,0,0,0.8)',
                          }}
                        >
                          <Flame size={15} /> {team.streak}x Win Streak
                        </div>
                      )}
                    </div>
                    <div
                      className="font-display"
                      style={{
                        fontSize: 'clamp(1.5rem, 2.3vw, 2.4rem)',
                        color: '#fde047',
                        fontWeight: 700,
                        textShadow: '0 2px 12px rgba(0,0,0,0.8)',
                      }}
                    >
                      {team.score.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>

        {/* ROW 3: UNIFIED BROADCAST CONTESTANT PODIUM DOCK */}
        {isQuestionFlow && state.teams.length > 0 ? (
          <footer
            className={`tv-podium-dock tv-intro-fade ${introShowcase ? 'intro-hidden' : ''}`}
          >
            {(() => {
              const dockTeams =
                state.teams.length <= 6
                  ? state.teams
                  : [...state.teams]
                      .sort((a, b) => {
                        const subA = state.submissions.find((s) => s.teamId === a.id);
                        const subB = state.submissions.find((s) => s.teamId === b.id);
                        if (state.phase === 'reveal') {
                          const ptsDiff = (subB?.pointsAwarded ?? -1) - (subA?.pointsAwarded ?? -1);
                          if (ptsDiff !== 0) return ptsDiff;
                        }
                        if (subA && !subB) return -1;
                        if (!subA && subB) return 1;
                        if (subA && subB) return subA.elapsedMs - subB.elapsedMs;
                        return b.score - a.score;
                      })
                      .slice(0, 6);
              const overflowCount = state.teams.length - dockTeams.length;

              return (
                <>
                  {dockTeams.map((t) => {
                    const sub = state.submissions.find((s) => s.teamId === t.id);
                    const exObj =
                      EXPRESSIONS.find((e) => e.id === t.avatar.expression) ?? EXPRESSIONS[0];
                    const isReacting = Boolean(t.lastReactAt && Date.now() - t.lastReactAt < 2500);
                    const earnedPts =
                      state.phase === 'reveal' && sub?.pointsAwarded !== undefined
                        ? sub.pointsAwarded
                        : undefined;

                    return (
                      <div
                        key={t.id}
                        className={`tv-podium-pod tv-glass ${
                          earnedPts !== undefined && earnedPts > 0
                            ? 'earned'
                            : sub
                            ? 'buzzed'
                            : ''
                        } ${isReacting ? 'reacting' : ''}`}
                      >
                        <div
                          className="tv-pod-avatar"
                          style={{ borderColor: t.avatar.accentColor || 'rgba(255,255,255,0.6)' }}
                        >
                          {isReacting && <span className="react-bubble">{exObj.emoji}</span>}
                          <AnimalAvatar avatar={t.avatar} size={podAvatarSize} />
                        </div>
                        <div className="tv-pod-info">
                          <div className="tv-pod-name">{t.name}</div>
                          <div className="tv-pod-status">
                            {sub ? (
                              <span className="tv-pod-speed">⚡ {(sub.elapsedMs / 1000).toFixed(1)}s</span>
                            ) : (
                              <span className="tv-pod-waiting">Thinking...</span>
                            )}
                            {earnedPts !== undefined && (
                              <span className={`tv-pod-pts ${earnedPts > 0 ? 'plus' : 'zero'}`}>
                                {earnedPts > 0 ? `+${earnedPts.toLocaleString()}` : earnedPts.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {overflowCount > 0 && (
                    <div
                      className="tv-podium-pod tv-glass"
                      style={{
                        flex: '0 0 auto',
                        justifyContent: 'center',
                        borderColor: 'rgba(253, 224, 71, 0.5)',
                        padding: '0 14px',
                      }}
                    >
                      <div className="tv-pod-info" style={{ textAlign: 'center' }}>
                        <div className="tv-pod-name" style={{ color: '#fde047' }}>
                          +{overflowCount} more
                        </div>
                        <div className="tv-pod-status" style={{ justifyContent: 'center' }}>
                          <span className="tv-pod-waiting">
                            {state.submissions.length}/{state.teams.length} in
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </footer>
        ) : (
          <div style={{ height: 0 }} />
        )}
      </div>
    </ThemeStage>
  );
};
