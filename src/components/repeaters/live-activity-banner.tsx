import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { InfoBanner } from '@/components/ui/info-banner';
import { formatRelativeTime } from '@/domain/activity';
import { useActivity } from '@/providers/activity-provider';
import { useNow } from '@/hooks/use-now';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type LiveActivityBannerProps = {
  compact?: boolean;
};

export function LiveActivityBanner({ compact = false }: LiveActivityBannerProps) {
  const activity = useActivity();
  const now = useNow();
  const theme = useTheme();
  const lastUpdate = activity.activity?.generatedAt;

  if (activity.status === 'not-configured') {
    return (
      <InfoBanner
        tone="neutral"
        icon="radio-outline"
        title="Live activity not connected"
        message="No PARS repeater control endpoint is configured for this build. Repeater data still works offline; live status appears once the integration endpoint is set."
      />
    );
  }

  if (activity.status === 'loading') {
    return (
      <View style={[styles.loadingCard, { backgroundColor: theme.backgroundElement }]}>
        <ActivityIndicator size="small" color={theme.brand} />
        <ThemedText type="small" themeColor="textSecondary">
          Connecting to the repeater control system…
        </ThemedText>
      </View>
    );
  }

  if (activity.status === 'offline') {
    return (
      <InfoBanner
        tone="warning"
        icon="cloud-offline-outline"
        title="Offline"
        message={
          lastUpdate
            ? `Live activity needs a connection. Last known update: ${formatRelativeTime(lastUpdate, now)}.`
            : 'Live activity needs a connection. The static repeater directory is still available.'
        }
        action={
          compact ? undefined : (
            <Badge label="Offline" tone="warning" dot />
          )
        }
      />
    );
  }

  if (activity.status === 'error' || activity.status === 'stale') {
    const isError = activity.status === 'error';
    return (
      <InfoBanner
        tone={isError ? 'danger' : 'warning'}
        icon={isError ? 'alert-circle-outline' : 'time-outline'}
        title={isError ? 'Live activity unavailable' : 'Showing last known activity'}
        message={
          isError
            ? activity.error ?? 'The repeater control system is temporarily unavailable.'
            : `No fresh update was received. Last update: ${lastUpdate ? formatRelativeTime(lastUpdate, now) : 'unknown'}.`
        }
        action={
          compact ? undefined : (
            <Button
              label={activity.isFetching ? 'Refreshing…' : 'Retry'}
              variant="ghost"
              loading={activity.isFetching}
              onPress={() => {
                void activity.refresh();
              }}
              style={styles.retryButton}
            />
          )
        }
      />
    );
  }

  return (
    <View
      style={[
        styles.liveCard,
        { backgroundColor: theme.successMuted, borderLeftColor: theme.success },
      ]}>
      <View style={styles.liveHeader}>
        <Badge label="Live" tone="success" dot />
        <ThemedText type="caption" themeColor="textSecondary">
          {lastUpdate ? `Updated ${formatRelativeTime(lastUpdate, now)}` : 'Awaiting update'}
          {activity.activity?.source ? ` · ${activity.activity.source}` : ''}
        </ThemedText>
      </View>
      {compact ? null : (
        <ThemedText type="small" themeColor="textSecondary">
          Status is reported by the configured repeater control system. It may lag real radio
          activity.
        </ThemedText>
      )}
      {compact ? null : (
        <Button
          label={activity.isFetching ? 'Refreshing…' : 'Refresh now'}
          variant="ghost"
          loading={activity.isFetching}
          onPress={() => {
            void activity.refresh();
          }}
          style={styles.retryButton}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 4,
  },
  liveCard: {
    gap: Spacing.two,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 4,
    borderLeftWidth: 3,
  },
  liveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: Spacing.one,
    minHeight: 36,
    paddingHorizontal: Spacing.two,
  },
});
