import { EdgeTabSwipe } from '@/components/navigation/edge-tab-swipe';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BandFilterRow } from '@/components/directory/band-filter-row';
import { DirectoryFilters } from '@/components/directory/directory-filters';
import { NearbyExplorer } from '@/components/directory/nearby-explorer';
import { OperatorRow } from '@/components/directory/operator-row';
import { LiveStatusLine } from '@/components/repeaters/live-status-line';
import { RepeaterRow } from '@/components/repeaters/repeater-row';
import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Header } from '@/components/ui/header';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { SearchField } from '@/components/ui/search-field';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Spacing } from '@/constants/theme';
import { availableBands, sortBands } from '@/domain/capabilities';
import { regionFocusTarget, resolveLocationFocus } from '@/domain/map-focus';
import { searchOperators, searchRepeaters } from '@/domain/search';
import type { Band, Operator, Repeater } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useContact } from '@/providers/contact-provider';
import { useDirectory } from '@/providers/directory-provider';
import { useMapFocus } from '@/providers/map-focus-provider';

type DirectoryView = 'all' | 'operators' | 'repeaters';
type DirectoryMode = 'all' | 'nearby';
type RegionFilter = 'all' | 'Overseas' | string;
type RepeaterMode = 'all' | Repeater['mode'];

type DirectoryListItem =
  | { kind: 'section'; key: string; title: string; count: number }
  | { kind: 'operator'; key: string; operator: Operator }
  | { kind: 'repeater'; key: string; repeater: Repeater };

const REPEATER_MODE_ORDER: readonly Repeater['mode'][] = [
  'FM',
  'DMR',
  'C4FM',
  'D-STAR',
  'NXDN',
  'P25',
  'M17',
];

type RegionRecord = Pick<Operator, 'countryCode' | 'region'>;

function matchesRegion(record: RegionRecord, filter: RegionFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'Overseas') return record.countryCode !== 'PK';
  return record.countryCode === 'PK' && record.region === filter;
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function shortRegionLabel(value: string): string {
  switch (value) {
    case 'Islamabad Capital Territory':
      return 'Islamabad';
    case 'Khyber Pakhtunkhwa':
      return 'KP';
    case 'Gilgit-Baltistan':
      return 'GB';
    case 'Azad Kashmir':
      return 'AJK';
    default:
      return value;
  }
}

