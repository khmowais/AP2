import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { formatDistanceKm } from '@/domain/distance';
import { formatLocation } from '@/domain/format';
import type { Operator } from '@/domain/types';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const REGION_CODES: Record<string, string> = {
  'Islamabad Capital Territory': 'ICT',
  Punjab: 'PUN',
  'Khyber Pakhtunkhwa': 'KPK',
  Sindh: 'SIN',
  Balochistan: 'BAL',
  'Gilgit-Baltistan': 'GB',
  'Azad Kashmir': 'AJK',
};

type OperatorRowProps = {
  operator: Operator;
  distanceKm?: number;
  onPress: () => void;
  showOverseas?: boolean;
};

export function OperatorRow({ operator, distanceKm, onPress, showOverseas = true }: OperatorRowProps) {
  const theme = useTheme();
  const locationLabel = formatLocation(operator);
  const isOverseas = operator.countryCode !== 'PK';
  const regionCode = isOverseas
    ? operator.countryCode
    : REGION_CODES[operator.region ?? ''] ?? 'PK';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${operator.callsign}, ${operator.name}, ${locationLabel}${
        distanceKm === undefined ? '' : `, ${formatDistanceKm(distanceKm)} away`
      }`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.callsignColumn}>
        <ThemedText type="code" themeColor="brand" numberOfLines={1} style={styles.callsign}>
          {operator.callsign}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {distanceKm === undefined ? regionCode : formatDistanceKm(distanceKm)}
        </ThemedText>
      </View>

      <View style={styles.details}>
        <ThemedText type="smallBold" numberOfLines={1}>
          {operator.name}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
          {locationLabel}
        </ThemedText>
        {isOverseas && showOverseas ? (
          <ThemedText type="label" themeColor="accent" style={styles.overseas}>
            Overseas member
          </ThemedText>
        ) : null}
      </View>

      <ThemedText type="default" themeColor="textSecondary" style={styles.chevron}>
        ›
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: 11,
  },
  callsignColumn: {
    width: 104,
    gap: 1,
  },
  callsign: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  details: {
    flex: 1,
    gap: 1,
  },
  overseas: {
    marginTop: 2,
  },
  chevron: {
    fontSize: 20,
    lineHeight: 20,
  },
});
