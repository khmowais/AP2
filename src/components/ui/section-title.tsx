import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type SectionTitleProps = {
  title: string;
  caption?: string;
  action?: ReactNode;
};

export function SectionTitle({ title, caption, action }: SectionTitleProps) {
  const theme = useTheme();

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <ThemedText type="label" themeColor="textSecondary" accessibilityRole="header">
          {title}
        </ThemedText>
        {action}
      </View>
      {caption ? (
        <ThemedText type="caption" themeColor="textSecondary">
          {caption}
        </ThemedText>
      ) : null}
      <View style={[styles.rule, { backgroundColor: theme.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 3,
    paddingTop: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    marginTop: Spacing.one,
  },
});
