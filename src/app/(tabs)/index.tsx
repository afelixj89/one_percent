import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Card } from '@/components/card';
import { CategoryDot } from '@/components/category-dot';
import { Icon } from '@/components/icon';
import { LineChart } from '@/components/line-chart';
import { MuscleRing } from '@/components/ring';
import { SectionHeader } from '@/components/section-header';
import { ThemedText } from '@/components/themed-text';
import { Button, Pill, Screen, Sheet } from '@/components/ui-kit';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth-context';
import { percentLabel, setLabel, WEEKDAYS, weightLabel } from '@/lib/format';
import { isDeloadWeek, sessionIdFor, todaysWorkout, weekNumber } from '@/lib/plan';
import { nextCardioTarget, nextStrengthTarget } from '@/lib/progression';
import { computeActivityStats } from '@/lib/stats';
import { paceLine, setsThisWeek, strengthIndex } from '@/lib/strength';
import { LoggedExercise, PlanItem } from '@/lib/types';
import { getFirstName } from '@/lib/user-display';
import { useTrainingData } from '@/lib/use-training-data';

export default function TodayScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const { all, sessions, plan, loading, categoryOf } = useTrainingData();
  const [asking, setAsking] = useState(false);
  const [heroSize, setHeroSize] = useState({ width: 0, height: 0 });

  const now = new Date();
  const index = strengthIndex(sessions);
  const pace = paceLine(index);
  const change = index.length > 1 ? index[index.length - 1].value - index[0].value : null;
  const gap = change === null ? null : index[index.length - 1].value - pace[pace.length - 1].value;
  const stats = computeActivityStats(sessions);

  const workout = plan ? todaysWorkout(plan, all, now) : null;
  const todaySession = workout && all.find((s) => s.id === sessionIdFor(workout.day.id, now));
  const finished =
    !!workout &&
    !!todaySession &&
    workout.day.items.every((_, slot) => todaySession.exercises.some((e) => e.slot === slot && e.done));
  const shouldAsk = !loading && !!workout && workout.trainingDay && !todaySession;

  useEffect(() => {
    if (!shouldAsk) return;
    const key = `onepercent:asked:${new Date().toDateString()}`;
    AsyncStorage.getItem(key).then((seen) => {
      if (seen) return;
      AsyncStorage.setItem(key, 'yes');
      setAsking(true);
    });
  }, [shouldAsk]);

  const start = () => {
    setAsking(false);
    router.push({ pathname: '/gym', params: { day: workout!.day.id } });
  };

  const done = setsThisWeek(sessions, categoryOf, now);
  const goals: Record<string, number> = {};
  plan?.days.forEach((d) => {
    d.items.forEach((item) => {
      if (item.type === 'strength') goals[item.category] = (goals[item.category] ?? 0) + item.sets;
    });
  });
  Object.keys(goals).forEach((key) => {
    goals[key] = Math.round((goals[key] * plan!.weekdays.length) / plan!.days.length);
  });

  const describe = (item: PlanItem) => {
    const today = sessionIdFor(workout!.day.id, now);
    if (item.type === 'cardio') return `${nextCardioTarget(item, sessions, now, today).minutes} min`;
    const target = nextStrengthTarget(item, sessions, now, today);
    return target.weight === null
      ? `${item.sets} × ${target.reps}`
      : `${item.sets} × ${target.reps}, ${weightLabel(target.weight)}`;
  };

  const climbing = plan
    ? plan.days
        .flatMap((d) => d.items)
        .filter((item, i, all) => all.findIndex((x) => x.exerciseId === item.exerciseId) === i)
        .filter((item) => item.type === 'strength')
        .map((item) => ({ item, target: nextStrengthTarget(item, sessions, now) }))
        .filter(({ target }) => target.change === 'up' && target.weight !== null)
    : [];

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.flex}>
          <ThemedText type="title">Hi, {getFirstName(user)}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
          </ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Account"
          onPress={() => router.push('/progress')}
          style={[styles.avatar, { backgroundColor: theme.accentSoft }]}>
          <ThemedText type="heading" themeColor="accent">
            {getFirstName(user).charAt(0).toUpperCase()}
          </ThemedText>
        </Pressable>
      </View>

      <View
        style={[styles.hero, { borderColor: theme.border }]}
        onLayout={(e) => setHeroSize(e.nativeEvent.layout)}>
        <Svg width={heroSize.width} height={heroSize.height} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id="hero" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={theme.heroTop} />
              <Stop offset="1" stopColor={theme.heroBottom} />
            </LinearGradient>
          </Defs>
          <Rect width={heroSize.width} height={heroSize.height} fill="url(#hero)" />
        </Svg>
        <ThemedText type="small" themeColor="textSecondary">
          Strength since you started
        </ThemedText>
        <View style={styles.heroValue}>
          <ThemedText type="display">{change === null ? '0.0%' : percentLabel(change)}</ThemedText>
          {gap !== null && (
            <Pill
              tone={gap >= 0 ? 'success' : 'warning'}
              label={`${Math.abs(gap).toFixed(1)}% ${gap >= 0 ? 'ahead of' : 'behind'} pace`}
            />
          )}
        </View>
        <LineChart
          points={index}
          compare={pace}
          format={percentLabel}
          height={120}
          empty="Log each lift on two different days and your line starts here."
        />
        {index.length > 1 && (
          <ThemedText type="caption" themeColor="textSecondary">
            Dashed line: 1% stronger every week
          </ThemedText>
        )}
      </View>

      {!loading && !plan && (
        <Card>
          <ThemedText type="subtitle">Build your 12 weeks</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Pick a split and your training days. At the gym you just tap Done.
          </ThemedText>
          <Button label="Build my plan" onPress={() => router.push('/plan')} />
          <Button label="Log a workout without a plan" kind="ghost" onPress={() => router.push('/log-workout')} />
        </Card>
      )}

      {plan && workout && (
        <Card>
          <View style={styles.header}>
            <View style={styles.flex}>
              <ThemedText type="subtitle">{workout.day.name}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {finished
                  ? 'Done for today'
                  : workout.trainingDay || todaySession
                    ? 'Today'
                    : `Rest day. Next on ${WEEKDAYS[workout.nextDate.getDay()]}`}
              </ThemedText>
            </View>
            <Pill
              tone="accent"
              label={
                weekNumber(plan, now) > plan.weeks
                  ? 'Plan complete'
                  : `Week ${weekNumber(plan, now)} of ${plan.weeks}`
              }
            />
          </View>
          {isDeloadWeek(plan, now) && <Pill tone="warning" label="Lighter week" />}
          {workout.day.items.map((item, i) => (
            <View key={i} style={styles.row}>
              <CategoryDot category={item.category} />
              <ThemedText type="small" style={styles.flex}>
                {item.exerciseName}
              </ThemedText>
              <ItemStatus
                logged={todaySession?.exercises.find((e) => e.slot === i)}
                target={describe(item)}
              />
            </View>
          ))}
          {!finished && (
            <Button
              label={todaySession ? 'Resume workout' : workout.trainingDay ? 'Start workout' : 'Train anyway'}
              kind={workout.trainingDay || todaySession ? 'primary' : 'quiet'}
              onPress={start}
            />
          )}
        </Card>
      )}

      {Object.keys(goals).length > 0 && (
        <Card>
          <SectionHeader title="Sets this week" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.rings}>
              {Object.entries(goals).map(([category, goal]) => (
                <MuscleRing key={category} category={category} done={done[category] ?? 0} goal={goal} />
              ))}
            </View>
          </ScrollView>
        </Card>
      )}

      {climbing.length > 0 && (
        <Card>
          <SectionHeader title="Going up next time" />
          {climbing.map(({ item, target }) => (
            <View key={item.exerciseId} style={styles.row}>
              <Icon name="up" size={18} color="success" />
              <ThemedText type="small" style={styles.flex}>
                {item.exerciseName}
              </ThemedText>
              <ThemedText type="smallBold">{setLabel(target.weight!, target.reps)}</ThemedText>
            </View>
          ))}
        </Card>
      )}

      {stats.totalSessions > 0 && (
        <Card style={styles.stats}>
          {[
            [stats.currentStreak, 'Day streak'],
            [stats.longestStreak, 'Best streak'],
            [stats.totalSessions, 'Workouts'],
          ].map(([value, label]) => (
            <View key={label} style={styles.stat}>
              <ThemedText type="stat">{value}</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {label}
              </ThemedText>
            </View>
          ))}
        </Card>
      )}

      <Sheet visible={asking} title="Are you at the gym?" onClose={() => setAsking(false)}>
        <ThemedText themeColor="textSecondary">{workout?.day.name} is ready.</ThemedText>
        <Button label="Yes, start" onPress={start} />
        <Button label="Not right now" kind="ghost" onPress={() => setAsking(false)} />
      </Sheet>
    </Screen>
  );
}

function ItemStatus({ logged, target }: { logged?: LoggedExercise; target: string }) {
  if (!logged?.done) return <ThemedText type="smallBold">{target}</ThemedText>;
  if (logged.strengthSets.length + logged.cardioSets.length > 0)
    return <Icon name="check" size={18} color="success" />;
  return (
    <ThemedText type="small" themeColor="textSecondary">
      Skipped
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: Radius.large, borderWidth: 1, padding: Spacing.three, gap: Spacing.two, overflow: 'hidden' },
  heroValue: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 32 },
  rings: { flexDirection: 'row', gap: Spacing.one },
  stats: { flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center' },
});
