import { EdgeTabSwipe } from '@/components/navigation/edge-tab-swipe';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { OperatorRow } from '@/components/directory/operator-row';
import { RadioMap, type OperatorSelection } from '@/components/map/radio-map';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Header } from '@/components/ui/header';
import { Icon } from '@/components/ui/icon';
import { InfoBanner } from '@/components/ui/info-banner';
import { Screen } from '@/components/ui/screen';
import { Spacing, Radius } from '@/constants/theme';
import { activityLabel, findRepeaterActivity } from '@/domain/activity';
import {
  formatFrequency,
  formatLocation,
  formatTone,
} from '@/domain/format';
import { findExactCallsign } from '@/domain/search';
import type { MapFocusTarget } from '@/domain/map-focus';
import type { Operator, Repeater } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useUserLocation } from '@/hooks/use-user-location';
import { useActivity } from '@/providers/activity-provider';
import { useDirectory } from '@/providers/directory-provider';
import { useContact } from '@/providers/contact-provider';
import { useMapFocus } from '@/providers/map-focus-provider';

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
  const stopWatching = location.stopWatching;
  const { pendingFocus, consumeFocus } = useMapFocus();
  const params = useLocalSearchParams<{
    focusCallsign?: string;
    focusRepeater?: string;
  }>();

  const [filter, setFilter] = useState<MapFilter>('all');
  const [sheet, setSheet] = useState<MapSheet | null>(null);
  const [focus, setFocus] = useState<MapFocusTarget | null>(null);
  const [followUser, setFollowUser] = useState(false);

  const focusCallsign = firstParam(params.focusCallsign);
  const focusRepeaterId = firstParam(params.focusRepeater);

  useFocusEffect(
    useCallback(() => {
      if (pendingFocus) {
        setFocus(pendingFocus);
        setFollowUser(false);
        consumeFocus();
      }
      return () => {
        stopWatching();
        setFollowUser(false);
      };
    }, [consumeFocus, pendingFocus, stopWatching]),
  );

  useEffect(() => {
    if (!followUser || !location.coordinate) return;
    // The location watcher is an external event source; following means
    // recentering the map whenever it reports a new position.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFocus({ coordinate: location.coordinate, label: 'Your location' });
  }, [followUser, location.coordinate]);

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
    setFollowUser(true);
    const coordinate = await location.startWatching();
    if (!coordinate) {
      setFollowUser(false);
      return;
    }

    setFocus({ coordinate, label: 'Your location' });
  };

  const activeFilterCount =
    filter === 'all' ? operators.length + repeaters.length : filter === 'operators' ? operators.length : repeaters.length;

  return (
    <EdgeTabSwipe current="map">
      <Screen style={styles.screen}>
      <Header
        title="Map"
        subtitle={`${operators.length} ${operators.length === 1 ? 'callsign' : 'callsigns'} · ${repeaters.length} ${repeaters.length === 1 ? 'repeater' : 'repeaters'}`}
      />

      <View style={styles.toolbar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.toolbarScroll}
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
          accessibilityLabel="Show my location on the map"
          accessibilityHint="Shows your position and follows you as you move"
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
            <Icon name="locate" size={20} color={theme.onBrand} />
          )}
          <ThemedText type="button" style={{ color: theme.onBrand }}>
            My location
          </ThemedText>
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
          userLocation={location.coordinate}
          focus={focus}
          onUserInteraction={() => setFollowUser(false)}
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
                hitSlop={14}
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
                    No mapped operators in this area. Open Callsigns → Nearby to widen the search.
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
                Import the directory file in Settings to see operators on the map.
              </ThemedText>
              <Button
                label="Open Settings"
                icon="options-outline"
                onPress={() => router.push('/settings')}
              />
            </View>
          </View>
        ) : null}
      </View>
    </Screen>
    </EdgeTabSwipe>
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
  toolbarScroll: {
    flex: 1,
  },
  nearButton: {
    flexDirection: 'row',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: 12,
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
