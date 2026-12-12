import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type HeaderProps = {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  action?: ReactNode;
};

export function Header({ title, subtitle, eyebrow, action }: HeaderProps) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      {eyebrow ? (
        <ThemedText type="label" themeColor="textSecondary">
          {eyebrow}
        </ThemedText>
      ) : null}
      <View style={styles.titleRow}>
        <ThemedText type="heading" accessibilityRole="header" style={styles.title}>
          {title}
        </ThemedText>
        {action ? <View style={styles.action}>{action}</View> : null}
      </View>
      {subtitle ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.subtitle}>
          {subtitle}
        </ThemedText>
      ) : null}
      <View style={[styles.rule, { backgroundColor: theme.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  title: {
    flex: 1,
  },
  subtitle: {
    maxWidth: 520,
  },
  action: {
    paddingBottom: 3,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    marginTop: Spacing.two,
  },
});
