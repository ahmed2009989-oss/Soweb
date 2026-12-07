export type QuestionCategory =
  | 'العقيدة'
  | 'الفقه والعبادات'
  | 'السيرة النبوية'
  | 'القرآن الكريم'
  | 'الآداب والأخلاق';

export type DifficultyTier = 'beginner' | 'intermediate' | 'advanced' | 'master';

export type MiniGameType =
  | 'archery'
  | 'volleyball'
  | 'basket'
  | 'car_race'
  | 'balloon_dart'
  | 'fishing'
  | 'rocket_sky';

export type LevelGameMode = MiniGameType | 'mixed';

export interface TriviaQuestion {
  id: string;
  category: QuestionCategory;
  tier: DifficultyTier;
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  explanation: string;
}

export interface SessionQuestion extends TriviaQuestion {
  gameType: MiniGameType;
}

export interface MainLevelConfig {
  id: number;
  title: string;
  subtitle: string;
  tier: DifficultyTier;
  tierLabel: string;
  gameMode: LevelGameMode;
  focusCategories: QuestionCategory[];
}

export interface StationProgress {
  completed: boolean;
  bestScore: number;
  bestAccuracy: number;
  stars: number;
}

export type ProgressMap = Record<string, StationProgress>;

export type Gender = 'male' | 'female';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  birthDate: string;
  gender: Gender;
  totalScore: number;
  completedCount: number;
}

export type AppScreenState =
  | 'ROAD_MAP'
  | 'LEVEL_STATIONS'
  | 'PLAYING'
  | 'FEEDBACK'
  | 'STATION_SUMMARY';

export interface AttemptRecord {
  question: SessionQuestion;
  selectedIndex: number;
  isCorrect: boolean;
  pointsEarned: number;
}

export interface MiniGameProps {
  question: SessionQuestion;
  disabled: boolean;
  onAnswer: (selectedIndex: number) => void;
}
