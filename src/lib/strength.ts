import { cardioSpeed, estimate1RM } from './pr-utils';
import { ExerciseType, WorkoutSession } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface Point {
  date: string;
  value: number;
}

export interface Trend {
  exerciseId: string;
  name: string;
  type: ExerciseType;
  points: Point[];
}

export const RANGES = [
  { id: '1M', days: 31 },
  { id: '3M', days: 92 },
  { id: '6M', days: 183 },
  { id: '1Y', days: 366 },
  { id: 'All', days: Infinity },
] as const;

export type RangeId = (typeof RANGES)[number]['id'];

export function inRange(points: Point[], range: RangeId, now: Date = new Date()): Point[] {
  const days = RANGES.find((r) => r.id === range)!.days;
  return points.filter((p) => (now.getTime() - new Date(p.date).getTime()) / DAY_MS <= days);
}

export function percentChange(points: Point[]): number | null {
  if (points.length < 2 || points[0].value <= 0) return null;
  return ((points[points.length - 1].value - points[0].value) / points[0].value) * 100;
}

export function exerciseTrends(sessions: WorkoutSession[]): Trend[] {
  const trends = new Map<string, Trend>();
  for (const session of [...sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const e of session.exercises) {
      const value =
        e.type === 'strength'
          ? Math.max(0, ...e.strengthSets.map((s) => estimate1RM(s.weight, s.reps)))
          : Math.max(0, ...e.cardioSets.map(cardioSpeed));
      if (value <= 0 || session.deload) continue;
      const trend = trends.get(e.exerciseId) ?? {
        exerciseId: e.exerciseId,
        name: e.exerciseName,
        type: e.type,
        points: [],
      };
      trend.points.push({ date: session.date, value });
      trends.set(e.exerciseId, trend);
    }
  }
  return [...trends.values()];
}

export function strengthIndex(sessions: WorkoutSession[]): Point[] {
  const lifts = exerciseTrends(sessions).filter((t) => t.type === 'strength' && t.points.length > 1);
  const dates = [...new Set(lifts.flatMap((t) => t.points.map((p) => p.date)))].sort();
  return dates.map((date) => {
    const changes = lifts.flatMap((t) => {
      const seen = t.points.filter((p) => p.date <= date);
      return seen.length ? [(seen[seen.length - 1].value / t.points[0].value - 1) * 100] : [];
    });
    return { date, value: changes.reduce((a, b) => a + b, 0) / changes.length };
  });
}

export function paceLine(points: Point[]): Point[] {
  if (points.length === 0) return [];
  const start = new Date(points[0].date).getTime();
  return points.map((p) => ({
    date: p.date,
    value: points[0].value + (new Date(p.date).getTime() - start) / (7 * DAY_MS),
  }));
}

export function setsThisWeek(
  sessions: WorkoutSession[],
  categoryOf: (id: string) => string | undefined,
  now: Date = new Date()
): Record<string, number> {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay());
  const counts: Record<string, number> = {};
  for (const session of sessions) {
    if (new Date(session.date) < start) continue;
    for (const e of session.exercises) {
      const category = categoryOf(e.exerciseId);
      if (category) counts[category] = (counts[category] ?? 0) + e.strengthSets.length + e.cardioSets.length;
    }
  }
  return counts;
}
