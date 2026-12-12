import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'accent';

const TONE_BACKGROUND: Record<BadgeTone, ThemeColor> = {
  neutral: 'backgroundElement',
  brand: 'brandMuted',
  success: 'successMuted',
  warning: 'warningMuted',
  danger: 'dangerMuted',
  accent: 'accentMuted',
};

const TONE_TEXT: Record<BadgeTone, ThemeColor> = {
  neutral: 'textSecondary',
  brand: 'brand',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  accent: 'accent',
};

type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
};

export function Badge({ label, tone = 'neutral', dot = false }: BadgeProps) {
  const theme = useTheme();

  return (
    <View style={[styles.badge, { backgroundColor: theme[TONE_BACKGROUND[tone]] }]}>
      {dot ? <View style={[styles.dot, { backgroundColor: theme[TONE_TEXT[tone]] }]} /> : null}
      <ThemedText type="caption" themeColor={TONE_TEXT[tone]} style={styles.label}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    alignSelf: 'flex-start',
    borderRadius: Radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  label: {
    fontWeight: '700',
    fontSize: 9,
    lineHeight: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
});
