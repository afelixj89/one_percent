export type ExerciseType = 'strength' | 'cardio';

export type Effort = 'easy' | 'right' | 'hard';

export type Level = 'steady' | 'standard' | 'stretch';

export interface Exercise {
  id: string;
  name: string;
  category: string;
  type: ExerciseType;
}

export interface StrengthSet {
  reps: number;
  weight: number;
}

export interface CardioSet {
  distance: number;
  durationSeconds: number;
  level?: number;
  incline?: number;
}

export interface SetTarget {
  weight: number | null;
  reps: number;
  sets: number;
}

export interface LoggedExercise {
  exerciseId: string;
  exerciseName: string;
  type: ExerciseType;
  strengthSets: StrengthSet[];
  cardioSets: CardioSet[];
  target?: SetTarget;
  effort?: Effort;
  pain?: boolean;
  done?: boolean;
  slot?: number;
}

export interface WorkoutSession {
  id: string;
  date: string;
  exercises: LoggedExercise[];
  planDay?: string;
  deload?: boolean;
}

export interface PlanItem {
  exerciseId: string;
  exerciseName: string;
  category: string;
  type: ExerciseType;
  sets: number;
  repMin: number;
  repMax: number;
  step: number;
  level: Level;
  minutes: number;
}

export interface PlanDay {
  id: string;
  name: string;
  items: PlanItem[];
  weekdays?: number[];
}

export interface Plan {
  startDate: string;
  weeks: number;
  weekdays: number[];
  days: PlanDay[];
  deload: boolean;
}

export interface PersonalRecord {
  exerciseId: string;
  exerciseName: string;
  type: ExerciseType;
  date: string;
  estimated1RM?: number;
  bestWeight?: number;
  bestReps?: number;
  bestSpeed?: number;
  bestDistance?: number;
  bestDurationSeconds?: number;
}
