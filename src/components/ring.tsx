import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from './themed-text';

import { getCategoryColor } from '@/constants/category-colors';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

export function MuscleRing({ category, done, goal }: { category: string; done: number; goal: number }) {
  const theme = useTheme();
  const scheme = useColorScheme() === 'light' ? 'light' : 'dark';
  const size = 58;
  const radius = 25;
  const length = 2 * Math.PI * radius;
  const share = goal ? Math.min(1, done / goal) : 0;

  return (
    <View style={styles.item} accessible accessibilityLabel={`${category}: ${done} of ${goal} sets this week`}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle cx={29} cy={29} r={radius} stroke={theme.backgroundSelected} strokeWidth={5} fill="none" />
          {share > 0 && (
            <Circle
              cx={29}
              cy={29}
              r={radius}
              stroke={getCategoryColor(category, scheme)}
              strokeWidth={5}
              fill="none"
              strokeDasharray={`${length * share} ${length}`}
              strokeLinecap="round"
              transform="rotate(-90 29 29)"
            />
          )}
        </Svg>
        <View style={styles.middle}>
          <ThemedText type="smallBold">{done}</ThemedText>
        </View>
      </View>
      <ThemedText type="caption">{category}</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        of {goal}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  item: { alignItems: 'center', width: 72 },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
