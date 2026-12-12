import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Linking, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Header } from '@/components/ui/header';
import { Icon } from '@/components/ui/icon';
import { InfoBanner } from '@/components/ui/info-banner';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { appInfo } from '@/constants/config';
import { complianceInfo } from '@/constants/compliance';
import { Radius, Spacing } from '@/constants/theme';
import { summarizeNotes } from '@/domain/app-update';
import { RemoteConfigError } from '@/domain/remote-config';
import type { ImportSummary } from '@/services/csv-import';
import { useTheme } from '@/hooks/use-theme';
import { useDirectory } from '@/providers/directory-provider';
import { useUpdates } from '@/providers/update-provider';

type ConfigMode = 'closed' | 'link' | 'manual';

function formatDateTime(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return 'Not yet';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat('en-PK', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function storageLabel(kind: 'keystore' | 'web-preview' | 'unavailable'): string {
  switch (kind) {
    case 'keystore':
      return 'Android Keystore';
    case 'web-preview':
      return 'Browser storage (preview only)';
    default:
      return 'Unavailable';
  }
}

function plural(count: number, singular: string, pluralForm?: string): string {
  return `${count} ${count === 1 ? singular : pluralForm ?? `${singular}s`}`;
}

function summaryLine(summary: ImportSummary): string {
  const parts = [`${summary.added} added`, `${summary.updated} updated`];
  if (summary.duplicates > 0) parts.push(`${summary.duplicates} duplicate`);
  if (summary.skipped > 0) parts.push(`${summary.skipped} skipped`);
  return parts.join(' · ');
}

export default function DataScreen() {
  const theme = useTheme();
  const directory = useDirectory();
  const updates = useUpdates();

  const [configMode, setConfigMode] = useState<ConfigMode>('closed');
  const [link, setLink] = useState('');
  const [endpoint, setEndpoint] = useState('');
  const [token, setToken] = useState('');
  const [label, setLabel] = useState('');
  const [configError, setConfigError] = useState<string | null>(null);
  const [configNotice, setConfigNotice] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const showConfigInput = configMode !== 'closed' || directory.remote === null;

  const resetConfigForm = () => {
    setLink('');
    setEndpoint('');
    setToken('');
    setLabel('');
    setConfigError(null);
  };

  const handleApplyLink = async () => {
    setConfigError(null);
    setConfigNotice(null);
    try {
      await directory.applyConfigLink(link);
      setConfigNotice('Remote data source saved. Tap “Download / update” to fetch the CSV.');
      resetConfigForm();
      setConfigMode('closed');
    } catch (error) {
      setConfigError(
        error instanceof RemoteConfigError
          ? error.message
          : 'That configuration link could not be applied.',
      );
    }
  };

  const handleApplyManual = async () => {
    setConfigError(null);
    setConfigNotice(null);
    try {
      await directory.saveManualConfig({
        endpoint,
        token,
        label: label.trim() || 'Remote data source',
      });
      setConfigNotice('Remote data source saved. Tap “Download / update” to fetch the CSV.');
      resetConfigForm();
      setConfigMode('closed');
    } catch (error) {
      setConfigError(
        error instanceof RemoteConfigError
          ? error.message
          : 'Those details could not be saved. Check the endpoint and token.',
      );
    }
  };

  const handleImportFile = async () => {
    setActionError(null);
    try {
      const summary = await directory.importFromFile();
      if (summary) setConfigNotice(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The CSV could not be imported.');
    }
  };

  const handleDownload = async () => {
    setActionError(null);
    try {
      await directory.refreshRemote();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The download failed.');
    }
  };

  const handleClearRemote = async () => {
    setActionError(null);
    await directory.clearRemoteConfig();
    setConfirmClear(false);
    setConfigNotice('Remote configuration cleared.');
    resetConfigForm();
    setConfigMode('closed');
  };

  const lastSummary = directory.lastSummary;

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <Header
        eyebrow="Settings"
        title="Data"
        subtitle={
          directory.isHydrating
            ? 'Restoring saved data…'
            : directory.hasData
              ? `${plural(directory.operators.length, 'operator')} · ${plural(
                  directory.repeaters.length,
                  'repeater',
                )} on this device`
              : 'No directory loaded yet'
        }
        action={
          directory.hasData ? (
            <Badge label="Imported" tone="success" />
          ) : (
            <Badge label="Empty" tone="warning" />
          )
        }
      />

      {!directory.isHydrating && !directory.hasData ? (
        <View style={styles.section}>
          <InfoBanner
            tone="brand"
            icon="download-outline"
            title="The app ships without directory data"
            message="Import a CSV from phone storage, or apply the private configuration link to download the latest file. Nothing here is bundled into the APK."
          />
        </View>
      ) : null}

      {directory.syncError || actionError ? (
        <View style={styles.section}>
          <InfoBanner
            tone="danger"
            icon="alert-circle-outline"
            title="Last action failed"
            message={actionError ?? directory.syncError ?? 'Unknown error'}
          />
        </View>
      ) : null}

      {configNotice ? (
        <View style={styles.section}>
          <InfoBanner tone="success" icon="checkmark" title="Saved" message={configNotice} />
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle title="Import from phone" caption="Local CSV file" />
        <Card style={styles.stack}>
          <Button
            label={directory.isImporting ? 'Importing…' : 'Choose CSV file'}
            icon="upload-outline"
            loading={directory.isImporting}
            onPress={() => {
              void handleImportFile();
            }}
          />
          <ThemedText type="caption" themeColor="textSecondary">
            One CSV containing operator and repeater rows. Up to 5 MB. Valid rows are merged into
            the current directory; invalid rows are reported and skipped.
          </ThemedText>
          {lastSummary ? (
            <View style={[styles.summary, { borderTopColor: theme.border }]}>
              <View style={styles.summaryRow}>
                <Badge label={lastSummary.kind === 'remote' ? 'Remote' : 'Phone'} tone="neutral" />
                <ThemedText type="smallBold" style={styles.flex}>
                  {lastSummary.origin}
                </ThemedText>
                <ThemedText type="caption" themeColor="textSecondary">
                  {formatDateTime(lastSummary.importedAt)}
                </ThemedText>
              </View>
              <ThemedText type="caption" themeColor="textSecondary">
                {summaryLine(lastSummary)} · {lastSummary.totalRows} rows read
              </ThemedText>
              {lastSummary.issues.length > 0 ? (
                <View style={styles.issueList}>
                  <ThemedText type="label" themeColor="warning">
                    Skipped rows
                  </ThemedText>
                  {lastSummary.issues.slice(0, 8).map((issue) => (
                    <ThemedText
                      key={`${issue.line}-${issue.message}`}
                      type="caption"
                      themeColor="textSecondary">
                      Line {issue.line}: {issue.message}
                    </ThemedText>
                  ))}
                  {lastSummary.issues.length > 8 ? (
                    <ThemedText type="caption" themeColor="textSecondary">
                      +{lastSummary.issues.length - 8} more
                    </ThemedText>
                  ) : null}
                </View>
              ) : null}
            </View>
          ) : null}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Remote data source" caption="Cloudflare Worker + private KV store" />

        {directory.remote ? (
          <Card style={styles.stack}>
            <View style={styles.statusRow}>
              <Icon name="cloud-done-outline" size={17} color={theme.success} />
              <ThemedText type="smallBold" style={styles.flex}>
                {directory.remote.label}
              </ThemedText>
              <Badge
                label={directory.remote.tokenMasked ? 'Configured' : 'Token missing'}
                tone={directory.remote.tokenMasked ? 'success' : 'warning'}
              />
            </View>

            <DetailRow label="Endpoint" value={directory.remote.host} mono />
            <DetailRow
              label="Token"
              value={`${directory.remote.tokenMasked ?? 'Not stored'} · ${storageLabel(
                directory.remote.tokenStorage,
              )}`}
              mono
            />
            <DetailRow
              label="Last successful sync"
              value={formatDateTime(directory.lastSyncedAt)}
            />
            {directory.lastSyncOrigin ? (
              <DetailRow label="Imported from" value={directory.lastSyncOrigin} />
            ) : null}

            <Button
              label={directory.isSyncing ? 'Downloading…' : 'Download / update data'}
              icon="download-outline"
              loading={directory.isSyncing}
              disabled={!directory.canDownloadRemote}
              onPress={() => {
                void handleDownload();
              }}
            />

            <View style={styles.inlineActions}>
              <Button
                label="Replace configuration"
                variant="secondary"
                icon="link-outline"
                onPress={() => {
                  resetConfigForm();
                  setConfigMode(configMode === 'closed' ? 'link' : 'closed');
                }}
                style={styles.flex}
              />
              <Button
                label={confirmClear ? 'Confirm clear' : 'Clear'}
                variant="secondary"
                icon="trash-outline"
                onPress={() => {
                  if (confirmClear) {
                    void handleClearRemote();
                  } else {
                    setConfirmClear(true);
                  }
                }}
                style={styles.flex}
              />
            </View>
            {confirmClear ? (
              <ThemedText type="caption" themeColor="danger">
                Clearing removes the endpoint and the token from this device. Imported records stay.
              </ThemedText>
            ) : null}
          </Card>
        ) : (
          <Card style={styles.stack}>
            <ThemedText type="small" themeColor="textSecondary">
              Apply the private configuration link you received. It contains the endpoint and the
              shared access token.
            </ThemedText>
          </Card>
        )}

        {showConfigInput ? (
          <Card style={[styles.stack, styles.configCard]}>
            <View style={styles.inlineActions}>
              <Button
                label="Paste link"
                variant={configMode === 'manual' ? 'secondary' : 'primary'}
                onPress={() => setConfigMode('link')}
                style={styles.flex}
              />
              <Button
                label="Enter manually"
                variant={configMode === 'manual' ? 'primary' : 'secondary'}
                onPress={() => setConfigMode('manual')}
                style={styles.flex}
              />
            </View>

            {configMode === 'manual' ? (
              <>
                <Field
                  label="Endpoint URL"
                  value={endpoint}
                  onChangeText={setEndpoint}
                  placeholder="https://data.example.org/ap2/directory.csv"
                  keyboardType="url"
                  autoCapitalize="none"
                />
                <Field
                  label="Access token"
                  value={token}
                  onChangeText={setToken}
                  placeholder="Shared Worker secret"
                  secureTextEntry
                  autoCapitalize="none"
                />
                <Field
                  label="Label (optional)"
                  value={label}
                  onChangeText={setLabel}
                  placeholder="AP2 Directory"
                />
                <Button label="Save configuration" onPress={() => void handleApplyManual()} />
              </>
            ) : (
              <>
                <Field
                  label="Configuration link"
                  value={link}
                  onChangeText={setLink}
                  placeholder="https://…/setup#… or ap2directory://configure#…"
                  autoCapitalize="none"
                  multiline
                />
                <Button
                  label="Apply configuration link"
                  onPress={() => void handleApplyLink()}
                  disabled={link.trim().length === 0}
                />
              </>
            )}

            {configError ? (
              <ThemedText type="caption" themeColor="danger">
                {configError}
              </ThemedText>
            ) : null}
            <ThemedText type="caption" themeColor="textSecondary">
              The token is stored with the device keystore where available and never bundled in the
              APK. Applying a new link replaces the previous configuration.
            </ThemedText>
          </Card>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionTitle title="This device" caption={appInfo.name} />
        <Card style={styles.stack}>
          <DetailRow label="Dataset" value={directory.hasData ? directory.dataset.version : 'empty'} />
          {directory.hasData ? (
            <DetailRow label="Generated" value={formatDateTime(directory.dataset.generatedAt)} />
          ) : null}
          <DetailRow label="Operators" value={String(directory.operators.length)} mono />
          <DetailRow label="Repeaters" value={String(directory.repeaters.length)} mono />
          <DetailRow label="App version" value={appInfo.version} />
          <DetailRow
            label="Last successful sync"
            value={formatDateTime(directory.lastSyncedAt)}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="App updates" caption="Checked at most once a day" />
        <Card style={styles.stack}>
          <DetailRow
            label="Installed"
            value={`${updates.installed.version}${
              updates.installed.buildNumber ? ` · build ${updates.installed.buildNumber}` : ''
            }`}
          />
          <DetailRow label="Last checked" value={formatDateTime(updates.lastCheckedAt)} />

          {updates.status === 'available' && updates.release ? (
            <>
              <InfoBanner
                tone="brand"
                icon="download-outline"
                title={`Version ${updates.release.version} available`}
                message={
                  summarizeNotes(updates.release.notes, 220) ||
                  'A newer APK has been published on GitHub Releases.'
                }
              />
              <Button
                label="Download APK"
                icon="download-outline"
                onPress={() => {
                  void Linking.openURL(updates.release?.apkUrl ?? updates.release?.pageUrl ?? '');
                }}
              />
              <Button
                label="Release page"
                variant="secondary"
                icon="open-outline"
                onPress={() => {
                  void Linking.openURL(updates.release?.pageUrl ?? '');
                }}
              />
            </>
          ) : updates.status === 'error' ? (
            <InfoBanner
              tone="danger"
              icon="alert-circle-outline"
              title="Update check failed"
              message={updates.error ?? 'Try again later.'}
            />
          ) : updates.status === 'up-to-date' ? (
            <ThemedText type="caption" themeColor="textSecondary">
              You are on the latest published release.
            </ThemedText>
          ) : null}

          <Button
            label={updates.status === 'checking' ? 'Checking…' : 'Check for updates'}
            variant="secondary"
            loading={updates.status === 'checking'}
            onPress={() => {
              void updates.checkNow();
            }}
          />
          <ThemedText type="caption" themeColor="textSecondary">
            The app checks GitHub Releases on launch when the last check is older than a day. It
            sends no identifiers and does not run in the background.
          </ThemedText>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Privacy" caption="Kept on this device" />
        <ThemedText type="small" themeColor="textSecondary">
          {complianceInfo.privacy}
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {complianceInfo.contactConsent.policy}
        </ThemedText>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Map & accuracy" />
        <ThemedText type="small" themeColor="textSecondary">
          {appInfo.mapAttribution}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Locations are city-level approximations from the imported CSV. They are not precise
          station coordinates and must not be used for emergency dispatch or navigation.
        </ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          Peak heights come from OpenStreetMap (ODbL) and may be approximate. Maidenhead locators
          and the grid overlay are computed on the device.
        </ThemedText>
        <View style={styles.footerLinks}>
          <ThemedText
            type="caption"
            themeColor="brand"
            onPress={() => {
              void WebBrowser.openBrowserAsync('https://github.com/khmowais/AP2');
            }}>
            Project source
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            Made for the Pakistani amateur radio community. 73.
          </ThemedText>
        </View>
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
      <ThemedText type={mono ? 'code' : 'small'} style={styles.detailValue} numberOfLines={2}>
        {value}
      </ThemedText>
    </View>
  );
}

type FieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  autoCapitalize?: 'none' | 'sentences';
  keyboardType?: 'default' | 'url';
  multiline?: boolean;
};

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  autoCapitalize = 'none',
  keyboardType = 'default',
  multiline = false,
}: FieldProps) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <ThemedText type="label" themeColor="textSecondary">
        {label}
      </ThemedText>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textSecondary}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        keyboardType={keyboardType}
        multiline={multiline}
        accessibilityLabel={label}
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          { color: theme.text, borderColor: theme.border, backgroundColor: theme.backgroundElement },
        ]}
      />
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
    paddingTop: Spacing.three,
  },
  stack: {
    gap: Spacing.two,
  },
  configCard: {
    marginTop: Spacing.two,
  },
  summary: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
    gap: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  issueList: {
    gap: 2,
    paddingTop: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  inlineActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  flex: {
    flexGrow: 1,
    flexBasis: 120,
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
  field: {
    gap: 4,
  },
  input: {
    minHeight: 42,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    fontSize: 14,
  },
  inputMultiline: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
  footerLinks: {
    gap: 4,
    paddingTop: Spacing.two,
  },
});
