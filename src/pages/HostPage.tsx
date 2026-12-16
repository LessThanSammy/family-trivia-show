import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Bot,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileEdit,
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
  VolumeX,
} from 'lucide-react';
import { createGameSocket } from '../lib/socket.js';
import { tvSounds, unlockAudio } from '../lib/sound.js';
import { ThemeStage } from '../components/ThemeStage.js';
import { AnimalAvatar } from '../components/AnimalAvatar.js';
import { ThemeStudio } from '../components/ThemeStudio.js';
import { QuestionEditorModal } from '../components/QuestionEditorModal.js';
import { DeckImporter } from '../components/DeckImporter.js';
import { DEFAULT_THEME_ID, STARTER_THEMES } from '../../shared/themes.js';
import { SOUNDBOARD_ITEMS, type HostRoomState, type SoundEffectId } from '../../shared/types.js';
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

  // Host Chat, Theme Studio Modal, Question Editor Modal, Deck Importer, Audio & PIN Gate
  const [chatText, setChatText] = useState('');
  const [studioOpen, setStudioOpen] = useState(false);
  const [questionEditorOpen, setQuestionEditorOpen] = useState(false);
  const [importerOpen, setImporterOpen] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const soundMutedRef = useRef(soundMuted);
  soundMutedRef.current = soundMuted;
  const [hostUnlocked, setHostUnlocked] = useState(() => {
    if (typeof window === 'undefined') return true;
    // Automatically unlock inside /sim iframe or when unlocked earlier in this browser session
    return window.self !== window.top || sessionStorage.getItem('host_pin_ok') === '1';
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [wagerDrafts, setWagerDrafts] = useState<Record<string, string>>({});
  const [pendingGameAction, setPendingGameAction] = useState<'reset' | 'end' | null>(null);
  const [pendingRemoveTeam, setPendingRemoveTeam] = useState<{ id: string; name: string } | null>(
    null
  );
  const [networkInfo, setNetworkInfo] = useState<{
    lanIp: string | null;
    isCrostini: boolean;
    lanIpOverride: string | null;
    port: number;
  } | null>(null);
  const [lanIpDraft, setLanIpDraft] = useState('');
  const [lanIpStatus, setLanIpStatus] = useState('');

  useEffect(() => {
    fetch('/api/network-info')
      .then((r) => r.json())
      .then((d) => {
        setNetworkInfo(d);
        setLanIpDraft(d.lanIpOverride ?? d.lanIp ?? '');
      })
      .catch(() => {});
  }, []);

  const handleSaveLanIp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLanIpStatus('');
    try {
      const resp = await fetch('/api/network-info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lanIp: lanIpDraft.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setLanIpStatus(data.error ?? 'Could not save IP.');
        return;
      }
      setNetworkInfo(data);
      setLanIpDraft(data.lanIpOverride ?? data.lanIp ?? '');
      setLanIpStatus(data.lanIp ? `✅ TV QR updated to ${data.lanIp}:${data.port}` : 'Cleared.');
    } catch {
      setLanIpStatus('Could not reach server.');
    }
  };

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
    socket.on('answer_submitted', () => {
      if (!soundMutedRef.current) tvSounds.lockIn();
    });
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
    socket.on('mascot_reacted', () => {
      if (!soundMutedRef.current) tvSounds.lockIn();
    });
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
  const nextQ = state.allQuestions[state.currentQuestionIndex + 1];
  const hasGroupedRounds = state.allQuestions.some(
    (item, i) => i > 0 && item.round === state.allQuestions[i - 1].round
  );
  const isScoreboardNext = Boolean(
    hq &&
      !isLastQ &&
      (hasGroupedRounds
        ? nextQ && nextQ.round !== hq.round
        : state.settings.scoreboardEveryNRounds > 0 &&
          hq.round % state.settings.scoreboardEveryNRounds === 0)
  );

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
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSoundMuted((m) => {
                  const next = !m;
                  if (!next) void unlockAudio();
                  return next;
                });
              }}
              title={soundMuted ? 'Unmute Host Audio' : 'Mute Host Audio (avoid echo with TV)'}
            >
              {soundMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              {soundMuted ? 'Audio Muted' : 'Audio On'}
            </button>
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
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setPendingGameAction('reset')}
              title="Reset all scores to 0 and restart at Question 1 (keeps teams)"
            >
              🔄 Reset Game
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ borderColor: 'rgba(248,113,113,0.45)', color: '#fecaca' }}
              onClick={() => setPendingGameAction('end')}
              title="End show, remove all teams, and require everyone to rejoin"
            >
              🛑 End Game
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

        {/* Confirm Bar for Reset Game / End Game */}
        {pendingGameAction && (
          <div className="confirm-bar">
            <div>
              {pendingGameAction === 'end' ? (
                <>
                  <strong>End Game &amp; Remove All Teams?</strong> Everyone will be kicked back to
                  the Join screen and must rejoin (Room Code <strong>{state.roomCode}</strong> stays
                  the same).
                </>
              ) : (
                <>
                  <strong>Reset Game to Question 1?</strong> All team scores and streaks will reset
                  to <strong>0</strong>, keeping everyone connected.
                </>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  emit(pendingGameAction === 'end' ? 'end_game' : 'reset_game');
                  setPendingGameAction(null);
                }}
              >
                {pendingGameAction === 'end' ? 'Yes, End Game' : 'Yes, Reset Game'}
              </button>
              <button
                type="button"
                className="btn btn-light btn-sm"
                onClick={() => setPendingGameAction(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Live TV Accessibility & Photo Intro Controls */}
        <section
          className="card-dark"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            padding: '10px 16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, opacity: 0.9 }}>
              🔠 TV Text Size:
            </span>
            {[
              { label: 'Normal', val: 1 },
              { label: 'Large', val: 1.18 },
              { label: 'XL', val: 1.35 },
            ].map((opt) => {
              const active = Math.abs((state.settings.tvTextScale ?? 1) - opt.val) < 0.05;
              return (
                <button
                  key={opt.label}
                  type="button"
                  className={`btn btn-sm ${active ? 'btn-secondary' : 'btn-ghost'}`}
                  onClick={() =>
                    emit('update_settings', { settings: { tvTextScale: opt.val } })
                  }
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, opacity: 0.9 }}>
              🖼️ Photo Intro:
            </span>
            {[0, 2, 3, 4, 5].map((sec) => {
              const active = (state.settings.photoIntroSec ?? 2) === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  className={`btn btn-sm ${active ? 'btn-secondary' : 'btn-ghost'}`}
                  onClick={() =>
                    emit('update_settings', { settings: { photoIntroSec: sec } })
                  }
                >
                  {sec === 0 ? 'Off' : `${sec}s`}
                </button>
              );
            })}
          </div>
        </section>

        {/* Lobby Setup Controls */}
        {state.phase === 'lobby' && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ margin: 0 }}>Show Setup</h2>
              <span className="badge" style={{ background: '#ede6da', color: '#1c2420' }}>
                Deck: {state.activeDeckName} ({state.totalQuestions} Qs)
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {state.savedThemes.map((t) => (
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
                  {t.isCustom ? '⭐' : t.logoEmoji} {t.name}
                </button>
              ))}
            </div>

            <div>
              <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: 6 }}>
                Theme Team Colors (Unique per team):
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                {state.theme.teamColors.map((hex) => (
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
                  onClick={() => setStudioOpen(true)}
                >
                  Edit in Theme Studio
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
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

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={Boolean(state.settings.largeCrowdMode)}
                  onChange={(e) =>
                    emit('update_settings', {
                      settings: { largeCrowdMode: e.target.checked },
                    })
                  }
                />
                <span>
                  🏟️ Large Crowd / Town Hall Mode{' '}
                  <span style={{ fontWeight: 400, color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                    (10+ players can share animals &amp; colors; TV shows Top 8/12 cleanly)
                  </span>
                </span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={state.settings.chatEnabled}
                  onChange={(e) =>
                    emit('update_settings', {
                      settings: { chatEnabled: e.target.checked },
                    })
                  }
                />
                💬 Enable Post-Answer Team Chat
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setStudioOpen(true)}
                >
                  🎨 Theme Studio
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setQuestionEditorOpen(true)}
                >
                  <FileEdit size={16} /> Edit Questions ({state.totalQuestions})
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

            {networkInfo && (networkInfo.isCrostini || networkInfo.lanIpOverride) && (
              <form
                onSubmit={handleSaveLanIp}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: networkInfo.lanIp ? '#eef7f1' : '#fff7ed',
                  border: `1px solid ${networkInfo.lanIp ? '#bbf7d0' : '#fed7aa'}`,
                  fontSize: '0.84rem',
                }}
              >
                <span style={{ fontWeight: 700, color: '#1c2420' }}>
                  📶 Chromebook Wi-Fi IP (for Phone QR):
                </span>
                <input
                  type="text"
                  className="input"
                  value={lanIpDraft}
                  onChange={(e) => setLanIpDraft(e.target.value)}
                  placeholder="e.g. 192.168.1.42"
                  style={{ width: 160, padding: '6px 10px', fontSize: '0.86rem' }}
                />
                <button type="submit" className="btn btn-sm btn-secondary">
                  Save IP
                </button>
                <span style={{ color: '#475569', fontSize: '0.8rem' }}>
                  {lanIpStatus ||
                    (networkInfo.lanIp
                      ? `Phones scan ${networkInfo.lanIp}:${networkInfo.port} (forward port ${networkInfo.port} in ChromeOS Linux settings)`
                      : `Find IP in ChromeOS Wi-Fi settings & forward port ${networkInfo.port} in Linux settings`)}
                </span>
              </form>
            )}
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
          onSelectTheme={(themeId) =>
            emit('update_settings', { settings: { themeId, customThemeColors: undefined } })
          }
        />

        <QuestionEditorModal
          open={questionEditorOpen}
          onClose={() => setQuestionEditorOpen(false)}
          roomCode={state.roomCode}
          activeDeckName={state.activeDeckName}
          activeTheme={state.theme}
          questions={state.allQuestions}
        />

        {/* WAGER PHASE HOST CONTROLS */}
        {state.phase === 'wager' && (
          <section
            className="card"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              border: '3px solid var(--accent-secondary)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <span className="badge badge-gold">💰 FINAL WAGER — HOST REVIEW</span>
                <h2 style={{ margin: '6px 0 2px' }}>Review &amp; Confirm Team Wagers</h2>
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                  Teams locked in: <strong>{state.wagersLocked.length} / {state.teams.length}</strong>.
                  The question will stay hidden until you click <strong>Show Final Question</strong>.
                </p>
              </div>
              {state.teams.length > 0 && state.wagersLocked.length >= state.teams.length && (
                <span className="badge badge-green" style={{ fontSize: '0.9rem', padding: '8px 14px' }}>
                  ✅ All Wagers In — Ready to Start!
                </span>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {state.teams.map((t) => {
                const lockedVal = state.wagers[t.id];
                const isLocked = lockedVal !== undefined;
                const maxStd = Math.max(500, t.score);
                const draftVal =
                  wagerDrafts[t.id] !== undefined
                    ? wagerDrafts[t.id]
                    : isLocked
                    ? String(lockedVal)
                    : '';

                return (
                  <div
                    key={t.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                      padding: '10px 14px',
                      borderRadius: 12,
                      background: isLocked ? '#f0fdf4' : '#f7f1e7',
                      border: `1px solid ${isLocked ? '#bbf7d0' : '#e2d9cb'}`,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 180 }}>
                      <AnimalAvatar avatar={t.avatar} size={38} />
                      <div>
                        <div style={{ fontWeight: 800 }}>{t.name}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          Score: {t.score.toLocaleString()} • Standard max: {maxStd.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span
                        className={`badge ${isLocked ? 'badge-green' : ''}`}
                        style={!isLocked ? { background: '#e7dfd2', color: '#56645c' } : undefined}
                      >
                        {isLocked ? `${lockedVal.toLocaleString()} pts ✅` : '⏳ Betting...'}
                      </span>

                      <input
                        type="number"
                        min={0}
                        step={50}
                        className="input"
                        style={{ width: 112, padding: '6px 10px', fontSize: '0.9rem' }}
                        placeholder="Wager pts"
                        value={draftVal}
                        onChange={(e) =>
                          setWagerDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={draftVal.trim() === '' || Number.isNaN(Number(draftVal))}
                        onClick={() => {
                          const amt = Math.max(0, Math.round(Number(draftVal)));
                          emit('host_set_wager', { teamId: t.id, amount: amt });
                          setWagerDrafts((prev) => ({ ...prev, [t.id]: String(amt) }));
                        }}
                      >
                        Set Wager
                      </button>
                      {isLocked && (
                        <button
                          type="button"
                          className="btn btn-light btn-sm"
                          title="Unlock so this team can re-submit on their phone"
                          onClick={() => {
                            emit('host_clear_wager', { teamId: t.id });
                            setWagerDrafts((prev) => {
                              const next = { ...prev };
                              delete next[t.id];
                              return next;
                            });
                          }}
                        >
                          Unlock
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Tip: You can edit any team’s wager directly or click <strong>Unlock</strong> to let them re-bet on their phone.
              </span>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => {
                  setWagerDrafts({});
                  emit('begin_wager_question');
                }}
              >
                <Play size={18} /> Show Final Question &amp; Start Timer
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

        {/* FINISHED — HOST ANOTHER GAME (KEEP ALL TEAMS LOGGED IN) */}
        {state.phase === 'finished' && (
          <section
            className="card"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              border: '3px solid var(--accent-secondary)',
            }}
          >
            <h2 style={{ margin: 0 }}>🏆 Final Podium Is Live! Ready for Another Game?</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              Return to Show Setup to pick a new Question Deck, switch Themes, or edit questions —{' '}
              <strong>all {state.teams.length} teams stay logged in with their avatars</strong> (no need to re-scan the QR code!).
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => emit('return_to_lobby', { resetScores: true })}
              >
                🔄 Host New Game (Reset Scores to 0)
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => emit('return_to_lobby', { resetScores: false })}
              >
                🏆 Host Next Round (Keep Cumulative Scores)
              </button>
            </div>
          </section>
        )}

        {/* PRIOR QUESTION REVIEW BAR (Anytime after Q1 is revealed) */}
        {state.maxRevealedIndex >= 0 && (
          <section
            className="card"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              background: state.reviewingPrior ? '#fef3c7' : undefined,
              border: state.reviewingPrior ? '2px solid #f59e0b' : undefined,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '0.88rem' }}>
                {state.reviewingPrior
                  ? `🔎 Reviewing Q${state.currentQuestionIndex + 1} (TV & Phones Synced)`
                  : '⏮️ Review Prior Question:'}
              </strong>
              <button
                type="button"
                className="btn btn-light btn-sm"
                disabled={state.reviewingPrior && state.currentQuestionIndex <= 0}
                onClick={() => {
                  const target = state.reviewingPrior
                    ? Math.max(0, state.currentQuestionIndex - 1)
                    : Math.max(
                        0,
                        Math.min(state.maxRevealedIndex, state.currentQuestionIndex - 1)
                      );
                  emit('review_question', { questionIndex: target });
                }}
              >
                ◀ Prev Q
              </button>
              <select
                className="input"
                style={{ width: 'auto', minWidth: 200, padding: '6px 10px', fontSize: '0.84rem' }}
                value={state.reviewingPrior ? state.currentQuestionIndex : ''}
                onChange={(e) => {
                  if (e.target.value === '') return;
                  emit('review_question', { questionIndex: Number(e.target.value) });
                }}
              >
                {!state.reviewingPrior && <option value="">Jump to a revealed question...</option>}
                {state.allQuestions.slice(0, state.maxRevealedIndex + 1).map((pq, idx) => (
                  <option key={pq.id} value={idx}>
                    Q{idx + 1} (Round {pq.round}) — {pq.question.slice(0, 40)}
                  </option>
                ))}
              </select>
              {state.reviewingPrior && (
                <button
                  type="button"
                  className="btn btn-light btn-sm"
                  disabled={state.currentQuestionIndex >= state.maxRevealedIndex}
                  onClick={() =>
                    emit('review_question', {
                      questionIndex: Math.min(state.maxRevealedIndex, state.currentQuestionIndex + 1),
                    })
                  }
                >
                  Next Q ▶
                </button>
              )}
            </div>

            {state.reviewingPrior && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => emit('exit_review')}
              >
                <Play size={14} /> Resume Live Show
              </button>
            )}
          </section>
        )}

        {/* Active Question Host Controls */}
        {(state.phase === 'intro' ||
          state.phase === 'question' ||
          state.phase === 'all_in' ||
          state.phase === 'reveal' ||
          state.phase === 'scoreboard') &&
          hq && (
            <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span className="badge" style={{ background: '#ede6da', color: 'var(--text-primary)' }}>
                  Round {hq.round} • Q{state.currentQuestionIndex + 1}/{state.totalQuestions} •{' '}
                  {state.reviewingPrior
                    ? 'REVIEWING'
                    : state.phase === 'intro'
                    ? 'PHOTO INTRO'
                    : state.phase.toUpperCase()}
                </span>
                {state.phase === 'intro' && (
                  <span style={{ fontWeight: 800, color: '#b45309' }}>
                    🖼️ Showing background photo on TV ({state.settings.photoIntroSec ?? 2}s)...
                  </span>
                )}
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

                {state.phase === 'reveal' && state.reviewingPrior && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => emit('exit_review')}
                  >
                    <Play size={16} /> Resume Live Show
                  </button>
                )}

                {state.phase === 'reveal' && !state.reviewingPrior && (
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

        {/* SOUNDBOARD */}
        <section className="card-dark">
          <div style={{ fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Volume2 size={17} /> Host Soundboard (Plays on TV, Host &amp; Unmuted Phones)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {SOUNDBOARD_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  void unlockAudio();
                  emit('trigger_sound', { soundId: item.id });
                }}
              >
                {item.emoji} {item.label}
              </button>
            ))}
          </div>
        </section>

        {/* MANAGE TEAMS (REMOVE ANY TEAM ANYTIME) */}
        {state.teams.length > 0 && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h3 style={{ margin: 0 }}>Manage Teams ({state.teams.length})</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {state.teams.map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '8px 12px',
                    borderRadius: 12,
                    background: '#f7f1e7',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <AnimalAvatar avatar={t.avatar} size={36} />
                    <div>
                      <div style={{ fontWeight: 800 }}>
                        {t.name}{' '}
                        {!t.connected && !t.isBot && (
                          <span style={{ fontSize: '0.76rem', color: '#b91c1c', fontWeight: 700 }}>
                            (Disconnected)
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {t.score.toLocaleString()} pts
                        {t.streak >= 2 ? ` • 🔥 ${t.streak}x streak` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    style={{ color: '#b91c1c' }}
                    onClick={() => setPendingRemoveTeam({ id: t.id, name: t.name })}
                  >
                    <Trash2 size={14} /> Remove
                  </button>
                </div>
              ))}
            </div>

            {pendingRemoveTeam && (
              <div className="confirm-bar">
                <div>
                  <strong>Remove {pendingRemoveTeam.name}?</strong> They will be removed from the
                  game and their mascot/color will be freed up.
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      emit('remove_team', { teamId: pendingRemoveTeam.id });
                      setPendingRemoveTeam(null);
                    }}
                  >
                    Yes, Remove
                  </button>
                  <button
                    type="button"
                    className="btn btn-light btn-sm"
                    onClick={() => setPendingRemoveTeam(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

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
