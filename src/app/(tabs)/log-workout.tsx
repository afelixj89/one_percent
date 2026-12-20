import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { CategoryDot } from '@/components/category-dot';
import { SectionHeader } from '@/components/section-header';
import { ThemedText } from '@/components/themed-text';
import { Button, Chip, Field, IconButton, Screen, Segmented } from '@/components/ui-kit';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { addCustomExercise, MY_EXERCISES_CATEGORY } from '@/lib/custom-exercises';
import { CATEGORIES, EXERCISES } from '@/lib/exercises';
import { setLabel } from '@/lib/format';
import { computePRs, feedbackForCardioSet, feedbackForStrengthSet, SetFeedback } from '@/lib/pr-utils';
import { saveSession } from '@/lib/storage';
import { getCardioSuggestion, getStrengthSuggestions } from '@/lib/suggestions';
import { Exercise, ExerciseType, LoggedExercise } from '@/lib/types';
import { useTrainingData } from '@/lib/use-training-data';

const ALL_CATEGORIES = [...CATEGORIES, MY_EXERCISES_CATEGORY];

const TYPES: { id: ExerciseType; label: string }[] = [
  { id: 'strength', label: 'Strength' },
  { id: 'cardio', label: 'Cardio' },
];

const newSession = () => ({ id: `log-${Date.now()}`, date: new Date().toISOString() });

