import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { ThemedText } from './themed-text';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { Point } from '@/lib/strength';

type Props = {
  points: Point[];
  compare?: Point[];
  format: (value: number) => string;
  markRecords?: boolean;
  height?: number;
  empty: string;
};

const shortDate = (date: string) =>
  new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export function LineChart({ points, compare = [], format, markRecords, height = 150, empty }: Props) {
  const theme = useTheme();
  const [width, setWidth] = useState(300);
  const [picked, setPicked] = useState<number | null>(null);

  if (points.length < 2) {
    return (
      <View style={[styles.empty, { height, borderColor: theme.border }]}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {empty}
        </ThemedText>
      </View>
    );
  }

  const pad = 8;
  const all = [...points, ...compare].map((p) => p.value);
  const low = Math.min(...all);
  const high = Math.max(...all);
  const margin = (high - low) * 0.15 || Math.max(1, Math.abs(high) * 0.05);
  const min = low - margin;
  const max = high + margin;
  const times = points.map((p) => new Date(p.date).getTime());
  const start = times[0];
  const span = times[times.length - 1] - start || 1;
  const x = (date: string) => pad + ((new Date(date).getTime() - start) / span) * (width - pad * 2);
  const y = (value: number) => pad + (1 - (value - min) / (max - min)) * (height - pad * 2);
  const path = (list: Point[]) =>
    list.map((p, i) => `${i ? 'L' : 'M'} ${x(p.date)} ${y(p.value)}`).join(' ');

  const records: number[] = [];
  points.reduce((best, p, i) => {
    if (i > 0 && p.value > best) records.push(i);
    return Math.max(best, p.value);
  }, -Infinity);

  const active = picked !== null && picked < points.length ? picked : points.length - 1;
  const current = points[active];

  const pick = (locationX: number) => {
    let nearest = 0;
    points.forEach((p, i) => {
      if (Math.abs(x(p.date) - locationX) < Math.abs(x(points[nearest].date) - locationX)) nearest = i;
    });
    setPicked(nearest);
  };

  return (
    <View style={styles.wrap}>
      <ThemedText type="caption" themeColor="textSecondary">
        {shortDate(current.date)}: {format(current.value)}
      </ThemedText>
      <View
        accessible
        accessibilityLabel={`Chart from ${format(points[0].value)} to ${format(points[points.length - 1].value)}`}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
        style={{ height }}>
        <Svg width={width} height={height} pointerEvents="none">
          <Defs>
            <LinearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={theme.accent} stopOpacity={0.28} />
              <Stop offset="1" stopColor={theme.accent} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path
            d={`${path(points)} L ${x(points[points.length - 1].date)} ${height} L ${x(points[0].date)} ${height} Z`}
            fill="url(#fill)"
          />
          {compare.length > 1 && (
            <Path d={path(compare)} stroke={theme.textSecondary} strokeWidth={1.5} strokeDasharray="5 5" fill="none" />
          )}
          <Path d={path(points)} stroke={theme.accent} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {markRecords &&
            records.map((i) => (
              <Circle
                key={i}
                cx={x(points[i].date)}
                cy={y(points[i].value)}
                r={4}
                fill={theme.success}
                stroke={theme.backgroundElement}
                strokeWidth={2}
              />
            ))}
          <Line x1={x(current.date)} x2={x(current.date)} y1={0} y2={height} stroke={theme.border} strokeWidth={1} />
          <Circle cx={x(current.date)} cy={y(current.value)} r={5} fill={theme.accent} stroke={theme.text} strokeWidth={2} />
        </Svg>
      </View>
      <View style={styles.axis}>
        <ThemedText type="caption" themeColor="textSecondary">
          {shortDate(points[0].date)}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {shortDate(points[points.length - 1].date)}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.one },
  empty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  center: { textAlign: 'center' },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
});