export default function DirectoryScreen() {
  const theme = useTheme();
  const { operators, repeaters } = useDirectory();
  const { openContact } = useContact();
  const { requestFocus } = useMapFocus();
  const [view, setView] = useState<DirectoryView>('all');
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<DirectoryMode>('all');
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all');
  const [bandFilter, setBandFilter] = useState<Band | 'all'>('all');
  const [repeaterMode, setRepeaterMode] = useState<RepeaterMode>('all');
  const [filterOpen, setFilterOpen] = useState(false);

  const operatorBands = useMemo(() => availableBands(operators), [operators]);
  const repeaterBands = useMemo(
    () => sortBands([...new Set(repeaters.map((repeater) => repeater.band))]),
    [repeaters],
  );
  const activeBands = useMemo(
    () =>
      view === 'operators'
        ? operatorBands
        : view === 'repeaters'
          ? repeaterBands
          : sortBands([...operatorBands, ...repeaterBands]),
    [operatorBands, repeaterBands, view],
  );

  // A band selected in one view may not exist in another. Treat it as "all"
  // instead of showing a guaranteed-empty list after switching.
  const effectiveBand = bandFilter !== 'all' && activeBands.includes(bandFilter) ? bandFilter : 'all';

  const regionScopedOperators = useMemo(
    () => operators.filter((operator) => matchesRegion(operator, regionFilter)),
    [operators, regionFilter],
  );

  const searchedOperators = useMemo(
    () => searchOperators(regionScopedOperators, query),
    [query, regionScopedOperators],
  );

  const regionModeScopedRepeaters = useMemo(
    () =>
      repeaters
        .filter(
          (repeater) =>
            matchesRegion(repeater, regionFilter) &&
            (view !== 'repeaters' || repeaterMode === 'all' || repeater.mode === repeaterMode),
        )
        .sort(
          (left, right) =>
            left.city.localeCompare(right.city) || left.callsign.localeCompare(right.callsign),
        ),
    [regionFilter, repeaterMode, repeaters, view],
  );

  const searchedRepeaters = useMemo(
    () => searchRepeaters(regionModeScopedRepeaters, query),
    [query, regionModeScopedRepeaters],
  );

  const operatorBandCounts = useMemo(() => {
    const counts = new Map<Band, number>();
    for (const operator of searchedOperators) {
      for (const band of new Set(operator.capabilities)) {
        counts.set(band, (counts.get(band) ?? 0) + 1);
      }
    }
    return counts;
  }, [searchedOperators]);

  const repeaterBandCounts = useMemo(() => {
    const counts = new Map<Band, number>();
    for (const repeater of searchedRepeaters) {
      counts.set(repeater.band, (counts.get(repeater.band) ?? 0) + 1);
    }
    return counts;
  }, [searchedRepeaters]);

  const bandCounts = useMemo(() => {
    const counts = new Map<Band, number>();
    const sources =
      view === 'operators'
        ? [operatorBandCounts]
        : view === 'repeaters'
          ? [repeaterBandCounts]
          : [operatorBandCounts, repeaterBandCounts];

    for (const source of sources) {
      for (const [band, count] of source) {
        counts.set(band, (counts.get(band) ?? 0) + count);
      }
    }
    return counts;
  }, [operatorBandCounts, repeaterBandCounts, view]);

  const visibleBands = useMemo(
    () =>
      activeBands.filter(
        (band) => (bandCounts.get(band) ?? 0) > 0 || band === effectiveBand,
      ),
    [activeBands, bandCounts, effectiveBand],
  );

  const regionOptions = useMemo(() => {
    const counts = new Map<string, number>();
    let overseas = 0;

    const operatorMatches = operators.filter(
      (operator) => effectiveBand === 'all' || operator.capabilities.includes(effectiveBand),
    );
    const repeaterMatches = repeaters.filter(
      (repeater) =>
        (effectiveBand === 'all' || repeater.band === effectiveBand) &&
        (view !== 'repeaters' || repeaterMode === 'all' || repeater.mode === repeaterMode),
    );
    const records =
      view === 'operators'
        ? operatorMatches
        : view === 'repeaters'
          ? repeaterMatches
          : [...operatorMatches, ...repeaterMatches];

    for (const record of records) {
      if (record.countryCode !== 'PK') {
        overseas += 1;
        continue;
      }
      const region = record.region ?? 'Other';
      counts.set(region, (counts.get(region) ?? 0) + 1);
    }

    const options = [...counts.entries()]
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
      .map(([region, count]) => ({ key: region, label: region, count }));

    if (overseas > 0) {
      options.push({ key: 'Overseas', label: 'Overseas', count: overseas });
    }

    return options;
  }, [effectiveBand, operators, repeaterMode, repeaters, view]);

  const repeaterModeOptions = useMemo(() => {
    const counts = new Map<Repeater['mode'], number>();
    for (const repeater of repeaters) {
      if (!matchesRegion(repeater, regionFilter)) continue;
      if (effectiveBand !== 'all' && repeater.band !== effectiveBand) continue;
      counts.set(repeater.mode, (counts.get(repeater.mode) ?? 0) + 1);
    }
    return REPEATER_MODE_ORDER.filter((repeaterModeValue) =>
      counts.has(repeaterModeValue),
    ).map((repeaterModeValue) => ({
      key: repeaterModeValue,
      count: counts.get(repeaterModeValue) ?? 0,
    }));
  }, [effectiveBand, regionFilter, repeaters]);

  const filteredOperators = useMemo(
    () =>
      effectiveBand === 'all'
        ? searchedOperators
        : searchedOperators.filter((operator) =>
            operator.capabilities.includes(effectiveBand),
          ),
    [effectiveBand, searchedOperators],
  );

  const filteredRepeaters = useMemo(
    () =>
      effectiveBand === 'all'
        ? searchedRepeaters
        : searchedRepeaters.filter((repeater) => repeater.band === effectiveBand),
    [effectiveBand, searchedRepeaters],
  );

  const unverifiedCount = useMemo(
    () => repeaters.filter((repeater) => repeater.verificationStatus === 'unverified').length,
    [repeaters],
  );

  const locationFocus = useMemo(
    () => resolveLocationFocus(query, regionFilter, operators, repeaters),
    [operators, query, regionFilter, repeaters],
  );

  // Pending focus is navigation state for the map, not render state. A short
  // delay lets a typed city/region settle without moving the map on every key.
  useEffect(() => {
    if (!locationFocus) return;
    const timer = setTimeout(() => requestFocus(locationFocus), 500);
    return () => clearTimeout(timer);
  }, [locationFocus, requestFocus]);

  const operatorFiltersActive =
    query.length > 0 || regionFilter !== 'all' || effectiveBand !== 'all' || mode === 'nearby';
  const repeaterFiltersActive =
    query.length > 0 || regionFilter !== 'all' || effectiveBand !== 'all' || repeaterMode !== 'all';
  const filtersActive =
    view === 'operators'
      ? operatorFiltersActive
      : view === 'repeaters'
        ? repeaterFiltersActive
        : query.length > 0 || regionFilter !== 'all' || effectiveBand !== 'all';

  const resultCount =
    view === 'all'
      ? filteredOperators.length + filteredRepeaters.length
      : view === 'operators'
        ? filteredOperators.length
        : filteredRepeaters.length;

  const bandTotal =
    view === 'operators'
      ? searchedOperators.length
      : view === 'repeaters'
        ? searchedRepeaters.length
        : searchedOperators.length + searchedRepeaters.length;

  const listItems = useMemo<DirectoryListItem[]>(() => {
    const operatorItems: DirectoryListItem[] = filteredOperators.map((operator) => ({
      kind: 'operator',
      key: `op-${operator.id}`,
      operator,
    }));
    const repeaterItems: DirectoryListItem[] = filteredRepeaters.map((repeater) => ({
      kind: 'repeater',
      key: `rep-${repeater.id}`,
      repeater,
    }));

    if (view === 'operators') return operatorItems;
    if (view === 'repeaters') return repeaterItems;

    const items: DirectoryListItem[] = [];
    if (operatorItems.length > 0) {
      items.push({
        kind: 'section',
        key: 'section-operators',
        title: 'Operators',
        count: operatorItems.length,
      });
      items.push(...operatorItems);
    }
    if (repeaterItems.length > 0) {
      items.push({
        kind: 'section',
        key: 'section-repeaters',
        title: 'Repeaters',
        count: repeaterItems.length,
      });
      items.push(...repeaterItems);
    }
    return items;
  }, [filteredOperators, filteredRepeaters, view]);

  const clearAllFilters = () => {
    setQuery('');
    setRegionFilter('all');
    setBandFilter('all');
    setRepeaterMode('all');
    setMode('all');
  };

  const selectView = (nextView: DirectoryView) => {
    if (nextView === view) return;
    setView(nextView);
    setMode('all');
    setRepeaterMode('all');

    const nextBands =
      nextView === 'operators'
        ? operatorBands
        : nextView === 'repeaters'
          ? repeaterBands
          : sortBands([...operatorBands, ...repeaterBands]);
    if (bandFilter !== 'all' && !nextBands.includes(bandFilter)) {
      setBandFilter('all');
    }
  };

  const changeRegion = (value: RegionFilter) => {
    setRegionFilter(value);
    if (value === 'all') return;
    const target = regionFocusTarget(value, operators, repeaters);
    if (target) requestFocus(target);
  };

  const openOperator = (operator: Operator) => {
    router.push({
      pathname: '/operator/[callsign]',
      params: { callsign: operator.callsign },
    });
  };

  const showOnMap = () => {
    if (!locationFocus) return;
    requestFocus(locationFocus);
    router.navigate('/');
  };

  const regionFilterCount = regionFilter === 'all' ? 0 : 1;
  const subtitle =
    view === 'all'
      ? `${plural(filteredOperators.length, 'operator')} · ${plural(filteredRepeaters.length, 'repeater')}`
      : view === 'operators'
        ? filtersActive
          ? `${filteredOperators.length} shown of ${operators.length} operators`
          : `${plural(operators.length, 'operator')} · ${plural(repeaters.length, 'repeater')}`
        : filtersActive
          ? `${filteredRepeaters.length} shown of ${repeaters.length} repeaters`
          : `${plural(repeaters.length, 'repeater')} · ${plural(operators.length, 'operator')}`;

  const emptyTitle =
    view === 'operators' && operators.length === 0
      ? 'No operators loaded'
      : view === 'repeaters' && repeaters.length === 0
        ? 'No repeaters loaded'
        : operators.length === 0 && repeaters.length === 0
          ? 'No directory loaded'
          : 'Nothing matches';

  const emptyMessage =
    emptyTitle === 'Nothing matches'
      ? 'Try another callsign, name, city, band or region.'
      : 'Import the directory file in Settings.';

  const renderItem = ({ item }: { item: DirectoryListItem }) => {
    if (item.kind === 'section') {
      return (
        <View style={styles.sectionHeader}>
          <ThemedText type="label" themeColor="textSecondary">
            {item.title}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {item.count}
          </ThemedText>
        </View>
      );
    }

    if (item.kind === 'operator') {
      return (
        <View>
          <OperatorRow
            operator={item.operator}
            onPress={() => openOperator(item.operator)}
            onContact={() => openContact(item.operator)}
          />
          <View style={[styles.separator, { backgroundColor: theme.border }]} />
        </View>
      );
    }

    return (
      <RepeaterRow
        repeater={item.repeater}
        onPress={() =>
          router.push({
            pathname: '/repeater/[id]',
            params: { id: item.repeater.id },
          })
        }
      />
    );
  };

  return (
    <EdgeTabSwipe current="callsigns">
      <Screen style={styles.screen}>
        <Header
          title="Callsigns"
          subtitle={subtitle}
          action={
            locationFocus ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Show ${locationFocus.label} on the map`}
                onPress={showOnMap}
                style={({ pressed }) => [
                  styles.mapButton,
                  { backgroundColor: theme.brandMuted, borderColor: theme.brand },
                  pressed && styles.pressed,
                ]}>
                <Icon name="map-outline" size={20} color={theme.brand} />
              </Pressable>
            ) : undefined
          }
        />

        <View style={styles.segmentContainer}>
          <SegmentedControl
            accessibilityLabel="Directory type"
            value={view}
            onChange={selectView}
            options={[
              { key: 'all', label: 'All', count: operators.length + repeaters.length },
              { key: 'operators', label: 'Operators', count: operators.length },
              { key: 'repeaters', label: 'Repeaters', count: repeaters.length },
            ]}
          />
        </View>

        <View style={styles.searchContainer}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder={
              view === 'operators'
                ? 'Callsign, name or city'
                : view === 'repeaters'
                  ? 'Callsign, city or frequency'
                  : 'Callsign, name, city or frequency'
            }
            accessibilityLabel="Search operators and repeaters"
            onSubmitEditing={() => {
              if (locationFocus) requestFocus(locationFocus);
            }}
          />
        </View>

        <BandFilterRow
          bands={visibleBands}
          counts={bandCounts}
          total={bandTotal}
          selected={effectiveBand}
          onSelect={setBandFilter}
        />

        <View style={styles.filterBar}>
          {view === 'operators' ? (
            <Chip
              label="Nearby"
              icon="navigate-outline"
              selected={mode === 'nearby'}
              onPress={() => setMode(mode === 'nearby' ? 'all' : 'nearby')}
            />
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Filters${regionFilterCount ? `, ${regionFilterCount} active` : ''}`}
            accessibilityHint="Choose a region"
            onPress={() => setFilterOpen(true)}
            style={({ pressed }) => [
              styles.filterButton,
              {
                backgroundColor: regionFilterCount ? theme.brandMuted : theme.backgroundElement,
                borderColor: regionFilterCount ? theme.brand : theme.border,
              },
              pressed && styles.pressed,
            ]}>
            <Icon
              name="options-outline"
              size={18}
              color={regionFilterCount ? theme.brand : theme.text}
            />
            <ThemedText
              type="smallBold"
              themeColor={regionFilterCount ? 'brand' : 'text'}
              numberOfLines={1}
              style={styles.filterLabel}>
              {regionFilter === 'all' ? 'Filters' : shortRegionLabel(regionFilter)}
            </ThemedText>
          </Pressable>

          {view === 'repeaters' ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.modeContent}
              style={styles.modeScroll}>
              <Chip
                label="All modes"
                selected={repeaterMode === 'all'}
                variant="quiet"
                onPress={() => setRepeaterMode('all')}
              />
              {repeaterModeOptions.map((option) => (
                <Chip
                  key={option.key}
                  label={option.key}
                  count={option.count}
                  selected={repeaterMode === option.key}
                  variant="quiet"
                  onPress={() => setRepeaterMode(option.key)}
                />
              ))}
            </ScrollView>
          ) : null}

          <ThemedText type="caption" themeColor="textSecondary" style={styles.count}>
            {resultCount}
          </ThemedText>
        </View>

        {view === 'repeaters' ? <LiveStatusLine /> : null}

        {view === 'repeaters' && unverifiedCount > 0 ? (
          <View style={styles.note}>
            <Icon name="alert-circle-outline" size={15} color={theme.warning} />
            <ThemedText type="caption" themeColor="textSecondary" style={styles.noteText}>
              {unverifiedCount} {unverifiedCount === 1 ? 'listing is' : 'listings are'} unverified. Confirm details before use.
            </ThemedText>
          </View>
        ) : null}

        {view === 'operators' && mode === 'nearby' ? (
          <NearbyExplorer
            operators={filteredOperators}
            onSelectOperator={openOperator}
            onContactOperator={openContact}
          />
        ) : (
          <FlatList
            data={listItems}
            keyExtractor={(item) => item.key}
            renderItem={renderItem}
            ListEmptyComponent={
              <EmptyState
                icon={emptyTitle === 'Nothing matches' ? 'search-outline' : 'database-outline'}
                title={emptyTitle}
                message={emptyMessage}
                actionLabel={emptyTitle === 'Nothing matches' ? 'Clear filters' : 'Open Settings'}
                onAction={
                  emptyTitle === 'Nothing matches'
                    ? clearAllFilters
                    : () => router.push('/settings')
                }
              />
            }
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            initialNumToRender={16}
            maxToRenderPerBatch={12}
            windowSize={7}
          />
        )}

        <DirectoryFilters
          visible={filterOpen}
          onClose={() => setFilterOpen(false)}
          resultCount={resultCount}
          regions={regionOptions}
          regionFilter={regionFilter}
          onRegionChange={(value) => changeRegion(value as RegionFilter)}
          onClear={clearAllFilters}
        />
      </Screen>
    </EdgeTabSwipe>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  mapButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  segmentContainer: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  searchContainer: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    minHeight: 44,
    maxWidth: 150,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  filterLabel: {
    flexShrink: 1,
  },
  count: {
    marginLeft: 'auto',
  },
  modeScroll: {
    flex: 1,
  },
  modeContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingRight: Spacing.two,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.one,
  },
  noteText: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
  },
  pressed: {
    opacity: 0.6,
  },
  listContent: {
    paddingBottom: 120,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: Spacing.three,
  },
});
