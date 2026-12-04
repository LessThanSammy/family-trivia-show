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
  | 'lion'
  | 'reindeer'
  | 'turkey';

export type AccessoryType =
  | 'none'
  | 'seasonal_hat'
  | 'crown'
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
  | 'nervous'
  | 'mad';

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
  media?: string;
  options?: string[];
  correctAnswer: string;
  answerExplanation: string;
  timerSec: number;
  doublePoints?: boolean;
  finalWager?: boolean;
  questionBackground?: string;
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
  correctAnswer?: string;
  answerExplanation?: string;
}

export interface ThemeConfig {
  id: string;
  name: string;
  showTitle: string;
  subtitle: string;
  logoEmoji: string;
  logoImageUrl?: string;
  backgroundImageUrl?: string;
  bgPrimary: string;
  bgSurface: string;
  bgCard: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  accentSecondary: string;
  fontDisplay: string;
  backgroundStyle: 'snow' | 'leaves' | 'confetti' | 'warm-studio';
  teamColors: string[];
  isCustom?: boolean;
}

export interface Team {
  id: string;
  name: string;
  avatar: AvatarConfig;
  score: number;
  streak: number;
  connected: boolean;
  isBot?: boolean;
  lastReactAt?: number;
}

export interface AnswerSubmission {
  teamId: string;
  teamName: string;
  answer: string;
  elapsedMs: number;
  submittedAt: number;
  grade?: 'correct' | 'partial' | 'wrong';
  pointsAwarded?: number;
  basePoints?: number;
  speedBonus?: number;
  streakBonus?: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  isHost: boolean;
  text: string;
  timestamp: number;
}

export type SoundEffectId =
  | 'drumroll'
  | 'applause'
  | 'buzzer'
  | 'airhorn'
  | 'fanfare'
  | 'confetti';

export type GamePhase =
  | 'lobby'
  | 'wager'
  | 'intro'
  | 'question'
  | 'all_in'
  | 'reveal'
  | 'scoreboard'
  | 'final_review'
  | 'finished';

export interface RoomSettings {
  themeId: string;
  scoreboardEveryNRounds: number;
  autoRevealWhenAllIn: boolean;
  enableSpeedBonus: boolean;
  enableStreaks: boolean;
  chatEnabled: boolean;
  roomLocked?: boolean;
  customThemeColors?: string[];
  tvTextScale?: number;
  photoIntroSec?: number;
  largeCrowdMode?: boolean;
}

export interface PublicRoomState {
  roomCode: string;
  phase: GamePhase;
  settings: RoomSettings;
  theme: ThemeConfig;
  teams: Team[];
  takenAnimals: Record<string, string>;
  takenColors: Record<string, string>;
  availableColors: string[];
  currentQuestionIndex: number;
  totalQuestions: number;
  currentQuestion: PublicQuestion | null;
  timerRemainingMs: number;
  timerTotalMs: number;
  timerPaused: boolean;
  wagersLocked: string[];
  submissions: Array<{
    teamId: string;
    teamName: string;
    elapsedMs: number;
    answer?: string;
    grade?: 'correct' | 'partial' | 'wrong';
    pointsAwarded?: number;
    basePoints?: number;
    speedBonus?: number;
    streakBonus?: number;
  }>;
  lastRevealDelta: Record<string, number>;
  chatMessages: ChatMessage[];
  reviewingPrior: boolean;
  maxRevealedIndex: number;
}

export interface HostRoomState extends PublicRoomState {
  hostQuestion: Question | null;
  hostSubmissions: AnswerSubmission[];
  wagers: Record<string, number>;
  savedThemes: ThemeConfig[];
  allQuestions: Question[];
  activeDeckName: string;
}

export const ANIMALS: Array<{ id: AnimalType; label: string; themeOnly?: string }> = [
  { id: 'reindeer', label: 'Reindeer', themeOnly: 'christmas' },
  { id: 'turkey', label: 'Turkey', themeOnly: 'thanksgiving' },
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

export function getAnimalsForTheme(themeId: string) {
  return ANIMALS.filter((a) => !a.themeOnly || a.themeOnly === themeId);
}

export function getSeasonalHatInfo(themeId: string): {
  variant: 'santa' | 'pilgrim' | 'party' | 'baseball';
  label: string;
} {
  if (themeId === 'christmas') return { variant: 'santa', label: 'Santa Hat' };
  if (themeId === 'thanksgiving') return { variant: 'pilgrim', label: 'Pilgrim Hat' };
  if (themeId === 'birthday') return { variant: 'party', label: 'Party Hat' };
  return { variant: 'baseball', label: 'Baseball Cap' };
}

export const ACCESSORIES: Array<{ id: AccessoryType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'seasonal_hat', label: 'Seasonal Hat' },
  { id: 'crown', label: 'Crown' },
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
  { id: 'mad', label: 'Mad', emoji: '😠' },
];

export const SOUNDBOARD_ITEMS: Array<{ id: SoundEffectId; label: string; emoji: string }> = [
  { id: 'drumroll', label: 'Drumroll', emoji: '🥁' },
  { id: 'applause', label: 'Applause', emoji: '👏' },
  { id: 'buzzer', label: 'Wrong Buzzer', emoji: '❌' },
  { id: 'airhorn', label: 'Airhorn', emoji: '📯' },
  { id: 'fanfare', label: 'Fanfare', emoji: '🎺' },
  { id: 'confetti', label: 'Confetti!', emoji: '🎉' },
];
