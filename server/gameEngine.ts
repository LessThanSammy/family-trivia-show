import {
  ANIMALS,
  type AnimalType,
  type AnswerSubmission,
  type AvatarConfig,
  type ExpressionType,
  type GamePhase,
  type HostRoomState,
  type PublicQuestion,
  type PublicRoomState,
  type Question,
  type RoomSettings,
  type Team,
} from '../shared/types.js';
import { DEFAULT_THEME_ID, STARTER_THEMES } from '../shared/themes.js';
import { SAMPLE_CHRISTMAS_DECK } from './sampleDeck.js';

export interface InternalRoom {
  roomCode: string;
  hostSocketId: string | null;
  phase: GamePhase;
  settings: RoomSettings;
  questions: Question[];
  currentQuestionIndex: number;
  teams: Map<string, Team>;
  socketToTeamId: Map<string, string>;
  submissions: Map<string, AnswerSubmission>;
  questionStartedAt: number | null;
  timerRemainingMs: number;
  timerTotalMs: number;
  timerPaused: boolean;
  lastRevealDelta: Record<string, number>;
  autoRevealTimeout: NodeJS.Timeout | null;
}

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export class GameEngine {
  private rooms = new Map<string, InternalRoom>();
  private onBroadcast: (roomCode: string) => void;
  private onRoomEvent: (roomCode: string, event: string, payload?: unknown) => void;
  private tickInterval: NodeJS.Timeout;

  constructor(
    onBroadcast: (roomCode: string) => void,
    onRoomEvent: (roomCode: string, event: string, payload?: unknown) => void
  ) {
    this.onBroadcast = onBroadcast;
    this.onRoomEvent = onRoomEvent;

    // Authoritative 250ms tick loop for countdown timers
    this.tickInterval = setInterval(() => this.tickTimers(), 250);
  }

  destroy() {
    clearInterval(this.tickInterval);
    for (const room of this.rooms.values()) {
      if (room.autoRevealTimeout) clearTimeout(room.autoRevealTimeout);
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
    const room: InternalRoom = {
      roomCode,
      hostSocketId,
      phase: 'lobby',
      settings: {
        themeId: STARTER_THEMES[themeId] ? themeId : DEFAULT_THEME_ID,
        scoreboardEveryNRounds: 3,
        autoRevealWhenAllIn: true,
        enableSpeedBonus: true,
        enableStreaks: true,
      },
      questions: SAMPLE_CHRISTMAS_DECK.map((q) => ({ ...q })),
      currentQuestionIndex: -1,
      teams: new Map(),
      socketToTeamId: new Map(),
      submissions: new Map(),
      questionStartedAt: null,
      timerRemainingMs: 0,
      timerTotalMs: 0,
      timerPaused: false,
      lastRevealDelta: {},
      autoRevealTimeout: null,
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

  getTakenAnimals(room: InternalRoom): Record<string, string> {
    const taken: Record<string, string> = {};
    for (const team of room.teams.values()) {
      taken[team.avatar.animal] = team.name;
    }
    return taken;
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

    // Reconnect existing team if provided
    if (existingTeamId && room.teams.has(existingTeamId)) {
      const existing = room.teams.get(existingTeamId)!;
      existing.connected = true;
      room.socketToTeamId.set(socketId, existing.id);
      return { team: existing };
    }

    // Enforce unique animal per room
    for (const other of room.teams.values()) {
      if (other.avatar.animal === avatar.animal) {
        return {
          error: `That animal is already claimed by "${other.name}"! Pick another animal.`,
        };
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

  spawnBotTeam(roomCode: string): { team?: Team; error?: string } {
    const room = this.getRoom(roomCode);
    if (!room) return { error: 'Room not found.' };

    const taken = new Set(Array.from(room.teams.values()).map((t) => t.avatar.animal));
    const available = ANIMALS.filter((a) => !taken.has(a.id));
    if (available.length === 0) return { error: 'All animals are already taken!' };

    const botNames = [
      'Snowball Squad',
      'Jingle Ninjas',
      'Cocoa Crew',
      'Reindeer Rockets',
      'Mistletoe Mavens',
      'Tinsel Titans',
    ];
    const animal = available[0].id;
    const usedNames = new Set(Array.from(room.teams.values()).map((t) => t.name));
    const name = botNames.find((n) => !usedNames.has(n)) ?? `Bot Team ${room.teams.size + 1}`;
    const accessories: AvatarConfig['accessory'][] = [
      'santa_hat',
      'crown',
      'glasses',
      'party_hat',
      'headphones',
      'bow',
    ];
    const clothing: AvatarConfig['clothing'][] = ['scarf', 'sweater', 'hoodie', 'bowtie', 'cape'];
    const colors = ['#d97706', '#0f766e', '#c8342b', '#2563eb', '#db2777'];

    const team: Team = {
      id: `bot_${Math.random().toString(36).slice(2, 8)}`,
      name,
      avatar: {
        animal,
        accessory: accessories[room.teams.size % accessories.length],
        clothing: clothing[room.teams.size % clothing.length],
        expression: 'happy',
        accentColor: colors[room.teams.size % colors.length],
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

    const nextIdx = room.currentQuestionIndex + 1;
    if (nextIdx >= room.questions.length) {
      room.phase = 'finished';
      room.timerRemainingMs = 0;
      return room;
    }

    room.currentQuestionIndex = nextIdx;
    const q = room.questions[nextIdx];
    room.phase = 'question';
    room.submissions.clear();
    room.lastRevealDelta = {};
    room.timerTotalMs = q.timerSec * 1000;
    room.timerRemainingMs = q.timerSec * 1000;
    room.timerPaused = false;
    room.questionStartedAt = Date.now();

    // Schedule bot submissions if any bot teams exist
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

    const elapsedMs = Math.max(
      100,
      room.timerTotalMs - room.timerRemainingMs
    );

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
      // Auto-suggest exact match as correct, otherwise leave for host grading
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

    // Check if ALL active teams have answered!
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
    // For short_answer with ungraded items, wait for host to grade before auto-revealing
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
      if (!sub) {
        team.streak = 0;
        room.lastRevealDelta[team.id] = 0;
        continue;
      }

      const grade = sub.grade ?? 'wrong';
      if (grade === 'wrong') {
        team.streak = 0;
        sub.pointsAwarded = 0;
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
        ? Math.round((grade === 'correct' ? 1000 : 500) * remainingRatio)
        : 0;

      if (grade === 'correct') {
        team.streak += 1;
      } else {
        team.streak = 0;
      }

      const streakBonus =
        room.settings.enableStreaks && team.streak >= 2
          ? Math.min(600, (team.streak - 1) * 150)
          : 0;

      const total = (base + speedBonus + streakBonus) * multiplier;
      team.score += total;
      sub.pointsAwarded = total;
      sub.speedBonus = speedBonus * multiplier;
      sub.streakBonus = streakBonus * multiplier;
      room.lastRevealDelta[team.id] = total;
    }

    this.onRoomEvent(room.roomCode, 'answer_revealed', {
      questionId: q.id,
    });
    return room;
  }

  advanceFromReveal(roomCode: string): InternalRoom | undefined {
    const room = this.getRoom(roomCode);
    if (!room) return undefined;

    const q = room.questions[room.currentQuestionIndex];
    const isLastQuestion = room.currentQuestionIndex >= room.questions.length - 1;
    const isScoreboardRound =
      q &&
      room.settings.scoreboardEveryNRounds > 0 &&
      q.round % room.settings.scoreboardEveryNRounds === 0;

    if (room.phase === 'reveal' && (isScoreboardRound || isLastQuestion)) {
      room.phase = isLastQuestion ? 'finished' : 'scoreboard';
      this.onRoomEvent(room.roomCode, 'scoreboard_shown', { finished: isLastQuestion });
      return room;
    }

    return this.startNextQuestion(roomCode);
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
      room.phase === 'reveal' || room.phase === 'scoreboard' || room.phase === 'finished';

    const currentQuestion: PublicQuestion | null = q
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
              speedBonus: s.speedBonus,
              streakBonus: s.streakBonus,
            }
          : {}),
      }));

    return {
      roomCode: room.roomCode,
      phase: room.phase,
      settings: room.settings,
      theme: STARTER_THEMES[room.settings.themeId] ?? STARTER_THEMES[DEFAULT_THEME_ID],
      teams,
      takenAnimals: this.getTakenAnimals(room),
      currentQuestionIndex: room.currentQuestionIndex,
      totalQuestions: room.questions.length,
      currentQuestion,
      timerRemainingMs: room.timerRemainingMs,
      timerTotalMs: room.timerTotalMs,
      timerPaused: room.timerPaused,
      submissions,
      lastRevealDelta: room.lastRevealDelta,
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
    };
  }
}
