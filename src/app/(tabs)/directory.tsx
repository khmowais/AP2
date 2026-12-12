import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { NearbyExplorer } from '@/components/directory/nearby-explorer';
import { OperatorRow } from '@/components/directory/operator-row';
import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Header } from '@/components/ui/header';
import { Screen } from '@/components/ui/screen';
import { SearchField } from '@/components/ui/search-field';
import { Spacing } from '@/constants/theme';
import { searchOperators } from '@/domain/search';
import type { Operator } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useDirectory } from '@/providers/directory-provider';

type DirectoryMode = 'all' | 'nearby';
type RegionFilter = 'all' | 'Overseas' | string;

export default function DirectoryScreen() {
  const theme = useTheme();
  const { operators } = useDirectory();
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<DirectoryMode>('all');
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all');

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

  const regionFiltered = useMemo(() => {
    return operators.filter((operator) => {
      if (regionFilter === 'all') return true;
      if (regionFilter === 'Overseas') return operator.countryCode !== 'PK';
      return operator.countryCode === 'PK' && operator.region === regionFilter;
    });
  }, [operators, regionFilter]);

  const filtered = useMemo(
    () => searchOperators(regionFiltered, query),
    [query, regionFiltered],
  );

  const openOperator = (operator: Operator) => {
    router.push({
      pathname: '/operator/[callsign]',
      params: { callsign: operator.callsign },
    });
  };

  return (
    <Screen style={styles.screen}>
      <Header
        eyebrow="Directory"
        title="Callsigns"
        subtitle={`${operators.length} operators · city-level locations · offline lookup`}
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

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.regionRow}
        style={styles.regionScroll}>
        <Chip
          label="All regions"
          count={operators.length}
          selected={regionFilter === 'all'}
          variant="quiet"
          onPress={() => setRegionFilter('all')}
        />
        {regionOptions.map((region) => (
          <Chip
            key={region.key}
            label={region.label}
            count={region.count}
            selected={regionFilter === region.key}
            variant="quiet"
            onPress={() => setRegionFilter(region.key)}
          />
        ))}
      </ScrollView>

      {mode === 'nearby' ? (
        <NearbyExplorer operators={filtered} onSelectOperator={openOperator} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(operator) => operator.id}
          renderItem={({ item }) => <OperatorRow operator={item} onPress={() => openOperator(item)} />}
          ItemSeparatorComponent={() => (
            <View style={[styles.separator, { backgroundColor: theme.border }]} />
          )}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <ThemedText type="caption" themeColor="textSecondary">
                {filtered.length} result{filtered.length === 1 ? '' : 's'}
                {query ? ` for “${query.trim()}”` : ''}
              </ThemedText>
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title="No callsigns found"
              message="Try a shorter callsign prefix, a name, or a different region."
              actionLabel="Clear filters"
              onAction={() => {
                setQuery('');
                setRegionFilter('all');
              }}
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
    </Screen>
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
    paddingBottom: Spacing.two,
  },
  regionScroll: {
    flexGrow: 0,
    flexShrink: 0,
    height: 42,
  },
  regionRow: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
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