export default function LogWorkoutScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { sessions, custom } = useTrainingData();
  const [added, setAdded] = useState<Exercise[]>([]);
  const [category, setCategory] = useState(ALL_CATEGORIES[0]);
  const [meta, setMeta] = useState(newSession);
  const [finished, setFinished] = useState<LoggedExercise[]>([]);
  const [current, setCurrent] = useState<LoggedExercise | null>(null);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [feedback, setFeedback] = useState<SetFeedback | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [type, setType] = useState<ExerciseType>('strength');
  const [error, setError] = useState('');

  const mine = [...custom, ...added.filter((a) => !custom.some((c) => c.id === a.id))];
  const list =
    category === MY_EXERCISES_CATEGORY ? mine : [...EXERCISES, ...mine].filter((e) => e.category === category);
  const earlier = sessions.filter((s) => s.id !== meta.id);
  const prs = computePRs(earlier);

  const pick = (exercise: Exercise) => {
    setCurrent({
      exerciseId: exercise.id,
      exerciseName: exercise.name,
      type: exercise.type,
      strengthSets: [],
      cardioSets: [],
    });
    setFirst('');
    setSecond('');
    setFeedback(null);
  };

  const create = async () => {
    if (!name.trim()) return;
    try {
      const exercise = await addCustomExercise(name, type, category);
      setAdded((list) => [...list, exercise]);
      setCreating(false);
      setName('');
      setError('');
      pick(exercise);
    } catch {
      setError('Could not save that exercise. Check your connection and try again.');
    }
  };

  const addSet = () => {
    if (!current) return;
    const a = parseFloat(first);
    const b = parseFloat(second);
    let next: LoggedExercise;
    if (current.type === 'strength') {
      if (!(a >= 0) || !(b > 0)) return;
      const set = { weight: a, reps: b };
      next = { ...current, strengthSets: [...current.strengthSets, set] };
      setFeedback(feedbackForStrengthSet(set, prs[current.exerciseId]));
    } else {
      if (!(a >= 0) || !(b > 0)) return;
      const set = { distance: a, durationSeconds: Math.round(b * 60) };
      next = { ...current, cardioSets: [...current.cardioSets, set] };
      setFeedback(feedbackForCardioSet(set, prs[current.exerciseId]));
    }
    setCurrent(next);
    saveSession({ ...meta, exercises: [...finished, next] });
    setFirst('');
    setSecond('');
  };

  const closeExercise = () => {
    if (current && current.strengthSets.length + current.cardioSets.length > 0) {
      setFinished([...finished, current]);
    }
    setCurrent(null);
  };

  const finishWorkout = () => {
    setFinished([]);
    setCurrent(null);
    setMeta(newSession());
    router.push('/');
  };

  const suggestions =
    current?.type === 'strength'
      ? getStrengthSuggestions(earlier, current.exerciseId).map((s) => ({
          label: setLabel(s.weight, s.reps),
          first: String(s.weight),
          second: String(s.reps),
        }))
      : current
        ? [getCardioSuggestion(earlier, current.exerciseId)].flatMap((s) =>
            s ? [{ label: s.label, first: String(s.distance), second: String(Math.round(s.durationSeconds / 60)) }] : []
          )
        : [];

  return (
    <Screen>
      <ThemedText type="title">Log a workout</ThemedText>

      {!current && (
        <>
          <View style={styles.wrap}>
            {ALL_CATEGORIES.map((c) => (
              <Chip
                key={c}
                label={c}
                selected={c === category}
                onPress={() => {
                  setCategory(c);
                  setCreating(false);
                }}
              />
            ))}
          </View>
          <Card>
            {list.length === 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                Exercises you create show up here.
              </ThemedText>
            )}
            {list.map((e) => (
              <Pressable
                key={e.id}
                accessibilityRole="button"
                onPress={() => pick(e)}
                style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
                <CategoryDot category={e.category} />
                <ThemedText style={styles.flex}>{e.name}</ThemedText>
                {prs[e.id]?.type === 'strength' && (
                  <ThemedText type="caption" themeColor="textSecondary">
                    Best {setLabel(prs[e.id].bestWeight!, prs[e.id].bestReps!)}
                  </ThemedText>
                )}
              </Pressable>
            ))}
          </Card>
          {category !== MY_EXERCISES_CATEGORY && !creating && (
            <Button
              label={`Add your own ${category.toLowerCase()} exercise`}
              icon="plus"
              kind="quiet"
              onPress={() => {
                setType(category === 'Cardio' ? 'cardio' : 'strength');
                setCreating(true);
              }}
            />
          )}
          {creating && (
            <Card>
              <Field placeholder="Exercise name" value={name} onChangeText={setName} autoFocus />
              <Segmented options={TYPES} value={type} onChange={setType} />
              {!!error && (
                <ThemedText type="small" themeColor="warning">
                  {error}
                </ThemedText>
              )}
              <Button label="Add exercise" onPress={create} />
            </Card>
          )}
        </>
      )}

      {current && (
        <Card>
          <View style={styles.row}>
            <ThemedText type="subtitle" style={styles.flex}>
              {current.exerciseName}
            </ThemedText>
            <IconButton icon="close" label="Close exercise" onPress={closeExercise} />
          </View>
          {suggestions.length > 0 && (
            <>
              <ThemedText type="small" themeColor="textSecondary">
                Beat last time
              </ThemedText>
              <View style={styles.wrap}>
                {suggestions.map((s) => (
                  <Chip
                    key={s.label}
                    label={s.label}
                    onPress={() => {
                      setFirst(s.first);
                      setSecond(s.second);
                    }}
                  />
                ))}
              </View>
            </>
          )}
          <View style={styles.inputs}>
            <View style={styles.flex}>
              <ThemedText type="caption" themeColor="textSecondary">
                {current.type === 'strength' ? 'Weight in lb' : 'Miles'}
              </ThemedText>
              <Field keyboardType="decimal-pad" value={first} onChangeText={setFirst} />
            </View>
            <View style={styles.flex}>
              <ThemedText type="caption" themeColor="textSecondary">
                {current.type === 'strength' ? 'Reps' : 'Minutes'}
              </ThemedText>
              <Field keyboardType="decimal-pad" value={second} onChangeText={setSecond} />
            </View>
          </View>
          <Button label="Add set" onPress={addSet} />
          {current.strengthSets.map((s, i) => (
            <ThemedText key={i} type="small">
              Set {i + 1}: {setLabel(s.weight, s.reps)}
            </ThemedText>
          ))}
          {current.cardioSets.map((s, i) => (
            <ThemedText key={i} type="small">
              Set {i + 1}: {s.distance} mi in {(s.durationSeconds / 60).toFixed(0)} min
            </ThemedText>
          ))}
          {feedback && (
            <ThemedText type="small" themeColor={feedback.status === 'pr' ? 'success' : 'textSecondary'}>
              {feedback.message}
            </ThemedText>
          )}
          <Button label="Done with this exercise" kind="quiet" onPress={closeExercise} />
        </Card>
      )}

      {finished.length > 0 && (
        <Card>
          <SectionHeader title="Saved so far" />
          {finished.map((e, i) => (
            <ThemedText key={i} type="small">
              {e.exerciseName}: {e.strengthSets.length + e.cardioSets.length} sets
            </ThemedText>
          ))}
        </Card>
      )}

      {(finished.length > 0 || !!current?.strengthSets.length || !!current?.cardioSets.length) && (
        <View style={[styles.finish, { borderRadius: Radius.pill, backgroundColor: theme.background }]}>
          <Button label="Finish workout" onPress={finishWorkout} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48 },
  inputs: { flexDirection: 'row', gap: Spacing.two },
  finish: { paddingVertical: Spacing.one },
});
