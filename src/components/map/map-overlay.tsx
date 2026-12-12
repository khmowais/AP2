import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import {
  TERRAIN_ATTRIBUTION,
  TERRAIN_LEGEND,
} from '@/data/map/terrain';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type MapControlsProps = {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
};

export const MapControls = memo(function MapControls({ onZoomIn, onZoomOut, onReset }: MapControlsProps) {
  return (
    <View style={styles.controls} pointerEvents="box-none">
      <MapControl icon="add" label="Zoom in" onPress={onZoomIn} />
      <MapControl icon="remove" label="Zoom out" onPress={onZoomOut} />
      <MapControl icon="scan-outline" label="Reset map view" text="Reset" onPress={onReset} />
    </View>
  );
});

export const MapLegend = memo(function MapLegend({
  contourInterval,
}: {
  contourInterval: number;
}) {
  const theme = useTheme();

  return (
    <View style={styles.legend} pointerEvents="none">
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: theme.brand }]} />
          <ThemedText type="caption" themeColor="mapLabel">
            Operators
          </ThemedText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendSquare, { backgroundColor: theme.accent }]} />
          <ThemedText type="caption" themeColor="mapLabel">
            Repeaters
          </ThemedText>
        </View>
      </View>
      <View style={styles.terrainLegend}>
        <View style={styles.terrainRamp}>
          {TERRAIN_LEGEND.map((stop) => (
            <View
              key={stop.label}
              style={[styles.terrainRampSegment, { backgroundColor: stop.color }]}
            />
          ))}
        </View>
        <ThemedText type="caption" themeColor="mapLabel">
          0–8,000 m · {contourInterval} m contours
        </ThemedText>
      </View>
      <ThemedText type="caption" themeColor="mapLabel" style={styles.attributionText}>
        {TERRAIN_ATTRIBUTION} · boundaries geoBoundaries (ODbL)
      </ThemedText>
    </View>
  );
});

function MapControl({
  icon,
  label,
  text,
  onPress,
}: {
  icon: IconName;
  label: string;
  text?: string;
  onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        styles.controlButton,
        text && styles.controlButtonWide,
        { backgroundColor: theme.card, borderColor: theme.border },
        pressed && styles.controlPressed,
      ]}>
      <Icon name={icon} size={text ? 20 : 23} color={theme.text} />
      {text ? (
        <ThemedText type="caption" themeColor="text" style={styles.controlText}>
          {text}
        </ThemedText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  controls: {
    position: 'absolute',
    top: Spacing.three,
    right: Spacing.three,
    gap: Spacing.two,
  },
  controlButton: {
    width: 46,
    height: 46,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlButtonWide: {
    width: 'auto',
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
  },
  controlText: {
    fontWeight: '700',
  },
  controlPressed: {
    opacity: 0.7,
  },
  legend: {
    position: 'absolute',
    left: Spacing.two,
    bottom: Spacing.two,
    gap: 3,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendSquare: {
    width: 7,
    height: 7,
    borderRadius: 1,
  },
  terrainLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  terrainRamp: {
    flexDirection: 'row',
    width: 74,
    height: 6,
    borderRadius: 2,
    overflow: 'hidden',
  },
  terrainRampSegment: {
    flex: 1,
  },
  attributionText: {
    opacity: 0.8,
  },
});
