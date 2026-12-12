import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { activityLabel, findRepeaterActivity } from '@/domain/activity';
import { formatFrequency, formatLocation, formatOffset, formatTone } from '@/domain/format';
import type { Repeater } from '@/domain/types';
import { useActivity } from '@/providers/activity-provider';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type RepeaterRowProps = {
  repeater: Repeater;
  onPress: () => void;
};

export function RepeaterRow({ repeater, onPress }: RepeaterRowProps) {
  const theme = useTheme();
  const { activity } = useActivity();
  const liveEntry = findRepeaterActivity(activity, repeater.id);
  const offset = formatOffset(repeater.offsetMHz);
  const tone = formatTone(repeater);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${repeater.callsign} repeater, ${formatFrequency(
        repeater.outputFrequencyMHz,
      )}, ${repeater.city}, ${repeater.verificationStatus}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.line}>
        <ThemedText type="code" themeColor="accent" style={styles.callsign}>
          {repeater.callsign}
        </ThemedText>
        {liveEntry?.status === 'active' ? (
          <View style={styles.live}>
            <View style={[styles.dot, { backgroundColor: theme.success }]} />
            <ThemedText type="label" themeColor="success">
              {activityLabel(liveEntry.status)}
            </ThemedText>
          </View>
        ) : (
          <ThemedText
            type="label"
            themeColor={repeater.verificationStatus === 'unverified' ? 'warning' : 'success'}>
            {repeater.verificationStatus === 'unverified' ? 'Unverified' : 'Verified'}
          </ThemedText>
        )}
      </View>

      <View style={styles.frequencyLine}>
        <ThemedText type="code" style={styles.frequency}>
          {formatFrequency(repeater.outputFrequencyMHz)}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {[offset, repeater.mode, repeater.band].filter(Boolean).join(' · ')}
        </ThemedText>
      </View>

      <View style={styles.line}>
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1} style={styles.location}>
          {formatLocation(repeater)}
          {tone ? ` · ${tone}` : ''}
        </ThemedText>
        <ThemedText type="default" themeColor="textSecondary" style={styles.chevron}>
          ›
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 5,
    paddingHorizontal: Spacing.three,
    paddingVertical: 14,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  callsign: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  live: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  frequencyLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  frequency: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0,
  },
  location: {
    flex: 1,
  },
  chevron: {
    fontSize: 20,
    lineHeight: 20,
  },
});
