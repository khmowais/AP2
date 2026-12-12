import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { formatBandLabel, groupBands } from '@/domain/capabilities';
import type { Band } from '@/domain/types';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type CapabilityBadgesProps = {
  bands: readonly Band[];
  grouped?: boolean;
  size?: 'sm' | 'md';
};

/** Compact band chips. Grouped mode labels HF, VHF and UHF ranges. */
export function CapabilityBadges({ bands, grouped = false, size = 'md' }: CapabilityBadgesProps) {
  const theme = useTheme();

  if (bands.length === 0) {
    return (
      <ThemedText type="caption" themeColor="textSecondary">
        No bands listed
      </ThemedText>
    );
  }

  if (!grouped) {
    return (
      <View style={styles.row}>
        {[...bands].map((band) => (
          <View
            key={band}
            style={[
              styles.chip,
              size === 'sm' && styles.chipSm,
              { borderColor: theme.border, backgroundColor: theme.backgroundElement },
            ]}>
            <ThemedText type="caption" style={styles.chipText}>
              {formatBandLabel(band)}
            </ThemedText>
          </View>
        ))}
      </View>
    );
  }

  const groups = groupBands(bands);
  const rows: { label: string; bands: Band[] }[] = [
    { label: 'HF', bands: groups.hf },
    { label: 'VHF', bands: groups.vhf },
    { label: 'UHF', bands: groups.uhf },
  ];

  return (
    <View style={styles.groups}>
      {rows
        .filter((row) => row.bands.length > 0)
        .map((row) => (
          <View key={row.label} style={styles.groupRow}>
            <ThemedText type="label" themeColor="textSecondary" style={styles.groupLabel}>
              {row.label}
            </ThemedText>
            <View style={styles.row}>
              {row.bands.map((band) => (
                <View
                  key={band}
                  style={[
                    styles.chip,
                    { borderColor: theme.border, backgroundColor: theme.backgroundElement },
                  ]}>
                  <ThemedText type="caption" style={styles.chipText}>
                    {formatBandLabel(band)}
                  </ThemedText>
                </View>
              ))}
            </View>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  groups: {
    gap: Spacing.two,
  },
  groupRow: {
    gap: 5,
  },
  groupLabel: {
    fontSize: 9,
  },
  chip: {
    borderRadius: Radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  chipSm: {
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  chipText: {
    fontWeight: '600',
  },
});
