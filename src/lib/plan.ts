import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDocFromServer, setDoc } from '@firebase/firestore';

import { EXERCISES, findExercise } from './exercises';
import { auth, db } from './firebase';
import { withTimeout } from './storage';
import { Exercise, Plan, PlanDay, PlanItem, WorkoutSession } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
const DELOAD_WEEK = 7;
const SMALL_STEP = ['lateral-raise', 'face-pull', 'barbell-curl', 'tricep-pushdown', 'hammer-curl'];

export function makeItem(exercise: Exercise): PlanItem {
  const cardio = exercise.type === 'cardio';
  return {
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    category: exercise.category,
    type: exercise.type,
    sets: cardio ? 1 : 3,
    repMin: 8,
    repMax: 12,
    step: SMALL_STEP.includes(exercise.id) ? 2.5 : 5,
    level: 'standard',
    minutes: 20,
  };
}

function day(id: string, name: string, ids: string[], weekdays?: number[]): PlanDay {
  const items = ids.map((x) => makeItem(findExercise(x) ?? EXERCISES[0]));
  return weekdays ? { id, name, items, weekdays } : { id, name, items };
}

export const TEMPLATES = [
  {
    id: 'split',
    name: 'Chest, legs, back',
    note: 'Mon chest and shoulders, Wed legs, Thu back, cardio and abs the other days',
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    days: () => [
      day('chest', 'Chest and shoulders', ['bench-press', 'incline-db-press', 'cable-fly', 'overhead-press', 'lateral-raise'], [1]),
      day('legs', 'Legs', ['squat', 'leg-press', 'romanian-deadlift', 'walking-lunge'], [3]),
      day('back', 'Back', ['deadlift', 'lat-pulldown', 'barbell-row', 'pull-ups'], [4]),
      day('cardio', 'Cardio and abs', ['running', 'cable-crunch', 'hanging-leg-raise'], [0, 2, 5, 6]),
    ],
  },
  {
    id: 'full',
    name: 'Full body',
    note: 'Three days, every muscle each time',
    weekdays: [1, 3, 5],
    days: () => [
      day('a', 'Full body A', ['squat', 'bench-press', 'barbell-row', 'overhead-press', 'cable-crunch']),
      day('b', 'Full body B', ['romanian-deadlift', 'incline-db-press', 'lat-pulldown', 'barbell-curl', 'tricep-pushdown']),
      day('c', 'Full body C', ['leg-press', 'cable-fly', 'deadlift', 'lateral-raise', 'running']),
    ],
  },
  {
    id: 'upper-lower',
    name: 'Upper and lower',
    note: 'Four days, split in half',
    weekdays: [1, 2, 4, 5],
    days: () => [
      day('a', 'Upper A', ['bench-press', 'barbell-row', 'overhead-press', 'barbell-curl', 'tricep-pushdown']),
      day('b', 'Lower A', ['squat', 'romanian-deadlift', 'walking-lunge', 'cable-crunch']),
      day('c', 'Upper B', ['incline-db-press', 'lat-pulldown', 'lateral-raise', 'face-pull', 'hammer-curl']),
      day('d', 'Lower B', ['deadlift', 'leg-press', 'hanging-leg-raise', 'cycling']),
    ],
  },
  {
    id: 'ppl',
    name: 'Push, pull, legs',
    note: 'Three days, one movement family each',
    weekdays: [1, 3, 5],
    days: () => [
      day('a', 'Push', ['bench-press', 'overhead-press', 'incline-db-press', 'lateral-raise', 'tricep-pushdown']),
      day('b', 'Pull', ['deadlift', 'lat-pulldown', 'barbell-row', 'face-pull', 'barbell-curl']),
      day('c', 'Legs', ['squat', 'leg-press', 'romanian-deadlift', 'walking-lunge', 'cable-crunch']),
    ],
  },
];

export function weekNumber(plan: Plan, now: Date = new Date()): number {
  const start = new Date(plan.startDate);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay());
  return Math.max(1, Math.floor((now.getTime() - start.getTime()) / (7 * DAY_MS)) + 1);
}

export function isDeloadWeek(plan: Plan, now: Date = new Date()): boolean {
  return plan.deload && weekNumber(plan, now) === DELOAD_WEEK;
}

export function sessionIdFor(dayId: string, date: Date = new Date()): string {
  return `plan-${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}-${dayId}`;
}

export function isFixed(plan: Plan): boolean {
  return plan.days.some((d) => d.weekdays);
}

export function timesPerWeek(plan: Plan, planDay: PlanDay): number {
  return planDay.weekdays ? planDay.weekdays.length : plan.weekdays.length / plan.days.length;
}

export function todaysWorkout(plan: Plan, sessions: WorkoutSession[], now: Date = new Date()) {
  const planned = sessions.filter((s) => s.planDay).sort((a, b) => a.date.localeCompare(b.date));
  const last = planned[planned.length - 1];
  const doneToday = !!last && new Date(last.date).toDateString() === now.toDateString();
  const lastIndex = last ? plan.days.findIndex((d) => d.id === last.planDay) : -1;
  const fixed = isFixed(plan);
  const on = (date: Date) => plan.days.find((d) => d.weekdays?.includes(date.getDay()));
  const trains = (date: Date) => (fixed ? !!on(date) : plan.weekdays.includes(date.getDay()));
  let next = new Date(now);
  for (let i = 1; i <= 7; i++) {
    next = new Date(now.getTime() + i * DAY_MS);
    if (trains(next)) break;
  }
  const upNext = fixed ? (on(now) ?? on(next)) : plan.days[(lastIndex + 1) % plan.days.length];
  return {
    day: (doneToday ? plan.days[lastIndex] : upNext) ?? plan.days[0],
    started: doneToday,
    trainingDay: trains(now),
    nextDate: next,
  };
}

function cacheKey(uid: string) {
  return `onepercent:plan:${uid}`;
}

function planDoc(uid: string) {
  return doc(db, 'users', uid, 'plan', 'active');
}

export async function savePlan(plan: Plan): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not signed in');
  const clean = JSON.parse(JSON.stringify(plan)) as Plan;
  await AsyncStorage.setItem(cacheKey(uid), JSON.stringify({ plan: clean, dirty: true }));
  setDoc(planDoc(uid), clean)
    .then(() => AsyncStorage.setItem(cacheKey(uid), JSON.stringify({ plan: clean, dirty: false })))
    .catch(() => undefined);
}

export async function getPlan(): Promise<Plan | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) return null;
  const raw = await AsyncStorage.getItem(cacheKey(uid));
  const cached = raw ? (JSON.parse(raw) as { plan: Plan; dirty: boolean }) : null;
  if (cached?.dirty) {
    savePlan(cached.plan);
    return cached.plan;
  }
  try {
    const snapshot = await withTimeout(getDocFromServer(planDoc(uid)));
    if (!snapshot.exists()) return null;
    const plan = snapshot.data() as Plan;
    await AsyncStorage.setItem(cacheKey(uid), JSON.stringify({ plan, dirty: false }));
    return plan;
  } catch {
    return cached?.plan ?? null;
  }
}
