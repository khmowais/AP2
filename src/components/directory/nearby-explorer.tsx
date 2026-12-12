import { useMemo, useState } from 'react';
import { FlatList, Linking, ScrollView, StyleSheet, View } from 'react-native';

import { OperatorRow } from '@/components/directory/operator-row';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { InfoBanner } from '@/components/ui/info-banner';
import { SectionTitle } from '@/components/ui/section-title';
import { appConfig } from '@/constants/config';
import { Spacing } from '@/constants/theme';
import { operatorsWithinRadius } from '@/domain/distance';
import type { Coordinate, Operator } from '@/domain/types';
import { useUserLocation } from '@/hooks/use-user-location';

type NearbyExplorerProps = {
  operators: readonly Operator[];
  onSelectOperator: (operator: Operator) => void;
  onContactOperator?: (operator: Operator) => void;
};

type Origin = {
  coordinate: Coordinate;
  label: string;
  detail: string;
  kind: 'device' | 'city';
};

export function NearbyExplorer({
  operators,
  onSelectOperator,
  onContactOperator,
}: NearbyExplorerProps) {
  const location = useUserLocation();
  const [origin, setOrigin] = useState<Origin | null>(null);
  const [radiusKm, setRadiusKm] = useState<number>(appConfig.defaultNearbyRadiusKm);

  const cities = useMemo(() => {
    const map = new Map<
      string,
      { key: string; city: string; region: string; coordinate: Coordinate; count: number }
    >();

    for (const operator of operators) {
      if (!operator.location || operator.countryCode !== 'PK') continue;

      const key = `${operator.city}|${operator.region ?? ''}|${operator.location.latitude}|${operator.location.longitude}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          key,
          city: operator.city,
          region: operator.region ?? '',
          coordinate: operator.location,
          count: 1,
        });
      }
    }

    return [...map.values()].sort(
      (left, right) => right.count - left.count || left.city.localeCompare(right.city),
    );
  }, [operators]);

  const results = useMemo(() => {
    if (!origin) return [];
    return operatorsWithinRadius(operators, origin.coordinate, radiusKm);
  }, [operators, origin, radiusKm]);

  const handleUseLocation = async () => {
    const coordinate = await location.requestLocation();
    if (!coordinate) return;
    setOrigin({
      coordinate,
      label: 'Your location',
      detail: 'Kept on this device',
      kind: 'device',
    });
  };

  const header = (
    <View style={styles.header}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.intro}>
        Choose a city or use your current location. Distances are straight-line estimates from
        city-centre coordinates, not road distances.
      </ThemedText>

      <Button
        label={location.status === 'requesting' ? 'Locating…' : 'Use my location'}
        icon="locate-outline"
        variant="secondary"
        loading={location.status === 'requesting'}
        onPress={() => {
          void handleUseLocation();
        }}
      />

      {location.error ? (
        <InfoBanner
          tone="warning"
          icon="location-outline"
          title="Location unavailable"
          message={location.error}
          action={
            !location.canAskAgain ? (
              <Button
                label="Open system settings"
                variant="ghost"
                onPress={() => {
                  void Linking.openSettings();
                }}
                style={styles.settingsButton}
              />
            ) : undefined
          }
        />
      ) : null}

      <View style={styles.citySection}>
        <SectionTitle title="City" caption={`${cities.length} mapped locations`} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
          {cities.map((city) => {
            const isSelected =
              origin?.kind === 'city' && origin.label === city.city && origin.detail === city.region;
            return (
              <Chip
                key={city.key}
                label={city.city}
                count={city.count}
                selected={isSelected}
                variant="quiet"
                onPress={() =>
                  setOrigin({
                    coordinate: city.coordinate,
                    label: city.city,
                    detail: city.region,
                    kind: 'city',
                  })
                }
              />
            );
          })}
        </ScrollView>
      </View>

      {origin ? (
        <View style={styles.radiusSection}>
          <SectionTitle
            title={`Within ${radiusKm} km`}
            caption={`${origin.label}${origin.detail ? ` · ${origin.detail}` : ''}`}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}>
            {appConfig.nearbyRadiusOptionsKm.map((option) => (
              <Chip
                key={option}
                label={`${option} km`}
                selected={radiusKm === option}
                onPress={() => setRadiusKm(option)}
              />
            ))}
          </ScrollView>

          <View style={styles.resultSummary}>
            <ThemedText type="code" style={styles.resultCount}>
              {results.length}
            </ThemedText>
            <View>
              <ThemedText type="smallBold">
                operator{results.length === 1 ? '' : 's'} nearby
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                Nearest first
              </ThemedText>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );

  return (
    <FlatList
      data={results}
      keyExtractor={(operator) => operator.id}
      renderItem={({ item }) => (
        <OperatorRow
          operator={item}
          distanceKm={item.distanceKm}
          onPress={() => onSelectOperator(item)}
          onContact={onContactOperator ? () => onContactOperator(item) : undefined}
        />
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={
        origin ? (
          <EmptyState
            icon="people-outline"
            title="No operators in this radius"
            message={`No mapped callsigns are within ${radiusKm} km of ${origin.label}. Try a wider radius or another city.`}
            actionLabel={radiusKm < 250 ? 'Widen to 250 km' : undefined}
            onAction={radiusKm < 250 ? () => setRadiusKm(250) : undefined}
          />
        ) : undefined
      }
      contentContainerStyle={styles.listContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      initialNumToRender={14}
      maxToRenderPerBatch={12}
      windowSize={7}
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: 120,
  },
  header: {
    gap: Spacing.three,
    padding: Spacing.three,
    paddingBottom: Spacing.two,
  },
  intro: {
    maxWidth: 560,
  },
  settingsButton: {
    alignSelf: 'flex-start',
    marginTop: Spacing.one,
    minHeight: 34,
    paddingHorizontal: Spacing.two,
  },
  citySection: {
    gap: Spacing.two,
  },
  chipRow: {
    gap: Spacing.three,
    paddingVertical: Spacing.one,
  },
  radiusSection: {
    gap: Spacing.two,
  },
  resultSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  resultCount: {
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '700',
  },
});
