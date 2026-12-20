import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CategoryDot } from './category-dot';
import { ThemedText } from './themed-text';
import { Chip } from './ui-kit';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { CATEGORIES, EXERCISES } from '@/lib/exercises';
import { Exercise } from '@/lib/types';

export function ExercisePicker({
  custom,
  initialCategory,
  onPick,
}: {
  custom: Exercise[];
  initialCategory?: string;
  onPick: (exercise: Exercise) => void;
}) {
  const theme = useTheme();
  const [category, setCategory] = useState(initialCategory ?? CATEGORIES[0]);
  const list = [...EXERCISES, ...custom].filter((e) => e.category === category);

  return (
    <View style={styles.wrap}>
      <View style={styles.chips}>
        {CATEGORIES.map((c) => (
          <Chip key={c} label={c} selected={c === category} onPress={() => setCategory(c)} />
        ))}
      </View>
      {list.map((e) => (
        <Pressable
          key={e.id}
          accessibilityRole="button"
          onPress={() => onPick(e)}
          style={({ pressed }) => [styles.row, { borderColor: theme.border, opacity: pressed ? 0.7 : 1 }]}>
          <CategoryDot category={e.category} />
          <ThemedText>{e.name}</ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderBottomWidth: 1,
  },
});
