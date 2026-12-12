import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { formatRelativeTime } from '@/domain/activity';
import { useActivity } from '@/providers/activity-provider';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

/** Compact live-status line for list screens; the detail screen keeps the full explanation. */
export function LiveStatusLine() {
  const activity = useActivity();
  const now = useNow();
  const theme = useTheme();

  if (activity.status === 'not-configured') {
    return (
      <View style={styles.line}>
        <Icon name="radio-outline" size={15} color={theme.textSecondary} />
        <ThemedText type="caption" themeColor="textSecondary" style={styles.text}>
          Live activity not connected. Static repeater data remains available offline.
        </ThemedText>
      </View>
    );
  }

  if (activity.status === 'loading') {
    return (
      <View style={styles.line}>
        <Icon name="sync-outline" size={15} color={theme.textSecondary} />
        <ThemedText type="caption" themeColor="textSecondary" style={styles.text}>
          Connecting to the repeater control system…
        </ThemedText>
      </View>
    );
  }

  if (activity.status === 'live') {
    return (
      <View style={styles.line}>
        <View style={[styles.dot, { backgroundColor: theme.success }]} />
        <ThemedText type="caption" themeColor="success" style={styles.text}>
          Live
          {activity.activity?.generatedAt
            ? ` · updated ${formatRelativeTime(activity.activity.generatedAt, now)}`
            : ''}
          {activity.activity?.source ? ` · ${activity.activity.source}` : ''}
        </ThemedText>
      </View>
    );
  }

  const message =
    activity.status === 'offline'
      ? 'Live activity is unavailable offline.'
      : activity.status === 'stale'
        ? 'Showing the last known activity.'
        : activity.error ?? 'Live activity is temporarily unavailable.';

  return (
    <View style={styles.line}>
      <Icon name="alert-circle-outline" size={15} color={theme.warning} />
      <ThemedText type="caption" themeColor="textSecondary" style={styles.text}>
        {message}
      </ThemedText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retry live activity"
        onPress={() => {
          void activity.refresh();
        }}
        hitSlop={8}>
        <ThemedText type="caption" themeColor="brand">
          Retry
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  text: {
    flex: 1,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
