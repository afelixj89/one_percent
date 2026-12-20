import { LoggedExercise, PlanItem, WorkoutSession } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
const BREAK_DAYS = 14;

export type Change = 'new' | 'up' | 'reps' | 'hold' | 'down';

export interface StrengthTarget {
  weight: number | null;
  reps: number;
  sets: number;
  change: Change;
  reason: string;
  last: { weight: number; reps: number } | null;
}

export interface CardioTarget {
  minutes: number;
  distance: number | null;
  level: number | null;
  change: Change;
  reason: string;
}

interface Entry {
  date: string;
  logged: LoggedExercise;
}

export function roundToStep(value: number, step: number): number {
  return Math.round(Math.round(value / step) * step * 100) / 100;
}

export function stepDown(attempted: number, lastGood: number | null, step: number): number {
  if (lastGood !== null && attempted > lastGood) {
    const middle = Math.floor((attempted + lastGood) / 2 / step) * step;
    return Math.max(lastGood, Math.round(middle * 100) / 100);
  }
  return Math.max(0, Math.round((attempted - step) * 100) / 100);
}

export function historyFor(sessions: WorkoutSession[], exerciseId: string, excludeId?: string): Entry[] {
  const entries: Entry[] = [];
  for (const session of sessions) {
    if (session.id === excludeId || session.deload) continue;
    for (const logged of session.exercises) {
      if (logged.exerciseId !== exerciseId) continue;
      if (logged.strengthSets.length === 0 && logged.cardioSets.length === 0) continue;
      entries.push({ date: session.date, logged });
    }
  }
  return entries.sort((a, b) => b.date.localeCompare(a.date));
}

function summarize(logged: LoggedExercise, item: PlanItem) {
  const sets = logged.strengthSets;
  const good = sets.filter((s) => s.reps >= item.repMin);
  const weight = good.length
    ? Math.max(...good.map((s) => s.weight))
    : Math.max(0, Math.min(...sets.map((s) => s.weight)) - item.step);
  const atWeight = good.filter((s) => s.weight === weight);
  const reps = atWeight.length ? Math.min(...atWeight.map((s) => s.reps)) : item.repMin;
  const goal = logged.target?.reps ?? item.repMin;
  const wantedWeight = logged.target?.weight ?? weight;
  const wantedSets = logged.target?.sets ?? Math.min(item.sets, sets.length);
  const success = sets.filter((s) => s.weight >= wantedWeight && s.reps >= goal).length >= wantedSets;
  return { weight, reps, goal, wantedWeight, success };
}

export function nextStrengthTarget(
  item: PlanItem,
  sessions: WorkoutSession[],
  now: Date = new Date(),
  excludeId?: string
): StrengthTarget {
  const history = historyFor(sessions, item.exerciseId, excludeId).filter(
    (e) => e.logged.strengthSets.length > 0
  );
  const base = { sets: item.sets };

  if (history.length === 0) {
    return {
      ...base,
      weight: null,
      reps: item.repMin,
      change: 'new',
      reason: `First time. Pick a weight you can lift ${item.repMin} times.`,
      last: null,
    };
  }

  const runs = history.map((e) => ({ ...summarize(e.logged, item), effort: e.logged.effort }));
  const current = runs[0];
  const last = { weight: current.weight, reps: current.reps };
  const make = (weight: number, reps: number, change: Change, reason: string): StrengthTarget => ({
    ...base,
    weight,
    reps,
    change,
    reason,
    last,
  });

  const lighter = roundToStep(current.weight * 0.9, item.step);
  const daysOff = (now.getTime() - new Date(history[0].date).getTime()) / DAY_MS;
  if (daysOff >= BREAK_DAYS) {
    return make(lighter, item.repMin, 'down', 'Two weeks or more off, so start a little lighter.');
  }
  if (history[0].logged.pain) {
    return make(current.weight, item.repMin, 'hold', 'Same weight, because something hurt last time.');
  }

  const failed = (i: number) =>
    !!runs[i] && !runs[i].success && !(runs[i + 1] && runs[i + 1].weight < runs[i].weight);

  if (failed(0) && failed(1)) {
    return make(lighter, item.repMin, 'down', 'Missed twice, so drop about 10% and rebuild.');
  }
  if (!current.success) {
    const reps = current.weight < current.wantedWeight ? item.repMin : current.goal;
    const reason =
      current.weight < current.wantedWeight
        ? 'Own this weight before going higher.'
        : 'Finish every set here before going up.';
    return make(current.weight, reps, 'hold', reason);
  }
  if (current.effort === 'hard') {
    return make(current.weight, current.goal, 'hold', 'Same target, because last time felt too hard.');
  }

  const nextReps = Math.max(current.goal, current.reps) + 1;
  if (current.weight === 0) {
    return make(0, nextReps, 'reps', 'One more rep than last time.');
  }

  const increment = Math.max(item.step, roundToStep(current.weight * 0.025, item.step));
  const up = (amount: number, reason: string) => make(current.weight + amount, item.repMin, 'up', reason);

  if (item.level === 'stretch') {
    const missedHeavier = history[0].logged.strengthSets.some(
      (s) => s.weight > current.weight && s.reps < item.repMin
    );
    return up(
      missedHeavier ? item.step : item.step * 2,
      'Stretch attempt. Miss it and the app steps you down.'
    );
  }

  const atTop = current.reps >= item.repMax;

  if (item.level === 'standard') {
    const previous = runs[1];
    const sameWeight = !!previous && previous.success && previous.weight === current.weight;
    const beatTwice = sameWeight && current.reps > item.repMin && previous.reps > item.repMin;
    const easyTwice = sameWeight && current.effort === 'easy' && previous.effort === 'easy';
    if (atTop || beatTwice || easyTwice) {
      return up(increment, 'Two strong sessions in a row. Time to go up.');
    }
  } else if (atTop) {
    return up(increment, 'Top of your rep range. Time to go up.');
  }

  return make(current.weight, Math.min(nextReps, item.repMax), 'reps', 'Same weight, one more rep.');
}

export function nextCardioTarget(
  item: PlanItem,
  sessions: WorkoutSession[],
  now: Date = new Date(),
  excludeId?: string
): CardioTarget {
  const history = historyFor(sessions, item.exerciseId, excludeId).filter(
    (e) => e.logged.cardioSets.length > 0
  );
  if (history.length === 0) {
    return {
      minutes: item.minutes,
      distance: null,
      level: null,
      change: 'new',
      reason: 'First time. Go at a pace you can hold.',
    };
  }
  const { logged, date } = history[0];
  const set = logged.cardioSets[0];
  const minutes = Math.max(1, Math.round(set.durationSeconds / 60));
  const make = (next: number, change: Change, reason: string): CardioTarget => ({
    minutes: next,
    distance: set.distance ? Math.round((set.distance * next * 100) / minutes) / 100 : null,
    level: set.level ?? null,
    change,
    reason,
  });

  if ((now.getTime() - new Date(date).getTime()) / DAY_MS >= BREAK_DAYS) {
    return make(Math.max(1, Math.round(minutes * 0.9)), 'down', 'Ease back in after your break.');
  }
  if (logged.pain || logged.effort === 'hard') {
    return make(minutes, 'hold', 'Same as last time.');
  }
  const longer = Math.min(minutes + Math.max(1, Math.round(minutes * 0.05)), Math.max(minutes, item.minutes * 2));
  return longer > minutes
    ? make(longer, 'up', 'A little longer at the same pace.')
    : make(minutes, 'hold', 'Hold this and push the pace.');
}
