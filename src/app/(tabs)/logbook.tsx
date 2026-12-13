import { EdgeTabSwipe } from '@/components/navigation/edge-tab-swipe';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { LogEntryRow } from '@/components/logbook/log-entry-row';
import { EmptyState } from '@/components/ui/empty-state';
import { Header } from '@/components/ui/header';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { SearchField } from '@/components/ui/search-field';
import { Spacing } from '@/constants/theme';
import { searchLogEntries } from '@/domain/logbook';
import { useTheme } from '@/hooks/use-theme';
import { useLogbook } from '@/providers/logbook-provider';

export default function LogbookScreen() {
  const theme = useTheme();
  const { entries, isHydrating } = useLogbook();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => searchLogEntries(entries, query), [entries, query]);
  const filtersActive = query.trim().length > 0;

  return (
    <EdgeTabSwipe current="logbook">
      <Screen style={styles.screen}>
        <Header
          title="Logbook"
          subtitle={
            filtersActive
              ? `${filtered.length} shown of ${entries.length} ${entries.length === 1 ? 'contact' : 'contacts'}`
              : `${entries.length} ${entries.length === 1 ? 'contact' : 'contacts'} · stored on this device`
          }
          action={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Log a contact"
              onPress={() => router.push('/log-entry')}
              style={({ pressed }) => [
                styles.addButton,
                { backgroundColor: theme.brand },
                pressed && styles.pressed,
              ]}>
              <Icon name="add" size={22} color={theme.onBrand} />
            </Pressable>
          }
        />

        <View style={styles.searchContainer}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="Callsign, band, mode or notes"
            accessibilityLabel="Search your logbook"
          />
        </View>

        {isHydrating ? (
          <View style={styles.loading}>
            <ActivityIndicator color={theme.brand} />
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(entry) => entry.id}
            renderItem={({ item }) => (
              <LogEntryRow
                entry={item}
                onPress={() =>
                  router.push({ pathname: '/log-entry', params: { id: item.id } })
                }
              />
            )}
            ListEmptyComponent={
              entries.length === 0 ? (
                <EmptyState
                  icon="book-outline"
                  title="No contacts logged yet"
                  message="Record a contact after working a station. Entries stay on this device and never leave your phone."
                  actionLabel="Log a contact"
                  onAction={() => router.push('/log-entry')}
                />
              ) : (
                <EmptyState
                  icon="search-outline"
                  title="No matching contacts"
                  message="Try a callsign prefix, a band, or a word from your notes."
                  actionLabel="Clear search"
                  onAction={() => setQuery('')}
                />
              )
            }
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            initialNumToRender={14}
          />
        )}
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
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.65,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingTop: Spacing.one,
    paddingBottom: 120,
  },
});
