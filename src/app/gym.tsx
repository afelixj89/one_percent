import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { CategoryDot } from '@/components/category-dot';
import { ExercisePicker } from '@/components/exercise-picker';
import { ThemedText } from '@/components/themed-text';
import { Button, IconButton, Pill, Screen, Sheet, Stepper } from '@/components/ui-kit';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getCustomExercises } from '@/lib/custom-exercises';
import { setLabel, weightLabel } from '@/lib/format';
import { getPlan, isDeloadWeek, makeItem, sessionIdFor } from '@/lib/plan';
import {
  CardioTarget,
  nextCardioTarget,
  nextStrengthTarget,
  roundToStep,
  stepDown,
  StrengthTarget,
} from '@/lib/progression';
import { getSession, getSessions, saveSession } from '@/lib/storage';
import { Effort, Exercise, LoggedExercise, Plan, PlanDay, PlanItem, WorkoutSession } from '@/lib/types';

const REST_SECONDS = 90;

const EFFORTS: { id: Effort; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'right', label: 'Just right' },
  { id: 'hard', label: 'Too hard' },
];

export default function GymScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { day: dayId } = useLocalSearchParams<{ day: string }>();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [day, setDay] = useState<PlanDay | null>(null);
  const [history, setHistory] = useState<WorkoutSession[]>([]);
  const [session, setSession] = useState<WorkoutSession | null>(null);
  const [custom, setCustom] = useState<Exercise[]>([]);
  const [restUntil, setRestUntil] = useState<number | null>(null);
  const [clock, setClock] = useState(Date.now());
  const [swapping, setSwapping] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loadedPlan = await getPlan();
      const planDay = loadedPlan?.days.find((d) => d.id === dayId);
      if (!loadedPlan || !planDay) {
        setMissing(true);
        return;
      }
      const id = sessionIdFor(planDay.id);
      const [all, existing, mine] = await Promise.all([
        getSessions(),
        getSession(id),
        getCustomExercises().catch(() => []),
      ]);
      if (cancelled) return;
      setPlan(loadedPlan);
      setDay(planDay);
      setHistory(all.filter((s) => s.id !== id));
      setCustom(mine);
      setSession(
        existing ?? {
          id,
          date: new Date().toISOString(),
          planDay: planDay.id,
          deload: isDeloadWeek(loadedPlan),
          exercises: [],
        }
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [dayId]);

  useEffect(() => {
    if (!restUntil) return;
    const timer = setInterval(() => {
      setClock(Date.now());
      if (Date.now() >= restUntil) setRestUntil(null);
    }, 250);
    return () => clearInterval(timer);
  }, [restUntil]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (missing) {
    return (
      <Screen tabs={false}>
        <ThemedText type="subtitle">That workout is not in your plan.</ThemedText>
        <Button label="Back to today" onPress={leave} />
      </Screen>
    );
  }
  if (!plan || !day || !session) {
    return (
      <Screen tabs={false}>
        <ThemedText themeColor="textSecondary">Getting your workout ready…</ThemedText>
      </Screen>
    );
  }

  const entries = day.items.map((_, i) => session.exercises.find((e) => e.slot === i));
  const slot = entries.findIndex((e) => !e?.done);

  const write = (at: number, entry: LoggedExercise) => {
    const next = {
      ...session,
      exercises: [...session.exercises.filter((e) => e.slot !== at), entry].sort(
        (a, b) => (a.slot ?? 0) - (b.slot ?? 0)
      ),
    };
    setSession(next);
    saveSession(next);
  };

  if (slot === -1) {
    const everything = [...history, session];
    return (
      <Screen tabs={false}>
        <ThemedText type="title">Workout done</ThemedText>
        <ThemedText themeColor="textSecondary">Here is what you lifted and what comes next.</ThemedText>
        {day.items.map((planned, i) => {
          const entry = entries[i]!;
          const item = itemFor(planned, entry, custom);
          const count = entry.strengthSets.length + entry.cardioSets.length;
          const next =
            item.type === 'strength'
              ? nextStrengthTarget(item, everything)
              : nextCardioTarget(item, everything);
          return (
            <Card key={i}>
              <View style={styles.row}>
                <CategoryDot category={item.category} />
                <ThemedText type="heading" style={styles.flex}>
                  {item.exerciseName}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {count === 0 ? 'Skipped' : `${count} ${count === 1 ? 'set' : 'sets'}`}
                </ThemedText>
              </View>
              {count > 0 && (
                <ThemedText type="small">
                  Next time:{' '}
                  {'minutes' in next
                    ? `${next.minutes} min`
                    : next.weight === null
                      ? `${next.reps} reps`
                      : setLabel(next.weight, next.reps)}
                </ThemedText>
              )}
            </Card>
          );
        })}
        <Button label="Back to today" onPress={leave} />
      </Screen>
    );
  }

  const planned = day.items[slot];
  const entry = entries[slot];
  const item = itemFor(planned, entry, custom);
  const logged: LoggedExercise = entry ?? {
    exerciseId: item.exerciseId,
    exerciseName: item.exerciseName,
    type: item.type,
    strengthSets: [],
    cardioSets: [],
    slot,
  };
  const count = item.type === 'strength' ? logged.strengthSets.length : logged.cardioSets.length;
  const complete = count >= item.sets;
  const resting = restUntil ? Math.max(0, Math.ceil((restUntil - clock) / 1000)) : 0;

  const strength: StrengthTarget | null =
    item.type === 'strength' ? nextStrengthTarget(item, history) : null;
  if (strength && session.deload && strength.weight !== null) {
    strength.weight = roundToStep(strength.weight * 0.9, item.step);
    strength.reps = item.repMin;
    strength.reason = 'Lighter week, so about 10% less.';
  }
  const cardio: CardioTarget | null = item.type === 'cardio' ? nextCardioTarget(item, history) : null;

  const nextWeight = strength ? weightForSet(item, strength, logged.strengthSets) : 0;

  const finishExercise = (extra: Partial<LoggedExercise>) => {
    setRestUntil(null);
    write(slot, { ...logged, ...extra, done: true });
  };

  return (
    <Screen tabs={false}>
      <View style={styles.row}>
        <IconButton icon="close" label="Leave workout" onPress={leave} />
        <View style={styles.progress}>
          {day.items.map((_, i) => (
            <View
              key={i}
              style={[
                styles.segment,
                { backgroundColor: entries[i]?.done ? theme.accent : theme.backgroundSelected },
                i === slot && { backgroundColor: theme.textSecondary },
              ]}
            />
          ))}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {slot + 1} of {day.items.length}
        </ThemedText>
      </View>

      <View style={styles.center}>
        <View style={styles.row}>
          <CategoryDot category={item.category} />
          <ThemedText type="small" themeColor="textSecondary">
            {item.category}
          </ThemedText>
        </View>
        <ThemedText type="title" style={styles.centerText}>
          {item.exerciseName}
        </ThemedText>
      </View>

      {!complete && (
        <Card style={styles.center}>
          <ThemedText type="small" themeColor="textSecondary">
            {item.type === 'strength' ? `Set ${count + 1} of ${item.sets}` : 'Cardio'}
          </ThemedText>
          <ThemedText type="display" style={styles.centerText}>
            {strength
              ? strength.weight === null && count === 0
                ? `${strength.reps} reps`
                : setLabel(nextWeight, strength.reps)
              : `${cardio!.minutes} min`}
          </ThemedText>
          {strength?.last && (
            <ThemedText type="small" themeColor="textSecondary">
              Last time {setLabel(strength.last.weight, strength.last.reps)}
            </ThemedText>
          )}
          <ThemedText type="small" themeColor="accent" style={styles.centerText}>
            {strength
              ? strength.change === 'new' && count > 0
                ? 'Matching your last set.'
                : strength.reason
              : cardio!.reason}
          </ThemedText>
        </Card>
      )}

      {!complete && resting > 0 && (
        <Card style={styles.center}>
          <ThemedText type="small" themeColor="textSecondary">
            Rest
          </ThemedText>
          <ThemedText type="display">
            {Math.floor(resting / 60)}:{String(resting % 60).padStart(2, '0')}
          </ThemedText>
          <Button label="Skip rest" kind="quiet" onPress={() => setRestUntil(null)} />
        </Card>
      )}

      {!complete && resting === 0 && strength && (
        <StrengthEntry
          key={`${slot}-${count}-${item.exerciseId}`}
          item={item}
          target={strength}
          start={nextWeight}
          steppedDown={count > 0 && nextWeight < logged.strengthSets[count - 1].weight}
          onDone={(weight, reps) => {
            write(slot, {
              ...logged,
              target: { weight: strength.weight ?? weight, reps: strength.reps, sets: item.sets },
              strengthSets: [...logged.strengthSets, { weight, reps }],
            });
            if (count + 1 < item.sets) {
              setClock(Date.now());
              setRestUntil(Date.now() + REST_SECONDS * 1000);
            }
          }}
        />
      )}

      {!complete && cardio && (
        <CardioEntry
          key={`${slot}-${item.exerciseId}`}
          target={cardio}
          onDone={(minutes, distance, level) =>
            write(slot, {
              ...logged,
              cardioSets: [
                { distance, durationSeconds: Math.round(minutes * 60), level: level || undefined },
              ],
            })
          }
        />
      )}

      {complete && (
        <Card>
          <ThemedText type="subtitle">How was that?</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            This decides your next target.
          </ThemedText>
          {EFFORTS.map((e) => (
            <Button key={e.id} label={e.label} kind="quiet" onPress={() => finishExercise({ effort: e.id })} />
          ))}
        </Card>
      )}

      <View style={styles.actions}>
        {count === 0 && <Button label="Swap" icon="swap" kind="ghost" onPress={() => setSwapping(true)} />}
        <Button label={count === 0 ? 'Skip' : 'End exercise'} kind="ghost" onPress={() => finishExercise({})} />
        <Button label="Something hurts" icon="alert" kind="ghost" onPress={() => finishExercise({ pain: true })} />
      </View>

      <Sheet visible={swapping} title="Swap for today" onClose={() => setSwapping(false)}>
        <ExercisePicker
          custom={custom}
          initialCategory={item.category}
          onPick={(exercise) => {
            setSwapping(false);
            write(slot, {
              exerciseId: exercise.id,
              exerciseName: exercise.name,
              type: exercise.type,
              strengthSets: [],
              cardioSets: [],
              slot,
            });
          }}
        />
      </Sheet>
    </Screen>
  );
}

