import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';

import { LiveStatusLine } from '@/components/repeaters/live-status-line';
import { RepeaterRow } from '@/components/repeaters/repeater-row';
import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { Header } from '@/components/ui/header';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useDirectory } from '@/providers/directory-provider';

type RepeaterFilter = 'all' | '2m' | '70cm' | 'FM' | 'DMR';

const FILTERS: { key: RepeaterFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: '2m', label: '2 m' },
  { key: '70cm', label: '70 cm' },
  { key: 'FM', label: 'FM' },
  { key: 'DMR', label: 'DMR' },
];

export default function RepeatersScreen() {
  const theme = useTheme();
  const { repeaters } = useDirectory();
  const [filter, setFilter] = useState<RepeaterFilter>('all');

  const filtered = useMemo(() => {
    const list =
      filter === 'all'
        ? [...repeaters]
        : repeaters.filter((repeater) => repeater.band === filter || repeater.mode === filter);

    return list.sort(
      (left, right) =>
        left.city.localeCompare(right.city) || left.callsign.localeCompare(right.callsign),
    );
  }, [filter, repeaters]);

  const unverifiedCount = repeaters.filter(
    (repeater) => repeater.verificationStatus === 'unverified',
  ).length;

  return (
    <Screen style={styles.screen}>
      <Header
        eyebrow="Repeaters"
        title="Pakistan repeater directory"
        subtitle={`${repeaters.length} public ${repeaters.length === 1 ? 'listing' : 'listings'} · frequencies and tones`}
      />

      <LiveStatusLine />

      {unverifiedCount > 0 ? (
        <View style={styles.note}>
          <Icon name="alert-circle-outline" size={15} color={theme.warning} />
          <ThemedText type="caption" themeColor="textSecondary" style={styles.noteText}>
            {unverifiedCount} {unverifiedCount === 1 ? 'listing is' : 'listings are'} unverified. Confirm
            frequency, tone and status with PARS or the keeper before use.
          </ThemedText>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
        style={styles.filterScroll}>
        {FILTERS.map((option) => {
          const count =
            option.key === 'all'
              ? repeaters.length
              : repeaters.filter(
                  (repeater) => repeater.band === option.key || repeater.mode === option.key,
                ).length;
          return (
            <Chip
              key={option.key}
              label={option.label}
              count={count}
              selected={filter === option.key}
              variant="quiet"
              onPress={() => setFilter(option.key)}
            />
          );
        })}
      </ScrollView>

      <FlatList
        data={filtered}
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
        ItemSeparatorComponent={() => (
          <View style={[styles.separator, { backgroundColor: theme.border }]} />
        )}
        ListHeaderComponent={
          <ThemedText type="caption" themeColor="textSecondary" style={styles.count}>
            {filtered.length} repeater{filtered.length === 1 ? '' : 's'}
          </ThemedText>
        }
        ListEmptyComponent={
          repeaters.length === 0 ? (
            <EmptyState
              icon="database-outline"
              title="No repeaters loaded"
              message="Import a CSV from phone storage, or configure the private remote source."
              actionLabel="Open data settings"
              onAction={() => router.push('/data')}
            />
          ) : (
            <EmptyState
              icon="radio-outline"
              title="No repeaters match"
              message="Try another band or mode. Repeater data can be updated from the Data screen."
              actionLabel={filter === 'all' ? undefined : 'Show all repeaters'}
              onAction={filter === 'all' ? undefined : () => setFilter('all')}
            />
          )
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        windowSize={7}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  noteText: {
    flex: 1,
  },
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
    height: 44,
  },
  filterRow: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.one,
  },
  count: {
    paddingVertical: Spacing.two,
  },
  listContent: {
    paddingBottom: 120,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: Spacing.three,
  },
});
