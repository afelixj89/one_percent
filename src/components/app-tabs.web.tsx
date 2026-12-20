import { TabList, TabListProps, Tabs, TabSlot, TabTrigger, TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, IconName } from './icon';
import { ThemedText } from './themed-text';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <TabBar>
          <TabTrigger name="home" href="/" asChild>
            <TabButton icon="today" label="Today" />
          </TabTrigger>
          <TabTrigger name="plan" href="/plan" asChild>
            <TabButton icon="plan" label="Plan" />
          </TabTrigger>
          <TabTrigger name="log-workout" href="/log-workout" asChild>
            <TabButton icon="log" label="Log" />
          </TabTrigger>
          <TabTrigger name="progress" href="/progress" asChild>
            <TabButton icon="progress" label="Progress" />
          </TabTrigger>
        </TabBar>
      </TabList>
    </Tabs>
  );
}

function TabButton({ icon, label, isFocused, ...props }: TabTriggerSlotProps & { icon: IconName; label: string }) {
  const theme = useTheme();
  return (
    <Pressable {...props} style={[styles.tab, isFocused && { backgroundColor: theme.accentSoft }]}>
      <Icon name={icon} size={20} color={isFocused ? 'accent' : 'textSecondary'} />
      <ThemedText type="caption" themeColor={isFocused ? 'accent' : 'textSecondary'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

function TabBar(props: TabListProps) {
  const theme = useTheme();
  return (
    <View {...props} style={styles.bar}>
      <View style={[styles.inner, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
        {props.children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: Spacing.three, alignItems: 'center' },
  inner: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 420,
    padding: Spacing.one,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: Spacing.one, borderRadius: Radius.pill },
});