function itemFor(planned: PlanItem, entry: LoggedExercise | undefined, custom: Exercise[]): PlanItem {
  if (!entry || entry.exerciseId === planned.exerciseId) return planned;
  const known = custom.find((e) => e.id === entry.exerciseId);
  return makeItem(
    known ?? {
      id: entry.exerciseId,
      name: entry.exerciseName,
      type: entry.type,
      category: planned.category,
    }
  );
}

function weightForSet(item: PlanItem, target: StrengthTarget, done: { weight: number; reps: number }[]) {
  const previous = done[done.length - 1];
  if (!previous) return target.weight ?? 0;
  if (previous.reps >= target.reps || previous.weight === 0) return previous.weight;
  const lastGood =
    [...done].reverse().find((s) => s.reps >= target.reps)?.weight ?? target.last?.weight ?? null;
  return stepDown(previous.weight, lastGood, item.step);
}

function StrengthEntry({
  item,
  target,
  start,
  steppedDown,
  onDone,
}: {
  item: PlanItem;
  target: StrengthTarget;
  start: number;
  steppedDown: boolean;
  onDone: (weight: number, reps: number) => void;
}) {
  const [weight, setWeight] = useState(start);
  const [reps, setReps] = useState(target.reps);

  return (
    <Card style={styles.entry}>
      {steppedDown && <Pill tone="warning" label={`Stepping down to ${weightLabel(start)}`} />}
      <Stepper label="Weight in lb (0 for bodyweight)" value={weight} step={item.step} onChange={setWeight} />
      <Stepper label="Reps" value={reps} step={1} onChange={setReps} />
      <Button
        label="Done"
        icon="check"
        disabled={reps <= 0}
        onPress={() => onDone(weight, reps)}
        style={styles.wide}
      />
    </Card>
  );
}

function CardioEntry({
  target,
  onDone,
}: {
  target: CardioTarget;
  onDone: (minutes: number, distance: number, level: number) => void;
}) {
  const [minutes, setMinutes] = useState(target.minutes);
  const [distance, setDistance] = useState(target.distance ?? 0);
  const [level, setLevel] = useState(target.level ?? 0);

  return (
    <Card style={styles.entry}>
      <Stepper label="Minutes" value={minutes} step={1} onChange={setMinutes} />
      <Stepper label="Miles" value={distance} step={0.1} onChange={setDistance} />
      <Stepper label="Machine level" value={level} step={1} onChange={setLevel} />
      <Button
        label="Done"
        icon="check"
        disabled={minutes <= 0}
        onPress={() => onDone(minutes, distance, level)}
        style={styles.wide}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  progress: { flex: 1, flexDirection: 'row', gap: Spacing.one },
  segment: { flex: 1, height: 6, borderRadius: 3 },
  center: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  entry: { alignItems: 'center', gap: Spacing.three },
  wide: { alignSelf: 'stretch' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
});
