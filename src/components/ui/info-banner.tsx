import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type BannerTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'accent';

const BACKGROUND: Record<BannerTone, ThemeColor> = {
  neutral: 'backgroundElement',
  brand: 'brandMuted',
  success: 'successMuted',
  warning: 'warningMuted',
  danger: 'dangerMuted',
  accent: 'accentMuted',
};

const FOREGROUND: Record<BannerTone, ThemeColor> = {
  neutral: 'textSecondary',
  brand: 'brand',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
  accent: 'accent',
};

type InfoBannerProps = {
  title: string;
  message: string;
  tone?: BannerTone;
  icon?: IconName;
  action?: ReactNode;
};

export function InfoBanner({
  title,
  message,
  tone = 'neutral',
  icon = 'information-circle-outline',
  action,
}: InfoBannerProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme[BACKGROUND[tone]],
          borderLeftColor: theme[FOREGROUND[tone]],
        },
      ]}>
      <Icon name={icon} size={20} color={theme[FOREGROUND[tone]]} />
      <View style={styles.text}>
        <ThemedText type="smallBold" themeColor={FOREGROUND[tone]}>
          {title}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {message}
        </ThemedText>
        {action}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
    borderRadius: Radius.sm,
    borderLeftWidth: 3,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
