import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { OperatorRow } from '@/components/directory/operator-row';
import { RadioMap, type OperatorSelection } from '@/components/map/radio-map';
import { UpdateBanner } from '@/components/updates/update-banner';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Header } from '@/components/ui/header';
import { Icon } from '@/components/ui/icon';
import { InfoBanner } from '@/components/ui/info-banner';
import { Screen } from '@/components/ui/screen';
import { Spacing, Radius } from '@/constants/theme';
import { activityLabel, findRepeaterActivity } from '@/domain/activity';
import { operatorsWithinRadius } from '@/domain/distance';
import {
  formatFrequency,
  formatLocation,
  formatTone,
} from '@/domain/format';
import { findExactCallsign } from '@/domain/search';
import type { Coordinate, Operator, Repeater } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useUserLocation } from '@/hooks/use-user-location';
import { useActivity } from '@/providers/activity-provider';
import { useDirectory } from '@/providers/directory-provider';
import { useContact } from '@/providers/contact-provider';

type MapFilter = 'all' | 'operators' | 'repeaters';

type MapSheet =
  | {
      kind: 'operators';
      title: string;
      subtitle: string;
      operators: Operator[];
    }
  | { kind: 'repeater'; repeater: Repeater };

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function MapScreen() {
  const theme = useTheme();
  const { operators, repeaters } = useDirectory();
  const { openContact } = useContact();
  const { activity } = useActivity();
  const hasData = operators.length > 0 || repeaters.length > 0;
  const location = useUserLocation();
  const params = useLocalSearchParams<{
    focusCallsign?: string;
    focusRepeater?: string;
  }>();

  const [filter, setFilter] = useState<MapFilter>('all');
  const [sheet, setSheet] = useState<MapSheet | null>(null);
  const [focus, setFocus] = useState<{ coordinate: Coordinate; label: string } | null>(null);
  const [userLocation, setUserLocation] = useState<Coordinate | null>(null);

  const focusCallsign = firstParam(params.focusCallsign);
  const focusRepeaterId = firstParam(params.focusRepeater);

  useEffect(() => {
    if (!focusCallsign) return;

    const operator = findExactCallsign(operators, focusCallsign);
    if (!operator) return;

    if (!operator.location) {
      // Deep-link parameters are an external navigation event.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSheet({
        kind: 'operators',
        title: operator.callsign,
        subtitle: `${operator.name} · location not mapped`,
        operators: [operator],
      });
      return;
    }

    const sameCity = operators.filter(
      (candidate) =>
        candidate.city === operator.city &&
        candidate.region === operator.region &&
        candidate.countryCode === operator.countryCode,
    );

    setFocus({ coordinate: operator.location, label: operator.city });
    setSheet({
      kind: 'operators',
      title: operator.city,
      subtitle: `${sameCity.length} operator${sameCity.length === 1 ? '' : 's'} in this city`,
      operators: sameCity,
    });
  }, [focusCallsign, operators]);

  useEffect(() => {
    if (!focusRepeaterId) return;

    const repeater = repeaters.find((candidate) => candidate.id === focusRepeaterId);
    if (!repeater) return;

    // Deep-link parameters are an external navigation event.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFocus({ coordinate: repeater.location, label: repeater.city });
    setSheet({ kind: 'repeater', repeater });
  }, [focusRepeaterId, repeaters]);

  const visibleOperators = useMemo(
    () => (filter === 'repeaters' ? [] : [...operators]),
    [filter, operators],
  );
  const visibleRepeaters = useMemo(
    () => (filter === 'operators' ? [] : [...repeaters]),
    [filter, repeaters],
  );

  const handleSelectOperators = (selection: OperatorSelection) => {
    setSheet({
      kind: 'operators',
      title: selection.title,
      subtitle: selection.subtitle,
      operators: selection.operators,
    });
  };

  const handleSelectRepeater = (repeater: Repeater) => {
    setSheet({ kind: 'repeater', repeater });
  };

  const handleNearMe = async () => {
    const coordinate = await location.requestLocation();
    if (!coordinate) return;

    setUserLocation(coordinate);
    setFocus({ coordinate, label: 'Your location' });

    const nearest = operatorsWithinRadius(operators, coordinate, 100).slice(0, 20);
    setSheet({
      kind: 'operators',
      title: 'Near you',
      subtitle:
        nearest.length > 0
          ? `${nearest.length} mapped operator${nearest.length === 1 ? '' : 's'} within 100 km`
          : 'No mapped operators within 100 km',
      operators: nearest,
    });
  };

  const activeFilterCount =
    filter === 'all' ? operators.length + repeaters.length : filter === 'operators' ? operators.length : repeaters.length;

  return (
    <Screen style={styles.screen}>
      <Header
        eyebrow="AP2 Directory · Pakistan"
        title="Map"
        subtitle={`${operators.length} ${operators.length === 1 ? 'callsign' : 'callsigns'} · ${repeaters.length} ${repeaters.length === 1 ? 'repeater' : 'repeaters'} · city-level locations`}
      />

      <UpdateBanner />

      <View style={styles.toolbar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.toolbarContent}>
          <Chip
            label="All"
            count={activeFilterCount}
            selected={filter === 'all'}
            variant="quiet"
            onPress={() => setFilter('all')}
          />
          <Chip
            label="Operators"
            count={operators.length}
            selected={filter === 'operators'}
            variant="quiet"
            onPress={() => setFilter('operators')}
          />
          <Chip
            label="Repeaters"
            count={repeaters.length}
            selected={filter === 'repeaters'}
            variant="quiet"
            onPress={() => setFilter('repeaters')}
          />
        </ScrollView>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Find operators near me"
          accessibilityHint="Requests foreground location permission and shows nearby operators"
          onPress={() => {
            void handleNearMe();
          }}
          disabled={location.status === 'requesting'}
          style={({ pressed }) => [
            styles.nearButton,
            { backgroundColor: theme.brand, borderColor: theme.brand },
            pressed && styles.pressed,
          ]}>
          {location.status === 'requesting' ? (
            <ActivityIndicator size="small" color={theme.onBrand} />
          ) : (
            <Icon name="locate" size={18} color={theme.onBrand} />
          )}
        </Pressable>
      </View>

      {location.error ? (
        <View style={styles.errorBanner}>
          <InfoBanner
            tone="warning"
            icon="location-outline"
            title="Location unavailable"
            message={location.error}
          />
        </View>
      ) : null}

      <View style={styles.mapArea}>
        <RadioMap
          operators={visibleOperators}
          repeaters={visibleRepeaters}
          activity={activity}
          userLocation={userLocation}
          focus={focus}
          onSelectOperators={handleSelectOperators}
          onSelectRepeater={handleSelectRepeater}
        />

        {sheet ? (
          <View
            style={[
              styles.sheet,
              { backgroundColor: theme.card, borderColor: theme.border },
            ]}>
            <View style={[styles.sheetHandle, { backgroundColor: theme.border }]} />
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleGroup}>
                <ThemedText type="subheading" numberOfLines={1}>
                  {sheet.kind === 'operators' ? sheet.title : sheet.repeater.callsign}
                </ThemedText>
                <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                  {sheet.kind === 'operators'
                    ? sheet.subtitle
                    : `${formatLocation(sheet.repeater)} · ${sheet.repeater.mode} ${sheet.repeater.band}`}
                </ThemedText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close map details"
                hitSlop={10}
                onPress={() => setSheet(null)}
                style={({ pressed }) => pressed && styles.pressed}>
                <Icon name="close" size={20} color={theme.textSecondary} />
              </Pressable>
            </View>

            {sheet.kind === 'operators' ? (
              sheet.operators.length > 0 ? (
                <ScrollView
                  style={styles.operatorList}
                  contentContainerStyle={styles.operatorListContent}
                  showsVerticalScrollIndicator={false}>
                  {sheet.operators.map((operator) => (
                    <OperatorRow
                      key={operator.id}
                      operator={operator}
                      onPress={() =>
                        router.push({
                          pathname: '/operator/[callsign]',
                          params: { callsign: operator.callsign },
                        })
                      }
                      onContact={() => openContact(operator)}
                    />
                  ))}
                </ScrollView>
              ) : (
                <View style={styles.emptySheet}>
                  <Icon name="people-outline" size={24} color={theme.textSecondary} />
                  <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
                    No mapped operators in this area. Pick a city in Directory → Nearby, or widen
                    the radius there.
                  </ThemedText>
                </View>
              )
            ) : (
              <View style={styles.repeaterSheet}>
                <View style={styles.repeaterStats}>
                  <View style={styles.repeaterStat}>
                    <ThemedText type="caption" themeColor="textSecondary">
                      Output
                    </ThemedText>
                    <ThemedText type="smallBold">
                      {formatFrequency(sheet.repeater.outputFrequencyMHz)}
                    </ThemedText>
                  </View>
                  <View style={styles.repeaterStat}>
                    <ThemedText type="caption" themeColor="textSecondary">
                      Tone
                    </ThemedText>
                    <ThemedText type="smallBold">{formatTone(sheet.repeater) ?? 'None listed'}</ThemedText>
                  </View>
                  <View style={styles.repeaterStat}>
                    <ThemedText type="caption" themeColor="textSecondary">
                      Live status
                    </ThemedText>
                    <ThemedText type="smallBold">
                      {activityLabel(findRepeaterActivity(activity, sheet.repeater.id)?.status)}
                    </ThemedText>
                  </View>
                </View>
                <View style={styles.repeaterActions}>
                  <Button
                    label="Repeater details"
                    icon="arrow-forward"
                    onPress={() =>
                      router.push({
                        pathname: '/repeater/[id]',
                        params: { id: sheet.repeater.id },
                      })
                    }
                    style={styles.sheetButton}
                  />
                  <Button
                    label="Close"
                    variant="ghost"
                    onPress={() => setSheet(null)}
                    style={styles.sheetButton}
                  />
                </View>
              </View>
            )}
          </View>
        ) : null}
        {!hasData ? (
          <View style={styles.emptyOverlay} pointerEvents="box-none">
            <View
              style={[styles.emptyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Icon name="database-outline" size={22} color={theme.textSecondary} />
              <ThemedText type="subheading">No directory data</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.emptyMessage}>
                Import a CSV or configure the private remote source. The app ships with no operator
                or repeater records.
              </ThemedText>
              <Button
                label="Open data settings"
                icon="download-outline"
                onPress={() => router.push('/data')}
              />
            </View>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.three,
    paddingBottom: Spacing.two,
  },
  toolbarContent: {
    gap: Spacing.two,
    paddingRight: Spacing.two,
  },
  nearButton: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  errorBanner: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  mapArea: {
    flex: 1,
    overflow: 'hidden',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '52%',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: 2,
  },
  emptyOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.three,
  },
  emptyCard: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
    width: '100%',
    maxWidth: 420,
  },
  emptyMessage: {
    maxWidth: 420,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 6,
    marginBottom: 2,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  sheetTitleGroup: {
    flex: 1,
    gap: 1,
  },
  operatorList: {
    maxHeight: 300,
  },
  operatorListContent: {
    paddingHorizontal: Spacing.two,
    paddingBottom: Spacing.four,
  },
  emptySheet: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
  },
  emptyText: {
    flex: 1,
  },
  repeaterSheet: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
  },
  repeaterStats: {
    flexDirection: 'row',
    gap: Spacing.three,
    flexWrap: 'wrap',
  },
  repeaterStat: {
    gap: 1,
    minWidth: 90,
  },
  repeaterActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  sheetButton: {
    flex: 1,
  },
});
