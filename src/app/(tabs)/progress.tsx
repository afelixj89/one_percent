import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ActivityCalendar } from '@/components/activity-calendar';
import { Card } from '@/components/card';
import { CategoryDot } from '@/components/category-dot';
import { LineChart } from '@/components/line-chart';
import { SectionHeader } from '@/components/section-header';
import { Sparkline } from '@/components/sparkline';
import { ThemedText } from '@/components/themed-text';
import { Button, Pill, Screen, Segmented } from '@/components/ui-kit';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth-context';
import { compareExercises, compareToLastWeek, getSessionsOnSameWeekdayLastWeek } from '@/lib/benchmark';
import { dayLabel, percentLabel } from '@/lib/format';
import { exerciseTrends, inRange, percentChange, RangeId, RANGES, strengthIndex, Trend } from '@/lib/strength';
import { getDisplayName } from '@/lib/user-display';
import { useTrainingData } from '@/lib/use-training-data';

const RANGE_OPTIONS = RANGES.map((r) => ({ id: r.id, label: r.id }));

export default function ProgressScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { sessions, categoryOf } = useTrainingData();
  const [range, setRange] = useState<RangeId>('3M');
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const inWindow = inRange(strengthIndex(sessions), range);
  const index = inWindow.map((p) => ({ date: p.date, value: p.value - inWindow[0].value }));
  const change = index.length > 1 ? index[index.length - 1].value : null;
  const trends = exerciseTrends(sessions);

  const onDay = selectedDate
    ? sessions.filter((s) => new Date(s.date).toDateString() === selectedDate.toDateString())
    : [];
  const comparisons =
    selectedDate && onDay.length
      ? compareExercises(onDay, getSessionsOnSameWeekdayLastWeek(sessions, selectedDate))
      : [];

  const row = (trend: Trend) => {
    const points = inRange(trend.points, range);
    const moved = percentChange(points);
    const latest = trend.points[trend.points.length - 1].value;
    const category = categoryOf(trend.exerciseId);
    return (
      <Pressable
        key={trend.exerciseId}
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: trend.exerciseId } })}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
        {category && <CategoryDot category={category} />}
        <View style={styles.flex}>
          <ThemedText type="smallBold">{trend.name}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {trend.type === 'cardio' ? `${latest.toFixed(1)} mph` : `${latest.toFixed(0)} lb estimated max`}
          </ThemedText>
        </View>
        <Sparkline values={points.map((p) => p.value)} width={64} />
        <View style={styles.change}>
          {moved !== null && <Pill tone={moved >= 0 ? 'success' : 'warning'} label={percentLabel(moved)} />}
        </View>
      </Pressable>
    );
  };

  return (
    <Screen>
      <ThemedText type="title">Progress</ThemedText>

      <Card>
        <ThemedText type="small" themeColor="textSecondary">
          Strength score
        </ThemedText>
        <ThemedText type="display">{change === null ? '0.0%' : percentLabel(change)}</ThemedText>
        <LineChart
          points={index}
          format={percentLabel}
          empty="Log a lift on two different days to see your score."
        />
        <Segmented options={RANGE_OPTIONS} value={range} onChange={setRange} />
        <ThemedText type="caption" themeColor="textSecondary">
          The average change in estimated one-rep max across your lifts.
        </ThemedText>
      </Card>

      {(['strength', 'cardio'] as const).map((type) => {
        const list = trends.filter((t) => t.type === type);
        if (!list.length) return null;
        return (
          <Card key={type}>
            <SectionHeader title={type === 'strength' ? 'Your lifts' : 'Your cardio'} />
            {list.map(row)}
          </Card>
        );
      })}

      <Card>
        <SectionHeader title="Days you trained" />
        <ActivityCalendar sessions={sessions} selectedDate={selectedDate} onSelectDate={setSelectedDate} />
        {selectedDate && (
          <View style={[styles.day, { borderTopColor: theme.border }]}>
            <ThemedText type="smallBold">{dayLabel(selectedDate)}</ThemedText>
            {onDay.length === 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                No workout this day.
              </ThemedText>
            )}
            {comparisons.map((c) => {
              const result = compareToLastWeek(c);
              return (
                <View key={c.exerciseId} style={styles.row}>
                  <ThemedText type="small" style={styles.flex}>
                    {c.exerciseName}
                  </ThemedText>
                  <ThemedText
                    type="small"
                    themeColor={
                      result.status === 'better'
                        ? 'success'
                        : result.status === 'worse'
                          ? 'warning'
                          : 'textSecondary'
                    }>
                    {result.message}
                  </ThemedText>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      <Card>
        <SectionHeader title="Account" />
        <ThemedText type="smallBold">{getDisplayName(user)}</ThemedText>
        {user?.displayName && user?.email && (
          <ThemedText type="small" themeColor="textSecondary">
            {user.email}
          </ThemedText>
        )}
        <Button label="Sign out" kind="quiet" onPress={() => signOut()} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 48 },
  change: { minWidth: 68, alignItems: 'flex-end' },
  day: { borderTopWidth: 1, paddingTop: Spacing.two, gap: Spacing.one },
});
