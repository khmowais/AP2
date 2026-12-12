import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { capabilitySummary } from '@/domain/capabilities';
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
  onContact?: () => void;
  showOverseas?: boolean;
};

export function OperatorRow({
  operator,
  distanceKm,
  onPress,
  onContact,
  showOverseas = true,
}: OperatorRowProps) {
  const theme = useTheme();
  const locationLabel = formatLocation(operator);
  const isOverseas = operator.countryCode !== 'PK';
  const regionCode = isOverseas
    ? operator.countryCode
    : REGION_CODES[operator.region ?? ''] ?? 'PK';
  const bands = capabilitySummary(operator.capabilities, 3);
  const canContact = Boolean(operator.phone && onContact);

  return (
    <View style={styles.container}>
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
          {bands ? (
            <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
              {bands}
            </ThemedText>
          ) : isOverseas && showOverseas ? (
            <ThemedText type="label" themeColor="accent" style={styles.overseas}>
              Overseas member
            </ThemedText>
          ) : null}
        </View>

        {canContact ? null : (
          <ThemedText type="default" themeColor="textSecondary" style={styles.chevron}>
            ›
          </ThemedText>
        )}
      </Pressable>

      {canContact ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Contact ${operator.callsign}`}
          onPress={onContact}
          style={({ pressed }) => [
            styles.contactButton,
            { borderColor: theme.border, backgroundColor: theme.card },
            pressed && styles.pressed,
          ]}>
          <Icon name="call-outline" size={20} color={theme.brand} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: Spacing.three,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two,
    paddingVertical: 14,
  },
  callsignColumn: {
    width: 128,
    gap: 1,
  },
  callsign: {
    fontSize: 14,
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
  contactButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
