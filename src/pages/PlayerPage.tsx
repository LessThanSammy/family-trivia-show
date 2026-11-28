import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, Flame, Send, Trophy } from 'lucide-react';
import { createGameSocket } from '../lib/socket.js';
import { ThemeStage } from '../components/ThemeStage.js';
import { AvatarBuilder } from '../components/AvatarBuilder.js';
import { AnimalAvatar } from '../components/AnimalAvatar.js';
import { DEFAULT_THEME_ID, STARTER_THEMES } from '../../shared/themes.js';
import {
  ANIMALS,
  EXPRESSIONS,
  type AvatarConfig,
  type ExpressionType,
  type PublicRoomState,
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
    animal: 'fox',
    accessory: 'santa_hat',
    clothing: 'scarf',
    expression: 'happy',
    accentColor: '#c8342b',
  });

  const [roomState, setRoomState] = useState<PublicRoomState | null>(null);
  const [myTeam, setMyTeam] = useState<Team | null>(null);
  const [error, setError] = useState('');
  const [shortInput, setShortInput] = useState('');
  const [showPhoneBoard, setShowPhoneBoard] = useState(false);

  useEffect(() => {
    const socket = createGameSocket();
    socketRef.current = socket;

    socket.on('room_state', (next: PublicRoomState) => {
      setRoomState(next);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Watch lobby when 4-letter code is typed/passed so animal locks update live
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
        }
      }
    );
  }, [codeInput, myTeam]);

  // If currently selected animal becomes taken while in join form, auto-pick next free one
  useEffect(() => {
    if (myTeam || !roomState) return;
    if (roomState.takenAnimals[avatar.animal]) {
      const nextFree = ANIMALS.find((a) => !roomState.takenAnimals[a.id]);
      if (nextFree) {
        setAvatar((prev) => ({ ...prev, animal: nextFree.id }));
      }
    }
  }, [roomState, avatar.animal, myTeam]);

  // Reset short answer input when question changes
  useEffect(() => {
    setShortInput('');
    setShowPhoneBoard(false);
  }, [roomState?.currentQuestionIndex]);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socketRef.current) return;
    setError('');
    socketRef.current.emit(
      'join_team',
      {
        roomCode: codeInput.trim().toUpperCase(),
        teamName,
        avatar,
      },
      (res: { ok: boolean; team?: Team; error?: string; roomState?: PublicRoomState }) => {
        if (!res.ok || !res.team) {
          setError(res.error ?? 'Could not join room');
          return;
        }
        setMyTeam(res.team);
        if (res.roomState) setRoomState(res.roomState);
      }
    );
  };

  const handleSubmitAnswer = (answer: string) => {
    if (!socketRef.current || !myTeam || !roomState || !answer.trim()) return;
    socketRef.current.emit(
      'submit_answer',
      { roomCode: roomState.roomCode, teamId: myTeam.id, answer },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok && res.error) setError(res.error);
      }
    );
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

  const theme = roomState?.theme ?? STARTER_THEMES[DEFAULT_THEME_ID];
  const liveMe = roomState?.teams.find((t) => t.id === myTeam?.id) ?? myTeam;
  const mySubmission = roomState?.submissions.find((s) => s.teamId === myTeam?.id);
  const q = roomState?.currentQuestion;

  // JOIN SCREEN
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
              takenAnimals={roomState?.takenAnimals ?? {}}
            />

            <button type="submit" className="btn btn-primary btn-lg" id="btn-join-team">
              Join Trivia Show
            </button>
          </form>
        </div>
      </ThemeStage>
    );
  }

  // JOINED PHONE EXPERIENCE
  const hasAnswered = Boolean(mySubmission);
  const canViewPhoneScoreboard =
    hasAnswered ||
    roomState?.phase === 'reveal' ||
    roomState?.phase === 'scoreboard' ||
    roomState?.phase === 'finished';

  return (
    <ThemeStage theme={theme}>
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
          {canViewPhoneScoreboard && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowPhoneBoard((v) => !v)}
            >
              <Trophy size={15} /> {showPhoneBoard ? 'Hide Board' : 'Scoreboard'}
            </button>
          )}
        </header>

        {/* Phone Scoreboard Overlay (accessible after answering any question!) */}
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
                  {t.streak >= 2 && (
                    <span style={{ fontSize: '0.78rem', color: '#c85a17', fontWeight: 700 }}>
                      <Flame size={12} style={{ verticalAlign: 'middle' }} />
                      {t.streak}
                    </span>
                  )}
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

        {/* Post-Answer Lock-In Confirmation */}
        {(roomState?.phase === 'question' || roomState?.phase === 'all_in') && hasAnswered && (
          <section className="card" style={{ textAlign: 'center' }}>
            <div style={{ display: 'inline-flex', padding: 10, borderRadius: '50%', background: '#dcfce7', color: '#15803d', marginBottom: 8 }}>
              <Check size={28} />
            </div>
            <h2 style={{ margin: '0 0 4px' }}>
              {roomState.phase === 'all_in' ? 'All Answers In!' : 'Answer Sent!'}
            </h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontWeight: 600 }}>
              Speed: <strong>{(mySubmission!.elapsedMs / 1000).toFixed(1)}s</strong> • Tap
              “Scoreboard” above or change your avatar’s face below!
            </p>
          </section>
        )}

        {/* Reveal on Phone */}
        {roomState?.phase === 'reveal' && q && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontWeight: 800, fontSize: '1.15rem', color: '#15803d' }}>
              Answer: {q.correctAnswer}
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
                  ? `+${mySubmission.pointsAwarded} points! (Speed +${mySubmission.speedBonus ?? 0}${
                      mySubmission.streakBonus ? `, Streak +${mySubmission.streakBonus}` : ''
                    })`
                  : 'Not this round — get the next one!'}
              </div>
            )}
            {q.answerExplanation && (
              <div className="explanation-box" style={{ fontSize: '0.92rem' }}>
                {q.answerExplanation}
              </div>
            )}
          </section>
        )}

        {/* Live Avatar Expression Switcher (fun anytime after joining!) */}
        <section className="card-dark" style={{ padding: 14 }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: 8, opacity: 0.9 }}>
            Change Your Avatar’s Face Live on the TV:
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
      </div>
    </ThemeStage>
  );
};
