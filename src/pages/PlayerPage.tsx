import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, Flame, Lock, MessageSquare, PartyPopper, Send, Trophy, Volume2, VolumeX } from 'lucide-react';
import { createGameSocket } from '../lib/socket.js';
import { isAudioUnlocked, onAudioUnlocked, tvSounds, unlockAudio } from '../lib/sound.js';
import { ThemeStage } from '../components/ThemeStage.js';
import { AvatarBuilder } from '../components/AvatarBuilder.js';
import { AnimalAvatar } from '../components/AnimalAvatar.js';
import { ConfettiBurst } from '../components/ConfettiBurst.js';
import { DEFAULT_THEME_ID, STARTER_THEMES } from '../../shared/themes.js';
import {
  EXPRESSIONS,
  getAnimalsForTheme,
  type AvatarConfig,
  type ExpressionType,
  type PublicRoomState,
  type SoundEffectId,
  type Team,
} from '../../shared/types.js';
import type { Socket } from 'socket.io-client';

const LETTERS = ['A', 'B', 'C', 'D'];

export const PlayerPage: React.FC = () => {
  const { roomCode: paramCode = '' } = useParams();
  const socketRef = useRef<Socket | null>(null);

  const [codeInput, setCodeInput] = useState(paramCode.toUpperCase());
  const [teamName, setTeamName] = useState('');
  const [avatar, setAvatar] = useState<AvatarConfig>({
    animal: 'reindeer',
    accessory: 'seasonal_hat',
    clothing: 'hoodie',
    expression: 'happy',
    accentColor: '#15803d',
  });

  const [roomState, setRoomState] = useState<PublicRoomState | null>(null);
  const [myTeam, setMyTeam] = useState<Team | null>(null);
  const myTeamRef = useRef<Team | null>(null);
  myTeamRef.current = myTeam;
  const autoRejoinTriedRef = useRef<string>('');
  const [error, setError] = useState('');
  const [shortInput, setShortInput] = useState('');
  const [showPhoneBoard, setShowPhoneBoard] = useState(false);
  const [wagerAmount, setWagerAmount] = useState(250);
  const [chatText, setChatText] = useState('');
  const [confettiKey, setConfettiKey] = useState(0);
  const [soundMuted, setSoundMuted] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState(() => isAudioUnlocked());
  const soundMutedRef = useRef(soundMuted);
  soundMutedRef.current = soundMuted;

  const rejoinStorageKey = (code: string) => `trivia_rejoin_${code.trim().toUpperCase()}`;

  useEffect(() => {
    return onAudioUnlocked(() => setAudioUnlocked(true));
  }, []);

  useEffect(() => {
    const socket = createGameSocket();
    socketRef.current = socket;

    socket.on('room_state', (next: PublicRoomState) => {
      setRoomState(next);
      if (myTeamRef.current && !next.teams.some((t) => t.id === myTeamRef.current?.id)) {
        try {
          localStorage.removeItem(rejoinStorageKey(next.roomCode));
        } catch {
          // ignore storage errors
        }
        setMyTeam(null);
      }
    });
    socket.on('game_ended', () => {
      const code = codeInput.trim().toUpperCase();
      try {
        if (code) localStorage.removeItem(rejoinStorageKey(code));
      } catch {
        // ignore
      }
      setMyTeam(null);
      setError('The Host ended the game. Rejoin when ready for a new show!');
    });
    socket.on('team_removed', (payload: { teamId?: string }) => {
      if (payload?.teamId && myTeamRef.current?.id === payload.teamId) {
        const code = codeInput.trim().toUpperCase();
        try {
          if (code) localStorage.removeItem(rejoinStorageKey(code));
        } catch {
          // ignore
        }
        setMyTeam(null);
        setError('Your team was removed from the room by the Host.');
      }
    });
    socket.on('confetti_burst', () => setConfettiKey((k) => k + 1));
    socket.on('all_answers_in', () => {
      if (!soundMutedRef.current) tvSounds.allAnswersIn();
    });
    socket.on('answer_revealed', () => {
      if (!soundMutedRef.current) tvSounds.reveal();
    });
    socket.on('scoreboard_shown', () => {
      if (!soundMutedRef.current) tvSounds.scoreboard();
    });
    socket.on('sound_effect', (payload: { soundId: SoundEffectId }) => {
      if (!soundMutedRef.current && payload?.soundId) {
        tvSounds.playEffect(payload.soundId);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const handleRejoin = (targetTeamId: string, overrideCode?: string) => {
    if (!socketRef.current) return;
    const code = (overrideCode ?? codeInput).trim().toUpperCase();
    void unlockAudio();
    setError('');
    socketRef.current.emit(
      'rejoin_team',
      { roomCode: code, teamId: targetTeamId },
      (res: { ok: boolean; team?: Team; error?: string; roomState?: PublicRoomState }) => {
        if (!res.ok || !res.team) {
          setError(res.error ?? 'Could not rejoin that team');
          try {
            localStorage.removeItem(rejoinStorageKey(code));
          } catch {
            // ignore
          }
          return;
        }
        try {
          localStorage.setItem(rejoinStorageKey(code), res.team.id);
        } catch {
          // ignore
        }
        setMyTeam(res.team);
        if (res.roomState) setRoomState(res.roomState);
      }
    );
  };

  useEffect(() => {
    const code = codeInput.trim().toUpperCase();
    if (code.length !== 4 || !socketRef.current || myTeam) return;
    socketRef.current.emit(
      'watch_lobby',
      { roomCode: code },
      (res: { ok: boolean; roomState?: PublicRoomState }) => {
        if (res.ok && res.roomState) {
          setRoomState(res.roomState);
          setError('');
          // Automatic silent rejoin if this browser previously joined a team in this room
          try {
            const savedTeamId = localStorage.getItem(rejoinStorageKey(code));
            if (
              savedTeamId &&
              autoRejoinTriedRef.current !== `${code}:${savedTeamId}` &&
              res.roomState.teams.some((t) => t.id === savedTeamId)
            ) {
              autoRejoinTriedRef.current = `${code}:${savedTeamId}`;
              handleRejoin(savedTeamId, code);
            }
          } catch {
            // ignore storage errors
          }
        }
      }
    );
  }, [codeInput, myTeam]);

  useEffect(() => {
    if (myTeam || !roomState) return;
    const validAnimals = getAnimalsForTheme(roomState.settings.themeId);
    const animalInvalid =
      !validAnimals.some((a) => a.id === avatar.animal) ||
      Boolean(roomState.takenAnimals[avatar.animal]);
    const colorInvalid =
      !roomState.availableColors.some(
        (c) => c.toLowerCase() === avatar.accentColor.toLowerCase()
      ) || Boolean(roomState.takenColors[avatar.accentColor.toLowerCase()]);

    if (animalInvalid || colorInvalid) {
      const nextAnimal = animalInvalid
        ? validAnimals.find((a) => !roomState.takenAnimals[a.id])?.id ?? avatar.animal
        : avatar.animal;
      const nextColor = colorInvalid
        ? roomState.availableColors.find((c) => !roomState.takenColors[c.toLowerCase()]) ??
          roomState.availableColors[0] ??
          avatar.accentColor
        : avatar.accentColor;
      setAvatar((prev) => ({ ...prev, animal: nextAnimal, accentColor: nextColor }));
    }
  }, [roomState, avatar.animal, avatar.accentColor, myTeam]);

  useEffect(() => {
    setShortInput('');
    setShowPhoneBoard(false);
  }, [roomState?.currentQuestionIndex]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socketRef.current) return;
    const code = codeInput.trim().toUpperCase();
    void unlockAudio();
    setError('');
    socketRef.current.emit(
      'join_team',
      { roomCode: code, teamName, avatar },
      (res: { ok: boolean; team?: Team; error?: string; roomState?: PublicRoomState }) => {
        if (!res.ok || !res.team) {
          setError(res.error ?? 'Could not join room');
          return;
        }
        try {
          localStorage.setItem(rejoinStorageKey(code), res.team.id);
        } catch {
          // ignore
        }
        setMyTeam(res.team);
        if (res.roomState) setRoomState(res.roomState);
      }
    );
  };

  const handleSubmitAnswer = (answer: string) => {
    if (!socketRef.current || !myTeam || !roomState || !answer.trim()) return;
    void unlockAudio();
    if (!soundMutedRef.current) tvSounds.lockIn();
    socketRef.current.emit(
      'submit_answer',
      { roomCode: roomState.roomCode, teamId: myTeam.id, answer },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok && res.error) setError(res.error);
      }
    );
  };

  const handleSubmitWager = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socketRef.current || !myTeam || !roomState) return;
    socketRef.current.emit('submit_wager', {
      roomCode: roomState.roomCode,
      teamId: myTeam.id,
      amount: wagerAmount,
    });
  };

  const handleExpression = (expression: ExpressionType) => {
    if (!socketRef.current || !myTeam || !roomState) return;
    setAvatar((prev) => ({ ...prev, expression }));
    socketRef.current.emit('update_expression', {
      roomCode: roomState.roomCode,
      teamId: myTeam.id,
      expression,
    });
  };

  const handleConfetti = () => {
    if (!socketRef.current || !myTeam || !roomState) return;
    socketRef.current.emit('trigger_confetti', {
      roomCode: roomState.roomCode,
      from: myTeam.name,
    });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socketRef.current || !myTeam || !roomState || !chatText.trim()) return;
    socketRef.current.emit(
      'send_chat',
      {
        roomCode: roomState.roomCode,
        senderId: myTeam.id,
        senderName: myTeam.name,
        isHost: false,
        text: chatText,
      },
      (res: { ok: boolean; error?: string }) => {
        if (res.ok) setChatText('');
      }
    );
  };

  const theme = roomState?.theme ?? STARTER_THEMES[DEFAULT_THEME_ID];
  const liveMe = roomState?.teams.find((t) => t.id === myTeam?.id) ?? myTeam;
  const mySubmission = roomState?.submissions.find((s) => s.teamId === myTeam?.id);
  const myRank = roomState && myTeam ? roomState.teams.findIndex((t) => t.id === myTeam.id) + 1 : 0;
  const q = roomState?.currentQuestion;

  if (!myTeam) {
    return (
      <ThemeStage theme={theme}>
        <div style={{ maxWidth: 500, margin: '0 auto', padding: '18px 16px 36px' }}>
          <form className="card" onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '2rem' }}>{theme.logoEmoji}</div>
              <h1 style={{ margin: '4px 0 2px', fontSize: '1.5rem' }}>Join as a Team</h1>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Pick your team name and customize your animal mascot
              </div>
            </div>

            {error && (
              <div style={{ background: '#fee2e2', color: '#991b1b', padding: '10px 12px', borderRadius: 10, fontWeight: 700, fontSize: '0.88rem' }}>
                {error}
              </div>
            )}

            {roomState && roomState.teams.filter((t) => !t.isBot).length > 0 && (
              <div
                style={{
                  background: '#f7f1e7',
                  border: '1px solid #e2d9cb',
                  borderRadius: 12,
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ fontWeight: 800, fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                  🔁 Accidentally closed the page? Rejoin your team:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {roomState.teams
                    .filter((t) => !t.isBot)
                    .sort((a, b) => Number(a.connected) - Number(b.connected))
                    .map((t) => (
                      <div
                        key={t.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          background: '#fff',
                          borderRadius: 10,
                          padding: '6px 10px',
                          border: '1px solid #e7dfd2',
                        }}
                      >
                        <AnimalAvatar avatar={t.avatar} size={30} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: '0.88rem' }}>{t.name}</div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            {t.score.toLocaleString()} pts {!t.connected ? '• Disconnected' : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleRejoin(t.id)}
                        >
                          Rejoin
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: 10 }}>
              <div>
                <label style={{ display: 'block', fontWeight: 700, fontSize: '0.82rem', marginBottom: 4 }}>
                  Room Code
                </label>
                <input
                  className="input"
                  value={codeInput}
                  maxLength={4}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="ABCD"
                  style={{ textTransform: 'uppercase', letterSpacing: '0.14em', textAlign: 'center' }}
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', fontWeight: 700, fontSize: '0.82rem', marginBottom: 4 }}>
                  Team Name
                </label>
                <input
                  className="input"
                  value={teamName}
                  maxLength={24}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. Team North Pole"
                  required
                />
              </div>
            </div>

            <AvatarBuilder
              value={avatar}
              onChange={setAvatar}
              themeId={roomState?.settings.themeId ?? DEFAULT_THEME_ID}
              availableColors={roomState?.availableColors ?? theme.teamColors}
              takenAnimals={roomState?.takenAnimals ?? {}}
              takenColors={roomState?.takenColors ?? {}}
            />

            <button type="submit" className="btn btn-primary btn-lg" id="btn-join-team">
              Join Trivia Show
            </button>
          </form>
        </div>
      </ThemeStage>
    );
  }

  const hasAnswered = Boolean(mySubmission);
  const canViewPhoneScoreboard =
    hasAnswered ||
    roomState?.phase === 'reveal' ||
    roomState?.phase === 'scoreboard' ||
    roomState?.phase === 'finished';
  const canChat =
    roomState?.settings.chatEnabled &&
    (roomState.phase !== 'question' || hasAnswered);
  const maxWager = Math.max(500, liveMe?.score ?? 0);
  const wagerLocked = Boolean(roomState?.wagersLocked.includes(myTeam.id));

  return (
    <ThemeStage theme={theme}>
      <ConfettiBurst burstKey={confettiKey} />
      <div style={{ maxWidth: 520, margin: '0 auto', padding: '14px 14px 32px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Compact Team Header */}
        <header className="card-dark" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px' }}>
          {liveMe && <AnimalAvatar avatar={liveMe.avatar} size={46} />}
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 800, fontSize: '1rem' }}>{liveMe?.name}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-on-dark-muted)' }}>
              {liveMe?.score.toLocaleString() ?? 0} pts
              {liveMe && liveMe.streak >= 2 ? ` • 🔥 ${liveMe.streak}x streak` : ''}
            </div>
          </div>
          {!soundMuted && !audioUnlocked && (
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
              <Volume2 size={15} /> Tap for Sound
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setSoundMuted((m) => {
                const next = !m;
                if (!next) {
                  void unlockAudio().then((ok) => {
                    if (ok) setAudioUnlocked(true);
                  });
                }
                return next;
              });
            }}
            aria-label={soundMuted ? 'Unmute phone audio' : 'Mute phone audio'}
            title={soundMuted ? 'Unmute audio' : 'Mute audio'}
          >
            {soundMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          {canViewPhoneScoreboard &&
            roomState?.phase !== 'scoreboard' &&
            roomState?.phase !== 'finished' && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowPhoneBoard((v) => !v)}
              >
                <Trophy size={15} /> {showPhoneBoard ? 'Hide' : 'Scoreboard'}
              </button>
            )}
        </header>

        {/* On-Demand Phone Scoreboard Overlay */}
        {showPhoneBoard && roomState && (
          <section className="card" style={{ padding: 16 }}>
            <h3 style={{ margin: '0 0 10px' }}>Live Scoreboard</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {roomState.teams.map((t, idx) => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '8px 10px',
                    borderRadius: 12,
                    background: t.id === myTeam.id ? '#fff1ee' : '#f7f1e7',
                  }}
                >
                  <strong>#{idx + 1}</strong>
                  <AnimalAvatar avatar={t.avatar} size={32} />
                  <span style={{ flex: 1, fontWeight: 700 }}>{t.name}</span>
                  <strong>{t.score.toLocaleString()}</strong>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Lobby Waiting */}
        {roomState?.phase === 'lobby' && (
          <section className="card" style={{ textAlign: 'center' }}>
            <h2 style={{ margin: '0 0 6px' }}>You’re In!</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              Look up at the TV to see your mascot. Waiting for Stella to start the show!
            </p>
          </section>
        )}

        {/* Photo Intro Hold Screen (zero spoilers until TV photo intro finishes!) */}
        {roomState?.phase === 'intro' && (
          <section className="card" style={{ textAlign: 'center', padding: '28px 20px' }}>
            <div style={{ fontSize: '2.6rem', marginBottom: 6 }}>👀</div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
              {roomState.currentQuestion?.doublePoints && (
                <span className="badge badge-gold">⚡ 2X DOUBLE POINTS</span>
              )}
              {roomState.currentQuestion?.finalWager && (
                <span className="badge badge-gold">💰 FINAL WAGER</span>
              )}
            </div>
            <h2 style={{ margin: '0 0 6px' }}>Look Up at the TV!</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              Get ready — Round {roomState.currentQuestion?.round ?? ''} is about to start...
            </p>
          </section>
        )}

        {/* FINAL WAGER INPUT */}
        {roomState?.phase === 'wager' && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0 }}>💰 Final Wager!</h2>
            {wagerLocked ? (
              <div style={{ color: '#15803d', fontWeight: 800 }}>
                ✅ Wager locked! Waiting for other teams...
              </div>
            ) : (
              <form onSubmit={handleSubmitWager} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                  Wager between <strong>0</strong> and <strong>{maxWager.toLocaleString()}</strong> pts:
                </div>
                <input
                  type="range"
                  min={0}
                  max={maxWager}
                  step={50}
                  value={Math.min(wagerAmount, maxWager)}
                  onChange={(e) => setWagerAmount(Number(e.target.value))}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    max={maxWager}
                    value={Math.min(wagerAmount, maxWager)}
                    onChange={(e) => setWagerAmount(Number(e.target.value))}
                  />
                  <button type="submit" className="btn btn-primary">
                    Lock Wager
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {/* FINAL REVIEW SUSPENSE SCREEN */}
        {roomState?.phase === 'final_review' && (
          <section className="all-in-banner">
            <div style={{ fontSize: '2.2rem' }}>🥁</div>
            <h2 style={{ fontSize: '1.6rem' }}>Drumroll Please...</h2>
            <div style={{ fontWeight: 700, marginTop: 4 }}>
              Stella is reviewing final scores before revealing the Final Podium!
            </div>
          </section>
        )}

        {/* SYNCED SCOREBOARD & FINAL PODIUM ON CONTESTANT PHONES */}
        {(roomState?.phase === 'scoreboard' || roomState?.phase === 'finished') && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ textAlign: 'center' }}>
              <Trophy size={34} color="#f59e0b" />
              <h2 style={{ margin: '4px 0 2px' }}>
                {roomState.phase === 'finished' ? 'Final Podium!' : 'Round Scoreboard'}
              </h2>
              <div style={{ fontWeight: 800, color: 'var(--accent)' }}>
                You finished #{myRank} {myRank === 1 && roomState.phase === 'finished' ? '🏆 Champion!' : ''}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {roomState.teams.map((t, idx) => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: t.id === myTeam.id ? '#fff1ee' : '#f7f1e7',
                    border: t.id === myTeam.id ? '2px solid var(--accent)' : 'none',
                  }}
                >
                  <strong>#{idx + 1}</strong>
                  <AnimalAvatar avatar={t.avatar} size={38} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 800 }}>{t.name}</div>
                    {t.streak >= 2 && (
                      <div style={{ fontSize: '0.76rem', color: '#c85a17', fontWeight: 700 }}>
                        <Flame size={12} style={{ verticalAlign: 'middle' }} /> {t.streak}x Streak
                      </div>
                    )}
                  </div>
                  <strong style={{ fontSize: '1.1rem', color: 'var(--accent)' }}>
                    {t.score.toLocaleString()}
                  </strong>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Active Question */}
        {roomState?.phase === 'question' && q && !hasAnswered && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="badge" style={{ background: '#ede6da', color: 'var(--text-primary)' }}>
                Round {q.round}
              </span>
              <span style={{ fontWeight: 800, color: 'var(--accent)' }}>
                {Math.ceil(roomState.timerRemainingMs / 1000)}s
              </span>
            </div>

            <div style={{ fontWeight: 800, fontSize: '1.08rem', lineHeight: 1.35 }}>
              {q.question}
            </div>

            {q.media &&
              (q.media.startsWith('http://') ||
              q.media.startsWith('https://') ||
              q.media.startsWith('data:image/') ? (
                <div style={{ textAlign: 'center' }}>
                  <img
                    src={q.media}
                    alt="Question clue"
                    style={{
                      maxWidth: '100%',
                      maxHeight: 200,
                      borderRadius: 12,
                      objectFit: 'cover',
                      border: '2px solid #e2d9cb',
                    }}
                  />
                </div>
              ) : (
                <div
                  style={{
                    textAlign: 'center',
                    fontSize: '2.4rem',
                    background: '#f7f1e7',
                    padding: '10px 14px',
                    borderRadius: 12,
                    letterSpacing: '0.12em',
                  }}
                >
                  {q.media}
                </div>
              ))}

            {q.options && q.options.length > 0 ? (
              <div className="options-grid">
                {q.options.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    className={`option-tile tile-${idx % 4}`}
                    onClick={() => handleSubmitAnswer(opt)}
                  >
                    <span className="option-letter">{LETTERS[idx]}</span>
                    <span>{opt}</span>
                  </button>
                ))}
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSubmitAnswer(shortInput);
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
              >
                <input
                  className="input"
                  placeholder="Type your team's answer..."
                  value={shortInput}
                  onChange={(e) => setShortInput(e.target.value)}
                  autoFocus
                />
                <button type="submit" className="btn btn-primary btn-lg">
                  <Send size={17} /> Lock In Answer
                </button>
              </form>
            )}
          </section>
        )}

        {/* Post-Answer Confirmation */}
        {(roomState?.phase === 'question' || roomState?.phase === 'all_in') && hasAnswered && (
          <section className="card" style={{ textAlign: 'center' }}>
            <div style={{ display: 'inline-flex', padding: 10, borderRadius: '50%', background: '#dcfce7', color: '#15803d', marginBottom: 8 }}>
              <Check size={28} />
            </div>
            <h2 style={{ margin: '0 0 4px' }}>
              {roomState.phase === 'all_in' ? 'All Answers In!' : 'Answer Sent!'}
            </h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontWeight: 600 }}>
              Speed: <strong>{(mySubmission!.elapsedMs / 1000).toFixed(1)}s</strong> • Chat &amp;
              Scoreboard are now unlocked!
            </p>
          </section>
        )}

        {/* Reveal & Prior Question Review on Phone */}
        {roomState?.phase === 'reveal' && q && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {roomState.reviewingPrior && (
              <div
                style={{
                  background: '#fef3c7',
                  border: '1px solid #f59e0b',
                  color: '#92400e',
                  padding: '6px 10px',
                  borderRadius: 10,
                  fontSize: '0.82rem',
                  fontWeight: 800,
                }}
              >
                🔎 Host is reviewing Question {roomState.currentQuestionIndex + 1} (Round {q.round})
              </div>
            )}

            <div style={{ fontWeight: 800, fontSize: '1.02rem', lineHeight: 1.35 }}>
              Q{roomState.currentQuestionIndex + 1}: {q.question}
            </div>

            {q.media &&
              (q.media.startsWith('http://') ||
              q.media.startsWith('https://') ||
              q.media.startsWith('data:image/') ? (
                <div style={{ textAlign: 'center' }}>
                  <img
                    src={q.media}
                    alt="Question clue"
                    style={{
                      maxWidth: '100%',
                      maxHeight: 160,
                      borderRadius: 12,
                      objectFit: 'cover',
                      border: '2px solid #e2d9cb',
                    }}
                  />
                </div>
              ) : (
                <div
                  style={{
                    textAlign: 'center',
                    fontSize: '2rem',
                    background: '#f7f1e7',
                    padding: '8px 12px',
                    borderRadius: 12,
                    letterSpacing: '0.12em',
                  }}
                >
                  {q.media}
                </div>
              ))}

            <div
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                background: '#f7f1e7',
                fontSize: '0.9rem',
              }}
            >
              <strong>Your Answer:</strong>{' '}
              {mySubmission?.answer ? (
                <span>
                  {mySubmission.answer}{' '}
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                    ({(mySubmission.elapsedMs / 1000).toFixed(1)}s)
                  </span>
                </span>
              ) : (
                <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>
                  No answer submitted
                </span>
              )}
            </div>

            <div style={{ fontWeight: 800, fontSize: '1.12rem', color: '#15803d' }}>
              Correct Answer: {q.correctAnswer}
            </div>
            {mySubmission?.pointsAwarded !== undefined && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  background: mySubmission.pointsAwarded > 0 ? '#dcfce7' : '#fee2e2',
                  color: mySubmission.pointsAwarded > 0 ? '#14532d' : '#991b1b',
                  fontWeight: 800,
                }}
              >
                {mySubmission.pointsAwarded > 0
                  ? `+${mySubmission.pointsAwarded} pts! (${mySubmission.basePoints ?? 0} base + ${mySubmission.speedBonus ?? 0} speed${
                      mySubmission.streakBonus ? ` + ${mySubmission.streakBonus} streak` : ''
                    })`
                  : mySubmission.pointsAwarded < 0
                  ? `${mySubmission.pointsAwarded} pts (Final Wager)`
                  : '0 pts this round — get the next one!'}
              </div>
            )}
            {q.answerExplanation && (
              <div className="explanation-box" style={{ fontSize: '0.92rem' }}>
                {q.answerExplanation}
              </div>
            )}
          </section>
        )}

        {/* LIVE AVATAR REACTIONS & CONFETTI */}
        <section className="card-dark" style={{ padding: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, opacity: 0.9 }}>
              React Live on TV:
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleConfetti}>
              <PartyPopper size={14} /> Confetti!
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {EXPRESSIONS.map((exp) => (
              <button
                key={exp.id}
                type="button"
                className={`btn btn-sm ${liveMe?.avatar.expression === exp.id ? 'btn-secondary' : 'btn-ghost'}`}
                onClick={() => handleExpression(exp.id)}
              >
                {exp.emoji} {exp.label}
              </button>
            ))}
          </div>
        </section>

        {/* POST-ANSWER CHAT */}
        <section className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontWeight: 800, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <MessageSquare size={16} /> Team Chat
          </div>
          {!canChat ? (
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Lock size={14} />
              {roomState?.settings.chatEnabled
                ? 'Submit your answer first to unlock chat!'
                : 'Host has paused chat.'}
            </div>
          ) : (
            <>
              <div className="chat-log">
                {(roomState?.chatMessages ?? []).length === 0 ? (
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Say hi to the other teams who finished!
                  </div>
                ) : (
                  roomState!.chatMessages.map((m) => (
                    <div key={m.id} className={`chat-msg ${m.isHost ? 'host-msg' : ''}`}>
                      <div>
                        <strong>{m.senderName}:</strong> {m.text}
                      </div>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={handleSendChat} style={{ display: 'flex', gap: 6 }}>
                <input
                  className="input"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Type a message..."
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <Send size={14} />
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </ThemeStage>
  );
};
