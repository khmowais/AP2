import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { LogEntryForm } from '@/components/logbook/log-entry-form';
import { DetailHeader } from '@/components/ui/detail-header';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { bandSchema, type Band } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';
import { useLogbook } from '@/providers/logbook-provider';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseBand(value: string | undefined): Band | null {
  if (!value) return null;
  const result = bandSchema.safeParse(value);
  return result.success ? result.data : null;
}

function parseFrequency(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 30000 ? parsed : null;
}

export default function LogEntryScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{
    id?: string;
    callsign?: string;
    band?: string;
    frequencyMHz?: string;
  }>();
  const { entries, isHydrating, addEntry, updateEntry, removeEntry } = useLogbook();

  const id = firstParam(params.id);
  const entry = id ? entries.find((candidate) => candidate.id === id) : undefined;

  const content = (() => {
    if (id && isHydrating) {
      return (
        <View style={styles.loading}>
          <ActivityIndicator color={theme.brand} />
        </View>
      );
    }

    if (id && !entry) {
      return (
        <EmptyState
          icon="book-outline"
          title="Log entry not found"
          message="This contact is no longer in your logbook."
          actionLabel="Back to logbook"
          onAction={() => router.replace('/logbook')}
        />
      );
    }

    return (
      <LogEntryForm
        key={entry?.id ?? 'new'}
        entry={entry}
        initialCallsign={firstParam(params.callsign)}
        initialBand={parseBand(firstParam(params.band))}
        initialFrequencyMHz={parseFrequency(firstParam(params.frequencyMHz))}
        isHydrating={isHydrating}
        onSubmit={(input) =>
          entry ? updateEntry(entry.id, input) : addEntry(input) !== null
        }
        onDelete={
          entry
            ? () => {
                removeEntry(entry.id);
                if (router.canGoBack()) router.back();
                else router.replace('/logbook');
              }
            : undefined
        }
      />
    );
  })();

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <DetailHeader label="Logbook" />
      {content}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: Spacing.six,
  },
  loading: {
    paddingVertical: Spacing.six,
    alignItems: 'center',
  },
});
