import {
  getAnimalsForTheme,
  type AnswerSubmission,
  type AvatarConfig,
  type ChatMessage,
  type ExpressionType,
  type GamePhase,
  type HostRoomState,
  type PublicQuestion,
  type PublicRoomState,
  type Question,
  type RoomSettings,
  type SoundEffectId,
  type Team,
  type ThemeConfig,
} from '../shared/types.js';
import { buildAvailableColors, DEFAULT_THEME_ID } from '../shared/themes.js';
import { SAMPLE_CHRISTMAS_DECK } from './sampleDeck.js';
import { ThemeStore } from './themeStore.js';

export interface InternalRoom {
  roomCode: string;
  hostSocketId: string | null;
  phase: GamePhase;
  settings: RoomSettings;
  activeDeckName: string;
  questions: Question[];
  currentQuestionIndex: number;
  maxRevealedIndex: number;
  reviewingPrior: boolean;
  reviewReturnState: {
    questionIndex: number;
    phase: GamePhase;
    submissions: Map<string, AnswerSubmission>;
    timerRemainingMs: number;
    timerTotalMs: number;
    timerPaused: boolean;
  } | null;
  submissionHistory: Map<number, Map<string, AnswerSubmission>>;
  teams: Map<string, Team>;
  socketToTeamId: Map<string, string>;
  submissions: Map<string, AnswerSubmission>;
  wagers: Map<string, number>;
  chatMessages: ChatMessage[];
  questionStartedAt: number | null;
  timerRemainingMs: number;
  timerTotalMs: number;
  timerPaused: boolean;
  lastRevealDelta: Record<string, number>;
  autoRevealTimeout: NodeJS.Timeout | null;
  introTimeout: NodeJS.Timeout | null;
}

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export class GameEngine {
  private rooms = new Map<string, InternalRoom>();
  public themeStore = new ThemeStore();
  private onBroadcast: (roomCode: string) => void;
  private onRoomEvent: (roomCode: string, event: string, payload?: unknown) => void;
  private tickInterval: NodeJS.Timeout;

  constructor(
    onBroadcast: (roomCode: string) => void,
    onRoomEvent: (roomCode: string, event: string, payload?: unknown) => void
  ) {
    this.onBroadcast = onBroadcast;
    this.onRoomEvent = onRoomEvent;
    this.tickInterval = setInterval(() => this.tickTimers(), 250);
  }

  destroy() {
    clearInterval(this.tickInterval);
    for (const room of this.rooms.values()) {
      if (room.autoRevealTimeout) clearTimeout(room.autoRevealTimeout);
      if (room.introTimeout) clearTimeout(room.introTimeout);
    }
  }

  private generateCode(): string {
    let code = '';
    do {
      code = Array.from({ length: 4 }, () =>
        ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)]
      ).join('');
    } while (this.rooms.has(code));
    return code;
  }

  createRoom(hostSocketId: string, themeId = DEFAULT_THEME_ID): InternalRoom {
    const roomCode = this.generateCode();
    const resolvedTheme = this.themeStore.getTheme(themeId);
    const room: InternalRoom = {
      roomCode,
      hostSocketId,
      phase: 'lobby',
      settings: {
        themeId: resolvedTheme.id,
        scoreboardEveryNRounds: 3,
        autoRevealWhenAllIn: true,
        enableSpeedBonus: true,
        enableStreaks: true,
        chatEnabled: true,
        tvTextScale: 1,
        photoIntroSec: 2,
        largeCrowdMode: false,
      },
      activeDeckName: 'Sample Christmas Deck',
      questions: SAMPLE_CHRISTMAS_DECK.map((q) => ({ ...q })),
      currentQuestionIndex: -1,
      maxRevealedIndex: -1,
      reviewingPrior: false,
      reviewReturnState: null,
      submissionHistory: new Map(),
      teams: new Map(),
      socketToTeamId: new Map(),
      submissions: new Map(),
      wagers: new Map(),
      chatMessages: [],
      questionStartedAt: null,
      timerRemainingMs: 0,
      timerTotalMs: 0,
      timerPaused: false,
      lastRevealDelta: {},
      autoRevealTimeout: null,
      introTimeout: null,
    };
    this.rooms.set(roomCode, room);
    return room;
  }

  getRoom(roomCode: string): InternalRoom | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  attachHost(roomCode: string, socketId: string): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;
    room.hostSocketId = socketId;
    return room;
  }

  updateSettings(roomCode: string, partial: Partial<RoomSettings>): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;
    room.settings = { ...room.settings, ...partial };
    return room;
  }

  saveAndApplyTheme(roomCode: string, theme: ThemeConfig): ThemeConfig | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;
    const saved = this.themeStore.saveTheme(theme);
    room.settings.themeId = saved.id;
    room.settings.customThemeColors = undefined;
    return saved;
  }

  deleteTheme(roomCode: string, themeId: string): boolean {
    const room = this.getRoom(roomCode);
    if (!room) return false;
    const ok = this.themeStore.deleteTheme(themeId);
    if (ok && room.settings.themeId === themeId) {
      room.settings.themeId = DEFAULT_THEME_ID;
      room.settings.customThemeColors = undefined;
    }
    return ok;
  }

  resetTheme(roomCode: string, themeId: string): boolean {
    const room = this.getRoom(roomCode);
    if (!room) return false;
    const reset = this.themeStore.resetPresetTheme(themeId);
    if (!reset) return false;
    room.settings.themeId = reset.id;
    room.settings.customThemeColors = undefined;
    return true;
  }

  setQuestionBackground(roomCode: string, questionId: string, background: string): boolean {
    const room = this.getRoom(roomCode);
    if (!room) return false;
    const q = room.questions.find((x) => x.id === questionId);
    if (!q) return false;
    q.questionBackground = background.trim() || undefined;
    return true;
  }

  updateQuestions(roomCode: string, questions: Question[]): Question[] | undefined {
    const room = this.getRoom(roomCode);
    if (!room || !Array.isArray(questions) || questions.length === 0) return undefined;
    room.questions = questions.map((q, idx) => ({
      id: (q.id && String(q.id).trim()) || `q${idx + 1}`,
      round: Number.isFinite(Number(q.round)) && Number(q.round) > 0 ? Math.round(Number(q.round)) : idx + 1,
      type: q.type || 'multiple_choice',
      question: String(q.question ?? '').trim() || 'Untitled Question',
      media: q.media ? String(q.media).trim() || undefined : undefined,
      options:
        q.type === 'true_false'
          ? ['True', 'False']
          : q.type === 'short_answer'
          ? undefined
          : Array.isArray(q.options)
          ? q.options.map((o) => String(o ?? '').trim()).filter(Boolean)
          : undefined,
      correctAnswer: String(q.correctAnswer ?? '').trim(),
      answerExplanation: String(q.answerExplanation ?? '').trim(),
      timerSec:
        Number.isFinite(Number(q.timerSec)) && Number(q.timerSec) >= 5
          ? Math.round(Number(q.timerSec))
          : 25,
      doublePoints: Boolean(q.doublePoints),
      finalWager: Boolean(q.finalWager),
      questionBackground: q.questionBackground
        ? String(q.questionBackground).trim() || undefined
        : undefined,
      hostNote: q.hostNote ? String(q.hostNote).trim() || undefined : undefined,
      familyInsider: Boolean(q.familyInsider),
    }));
    if (room.currentQuestionIndex >= room.questions.length) {
      room.currentQuestionIndex = room.questions.length - 1;
    }
    return room.questions;
  }

  loadDeck(
    roomCode: string,
    questions: Question[],
    settings?: Partial<RoomSettings>,
    deckName?: string
  ): boolean {
    const room = this.getRoom(roomCode);
    if (!room || questions.length === 0) return false;
    room.questions = questions.map((q) => ({
      ...q,
      options: q.options ? [...q.options] : undefined,
    }));
    if (deckName && deckName.trim()) {
      room.activeDeckName = deckName.trim();
    }
    room.currentQuestionIndex = -1;
    room.maxRevealedIndex = -1;
    room.reviewingPrior = false;
    room.reviewReturnState = null;
    room.submissionHistory.clear();
    room.phase = 'lobby';
    room.submissions.clear();
    room.wagers.clear();
    if (settings) {
      room.settings = { ...room.settings, ...settings };
    }
    return true;
  }

  applyFactCheckFix(
    roomCode: string,
    questionId: string,
    suggestedAnswer?: string,
    suggestedExplanation?: string
  ): boolean {
    const room = this.getRoom(roomCode);
    if (!room) return false;
    const q = room.questions.find((x) => x.id === questionId);
    if (!q) return false;
    if (suggestedAnswer) q.correctAnswer = suggestedAnswer;
    if (suggestedExplanation) q.answerExplanation = suggestedExplanation;
    return true;
  }

  getTakenAnimals(room: InternalRoom): Record<string, string> {
    if (room.settings.largeCrowdMode) return {};
    const taken: Record<string, string> = {};
    for (const team of room.teams.values()) {
      taken[team.avatar.animal] = team.name;
    }
    return taken;
  }

  getTakenColors(room: InternalRoom): Record<string, string> {
    if (room.settings.largeCrowdMode) return {};
    const taken: Record<string, string> = {};
    for (const team of room.teams.values()) {
      taken[team.avatar.accentColor.toLowerCase()] = team.name;
    }
    return taken;
  }

  getAvailableColors(room: InternalRoom): string[] {
    const theme = this.themeStore.getTheme(room.settings.themeId);
    const base =
      room.settings.customThemeColors && room.settings.customThemeColors.length > 0
        ? room.settings.customThemeColors
        : theme.teamColors;
    return buildAvailableColors(base, this.getTakenColors(room));
  }

  joinTeam(
    roomCode: string,
    socketId: string,
    teamName: string,
    avatar: AvatarConfig,
    existingTeamId?: string
  ): { team?: Team; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { error: 'Room not found. Double-check the 4-letter code!' };

    const cleanName = teamName.trim().slice(0, 24);
    if (!cleanName) return { error: 'Please enter a team name.' };

    if (existingTeamId && room.teams.has(existingTeamId)) {
      const existing = room.teams.get(existingTeamId)!;
      existing.connected = true;
      room.socketToTeamId.set(socketId, existing.id);
      return { team: existing };
    }

    if (room.settings.roomLocked) {
      return { error: 'This room is locked by the Host — no new teams can join.' };
    }

    if (!room.settings.largeCrowdMode) {
      for (const other of room.teams.values()) {
        if (other.avatar.animal === avatar.animal) {
          return {
            error: `That animal is already claimed by "${other.name}"! Pick another animal.`,
          };
        }
        if (other.avatar.accentColor.toLowerCase() === avatar.accentColor.toLowerCase()) {
          return {
            error: `That color is already claimed by "${other.name}"! Pick another color.`,
          };
        }
      }
    }

    const id = `team_${Math.random().toString(36).slice(2, 9)}`;
    const team: Team = {
      id,
      name: cleanName,
      avatar,
      score: 0,
      streak: 0,
      connected: true,
    };
    room.teams.set(id, team);
    room.socketToTeamId.set(socketId, id);
    return { team };
  }

  rejoinTeam(
    roomCode: string,
    socketId: string,
    teamId: string
  ): { team?: Team; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { error: 'Room not found.' };
    const team = room.teams.get(teamId);
    if (!team) return { error: 'That team is no longer in this room.' };

    // Rebind socket to this team
    for (const [sock, tid] of room.socketToTeamId.entries()) {
      if (tid === teamId) room.socketToTeamId.delete(sock);
    }
    room.socketToTeamId.set(socketId, teamId);
    team.connected = true;
    return { team };
  }

  removeTeam(roomCode: string, teamId: string): boolean {
    const room = this.getRoom(roomCode);
    if (!room || !room.teams.has(teamId)) return false;

    room.teams.delete(teamId);
    room.submissions.delete(teamId);
    room.wagers.delete(teamId);
    for (const [sock, tid] of room.socketToTeamId.entries()) {
      if (tid === teamId) room.socketToTeamId.delete(sock);
    }

    this.onRoomEvent(room.roomCode, 'team_removed', { teamId });

    // If a live question is active and all remaining connected teams have answered, freeze timer
    if (room.phase === 'question') {
      const activeTeams = Array.from(room.teams.values()).filter((t) => t.connected || t.isBot);
      if (activeTeams.length > 0 && activeTeams.every((t) => room.submissions.has(t.id))) {
        room.phase = 'all_in';
        room.timerPaused = true;
        this.onRoomEvent(room.roomCode, 'all_answers_in', { count: room.submissions.size });
        if (room.settings.autoRevealWhenAllIn) {
          room.autoRevealTimeout = setTimeout(() => {
            if (room.phase === 'all_in') {
              this.revealAnswer(room.roomCode);
              this.onBroadcast(room.roomCode);
            }
          }, 1600);
        }
      }
    }

    return true;
  }

  spawnBotTeam(roomCode: string): { team?: Team; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { error: 'Room not found.' };

    const allAnimals = getAnimalsForTheme(room.settings.themeId);
    const taken = new Set(Array.from(room.teams.values()).map((t) => t.avatar.animal));
    const available = room.settings.largeCrowdMode
      ? allAnimals
      : allAnimals.filter((a) => !taken.has(a.id));
    if (available.length === 0) return { error: 'All animals are already taken!' };

    const takenColors = this.getTakenColors(room);
    const availableColors = this.getAvailableColors(room);
    const freeColor = room.settings.largeCrowdMode
      ? availableColors[room.teams.size % Math.max(1, availableColors.length)] ?? '#d97706'
      : availableColors.find((c) => !takenColors[c.toLowerCase()]) ?? availableColors[0] ?? '#d97706';

    const botNames = [
      'Snowball Squad',
      'Jingle Ninjas',
      'Cocoa Crew',
      'Reindeer Rockets',
      'Mistletoe Mavens',
      'Tinsel Titans',
    ];
    const animal = room.settings.largeCrowdMode
      ? available[room.teams.size % available.length].id
      : available[0].id;
    const usedNames = new Set(Array.from(room.teams.values()).map((t) => t.name));
    const name = botNames.find((n) => !usedNames.has(n)) ?? `Bot Team ${room.teams.size + 1}`;
    const accessories: AvatarConfig['accessory'][] = [
      'seasonal_hat',
      'crown',
      'glasses',
      'headphones',
      'bow',
    ];
    const clothing: AvatarConfig['clothing'][] = ['scarf', 'sweater', 'hoodie', 'bowtie', 'cape'];

    const team: Team = {
      id: `bot_${Math.random().toString(36).slice(2, 8)}`,
      name,
      avatar: {
        animal,
        accessory: accessories[room.teams.size % accessories.length],
        clothing: clothing[room.teams.size % clothing.length],
        expression: 'happy',
        accentColor: freeColor,
      },
      score: 0,
      streak: 0,
      connected: true,
      isBot: true,
    };
    room.teams.set(team.id, team);
    return { team };
  }

  updateTeamExpression(
    roomCode: string,
    teamId: string,
    expression: ExpressionType
  ): boolean {
    const room = this.getRoom(roomCode);
    if (!room) return false;
    const team = room.teams.get(teamId);
    if (!team) return false;
    team.avatar = { ...team.avatar, expression };
    team.lastReactAt = Date.now();
    this.onRoomEvent(room.roomCode, 'mascot_reacted', { teamId, expression });
    return true;
  }

  handleDisconnect(socketId: string): string | null {
    for (const room of this.rooms.values()) {
      const teamId = room.socketToTeamId.get(socketId);
      if (teamId) {
        const team = room.teams.get(teamId);
        if (team) team.connected = false;
        room.socketToTeamId.delete(socketId);
        return room.roomCode;
      }
    }
    return null;
  }

  startNextQuestion(roomCode: string): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;

    if (room.autoRevealTimeout) {
      clearTimeout(room.autoRevealTimeout);
      room.autoRevealTimeout = null;
    }
    if (room.introTimeout) {
      clearTimeout(room.introTimeout);
      room.introTimeout = null;
    }

    const nextIdx = room.currentQuestionIndex + 1;
    if (nextIdx >= room.questions.length) {
      room.phase = 'final_review';
      room.timerRemainingMs = 0;
      return room;
    }

    room.currentQuestionIndex = nextIdx;
    const q = room.questions[nextIdx];
    room.submissions.clear();
    room.wagers.clear();
    room.lastRevealDelta = {};

    if (q.finalWager) {
      room.phase = 'wager';
      room.timerRemainingMs = 0;
      room.timerTotalMs = q.timerSec * 1000;
      room.timerPaused = true;
      // Bots auto-place wagers
      for (const team of room.teams.values()) {
        if (!team.isBot) continue;
        const maxWager = Math.max(500, team.score);
        room.wagers.set(team.id, Math.round((maxWager * 0.5) / 50) * 50);
      }
      return room;
    }

    return this.launchQuestionOrIntro(room, q);
  }

  beginWagerQuestion(roomCode: string): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room || room.phase !== 'wager') return undefined;
    const q = room.questions[room.currentQuestionIndex];
    if (!q) return undefined;
    return this.launchQuestionOrIntro(room, q);
  }

  private launchQuestionOrIntro(room: InternalRoom, q: Question): InternalRoom {
    if (room.introTimeout) {
      clearTimeout(room.introTimeout);
      room.introTimeout = null;
    }
    const introSec = Math.max(0, Number(room.settings.photoIntroSec ?? 2));
    const hasCustomPhoto = Boolean(
      q.questionBackground &&
        (q.questionBackground.startsWith('http') || q.questionBackground.startsWith('data:image'))
    );

    if (hasCustomPhoto && introSec > 0) {
      const qIdx = room.currentQuestionIndex;
      room.phase = 'intro';
      room.timerTotalMs = q.timerSec * 1000;
      room.timerRemainingMs = q.timerSec * 1000;
      room.timerPaused = true;
      room.introTimeout = setTimeout(() => {
        room.introTimeout = null;
        if (room.phase === 'intro' && room.currentQuestionIndex === qIdx) {
          this.beginActiveQuestion(room, q);
          this.onBroadcast(room.roomCode);
        }
      }, introSec * 1000);
      return room;
    }

    return this.beginActiveQuestion(room, q);
  }

  submitWager(roomCode: string, teamId: string, amount: number): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room || room.phase !== 'wager') return { ok: false, error: 'Wagers are closed.' };
    const team = room.teams.get(teamId);
    if (!team) return { ok: false, error: 'Team not found.' };
    const maxWager = Math.max(500, team.score);
    const clean = Math.max(0, Math.min(maxWager, Math.round(amount)));
    room.wagers.set(teamId, clean);
    // Hold in 'wager' phase so the Host can review, adjust, or clear any wagers before starting the question
    return { ok: true };
  }

  setHostWager(roomCode: string, teamId: string, amount: number): boolean {
    const room = this.getRoom(roomCode);
    if (!room || room.phase !== 'wager') return false;
    if (!room.teams.has(teamId)) return false;
    const numeric = Number(amount);
    if (!Number.isFinite(numeric)) return false;
    const clean = Math.max(0, Math.round(numeric));
    room.wagers.set(teamId, clean);
    return true;
  }

  clearHostWager(roomCode: string, teamId: string): boolean {
    const room = this.getRoom(roomCode);
    if (!room || room.phase !== 'wager') return false;
    if (!room.teams.has(teamId)) return false;
    room.wagers.delete(teamId);
    return true;
  }

  private beginActiveQuestion(room: InternalRoom, q: Question): InternalRoom {
    room.phase = 'question';
    room.timerTotalMs = q.timerSec * 1000;
    room.timerRemainingMs = q.timerSec * 1000;
    room.timerPaused = false;
    room.questionStartedAt = Date.now();
    this.scheduleBotAnswers(room, q);
    return room;
  }

  private scheduleBotAnswers(room: InternalRoom, q: Question) {
    const qIndex = room.currentQuestionIndex;
    for (const team of room.teams.values()) {
      if (!team.isBot) continue;
      const delayMs = 2200 + Math.floor(Math.random() * 4500);
      setTimeout(() => {
        if (room.phase !== 'question' || room.currentQuestionIndex !== qIndex) return;
        let chosen = q.correctAnswer;
        const willBeRight = Math.random() < 0.72;
        if (!willBeRight && q.options && q.options.length > 1) {
          const wrongs = q.options.filter((o) => o !== q.correctAnswer);
          chosen = wrongs[Math.floor(Math.random() * wrongs.length)];
        } else if (!willBeRight && q.type === 'short_answer') {
          chosen = 'Switzerland';
        }
        this.submitAnswer(room.roomCode, team.id, chosen);
        this.onBroadcast(room.roomCode);
      }, delayMs);
    }
  }

  togglePause(roomCode: string): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room || room.phase !== 'question') return undefined;
    room.timerPaused = !room.timerPaused;
    return room;
  }

  addTime(roomCode: string, seconds = 15): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room || room.phase !== 'question') return undefined;
    room.timerRemainingMs += seconds * 1000;
    room.timerTotalMs += seconds * 1000;
    return room;
  }

  submitAnswer(
    roomCode: string,
    teamId: string,
    answer: string
  ): { ok: boolean; allIn?: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    if (room.phase !== 'question') return { ok: false, error: 'Question is not accepting answers.' };

    const team = room.teams.get(teamId);
    if (!team) return { ok: false, error: 'Team not found.' };
    if (room.submissions.has(teamId)) return { ok: false, error: 'Already answered!' };

    const elapsedMs = Math.max(100, room.timerTotalMs - room.timerRemainingMs);
    const sub: AnswerSubmission = {
      teamId,
      teamName: team.name,
      answer: answer.trim(),
      elapsedMs,
      submittedAt: Date.now(),
    };

    const q = room.questions[room.currentQuestionIndex];
    if (q && q.type !== 'short_answer') {
      const isRight =
        sub.answer.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
      sub.grade = isRight ? 'correct' : 'wrong';
    } else if (q && q.type === 'short_answer') {
      if (sub.answer.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase()) {
        sub.grade = 'correct';
      }
    }

    room.submissions.set(teamId, sub);
    this.onRoomEvent(room.roomCode, 'answer_submitted', {
      teamId,
      teamName: team.name,
      elapsedMs,
    });

    const activeTeams = Array.from(room.teams.values()).filter((t) => t.connected || t.isBot);
    if (activeTeams.length > 0 && activeTeams.every((t) => room.submissions.has(t.id))) {
      this.triggerAllAnswersIn(room);
      return { ok: true, allIn: true };
    }

    return { ok: true, allIn: false };
  }

  private triggerAllAnswersIn(room: InternalRoom) {
    if (room.phase !== 'question') return;
    room.phase = 'all_in';
    room.timerPaused = true;
    this.onRoomEvent(room.roomCode, 'all_answers_in', {
      count: room.submissions.size,
    });

    const q = room.questions[room.currentQuestionIndex];
    const hasUngraded = Array.from(room.submissions.values()).some((s) => !s.grade);
    if (room.settings.autoRevealWhenAllIn && !(q?.type === 'short_answer' && hasUngraded)) {
      if (room.autoRevealTimeout) clearTimeout(room.autoRevealTimeout);
      room.autoRevealTimeout = setTimeout(() => {
        if (room.phase === 'all_in') {
          this.revealAnswer(room.roomCode);
          this.onBroadcast(room.roomCode);
        }
      }, 1900);
    }
  }

  gradeShortAnswer(
    roomCode: string,
    teamId: string,
    grade: 'correct' | 'partial' | 'wrong'
  ): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;
    const sub = room.submissions.get(teamId);
    if (!sub) return undefined;
    sub.grade = grade;
    return room;
  }

  revealAnswer(roomCode: string): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;
    if (room.phase === 'reveal') return room;

    if (room.autoRevealTimeout) {
      clearTimeout(room.autoRevealTimeout);
      room.autoRevealTimeout = null;
    }

    const q = room.questions[room.currentQuestionIndex];
    if (!q) return room;

    room.phase = 'reveal';
    room.timerPaused = true;
    room.lastRevealDelta = {};

    const multiplier = q.doublePoints ? 2 : 1;

    for (const team of room.teams.values()) {
      const sub = room.submissions.get(team.id);

      if (q.finalWager) {
        const wager = room.wagers.get(team.id) ?? 0;
        const isRight = sub?.grade === 'correct';
        const delta = isRight ? wager : -wager;
        team.score = Math.max(0, team.score + delta);
        if (sub) {
          sub.pointsAwarded = delta;
          sub.basePoints = delta;
          sub.speedBonus = 0;
          sub.streakBonus = 0;
        }
        room.lastRevealDelta[team.id] = delta;
        continue;
      }

      if (!sub) {
        team.streak = 0;
        room.lastRevealDelta[team.id] = 0;
        continue;
      }

      const grade = sub.grade ?? 'wrong';
      if (grade === 'wrong') {
        team.streak = 0;
        sub.pointsAwarded = 0;
        sub.basePoints = 0;
        sub.speedBonus = 0;
        sub.streakBonus = 0;
        room.lastRevealDelta[team.id] = 0;
        continue;
      }

      const base = grade === 'correct' ? 1000 : 500;
      const remainingRatio = Math.max(
        0,
        Math.min(1, (room.timerTotalMs - sub.elapsedMs) / Math.max(1, room.timerTotalMs))
      );
      const speedBonus = room.settings.enableSpeedBonus
        ? Math.round((grade === 'correct' ? 200 : 100) * remainingRatio)
        : 0;

      team.streak = grade === 'correct' ? team.streak + 1 : 0;

      const streakBonus =
        room.settings.enableStreaks && team.streak >= 2
          ? Math.min(600, (team.streak - 1) * 150)
          : 0;

      const total = (base + speedBonus + streakBonus) * multiplier;
      team.score += total;
      sub.pointsAwarded = total;
      sub.basePoints = base * multiplier;
      sub.speedBonus = speedBonus * multiplier;
      sub.streakBonus = streakBonus * multiplier;
      room.lastRevealDelta[team.id] = total;
    }

    // Snapshot every team's submission, speed, grade & points for prior-question review
    const snap = new Map<string, AnswerSubmission>();
    for (const [tid, s] of room.submissions.entries()) {
      snap.set(tid, { ...s });
    }
    room.submissionHistory.set(room.currentQuestionIndex, snap);
    room.maxRevealedIndex = Math.max(room.maxRevealedIndex, room.currentQuestionIndex);

    this.onRoomEvent(room.roomCode, 'answer_revealed', { questionId: q.id });
    return room;
  }

  reviewQuestion(roomCode: string, questionIndex: number): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;
    if (questionIndex < 0 || questionIndex > room.maxRevealedIndex) return undefined;
    if (!room.questions[questionIndex]) return undefined;

    if (!room.reviewingPrior) {
      const savedSubs = new Map<string, AnswerSubmission>();
      for (const [tid, s] of room.submissions.entries()) {
        savedSubs.set(tid, { ...s });
      }
      room.reviewReturnState = {
        questionIndex: room.currentQuestionIndex,
        phase: room.phase,
        submissions: savedSubs,
        timerRemainingMs: room.timerRemainingMs,
        timerTotalMs: room.timerTotalMs,
        timerPaused: room.timerPaused,
      };
      room.reviewingPrior = true;
    }

    if (room.autoRevealTimeout) {
      clearTimeout(room.autoRevealTimeout);
      room.autoRevealTimeout = null;
    }

    room.currentQuestionIndex = questionIndex;
    room.phase = 'reveal';
    room.timerPaused = true;

    const hist = room.submissionHistory.get(questionIndex);
    room.submissions = new Map();
    if (hist) {
      for (const [tid, s] of hist.entries()) {
        room.submissions.set(tid, { ...s });
      }
    }
    return room;
  }

  exitReview(roomCode: string): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room || !room.reviewingPrior || !room.reviewReturnState) return room;

    const ret = room.reviewReturnState;
    room.currentQuestionIndex = ret.questionIndex;
    room.phase = ret.phase;
    room.submissions = ret.submissions;
    room.timerRemainingMs = ret.timerRemainingMs;
    room.timerTotalMs = ret.timerTotalMs;
    room.timerPaused = ret.timerPaused;
    room.reviewingPrior = false;
    room.reviewReturnState = null;
    return room;
  }

  advanceFromReveal(roomCode: string): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;

    const q = room.questions[room.currentQuestionIndex];
    const nextQ = room.questions[room.currentQuestionIndex + 1];
    const isLastQuestion = room.currentQuestionIndex >= room.questions.length - 1;
    const hasGroupedRounds = room.questions.some(
      (item, i) => i > 0 && item.round === room.questions[i - 1].round
    );
    const isScoreboardRound = Boolean(
      q &&
        !isLastQuestion &&
        (hasGroupedRounds
          ? nextQ && nextQ.round !== q.round
          : room.settings.scoreboardEveryNRounds > 0 &&
            q.round % room.settings.scoreboardEveryNRounds === 0)
    );

    if (room.phase === 'reveal' && isLastQuestion) {
      room.phase = 'final_review';
      this.onRoomEvent(room.roomCode, 'sound_effect', { soundId: 'drumroll' as SoundEffectId });
      return room;
    }

    if (room.phase === 'reveal' && isScoreboardRound) {
      room.phase = 'scoreboard';
      this.onRoomEvent(room.roomCode, 'scoreboard_shown', { finished: false });
      return room;
    }

    return this.startNextQuestion(roomCode);
  }

  publishFinalPodium(roomCode: string): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;
    room.phase = 'finished';
    this.onRoomEvent(room.roomCode, 'scoreboard_shown', { finished: true });
    this.onRoomEvent(room.roomCode, 'sound_effect', { soundId: 'fanfare' as SoundEffectId });
    this.onRoomEvent(room.roomCode, 'confetti_burst', { from: 'Host' });
    return room;
  }

  returnToLobby(roomCode: string, resetScores = true): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;
    if (room.autoRevealTimeout) {
      clearTimeout(room.autoRevealTimeout);
      room.autoRevealTimeout = null;
    }
    if (room.introTimeout) {
      clearTimeout(room.introTimeout);
      room.introTimeout = null;
    }
    if (resetScores) {
      for (const team of room.teams.values()) {
        team.score = 0;
        team.streak = 0;
      }
    }
    room.phase = 'lobby';
    room.currentQuestionIndex = -1;
    room.maxRevealedIndex = -1;
    room.reviewingPrior = false;
    room.reviewReturnState = null;
    room.submissionHistory.clear();
    room.submissions.clear();
    room.wagers.clear();
    room.lastRevealDelta = {};
    room.timerRemainingMs = 0;
    room.timerTotalMs = 0;
    room.timerPaused = false;
    room.settings.roomLocked = false;
    return room;
  }

  resetGame(roomCode: string): InternalRoom | undefined {
    const room = this.returnToLobby(roomCode, true);
    if (!room) return undefined;
    if (room.questions.length > 0) {
      return this.startNextQuestion(roomCode);
    }
    return room;
  }

  endGame(roomCode: string): InternalRoom | undefined {
    const room = this.returnToLobby(roomCode, true);
    if (!room) return undefined;
    room.teams.clear();
    room.socketToTeamId.clear();
    room.chatMessages = [];
    this.onRoomEvent(room.roomCode, 'game_ended', {});
    return room;
  }

  adjustScore(roomCode: string, teamId: string, delta: number): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;
    const team = room.teams.get(teamId);
    if (!team || !Number.isFinite(delta)) return undefined;
    team.score = Math.max(0, team.score + Math.round(delta));
    return room;
  }

  sendChatMessage(
    roomCode: string,
    senderId: string,
    senderName: string,
    isHost: boolean,
    text: string
  ): { ok: boolean; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false, error: 'Room not found' };
    if (!isHost && !room.settings.chatEnabled) {
      return { ok: false, error: 'Host has paused chat.' };
    }
    if (!isHost && room.phase === 'question' && !room.submissions.has(senderId)) {
      return { ok: false, error: 'Answer the question first to unlock chat!' };
    }
    const clean = text.trim().slice(0, 180);
    if (!clean) return { ok: false, error: 'Empty message' };

    room.chatMessages.push({
      id: `msg_${Math.random().toString(36).slice(2, 9)}`,
      senderId,
      senderName,
      isHost,
      text: clean,
      timestamp: Date.now(),
    });
    if (room.chatMessages.length > 60) {
      room.chatMessages = room.chatMessages.slice(-60);
    }
    return { ok: true };
  }

  deleteChatMessage(roomCode: string, messageId: string): boolean {
    const room = this.getRoom(roomCode);
    if (!room) return false;
    room.chatMessages = room.chatMessages.filter((m) => m.id !== messageId);
    return true;
  }

  triggerSound(roomCode: string, soundId: SoundEffectId) {
    this.onRoomEvent(roomCode, 'sound_effect', { soundId });
    if (soundId === 'confetti') {
      this.onRoomEvent(roomCode, 'confetti_burst', { from: 'Host' });
    }
  }

  triggerConfetti(roomCode: string, from: string) {
    this.onRoomEvent(roomCode, 'confetti_burst', { from });
    this.onRoomEvent(roomCode, 'sound_effect', { soundId: 'confetti' as SoundEffectId });
  }

  showScoreboard(roomCode: string): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;
    room.phase = 'scoreboard';
    this.onRoomEvent(room.roomCode, 'scoreboard_shown', { finished: false });
    return room;
  }

  private tickTimers() {
    for (const room of this.rooms.values()) {
      if (room.phase !== 'question' || room.timerPaused) continue;
      room.timerRemainingMs = Math.max(0, room.timerRemainingMs - 250);
      if (room.timerRemainingMs === 0) {
        this.triggerAllAnswersIn(room);
      }
      this.onBroadcast(room.roomCode);
    }
  }

  getPublicState(room: InternalRoom): PublicRoomState {
    const q = room.questions[room.currentQuestionIndex] ?? null;
    const canReveal =
      room.phase === 'reveal' ||
      room.phase === 'scoreboard' ||
      room.phase === 'final_review' ||
      room.phase === 'finished';

    const currentQuestion: PublicQuestion | null =
      q && room.phase !== 'wager' && room.phase !== 'intro'
        ? {
            id: q.id,
            round: q.round,
            type: q.type,
            question: q.question,
            media: q.media,
            options: q.options,
            timerSec: q.timerSec,
            doublePoints: q.doublePoints,
            finalWager: q.finalWager,
            questionBackground: q.questionBackground,
            ...(canReveal
              ? {
                  correctAnswer: q.correctAnswer,
                  answerExplanation: q.answerExplanation,
                }
              : {}),
          }
        : q && room.phase === 'intro'
        ? {
            id: q.id,
            round: q.round,
            type: q.type,
            question: '',
            timerSec: q.timerSec,
            doublePoints: q.doublePoints,
            finalWager: q.finalWager,
            questionBackground: q.questionBackground,
          }
        : q && room.phase === 'wager'
        ? {
            id: q.id,
            round: q.round,
            type: q.type,
            question: 'Final Wager Round — Place Your Bet!',
            timerSec: q.timerSec,
            finalWager: true,
          }
        : null;

    const teams = Array.from(room.teams.values()).sort((a, b) => b.score - a.score);
    const submissions = Array.from(room.submissions.values())
      .sort((a, b) => a.elapsedMs - b.elapsedMs)
      .map((s) => ({
        teamId: s.teamId,
        teamName: s.teamName,
        elapsedMs: s.elapsedMs,
        ...(canReveal
          ? {
              answer: s.answer,
              grade: s.grade,
              pointsAwarded: s.pointsAwarded,
              basePoints: s.basePoints,
              speedBonus: s.speedBonus,
              streakBonus: s.streakBonus,
            }
          : {}),
      }));

    return {
      roomCode: room.roomCode,
      phase: room.phase,
      settings: room.settings,
      theme: this.themeStore.getTheme(room.settings.themeId),
      teams,
      takenAnimals: this.getTakenAnimals(room),
      takenColors: this.getTakenColors(room),
      availableColors: this.getAvailableColors(room),
      currentQuestionIndex: room.currentQuestionIndex,
      totalQuestions: room.questions.length,
      currentQuestion,
      timerRemainingMs: room.timerRemainingMs,
      timerTotalMs: room.timerTotalMs,
      timerPaused: room.timerPaused,
      wagersLocked: Array.from(room.wagers.keys()),
      submissions,
      lastRevealDelta: room.lastRevealDelta,
      chatMessages: room.chatMessages,
      reviewingPrior: room.reviewingPrior,
      maxRevealedIndex: room.maxRevealedIndex,
    };
  }

  getHostState(room: InternalRoom): HostRoomState {
    const pub = this.getPublicState(room);
    return {
      ...pub,
      hostQuestion: room.questions[room.currentQuestionIndex] ?? null,
      hostSubmissions: Array.from(room.submissions.values()).sort(
        (a, b) => a.elapsedMs - b.elapsedMs
      ),
      wagers: Object.fromEntries(room.wagers.entries()),
      savedThemes: this.themeStore.listThemes(),
      allQuestions: room.questions.map((q) => ({
        ...q,
        options: q.options ? [...q.options] : undefined,
      })),
      activeDeckName: room.activeDeckName,
    };
  }
}
