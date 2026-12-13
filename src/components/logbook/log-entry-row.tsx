import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { formatLogDate, logEntryDetail, type LogEntry } from '@/domain/logbook';
import { useTheme } from '@/hooks/use-theme';

export function LogEntryRow({
  entry,
  onPress,
}: {
  entry: LogEntry;
  onPress: () => void;
}) {
  const theme = useTheme();
  const detail = logEntryDetail(entry);
  const reports =
    entry.rstSent || entry.rstReceived
      ? [entry.rstSent ? `sent ${entry.rstSent}` : null, entry.rstReceived ? `received ${entry.rstReceived}` : null]
          .filter(Boolean)
          .join(' · ')
      : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${entry.callsign}, ${formatLogDate(entry.date)}${detail ? `, ${detail}` : ''}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.border },
        pressed && styles.pressed,
      ]}>
      <View style={styles.topLine}>
        <ThemedText type="code" themeColor="brand" style={styles.callsign}>
          {entry.callsign}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {formatLogDate(entry.date)}
        </ThemedText>
      </View>

      {detail || reports ? (
        <View style={styles.metaLine}>
          {detail ? (
            <ThemedText type="small" themeColor="textSecondary">
              {detail}
            </ThemedText>
          ) : null}
          {reports ? (
            <ThemedText type="caption" themeColor="textSecondary">
              RST {reports}
            </ThemedText>
          ) : null}
        </View>
      ) : null}

      {entry.notes ? (
        <ThemedText type="small" numberOfLines={2}>
          {entry.notes}
        </ThemedText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 5,
    marginHorizontal: Spacing.three,
    marginBottom: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.7,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  callsign: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  metaLine: {
    gap: 1,
  },
});
