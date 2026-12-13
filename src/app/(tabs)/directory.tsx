import { EdgeTabSwipe } from '@/components/navigation/edge-tab-swipe';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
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
import { searchOperators, searchRepeaters } from '@/domain/search';
import type { Band, Operator, Repeater } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useContact } from '@/providers/contact-provider';
import { useDirectory } from '@/providers/directory-provider';

type DirectoryView = 'operators' | 'repeaters';
type DirectoryMode = 'all' | 'nearby';
type RegionFilter = 'all' | 'Overseas' | string;
type RepeaterMode = 'all' | Repeater['mode'];

const REPEATER_MODE_ORDER: readonly Repeater['mode'][] = [
  'FM',
  'DMR',
  'C4FM',
  'D-STAR',
  'NXDN',
  'P25',
  'M17',
];

function matchesRegion(operator: Operator, filter: RegionFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'Overseas') return operator.countryCode !== 'PK';
  return operator.countryCode === 'PK' && operator.region === filter;
}

export default function DirectoryScreen() {
  const theme = useTheme();
  const { operators, repeaters } = useDirectory();
  const { openContact } = useContact();
  const [view, setView] = useState<DirectoryView>('operators');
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
  const activeBands = view === 'operators' ? operatorBands : repeaterBands;

  // A band selected in one view may not exist in the other. Treat it as "all"
  // instead of showing a guaranteed-empty list after switching.
  const effectiveBand = bandFilter !== 'all' && activeBands.includes(bandFilter) ? bandFilter : 'all';

  const operatorBandCounts = useMemo(() => {
    const counts = new Map<Band, number>();
    for (const operator of operators) {
      if (!matchesRegion(operator, regionFilter)) continue;
      for (const band of new Set(operator.capabilities)) {
        counts.set(band, (counts.get(band) ?? 0) + 1);
      }
    }
    return counts;
  }, [operators, regionFilter]);

  const repeaterBandCounts = useMemo(() => {
    const counts = new Map<Band, number>();
    for (const repeater of repeaters) {
      if (repeaterMode !== 'all' && repeater.mode !== repeaterMode) continue;
      counts.set(repeater.band, (counts.get(repeater.band) ?? 0) + 1);
    }
    return counts;
  }, [repeaterMode, repeaters]);

  const regionOptions = useMemo(() => {
    const counts = new Map<string, number>();
    let overseas = 0;

    for (const operator of operators) {
      if (effectiveBand !== 'all' && !operator.capabilities.includes(effectiveBand)) {
        continue;
      }
      if (operator.countryCode !== 'PK') {
        overseas += 1;
        continue;
      }
      const region = operator.region ?? 'Other';
      counts.set(region, (counts.get(region) ?? 0) + 1);
    }

    const options = [...counts.entries()]
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
      .map(([region, count]) => ({ key: region, label: region, count }));

    if (overseas > 0) {
      options.push({ key: 'Overseas', label: 'Overseas', count: overseas });
    }

    return options;
  }, [effectiveBand, operators]);

  const repeaterModeOptions = useMemo(() => {
    const counts = new Map<Repeater['mode'], number>();
    for (const repeater of repeaters) {
      if (effectiveBand !== 'all' && repeater.band !== effectiveBand) continue;
      counts.set(repeater.mode, (counts.get(repeater.mode) ?? 0) + 1);
    }
    return REPEATER_MODE_ORDER.filter((repeaterModeValue) =>
      counts.has(repeaterModeValue),
    ).map((repeaterModeValue) => ({
      key: repeaterModeValue,
      count: counts.get(repeaterModeValue) ?? 0,
    }));
  }, [effectiveBand, repeaters]);

  const scopedOperators = useMemo(() => {
    return operators.filter(
      (operator) =>
        matchesRegion(operator, regionFilter) &&
        (effectiveBand === 'all' || operator.capabilities.includes(effectiveBand)),
    );
  }, [effectiveBand, operators, regionFilter]);

  const filteredOperators = useMemo(
    () => searchOperators(scopedOperators, query),
    [query, scopedOperators],
  );

  const scopedRepeaters = useMemo(() => {
    return repeaters
      .filter(
        (repeater) =>
          (effectiveBand === 'all' || repeater.band === effectiveBand) &&
          (repeaterMode === 'all' || repeater.mode === repeaterMode),
      )
      .sort(
        (left, right) =>
          left.city.localeCompare(right.city) || left.callsign.localeCompare(right.callsign),
      );
  }, [effectiveBand, repeaterMode, repeaters]);

  const filteredRepeaters = useMemo(
    () => searchRepeaters(scopedRepeaters, query),
    [query, scopedRepeaters],
  );

  const unverifiedCount = useMemo(
    () => repeaters.filter((repeater) => repeater.verificationStatus === 'unverified').length,
    [repeaters],
  );

  const operatorFiltersActive =
    query.length > 0 || regionFilter !== 'all' || effectiveBand !== 'all' || mode === 'nearby';
  const repeaterFiltersActive =
    query.length > 0 || effectiveBand !== 'all' || repeaterMode !== 'all';
  const filtersActive = view === 'operators' ? operatorFiltersActive : repeaterFiltersActive;

  const clearOperatorFilters = () => {
    setQuery('');
    setRegionFilter('all');
    setBandFilter('all');
  };

  const clearRepeaterFilters = () => {
    setQuery('');
    setBandFilter('all');
    setRepeaterMode('all');
  };

  const selectView = (nextView: DirectoryView) => {
    if (nextView === view) return;
    setView(nextView);
    setMode('all');
    setRegionFilter('all');
    setRepeaterMode('all');
    const nextBands = nextView === 'operators' ? operatorBands : repeaterBands;
    if (bandFilter !== 'all' && !nextBands.includes(bandFilter)) {
      setBandFilter('all');
    }
  };

  const openOperator = (operator: Operator) => {
    router.push({
      pathname: '/operator/[callsign]',
      params: { callsign: operator.callsign },
    });
  };

  const contactableCount = filteredOperators.filter((operator) => operator.phone).length;
  const regionFilterCount = regionFilter === 'all' ? 0 : 1;
  const bandTotal =
    view === 'operators'
      ? operators.filter((operator) => matchesRegion(operator, regionFilter)).length
      : repeaters.filter(
          (repeater) => repeaterMode === 'all' || repeater.mode === repeaterMode,
        ).length;

  const subtotal =
    `${operators.length} ${operators.length === 1 ? 'operator' : 'operators'}` +
    (repeaters.length > 0
      ? ` · ${repeaters.length} ${repeaters.length === 1 ? 'repeater' : 'repeaters'}`
      : '');
  const subtitle = filtersActive
    ? view === 'operators'
      ? `${filteredOperators.length} shown of ${operators.length} operators`
      : `${filteredRepeaters.length} shown of ${repeaters.length} repeaters`
    : contactableCount === operators.length
      ? subtotal
      : `${subtotal} · ${contactableCount} contactable`;

  return (
    <EdgeTabSwipe current="callsigns">
      <Screen style={styles.screen}>
        <Header title="Callsigns" subtitle={subtitle} />

        <View style={styles.segmentContainer}>
          <SegmentedControl
            accessibilityLabel="Directory type"
            value={view}
            onChange={selectView}
            options={[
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
                : 'Callsign, city or frequency'
            }
            accessibilityLabel={
              view === 'operators'
                ? 'Search operators by callsign, name or city'
                : 'Search repeaters by callsign, city or frequency'
            }
          />
        </View>

        <BandFilterRow
          bands={activeBands}
          counts={view === 'operators' ? operatorBandCounts : repeaterBandCounts}
          total={bandTotal}
          selected={effectiveBand}
          onSelect={setBandFilter}
        />

        {view === 'operators' ? (
          <>
            <View style={styles.filterBar}>
              <Chip
                label="Nearby"
                icon="navigate-outline"
                selected={mode === 'nearby'}
                onPress={() => setMode(mode === 'nearby' ? 'all' : 'nearby')}
              />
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
                  themeColor={regionFilterCount ? 'brand' : 'text'}>
                  {regionFilter === 'all' ? 'Filters' : regionFilter}
                </ThemedText>
              </Pressable>
              <ThemedText type="caption" themeColor="textSecondary" style={styles.count}>
                {filteredOperators.length}
              </ThemedText>
            </View>

            {mode === 'nearby' ? (
              <NearbyExplorer
                operators={filteredOperators}
                onSelectOperator={openOperator}
                onContactOperator={openContact}
              />
            ) : (
              <FlatList
                data={filteredOperators}
                keyExtractor={(operator) => operator.id}
                renderItem={({ item }) => (
                  <OperatorRow
                    operator={item}
                    onPress={() => openOperator(item)}
                    onContact={() => openContact(item)}
                  />
                )}
                ItemSeparatorComponent={() => (
                  <View style={[styles.separator, { backgroundColor: theme.border }]} />
                )}
                ListEmptyComponent={
                  operators.length === 0 ? (
                    <EmptyState
                      icon="database-outline"
                      title="No directory loaded"
                      message="Import the directory file in Settings."
                      actionLabel="Open Settings"
                      onAction={() => router.push('/settings')}
                    />
                  ) : (
                    <EmptyState
                      icon="search-outline"
                      title="No callsigns found"
                      message="Try a shorter callsign prefix, another band, or a different region."
                      actionLabel="Clear filters"
                      onAction={clearOperatorFilters}
                    />
                  )
                }
                contentContainerStyle={styles.listContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                initialNumToRender={16}
                maxToRenderPerBatch={12}
                windowSize={7}
              />
            )}
          </>
        ) : (
          <>
            <LiveStatusLine />

            {unverifiedCount > 0 ? (
              <View style={styles.note}>
                <Icon name="alert-circle-outline" size={15} color={theme.warning} />
                <ThemedText type="caption" themeColor="textSecondary" style={styles.noteText}>
                  {unverifiedCount} {unverifiedCount === 1 ? 'listing is' : 'listings are'} unverified. Confirm details before use.
                </ThemedText>
              </View>
            ) : null}

            <View style={styles.filterBar}>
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
              <ThemedText type="caption" themeColor="textSecondary" style={styles.count}>
                {filteredRepeaters.length}
              </ThemedText>
            </View>

            <FlatList
              data={filteredRepeaters}
              keyExtractor={(repeater) => repeater.id}
              renderItem={({ item }) => (
                <RepeaterRow
                  repeater={item}
                  onPress={() =>
                    router.push({
                      pathname: '/repeater/[id]',
                      params: { id: item.id },
                    })
                  }
                />
              )}
              ListEmptyComponent={
                repeaters.length === 0 ? (
                  <EmptyState
                    icon="database-outline"
                    title="No repeaters loaded"
                    message="Import the directory file in Settings."
                    actionLabel="Open Settings"
                    onAction={() => router.push('/settings')}
                  />
                ) : (
                  <EmptyState
                    icon="radio-outline"
                    title="No repeaters match"
                    message="Try another band or mode, or clear the search."
                    actionLabel="Clear filters"
                    onAction={clearRepeaterFilters}
                  />
                )
              }
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              initialNumToRender={10}
              maxToRenderPerBatch={8}
              windowSize={7}
            />
          </>
        )}

        <DirectoryFilters
          visible={filterOpen}
          onClose={() => setFilterOpen(false)}
          resultCount={filteredOperators.length}
          regions={regionOptions}
          regionFilter={regionFilter}
          onRegionChange={(value) => setRegionFilter(value as RegionFilter)}
          onClear={clearOperatorFilters}
        />
      </Screen>
    </EdgeTabSwipe>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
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
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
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
