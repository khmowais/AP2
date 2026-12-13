import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { activityLabel, findRepeaterActivity } from '@/domain/activity';
import { formatFrequency, formatLocation, formatOffset, formatTone } from '@/domain/format';
import type { Repeater } from '@/domain/types';
import { Radius, Spacing } from '@/constants/theme';
import { useActivity } from '@/providers/activity-provider';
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
  const active = liveEntry?.status === 'active';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${repeater.callsign} repeater, ${formatFrequency(
        repeater.outputFrequencyMHz,
      )}, ${repeater.city}, ${repeater.verificationStatus}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.border },
        pressed && styles.pressed,
      ]}>
      <View style={styles.topLine}>
        <ThemedText type="code" themeColor="accent" style={styles.callsign}>
          {repeater.callsign}
        </ThemedText>
        <View style={styles.status}>
          {active ? <View style={[styles.dot, { backgroundColor: theme.success }]} /> : null}
          <ThemedText
            type="label"
            themeColor={
              active
                ? 'success'
                : repeater.verificationStatus === 'unverified'
                  ? 'warning'
                  : 'success'
            }>
            {active
              ? activityLabel(liveEntry.status)
              : repeater.verificationStatus === 'unverified'
                ? 'Unverified'
                : 'Verified'}
          </ThemedText>
        </View>
      </View>

      <View style={styles.frequencyLine}>
        <ThemedText type="code" style={styles.frequency}>
          {formatFrequency(repeater.outputFrequencyMHz)}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {[offset, repeater.mode, repeater.band].filter(Boolean).join(' · ')}
        </ThemedText>
      </View>

      <View style={styles.bottomLine}>
        <View style={styles.location}>
          <Icon name="location-outline" size={14} color={theme.textSecondary} />
          <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
            {formatLocation(repeater)}
            {tone ? ` · ${tone}` : ''}
          </ThemedText>
        </View>
        <Icon name="arrow-forward" size={16} color={theme.textSecondary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 6,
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
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  frequencyLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  frequency: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  bottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  location: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
});
