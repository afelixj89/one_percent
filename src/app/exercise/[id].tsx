import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { CategoryDot } from '@/components/category-dot';
import { LineChart } from '@/components/line-chart';
import { SectionHeader } from '@/components/section-header';
import { ThemedText } from '@/components/themed-text';
import { IconButton, Pill, Screen, Segmented } from '@/components/ui-kit';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { findExercise } from '@/lib/exercises';
import { dayLabel, percentLabel, setLabel } from '@/lib/format';
import { exerciseTrends, inRange, percentChange, RangeId, RANGES } from '@/lib/strength';
import { useTrainingData } from '@/lib/use-training-data';

const RANGE_OPTIONS = RANGES.map((r) => ({ id: r.id, label: r.id }));

export default function ExerciseScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sessions, custom, categoryOf } = useTrainingData();
  const [range, setRange] = useState<RangeId>('All');

  const trend = exerciseTrends(sessions).find((t) => t.exerciseId === id);
  const history = [...sessions]
    .reverse()
    .flatMap((s) => s.exercises.filter((e) => e.exerciseId === id).map((e) => ({ session: s, logged: e })));
  const info = findExercise(id) ?? custom.find((e) => e.id === id);
  const name = info?.name ?? history[0]?.logged.exerciseName ?? 'Exercise';
  const cardio = (info?.type ?? trend?.type) === 'cardio';
  const category = categoryOf(id);

  const points = inRange(trend?.points ?? [], range);
  const moved = percentChange(points);
  const latest = points[points.length - 1]?.value;
  const format = (v: number) => (cardio ? `${v.toFixed(1)} mph` : `${v.toFixed(0)} lb`);

  return (
    <Screen tabs={false}>
      <View style={styles.row}>
        <IconButton
          icon="back"
          label="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/progress'))}
        />
        {category && <CategoryDot category={category} />}
        <ThemedText type="subtitle" style={styles.flex}>
          {name}
        </ThemedText>
      </View>

      <Card>
        <ThemedText type="small" themeColor="textSecondary">
          {cardio ? 'Speed' : 'Estimated one-rep max'}
        </ThemedText>
        <View style={styles.row}>
          <ThemedText type="display">{latest ? format(latest) : 'No data'}</ThemedText>
          {moved !== null && <Pill tone={moved >= 0 ? 'success' : 'warning'} label={percentLabel(moved)} />}
        </View>
        <LineChart
          points={points}
          format={format}
          markRecords
          height={190}
          empty="Do this exercise on two different days to see a line."
        />
        <Segmented options={RANGE_OPTIONS} value={range} onChange={setRange} />
        {points.length > 1 && (
          <ThemedText type="caption" themeColor="textSecondary">
            Green dots are personal records.
          </ThemedText>
        )}
      </Card>

      <Card>
        <SectionHeader title="History" />
        {history.length === 0 && (
          <ThemedText type="small" themeColor="textSecondary">
            Nothing logged yet.
          </ThemedText>
        )}
        {history.map(({ session, logged }, i) => (
          <View key={`${session.id}-${i}`} style={[styles.history, { borderTopColor: theme.border }]}>
            <ThemedText type="small" themeColor="textSecondary">
              {dayLabel(session.date)}
            </ThemedText>
            <View style={styles.sets}>
              {logged.strengthSets.map((s, n) => (
                <ThemedText key={n} type="small">
                  {setLabel(s.weight, s.reps)}
                </ThemedText>
              ))}
              {logged.cardioSets.map((s, n) => (
                <ThemedText key={n} type="small">
                  {(s.durationSeconds / 60).toFixed(0)} min, {s.distance} mi
                  {s.level ? `, level ${s.level}` : ''}
                </ThemedText>
              ))}
            </View>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
  history: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: Spacing.two },
  sets: { alignItems: 'flex-end' },
});
