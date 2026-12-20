import { type ReactNode, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleProp, StyleSheet, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, IconName } from './icon';
import { ThemedText } from './themed-text';

import { BottomTabInset, Font, MaxContentWidth, Radius, Spacing, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export function Screen({ children, tabs = true }: { children: ReactNode; tabs?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <SafeAreaView style={styles.flex} edges={tabs ? ['top'] : ['top', 'bottom']}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.content, tabs && { paddingBottom: BottomTabInset + Spacing.four }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'quiet' | 'ghost';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, kind = 'primary', icon, disabled, style }: ButtonProps) {
  const theme = useTheme();
  const color: ThemeColor = kind === 'primary' ? 'accentText' : kind === 'quiet' ? 'accent' : 'textSecondary';
  const background =
    kind === 'primary' ? theme.accent : kind === 'quiet' ? theme.accentSoft : 'transparent';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}>
      {icon && <Icon name={icon} size={18} color={color} />}
      <ThemedText type="smallBold" themeColor={color}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: theme.backgroundSelected, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Icon name={icon} size={20} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.accent : theme.backgroundElement,
          borderColor: selected ? theme.accent : theme.border,
        },
      ]}>
      <ThemedText type="small" themeColor={selected ? 'accentText' : 'text'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: theme.backgroundSelected }]}>
      {options.map((o) => (
        <Pressable
          key={o.id}
          accessibilityRole="button"
          accessibilityState={{ selected: o.id === value }}
          onPress={() => onChange(o.id)}
          style={[styles.segment, o.id === value && { backgroundColor: theme.accent }]}>
          <ThemedText type="caption" themeColor={o.id === value ? 'accentText' : 'textSecondary'}>
            {o.label}
          </ThemedText>
        </Pressable>
      ))}
    </View>
  );
}

export function Pill({ label, tone }: { label: string; tone: 'success' | 'warning' | 'accent' }) {
  const theme = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: theme[`${tone}Soft`] }]}>
      <ThemedText type="caption" themeColor={tone}>
        {label}
      </ThemedText>
    </View>
  );
}

export function Stepper({
  label,
  value,
  step,
  onChange,
}: {
  label: string;
  value: number;
  step: number;
  onChange: (next: number) => void;
}) {
  const theme = useTheme();
  const bump = (by: number) => onChange(Math.max(0, Math.round((value + by) * 100) / 100));
  return (
    <View style={styles.stepper}>
      <ThemedText type="caption" themeColor="textSecondary">
        {label}
      </ThemedText>
      <View style={styles.stepperRow}>
        <IconButton icon="minus" label={`Less ${label}`} onPress={() => bump(-step)} />
        <NumberField label={label} value={value} onChange={onChange} style={{ color: theme.text }} />
        <IconButton icon="plus" label={`More ${label}`} onPress={() => bump(step)} />
      </View>
    </View>
  );
}

function NumberField({
  label,
  value,
  onChange,
  style,
}: {
  label: string;
  value: number;
  onChange: (next: number) => void;
  style: TextInputProps['style'];
}) {
  const [draft, setDraft] = useState({ value, text: String(value) });
  const text = draft.value === value ? draft.text : String(value);
  return (
    <TextInput
      accessibilityLabel={label}
      value={text}
      keyboardType='decimal-pad'
      selectTextOnFocus
      onChangeText={(next) => {
        const parsed = Math.max(0, parseFloat(next) || 0);
        setDraft({ value: parsed, text: next });
        onChange(parsed);
      }}
      style={[styles.number, style]}
    />
  );
}

export function Field(props: TextInputProps) {
  const theme = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.textSecondary}
      {...props}
      style={[
        styles.field,
        { color: theme.text, borderColor: theme.border, backgroundColor: theme.background },
        props.style,
      ]}
    />
  );
}

export function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <Pressable style={styles.flex} accessibilityLabel="Close" onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: theme.backgroundElement, borderColor: theme.border }]}>
          <View style={styles.sheetHeader}>
            <ThemedText type="subtitle" style={styles.flex}>
              {title}
            </ThemedText>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  button: {
    minHeight: 52,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.four,
    flexDirection: 'row',
    gap: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chip: {
    minHeight: 40,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  segmented: { flexDirection: 'row', borderRadius: Radius.pill, padding: Spacing.half },
  segment: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.pill },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.pill },
  stepper: { alignItems: 'center', gap: Spacing.one },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  number: { width: 110, textAlign: 'center', fontFamily: Font.semibold, fontSize: 36, paddingVertical: 0 },
  field: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: Radius.small,
    paddingHorizontal: Spacing.three,
    fontFamily: Font.regular,
    fontSize: 16,
    minWidth: 0,
  },
  scrim: { flex: 1, backgroundColor: 'rgba(2,6,18,0.7)' },
  sheet: {
    maxHeight: '80%',
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
    borderWidth: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', padding: Spacing.three, paddingBottom: Spacing.two },
  sheetBody: { padding: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.two },
});
