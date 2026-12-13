import { EdgeTabSwipe } from '@/components/navigation/edge-tab-swipe';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { DirectoryFilters } from '@/components/directory/directory-filters';
import { NearbyExplorer } from '@/components/directory/nearby-explorer';
import { OperatorRow } from '@/components/directory/operator-row';
import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Header } from '@/components/ui/header';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { SearchField } from '@/components/ui/search-field';
import { Spacing } from '@/constants/theme';
import { availableBands } from '@/domain/capabilities';
import { searchOperators } from '@/domain/search';
import type { Band, Operator } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useContact } from '@/providers/contact-provider';
import { useDirectory } from '@/providers/directory-provider';

type DirectoryMode = 'all' | 'nearby';
type RegionFilter = 'all' | 'Overseas' | string;
type BandFilter = 'all' | Band;

export default function DirectoryScreen() {
  const theme = useTheme();
  const { operators } = useDirectory();
  const { openContact } = useContact();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<DirectoryMode>('all');
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all');
  const [bandFilter, setBandFilter] = useState<BandFilter>('all');
  const [filterOpen, setFilterOpen] = useState(false);

  const bands = useMemo(() => availableBands(operators), [operators]);

  const bandCounts = useMemo(() => {
    const counts = new Map<Band, number>();
    for (const operator of operators) {
      for (const band of new Set(operator.capabilities)) {
        counts.set(band, (counts.get(band) ?? 0) + 1);
      }
    }
    return counts;
  }, [operators]);

  const regionOptions = useMemo(() => {
    const counts = new Map<string, number>();
    let overseas = 0;

    for (const operator of operators) {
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
  }, [operators]);

  const scoped = useMemo(() => {
    return operators.filter((operator) => {
      if (regionFilter !== 'all') {
        if (regionFilter === 'Overseas') {
          if (operator.countryCode === 'PK') return false;
        } else if (operator.countryCode !== 'PK' || operator.region !== regionFilter) {
          return false;
        }
      }
      if (bandFilter !== 'all' && !operator.capabilities.includes(bandFilter)) {
        return false;
      }
      return true;
    });
  }, [bandFilter, operators, regionFilter]);

  const filtered = useMemo(() => searchOperators(scoped, query), [query, scoped]);

  const clearFilters = () => {
    setQuery('');
    setRegionFilter('all');
    setBandFilter('all');
  };

  const openOperator = (operator: Operator) => {
    router.push({
      pathname: '/operator/[callsign]',
      params: { callsign: operator.callsign },
    });
  };

  const contactableCount = filtered.filter((operator) => operator.phone).length;
  const filtersActive = query.length > 0 || regionFilter !== 'all' || bandFilter !== 'all';
  const activeFilterCount =
    (regionFilter === 'all' ? 0 : 1) + (bandFilter === 'all' ? 0 : 1);

  return (
    <EdgeTabSwipe current="callsigns">
      <Screen style={styles.screen}>
      <Header
        title="Callsigns"
        subtitle={
          filtersActive
            ? `${filtered.length} shown of ${operators.length} operators`
            : contactableCount === operators.length
              ? `${operators.length} operators`
              : `${operators.length} operators · ${contactableCount} contactable`
        }
      />

      <View style={styles.searchContainer}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Callsign, name or city"
          accessibilityLabel="Search operators by callsign, name or city"
        />
      </View>

      <View style={styles.modeRow}>
        <Chip
          label="All"
          count={filtered.length}
          selected={mode === 'all'}
          variant="quiet"
          onPress={() => setMode('all')}
        />
        <Chip
          label="Nearby"
          selected={mode === 'nearby'}
          variant="quiet"
          onPress={() => setMode('nearby')}
        />
      </View>

      <View style={styles.filterBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Filters${activeFilterCount ? `, ${activeFilterCount} active` : ''}`}
          accessibilityHint="Choose a band or region"
          onPress={() => setFilterOpen(true)}
          style={({ pressed }) => [
            styles.filterButton,
            {
              backgroundColor: activeFilterCount ? theme.brandMuted : theme.backgroundElement,
              borderColor: activeFilterCount ? theme.brand : theme.border,
            },
            pressed && styles.pressed,
          ]}>
          <Icon
            name="options-outline"
            size={19}
            color={activeFilterCount ? theme.brand : theme.text}
          />
          <ThemedText type="smallBold" themeColor={activeFilterCount ? 'brand' : 'text'}>
            Filters{activeFilterCount ? ` (${activeFilterCount})` : ''}
          </ThemedText>
        </Pressable>
        <ThemedText type="caption" themeColor="textSecondary">
          {filtered.length} result{filtered.length === 1 ? '' : 's'}
        </ThemedText>
        {filtersActive ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear all filters"
            hitSlop={10}
            onPress={clearFilters}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedText type="smallBold" themeColor="brand">
              Clear
            </ThemedText>
          </Pressable>
        ) : null}
      </View>

      {mode === 'nearby' ? (
        <NearbyExplorer
          operators={filtered}
          onSelectOperator={openOperator}
          onContactOperator={openContact}
        />
      ) : (
        <FlatList
          data={filtered}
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
                onAction={clearFilters}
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

      <DirectoryFilters
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        resultCount={filtered.length}
        bands={bands}
        bandCounts={bandCounts}
        bandFilter={bandFilter}
        onBandChange={setBandFilter}
        regions={regionOptions}
        regionFilter={regionFilter}
        onRegionChange={(value) => setRegionFilter(value as RegionFilter)}
        onClear={clearFilters}
      />
    </Screen>
    </EdgeTabSwipe>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  searchContainer: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  modeRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  filterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 46,
    paddingHorizontal: Spacing.three,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.6,
  },
  listHeader: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  listContent: {
    paddingBottom: 120,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: Spacing.three,
  },
});
