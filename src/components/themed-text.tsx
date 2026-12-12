import { StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?:
    | 'default'
    | 'display'
    | 'title'
    | 'subtitle'
    | 'heading'
    | 'subheading'
    | 'small'
    | 'smallBold'
    | 'caption'
    | 'label'
    | 'link'
    | 'linkPrimary'
    | 'button'
    | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  display: {
    fontFamily: Fonts.serif,
    fontSize: 38,
    lineHeight: 44,
    fontWeight: '600',
    letterSpacing: -0.7,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 40,
    lineHeight: 50,
    fontWeight: '600',
    letterSpacing: -0.8,
  },
  subtitle: {
    fontFamily: Fonts.serif,
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '600',
  },
  heading: {
    fontFamily: Fonts.serif,
    fontSize: 30,
    lineHeight: 42,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  subheading: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  label: {
    fontSize: 11,
    lineHeight: 17,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  small: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '400',
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 22,
    fontWeight: '700',
  },
  caption: {
    fontSize: 12,
    lineHeight: 19,
    fontWeight: '500',
  },
  default: {
    fontSize: 16,
    lineHeight: 25,
    fontWeight: '400',
  },
  button: {
    fontSize: 15,
    lineHeight: 23,
    fontWeight: '700',
  },
  link: {
    lineHeight: 24,
    fontSize: 14,
  },
  linkPrimary: {
    lineHeight: 24,
    fontSize: 14,
    color: '#3c87f7',
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: '700',
    fontSize: 13,
    letterSpacing: 0.1,
  },
});
