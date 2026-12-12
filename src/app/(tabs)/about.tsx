import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Header } from '@/components/ui/header';
import { InfoBanner } from '@/components/ui/info-banner';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { appConfig, appInfo } from '@/constants/config';
import { complianceInfo } from '@/constants/compliance';
import { Spacing } from '@/constants/theme';
import { formatRelativeTime } from '@/domain/activity';
import { useNow } from '@/hooks/use-now';
import { useActivity } from '@/providers/activity-provider';
import { useDirectory } from '@/providers/directory-provider';
import { useTheme } from '@/hooks/use-theme';

function formatDateTime(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return 'Not yet';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat('en-PK', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function sourceLabel(source: 'bundled' | 'cache' | 'remote'): string {
  switch (source) {
    case 'cache':
      return 'Cached update';
    case 'remote':
      return 'Downloaded update';
    default:
      return 'Bundled seed';
  }
}

export default function AboutScreen() {
  const theme = useTheme();
  const now = useNow();
  const directory = useDirectory();
  const activity = useActivity();

  const openLink = (url: string) => {
    void WebBrowser.openBrowserAsync(url);
  };

  const contactableCount = directory.operators.filter((operator) => operator.phone).length;
  const cityCount = new Set(
    directory.operators
      .filter((operator) => operator.countryCode === 'PK')
      .map((operator) => operator.city),
  ).size;

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <Header
        eyebrow="About"
        title="Data & app"
        subtitle="Sources, offline behaviour, privacy and the people behind the map"
      />

      <View style={styles.section}>
        <View style={styles.stats}>
          <Stat value={String(directory.operators.length)} label="Callsigns" />
          <Stat value={String(directory.repeaters.length)} label="Repeaters" />
          <Stat value={String(cityCount)} label="Cities" />
          <Stat value={String(contactableCount)} label="Contactable" />
        </View>
        <ThemedText type="caption" themeColor="textSecondary">
          {`${appInfo.name} ${appInfo.version} · dataset ${directory.dataset.version}`}
        </ThemedText>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Data" caption="Where the directory comes from" />
        <ThemedText type="small" themeColor="textSecondary">
          Operator data is published with permission from PARS management. AP2 Directory is an
          independent project and is not an official PARS product.
        </ThemedText>

        <View style={styles.sourceList}>
          {directory.dataset.sources.map((source) => (
            <View
              key={`${source.name}-${source.url}`}
              style={[styles.sourceRow, { borderBottomColor: theme.border }]}>
              <View style={styles.sourceText}>
                <ThemedText type="smallBold">{source.name}</ThemedText>
                {source.publisher ? (
                  <ThemedText type="caption" themeColor="textSecondary">
                    {source.publisher}
                    {source.license ? ` · ${source.license}` : ''}
                  </ThemedText>
                ) : null}
                {source.note ? (
                  <ThemedText type="caption" themeColor="textSecondary">
                    {source.note}
                  </ThemedText>
                ) : null}
              </View>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`Open source: ${source.name}`}
                onPress={() => openLink(source.url)}
                hitSlop={8}
                style={({ pressed }) => pressed && styles.pressed}>
                <ThemedText type="caption" themeColor="brand">
                  Open
                </ThemedText>
              </Pressable>
            </View>
          ))}
        </View>

        <View style={styles.metaRows}>
          <MetaRow label="Generated" value={formatDateTime(directory.dataset.generatedAt)} />
          <MetaRow label="Active source" value={sourceLabel(directory.source)} />
          <MetaRow
            label="Cached on device"
            value={directory.cachedAt ? formatDateTime(directory.cachedAt) : 'No downloaded update'}
          />
          <MetaRow
            label="Last update check"
            value={directory.lastCheckedAt ? formatDateTime(directory.lastCheckedAt) : 'Not checked'}
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Offline" caption="The directory is built to work without a network" />
        <ThemedText type="small" themeColor="textSecondary">
          Callsign lookup, operator records and repeater listings are bundled with the app and
          cached after a successful update. The map uses bundled vector boundaries rather than online
          tiles, so the core directory stays usable on a weak or missing connection.
        </ThemedText>
        {appConfig.directoryDataUrl ? (
          <Button
            label={directory.isSyncing ? 'Checking for updates…' : 'Check for data updates'}
            icon="refresh-outline"
            variant="secondary"
            loading={directory.isSyncing}
            onPress={() => {
              void directory.refresh();
            }}
          />
        ) : (
          <ThemedText type="caption" themeColor="textSecondary">
            This build uses the bundled seed. Maintainers can enable remote updates at build time;
            the contract is documented in docs/DATA-UPDATES.md.
          </ThemedText>
        )}
        {directory.syncError ? (
          <InfoBanner
            tone="danger"
            icon="alert-circle-outline"
            title="Update failed"
            message={directory.syncError}
          />
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionTitle
          title="Live activity"
          caption="Optional, read-only integration with a repeater control system"
        />
        <ThemedText type="small" themeColor="textSecondary">
          When a PARS control endpoint is configured, repeater screens show live active or idle
          status. Without it, the app never invents activity and continues to show the static
          directory.
        </ThemedText>
        <ThemedText type="small" themeColor={activity.status === 'live' ? 'success' : 'textSecondary'}>
          {activity.status === 'live'
            ? `Live · updated ${
                activity.activity?.generatedAt
                  ? formatRelativeTime(activity.activity.generatedAt, now)
                  : 'just now'
              }`
            : activity.status === 'not-configured'
              ? 'Not connected in this build.'
              : activity.status === 'offline'
                ? 'Unavailable while offline.'
                : activity.status === 'loading'
                  ? 'Connecting…'
                  : 'Temporarily unavailable.'}
        </ThemedText>
        {activity.error ? (
          <ThemedText type="caption" themeColor="danger">
            {activity.error}
          </ThemedText>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionTitle title="Privacy" caption="Location stays on this device" />
        <ThemedText type="small" themeColor="textSecondary">
          {complianceInfo.privacy}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {complianceInfo.contactConsent.policy}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {complianceInfo.contactConsent.withdrawal}
        </ThemedText>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Map & accuracy" />
        <ThemedText type="small" themeColor="textSecondary">
          {appInfo.mapAttribution}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Locations in the operator directory are city-level and approximate. They are not precise
          station coordinates and must not be used for emergency dispatch or navigation. Repeater
          listings marked unverified must be confirmed with PARS or the repeater keeper before
          operational use.
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          Boundaries are simplified and not authoritative. Operator names and callsigns remain
          subject to PARS and operator preferences.
        </ThemedText>
        <View style={[styles.rule, { backgroundColor: theme.border }]} />
        <ThemedText type="caption" themeColor="textSecondary">
          Made for the Pakistani amateur radio community. 73.
        </ThemedText>
      </View>
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <ThemedText type="display" style={styles.statValue}>
        {value}
      </ThemedText>
      <ThemedText type="label" themeColor="textSecondary">
        {label}
      </ThemedText>
    </View>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metaRow}>
      <ThemedText type="caption" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="caption" style={styles.metaValue}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 120,
  },
  section: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
  },
  stats: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingBottom: Spacing.one,
  },
  stat: {
    flex: 1,
    gap: 1,
  },
  statValue: {
    fontSize: 30,
    lineHeight: 34,
  },
  sourceList: {
    gap: 0,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sourceText: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    opacity: 0.6,
  },
  metaRows: {
    gap: 4,
    paddingTop: Spacing.two,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  metaValue: {
    flex: 1,
    textAlign: 'right',
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    marginVertical: Spacing.two,
  },
});
