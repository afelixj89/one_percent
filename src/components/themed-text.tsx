import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Font, Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?:
    | 'default'
    | 'display'
    | 'title'
    | 'subtitle'
    | 'heading'
    | 'small'
    | 'smallBold'
    | 'caption'
    | 'stat'
    | 'link'
    | 'linkPrimary'
    | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  default: { fontFamily: Font.regular, fontSize: 16, lineHeight: 24 },
  display: { fontFamily: Font.semibold, fontSize: 48, lineHeight: 56, letterSpacing: -1.5 },
  title: { fontFamily: Font.semibold, fontSize: 28, lineHeight: 36, letterSpacing: -0.6 },
  subtitle: { fontFamily: Font.semibold, fontSize: 22, lineHeight: 30, letterSpacing: -0.3 },
  heading: { fontFamily: Font.medium, fontSize: 17, lineHeight: 24 },
  small: { fontFamily: Font.regular, fontSize: 14, lineHeight: 20 },
  smallBold: { fontFamily: Font.semibold, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: Font.regular, fontSize: 12, lineHeight: 16 },
  stat: { fontFamily: Font.semibold, fontSize: 24, lineHeight: 30, letterSpacing: -0.5 },
  link: { fontFamily: Font.medium, fontSize: 14, lineHeight: 30 },
  linkPrimary: { fontFamily: Font.medium, fontSize: 14, lineHeight: 30, color: '#5B95FF' },
  code: { fontFamily: Fonts.mono, fontWeight: Platform.select({ android: 700 }) ?? 500, fontSize: 12 },
});
