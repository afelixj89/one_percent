import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { CategoryDot } from '@/components/category-dot';
import { ExercisePicker } from '@/components/exercise-picker';
import { Icon } from '@/components/icon';
import { SectionHeader } from '@/components/section-header';
import { ThemedText } from '@/components/themed-text';
import { Button, Chip, IconButton, Screen, Segmented, Sheet, Stepper } from '@/components/ui-kit';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { WEEKDAYS } from '@/lib/format';
import { isFixed, makeItem, savePlan, TEMPLATES, weekNumber } from '@/lib/plan';
import { Level, Plan, PlanItem } from '@/lib/types';
import { useTrainingData } from '@/lib/use-training-data';

const LEVELS: { id: Level; label: string }[] = [
  { id: 'steady', label: 'Steady' },
  { id: 'standard', label: 'Standard' },
  { id: 'stretch', label: 'Stretch' },
];

const LEVEL_NOTES: Record<Level, string> = {
  steady: 'Adds reps up to the top of your range before adding weight.',
  standard: 'Adds weight after two strong sessions in a row.',
  stretch: 'Tries a bigger jump now, and steps down if you miss.',
};

export default function PlanScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { plan, setPlan, custom, loading } = useTrainingData();
  const [template, setTemplate] = useState(TEMPLATES[0].id);
  const [weekdays, setWeekdays] = useState<number[]>(TEMPLATES[0].weekdays);
  const [editing, setEditing] = useState<{ day: number; item: number } | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [rebuilding, setRebuilding] = useState(false);

  const update = (next: Plan) => {
    setPlan(next);
    savePlan(next);
  };

  if (loading) {
    return (
      <Screen>
        <ThemedText type="title">Plan</ThemedText>
        <ThemedText themeColor="textSecondary">Loading your plan…</ThemedText>
      </Screen>
    );
  }

  if (!plan || rebuilding) {
    const chosen = TEMPLATES.find((t) => t.id === template)!;
    return (
      <Screen>
        <ThemedText type="title">Your 12 weeks</ThemedText>
        <ThemedText themeColor="textSecondary">Pick a split. You can change every exercise after.</ThemedText>
        {TEMPLATES.map((t) => (
          <Pressable
            key={t.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: t.id === template }}
            onPress={() => {
              setTemplate(t.id);
              setWeekdays(t.weekdays);
            }}
            style={[
              styles.option,
              {
                backgroundColor: t.id === template ? theme.accentSoft : theme.backgroundElement,
                borderColor: t.id === template ? theme.accent : theme.border,
              },
            ]}>
            <ThemedText type="heading">{t.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t.note}
            </ThemedText>
          </Pressable>
        ))}
        {!chosen.days().some((d) => d.weekdays) && (
          <>
            <SectionHeader title="Training days" />
            <DayChips weekdays={weekdays} onChange={setWeekdays} />
          </>
        )}
        <Button
          label="Start my plan"
          onPress={() => {
            update({
              startDate: new Date().toISOString(),
              weeks: 12,
              weekdays,
              days: chosen.days(),
              deload: true,
            });
            setRebuilding(false);
          }}
        />
        {rebuilding && <Button label="Keep my current plan" kind="ghost" onPress={() => setRebuilding(false)} />}
        <Button label="Log a workout without a plan" kind="ghost" onPress={() => router.push('/log-workout')} />
      </Screen>
    );
  }

  const week = weekNumber(plan);
  const item = editing ? plan.days[editing.day]?.items[editing.item] : undefined;

  const changeItems = (day: number, items: PlanItem[]) =>
    update({ ...plan, days: plan.days.map((d, i) => (i === day ? { ...d, items } : d)) });

  const assignDays = (day: number, next: number[]) => {
    const days = plan.days.map((d, i) => ({
      ...d,
      weekdays: i === day ? next : (d.weekdays ?? []).filter((w) => !next.includes(w)),
    }));
    update({ ...plan, days, weekdays: days.flatMap((d) => d.weekdays).sort() });
  };

  const changeItem = (patch: Partial<PlanItem>) => {
    if (!editing) return;
    changeItems(
      editing.day,
      plan.days[editing.day].items.map((x, i) => (i === editing.item ? { ...x, ...patch } : x))
    );
  };

  return (
    <Screen>
      <ThemedText type="title">Plan</ThemedText>

      <Card>
        <SectionHeader title={week > plan.weeks ? 'All 12 weeks done' : `Week ${week} of ${plan.weeks}`} />
        <View style={styles.weeks}>
          {Array.from({ length: plan.weeks }, (_, i) => (
            <View
              key={i}
              style={[
                styles.week,
                { backgroundColor: i + 1 < week ? theme.accent : theme.backgroundSelected },
                i + 1 === week && { backgroundColor: theme.success },
              ]}
            />
          ))}
        </View>
        {!isFixed(plan) && (
          <DayChips weekdays={plan.weekdays} onChange={(next) => update({ ...plan, weekdays: next })} />
        )}
        <Chip
          label={plan.deload ? 'Week 7 is lighter: on' : 'Week 7 is lighter: off'}
          selected={plan.deload}
          onPress={() => update({ ...plan, deload: !plan.deload })}
        />
      </Card>

      {plan.days.map((d, dayIndex) => (
        <Card key={d.id}>
          <SectionHeader
            title={d.name}
            action={<IconButton icon="plus" label={`Add exercise to ${d.name}`} onPress={() => setAdding(dayIndex)} />}
          />
          {isFixed(plan) && (
            <DayChips weekdays={d.weekdays ?? []} allowEmpty onChange={(next) => assignDays(dayIndex, next)} />
          )}
          {d.items.map((x, i) => (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={`Edit ${x.exerciseName}`}
              onPress={() => setEditing({ day: dayIndex, item: i })}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
              <CategoryDot category={x.category} />
              <ThemedText type="small" style={styles.flex}>
                {x.exerciseName}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {x.type === 'cardio' ? `${x.minutes} min` : `${x.sets} × ${x.repMin}–${x.repMax}`}
              </ThemedText>
              <Icon name="next" size={16} color="textSecondary" />
            </Pressable>
          ))}
          <Button
            label="Train this now"
            kind="quiet"
            disabled={d.items.length === 0}
            onPress={() => router.push({ pathname: '/gym', params: { day: d.id } })}
          />
        </Card>
      ))}

      <Button label="Choose a different plan" kind="ghost" onPress={() => setConfirming(true)} />

      <Sheet visible={!!item} title={item?.exerciseName ?? ''} onClose={() => setEditing(null)}>
        {item && editing && (
          <View style={styles.editor}>
            {item.type === 'cardio' ? (
              <Stepper label="Minutes" value={item.minutes} step={5} onChange={(minutes) => changeItem({ minutes })} />
            ) : (
              <>
                <Stepper label="Sets" value={item.sets} step={1} onChange={(v) => changeItem({ sets: Math.max(1, v) })} />
                <Stepper
                  label="Fewest reps"
                  value={item.repMin}
                  step={1}
                  onChange={(v) => changeItem({ repMin: Math.max(1, v), repMax: Math.max(item.repMax, v) })}
                />
                <Stepper
                  label="Most reps"
                  value={item.repMax}
                  step={1}
                  onChange={(v) => changeItem({ repMax: Math.max(1, v), repMin: Math.min(item.repMin, Math.max(1, v)) })}
                />
                <Stepper
                  label="Weight step in lb"
                  value={item.step}
                  step={2.5}
                  onChange={(v) => changeItem({ step: Math.max(1, v) })}
                />
                <View style={styles.wide}>
                  <Segmented options={LEVELS} value={item.level} onChange={(level) => changeItem({ level })} />
                </View>
                <ThemedText type="small" themeColor="textSecondary">
                  {LEVEL_NOTES[item.level]}
                </ThemedText>
              </>
            )}
            <Button
              label="Remove from this day"
              icon="trash"
              kind="ghost"
              onPress={() => {
                changeItems(editing.day, plan.days[editing.day].items.filter((_, i) => i !== editing.item));
                setEditing(null);
              }}
            />
          </View>
        )}
      </Sheet>

      <Sheet visible={adding !== null} title="Add exercise" onClose={() => setAdding(null)}>
        <ExercisePicker
          custom={custom}
          onPick={(exercise) => {
            changeItems(adding!, [...plan.days[adding!].items, makeItem(exercise)]);
            setAdding(null);
          }}
        />
      </Sheet>

      <Sheet visible={confirming} title="Replace your plan?" onClose={() => setConfirming(false)}>
        <ThemedText themeColor="textSecondary">
          Your workout history stays. The new plan starts at week 1.
        </ThemedText>
        <Button
          label="Choose a new plan"
          onPress={() => {
            setConfirming(false);
            setRebuilding(true);
          }}
        />
        <Button label="Keep this one" kind="ghost" onPress={() => setConfirming(false)} />
      </Sheet>
    </Screen>
  );
}

function DayChips({
  weekdays,
  allowEmpty,
  onChange,
}: {
  weekdays: number[];
  allowEmpty?: boolean;
  onChange: (next: number[]) => void;
}) {
  return (
    <View style={styles.days}>
      {WEEKDAYS.map((label, day) => {
        const selected = weekdays.includes(day);
        return (
          <Chip
            key={label}
            label={label}
            selected={selected}
            onPress={() => {
              const next = selected ? weekdays.filter((d) => d !== day) : [...weekdays, day].sort();
              if (next.length || allowEmpty) onChange(next);
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  option: { borderWidth: 1, borderRadius: Radius.medium, padding: Spacing.three },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  weeks: { flexDirection: 'row', gap: 3 },
  week: { flex: 1, height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, minHeight: 44 },
  editor: { alignItems: 'center', gap: Spacing.three },
  wide: { alignSelf: 'stretch' },
});
