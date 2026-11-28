export type AnimalType =
  | 'fox'
  | 'bear'
  | 'cat'
  | 'dog'
  | 'bunny'
  | 'owl'
  | 'penguin'
  | 'panda'
  | 'frog'
  | 'lion';

export type AccessoryType =
  | 'none'
  | 'crown'
  | 'santa_hat'
  | 'party_hat'
  | 'glasses'
  | 'bow'
  | 'headphones';

export type ClothingType =
  | 'none'
  | 'hoodie'
  | 'bowtie'
  | 'sweater'
  | 'cape'
  | 'scarf';

export type ExpressionType =
  | 'happy'
  | 'thinking'
  | 'shocked'
  | 'smug'
  | 'cheering'
  | 'nervous';

export interface AvatarConfig {
  animal: AnimalType;
  accessory: AccessoryType;
  clothing: ClothingType;
  expression: ExpressionType;
  accentColor: string;
}

export type QuestionType =
  | 'multiple_choice'
  | 'true_false'
  | 'short_answer'
  | 'picture_emoji';

export interface Question {
  id: string;
  round: number;
  type: QuestionType;
  question: string;
  media?: string; // emoji clue or image/GIF URL
  options?: string[]; // 4 for MC, 2 for T/F, optional for picture_emoji
  correctAnswer: string;
  answerExplanation: string;
  timerSec: number;
  doublePoints?: boolean;
  finalWager?: boolean;
  questionBackground?: string; // CSS background or image URL override
  hostNote?: string;
  familyInsider?: boolean;
}

export interface PublicQuestion {
  id: string;
  round: number;
  type: QuestionType;
  question: string;
  media?: string;
  options?: string[];
  timerSec: number;
  doublePoints?: boolean;
  finalWager?: boolean;
  questionBackground?: string;
  // Revealed only after Reveal phase
  correctAnswer?: string;
  answerExplanation?: string;
}

export interface ThemeConfig {
  id: string;
  name: string;
  showTitle: string;
  subtitle: string;
  logoEmoji: string;
  bgPrimary: string;
  bgSurface: string;
  bgCard: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  accentSecondary: string;
  fontDisplay: string;
  backgroundStyle: 'snow' | 'leaves' | 'confetti' | 'warm-studio';
}

export interface Team {
  id: string;
  name: string;
  avatar: AvatarConfig;
  score: number;
  streak: number;
  connected: boolean;
  isBot?: boolean;
}

export interface AnswerSubmission {
  teamId: string;
  teamName: string;
  answer: string;
  elapsedMs: number;
  submittedAt: number;
  grade?: 'correct' | 'partial' | 'wrong';
  pointsAwarded?: number;
  speedBonus?: number;
  streakBonus?: number;
}

export type GamePhase =
  | 'lobby'
  | 'question'
  | 'all_in'
  | 'reveal'
  | 'scoreboard'
  | 'finished';

export interface RoomSettings {
  themeId: string;
  scoreboardEveryNRounds: number;
  autoRevealWhenAllIn: boolean;
  enableSpeedBonus: boolean;
  enableStreaks: boolean;
}

export interface PublicRoomState {
  roomCode: string;
  phase: GamePhase;
  settings: RoomSettings;
  theme: ThemeConfig;
  teams: Team[];
  takenAnimals: Record<string, string>; // animal -> teamName
  currentQuestionIndex: number;
  totalQuestions: number;
  currentQuestion: PublicQuestion | null;
  timerRemainingMs: number;
  timerTotalMs: number;
  timerPaused: boolean;
  submissions: Array<{
    teamId: string;
    teamName: string;
    elapsedMs: number;
    answer?: string; // only sent during reveal
    grade?: 'correct' | 'partial' | 'wrong';
    pointsAwarded?: number;
    speedBonus?: number;
    streakBonus?: number;
  }>;
  lastRevealDelta: Record<string, number>;
}

export interface HostRoomState extends PublicRoomState {
  hostQuestion: Question | null;
  hostSubmissions: AnswerSubmission[];
}

export const ANIMALS: Array<{ id: AnimalType; label: string }> = [
  { id: 'fox', label: 'Fox' },
  { id: 'bear', label: 'Bear' },
  { id: 'cat', label: 'Cat' },
  { id: 'dog', label: 'Dog' },
  { id: 'bunny', label: 'Bunny' },
  { id: 'owl', label: 'Owl' },
  { id: 'penguin', label: 'Penguin' },
  { id: 'panda', label: 'Panda' },
  { id: 'frog', label: 'Frog' },
  { id: 'lion', label: 'Lion' },
];

export const ACCESSORIES: Array<{ id: AccessoryType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'crown', label: 'Crown' },
  { id: 'santa_hat', label: 'Santa Hat' },
  { id: 'party_hat', label: 'Party Hat' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'bow', label: 'Bow' },
  { id: 'headphones', label: 'Headphones' },
];

export const CLOTHING_OPTIONS: Array<{ id: ClothingType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'hoodie', label: 'Hoodie' },
  { id: 'bowtie', label: 'Bowtie' },
  { id: 'sweater', label: 'Cozy Sweater' },
  { id: 'cape', label: 'Hero Cape' },
  { id: 'scarf', label: 'Scarf' },
];

export const EXPRESSIONS: Array<{ id: ExpressionType; label: string; emoji: string }> = [
  { id: 'happy', label: 'Happy', emoji: '😊' },
  { id: 'thinking', label: 'Thinking', emoji: '🤔' },
  { id: 'shocked', label: 'Shocked', emoji: '😮' },
  { id: 'smug', label: 'Confident', emoji: '😎' },
  { id: 'cheering', label: 'Cheering', emoji: '🥳' },
  { id: 'nervous', label: 'Sweating', emoji: '😅' },
];
