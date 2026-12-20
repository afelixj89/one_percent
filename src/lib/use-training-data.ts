import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getCustomExercises } from './custom-exercises';
import { EXERCISES } from './exercises';
import { getPlan } from './plan';
import { getAllSessions, withSets } from './storage';
import { Exercise, Plan, WorkoutSession } from './types';

export function useTrainingData() {
  const [all, setAll] = useState<WorkoutSession[]>([]);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [custom, setCustom] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      Promise.all([getAllSessions(), getPlan(), getCustomExercises().catch(() => [])]).then(
        ([nextSessions, nextPlan, nextCustom]) => {
          if (cancelled) return;
          setAll(nextSessions);
          setPlan(nextPlan);
          setCustom(nextCustom);
          setLoading(false);
        }
      );
      return () => {
        cancelled = true;
      };
    }, [])
  );

  const categoryOf = (id: string) =>
    (EXERCISES.find((e) => e.id === id) ?? custom.find((e) => e.id === id))?.category;

  return { all, sessions: withSets(all), plan, setPlan, custom, loading, categoryOf };
}
