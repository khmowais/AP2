import * as WebBrowser from 'expo-web-browser';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DetailHeader } from '@/components/ui/detail-header';
import { EmptyState } from '@/components/ui/empty-state';
import { InfoBanner } from '@/components/ui/info-banner';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { Spacing } from '@/constants/theme';
import {
  activityLabel,
  findRepeaterActivity,
  formatRelativeTime,
} from '@/domain/activity';
import {
  formatFrequency,
  formatOffset,
  formatRepeaterFrequencySummary,
  formatTone,
  formatVerificationStatus,
} from '@/domain/format';
import { toMaidenhead } from '@/domain/maidenhead';
import { useActivity } from '@/providers/activity-provider';
import { useDirectory } from '@/providers/directory-provider';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';

export default function RepeaterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { repeaters } = useDirectory();
  const activity = useActivity();
  const now = useNow(30_000, activity.isConfigured);
  const theme = useTheme();

  const repeater = repeaters.find((candidate) => candidate.id === id);

  if (!repeater) {
    return (
      <Screen>
        <DetailHeader label="Repeater" />
        <EmptyState
          icon="radio-outline"
          title="Repeater not found"
          message="This repeater is not in the current directory. You can update the directory in Settings."
          actionLabel="Open callsigns"
          onAction={() => router.replace('/directory')}
        />
      </Screen>
    );
  }

  const liveEntry = findRepeaterActivity(activity.activity, repeater.id);
  const offset = formatOffset(repeater.offsetMHz);
  const tone = formatTone(repeater);

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <DetailHeader label="Repeater record" />

      <View style={styles.hero}>
        <ThemedText type="code" themeColor="accent" style={styles.callsign}>
          {repeater.callsign}
        </ThemedText>
        <ThemedText type="heading" style={styles.name}>
          {repeater.city}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {repeater.region}
        </ThemedText>
        <View style={styles.badges}>
          <Badge label={repeater.mode} tone="brand" />
          <Badge label={repeater.band} tone="neutral" />
          <Badge
            label={formatVerificationStatus(repeater.verificationStatus)}
            tone={repeater.verificationStatus === 'unverified' ? 'warning' : 'success'}
          />
        </View>
      </View>

      <View style={styles.actions}>
        <Button
          label="Show on map"
          icon="map-outline"
          onPress={() =>
            router.navigate({
              pathname: '/',
              params: { focusRepeater: repeater.id },
            })
          }
          style={styles.actionButton}
        />
        <Button
          label="Log contact"
          icon="book-outline"
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/log-entry',
              params: {
                band: repeater.band,
                frequencyMHz: String(repeater.outputFrequencyMHz),
              },
            })
          }
          style={styles.actionButton}
        />
        {repeater.source.url ? (
          <Button
            label="Source listing"
            icon="open-outline"
            variant="secondary"
            onPress={() => {
              void WebBrowser.openBrowserAsync(repeater.source.url as string);
            }}
            style={styles.actionButton}
          />
        ) : null}
      </View>

      {repeater.verificationStatus === 'unverified' ? (
        <View style={styles.padded}>
          <InfoBanner
            tone="warning"
            icon="alert-circle-outline"
            title="Unverified public listing"
            message="Unconfirmed by PARS or the keeper. Verify before programming a radio."
          />
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle title="Frequency" />
        <Card style={styles.stack}>
          <DetailRow label="Summary" value={formatRepeaterFrequencySummary(repeater)} mono />
          <DetailRow
            label="Output"
            value={formatFrequency(repeater.outputFrequencyMHz)}
            mono
          />
          <DetailRow
            label="Input"
            value={
              repeater.inputFrequencyMHz
                ? formatFrequency(repeater.inputFrequencyMHz)
                : 'Not published'
            }
            mono
          />
          <DetailRow label="Offset" value={offset ?? 'Not published'} mono />
          <DetailRow label="Tone" value={tone ?? 'None listed'} />
          <DetailRow label="Mode" value={repeater.mode} />
          <DetailRow label="Band" value={repeater.band} />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Live activity" />

        {activity.status === 'not-configured' ? (
          <InfoBanner
            tone="neutral"
            icon="radio-outline"
            title="No live control system configured"
            message="Live status is not available in this build."
          />
        ) : activity.status === 'offline' ? (
          <InfoBanner
            tone="warning"
            icon="cloud-offline-outline"
            title="Offline"
            message="Live activity needs a connection. Repeater frequencies remain available offline."
          />
        ) : null}

        {liveEntry ? (
          <Card style={styles.stack}>
            <View style={styles.liveHeader}>
              <Badge
                label={activityLabel(liveEntry.status)}
                tone={
                  liveEntry.status === 'active'
                    ? 'success'
                    : liveEntry.status === 'offline'
                      ? 'danger'
                      : 'neutral'
                }
                dot
              />
              {liveEntry.lastHeardAt ? (
                <ThemedText type="caption" themeColor="textSecondary">
                  Last heard {formatRelativeTime(liveEntry.lastHeardAt, now)}
                </ThemedText>
              ) : null}
            </View>
            {liveEntry.talkgroup ? (
              <DetailRow label="Talkgroup" value={liveEntry.talkgroup} />
            ) : null}
            {liveEntry.signalDbm !== undefined ? (
              <DetailRow label="Signal" value={`${liveEntry.signalDbm} dBm`} mono />
            ) : null}
            {liveEntry.note ? <DetailRow label="Note" value={liveEntry.note} /> : null}
            {activity.status === 'stale' || activity.status === 'error' ? (
              <ThemedText type="caption" themeColor="warning">
                Last known status; a fresh update is not available.
              </ThemedText>
            ) : null}
          </Card>
        ) : activity.status === 'live' ? (
          <Card>
            <ThemedText type="small" themeColor="textSecondary">
              The control system has not reported activity for this repeater in the latest update.
            </ThemedText>
          </Card>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionTitle title="Location" />
        <Card style={styles.stack}>
          <DetailRow label="City" value={repeater.city} />
          <DetailRow label="Region" value={repeater.region ?? 'Not listed'} />
          <DetailRow
            label="Position accuracy"
            value={repeater.locationPrecision === 'approximate' ? 'Approximate' : 'City centre'}
          />
          <DetailRow
            label="Coordinates"
            value={`${repeater.location.latitude.toFixed(3)}, ${repeater.location.longitude.toFixed(3)}`}
            mono
          />
          <DetailRow
            label="Maidenhead locator"
            value={toMaidenhead(repeater.location.latitude, repeater.location.longitude)}
            mono
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Source & notes" />
        <Card style={styles.stack}>
          <DetailRow label="Source" value={repeater.source.name} />
          <DetailRow
            label="Retrieved"
            value={repeater.source.retrievedAt ?? 'Not recorded'}
          />
          <DetailRow label="Last checked" value={repeater.lastCheckedAt} />
          {repeater.notes ? <DetailRow label="Notes" value={repeater.notes} /> : null}
          <ThemedText type="caption" themeColor="textSecondary">
            Public community listings can age quickly. Repeater ownership, frequencies and tones may
            change without notice.
          </ThemedText>
        </Card>
      </View>

      {activity.status === 'error' && activity.error ? (
        <View style={styles.padded}>
          <InfoBanner
            tone="danger"
            icon="alert-circle-outline"
            title="Activity integration error"
            message={activity.error}
            action={
              <Button
                label="Retry"
                variant="ghost"
                loading={activity.isFetching}
                onPress={() => {
                  void activity.refresh();
                }}
              />
            }
          />
        </View>
      ) : null}

      <View style={[styles.padded, styles.footer]}>
        <ThemedText type="caption" themeColor="textSecondary">
          Live status is supplied by the configured repeater control system and may lag actual radio
          activity. Static repeater data remains available offline.
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          Map boundaries are simplified and not authoritative.
        </ThemedText>
        <View style={[styles.rule, { backgroundColor: theme.border }]} />
        <ThemedText type="caption" themeColor="textSecondary">
          AP2 Directory is not an official PARS application.
        </ThemedText>
      </View>
    </Screen>
  );
}

function DetailRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={styles.detailRow}>
      <ThemedText type="caption" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type={mono ? 'code' : 'small'} style={styles.detailValue}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: Spacing.six,
  },
  hero: {
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
  callsign: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  name: {
    marginTop: 1,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  actionButton: {
    flexGrow: 1,
  },
  padded: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  section: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  stack: {
    gap: Spacing.two,
  },
  liveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  detailValue: {
    flex: 1,
    textAlign: 'right',
  },
  footer: {
    gap: Spacing.two,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    marginVertical: Spacing.one,
  },
});
