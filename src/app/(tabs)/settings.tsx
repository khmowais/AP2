import { EdgeTabSwipe } from '@/components/navigation/edge-tab-swipe';
import { router } from 'expo-router';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useState } from 'react';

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
import { Radius, Spacing } from '@/constants/theme';
import { selectApkUrl, summarizeNotes } from '@/domain/app-update';
import { formatFileSize } from '@/domain/format';
import { RemoteConfigError } from '@/domain/remote-config';
import type { ImportSummary } from '@/services/csv-import';
import { useConnectivity } from '@/hooks/use-connectivity';
import { useTheme } from '@/hooks/use-theme';
import { useDirectory } from '@/providers/directory-provider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUpdates } from '@/providers/update-provider';

type ConfigMode = 'link' | 'manual';

function formatDateTime(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return 'Never';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat('en-PK', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function summaryLine(summary: ImportSummary): string {
  const parts = [`${summary.added} added`, `${summary.updated} updated`];
  if (summary.skipped > 0) parts.push(`${summary.skipped} skipped`);
  return parts.join(' · ');
}

export default function SettingsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const directory = useDirectory();
  const updates = useUpdates();
  const connectivity = useConnectivity();

  const [configOpen, setConfigOpen] = useState(false);
  const [mode, setMode] = useState<ConfigMode>('link');
  const [link, setLink] = useState('');
  const [endpoint, setEndpoint] = useState('');
  const [token, setToken] = useState('');
  const [label, setLabel] = useState('');
  const [configError, setConfigError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const closeConfig = () => {
    setConfigOpen(false);
    setConfigError(null);
    setConfirmClear(false);
  };

  const applyLink = async () => {
    setConfigError(null);
    try {
      await directory.applyConfigLink(link);
      setLink('');
      closeConfig();
      setNotice('Private source saved. Tap “Update directory” to download.');
    } catch (error) {
      setConfigError(
        error instanceof RemoteConfigError
          ? error.message
          : 'That link could not be applied.',
      );
    }
  };

  const applyManual = async () => {
    setConfigError(null);
    try {
      await directory.saveManualConfig({
        endpoint,
        token,
        label: label.trim() || 'Private data source',
      });
      setEndpoint('');
      setToken('');
      setLabel('');
      closeConfig();
      setNotice('Private source saved. Tap “Update directory” to download.');
    } catch (error) {
      setConfigError(
        error instanceof RemoteConfigError
          ? error.message
          : 'Check the endpoint and token.',
      );
    }
  };

  const importFile = async () => {
    setActionError(null);
    setNotice(null);
    try {
      await directory.importFromFile();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The CSV could not be imported.');
    }
  };

  const updateRemote = async () => {
    setActionError(null);
    setNotice(null);
    try {
      await directory.refreshRemote();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'The download failed.');
    }
  };

  const clearRemote = async () => {
    await directory.clearRemoteConfig();
    setConfirmClear(false);
    closeConfig();
    setNotice('Private source removed.');
  };

  const saveCsv = async () => {
    setActionError(null);
    setNotice(null);
    try {
      const status = await directory.saveCsvToPhone();
      if (status === 'saved') {
        setNotice('CSV saved to the folder you chose.');
      } else if (status === 'cancelled') {
        setNotice('Save cancelled.');
      } else {
        setActionError('No downloaded CSV is available yet. Update the directory first.');
      }
    } catch (error) {
      console.warn('The downloaded CSV could not be saved', error);
      setActionError('The CSV could not be saved. Try again.');
    }
  };

  const lastSummary = directory.lastSummary;
  const remote = directory.remote;
  const hasUpdate = updates.status === 'available' && updates.release;
  const offline = connectivity.isOffline;
  const updateUnavailable = offline || updates.status === 'checking';

  return (
    <EdgeTabSwipe current="settings">
      <Screen scroll contentContainerStyle={styles.content}>
      <Header title="Settings" subtitle="Directory, offline map and app updates" />

      {!directory.hasData ? (
        <View style={styles.section}>
          <InfoBanner
            tone="brand"
            icon="download-outline"
            title="No directory loaded yet"
            message="Import the CSV file, or use your private data source. The map already works offline."
          />
        </View>
      ) : null}

      {actionError || directory.syncError ? (
        <View style={styles.section}>
          <InfoBanner
            tone="danger"
            icon="alert-circle-outline"
            title="Could not update the directory"
            message={actionError ?? directory.syncError ?? 'Unknown error'}
          />
        </View>
      ) : null}

      {notice ? (
        <View style={styles.section}>
          <InfoBanner tone="success" icon="checkmark" title="Saved" message={notice} />
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle title="Directory data" />
        <Card style={styles.card}>
          <View style={styles.row}>
            <View style={[styles.iconPlate, { backgroundColor: theme.backgroundElement }]}>
              <Icon name="people-outline" size={22} color={theme.brand} />
            </View>
            <View style={styles.flex}>
              <ThemedText type="smallBold">
                {directory.hasData
                  ? `${directory.operators.length} callsign${
                      directory.operators.length === 1 ? '' : 's'
                    } · ${directory.repeaters.length} repeater${
                      directory.repeaters.length === 1 ? '' : 's'
                    }`
                  : 'No callsigns on this phone'}
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {lastSummary?.importedAt ?? directory.lastSyncedAt
                  ? `Last updated ${formatDateTime(
                      lastSummary?.importedAt ?? directory.lastSyncedAt,
                    )}`
                  : 'Stored on this phone'}
              </ThemedText>
            </View>
          </View>

          {offline ? (
            <ThemedText type="caption" themeColor="warning">
              You are offline. Saved directory data still works.
            </ThemedText>
          ) : null}

          <Button
            label={
              directory.isSyncing
                ? 'Updating directory…'
                : remote
                  ? 'Update directory'
                  : 'Set up private source'
            }
            icon="download-outline"
            loading={directory.isSyncing}
            disabled={
              directory.isImporting ||
              directory.isSyncing ||
              (remote ? offline || !directory.canDownloadRemote : false)
            }
            onPress={() => {
              if (remote) {
                void updateRemote();
              } else {
                setConfigError(null);
                setConfigOpen(true);
              }
            }}
          />

          <Button
            label={directory.isImporting ? 'Importing CSV…' : 'Import a CSV file'}
            icon="upload-outline"
            variant="secondary"
            loading={directory.isImporting}
            disabled={directory.isImporting || directory.isSyncing}
            onPress={() => {
              void importFile();
            }}
          />

          <View style={[styles.remoteRow, { borderTopColor: theme.border }]}>
            <Icon
              name={remote ? 'cloud-done-outline' : 'cloud-offline-outline'}
              size={20}
              color={remote ? theme.success : theme.textSecondary}
            />
            <View style={styles.flex}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {remote ? 'Private source connected' : 'No private source'}
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                {remote ? remote.label : 'Optional; a CSV file works without it'}
              </ThemedText>
            </View>
            <Button
              label={remote ? 'Manage' : 'Set up'}
              variant="ghost"
              onPress={() => {
                setConfigError(null);
                setConfigOpen(true);
              }}
              style={styles.smallButton}
            />
          </View>

          {directory.downloadedCsv ? (
            <View style={[styles.remoteRow, { borderTopColor: theme.border }]}>
              <Icon name="document-outline" size={20} color={theme.brand} />
              <View style={styles.flex}>
                <ThemedText type="smallBold">Downloaded CSV</ThemedText>
                <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                  {formatFileSize(directory.downloadedCsv.sizeBytes)} ·{' '}
                  {formatDateTime(directory.downloadedCsv.savedAt)}
                </ThemedText>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Save the downloaded CSV to this phone"
                accessibilityState={{ disabled: directory.isSavingCsv }}
                disabled={directory.isSavingCsv}
                onPress={() => {
                  void saveCsv();
                }}
                style={({ pressed }) => [
                  styles.csvSaveButton,
                  pressed && styles.pressed,
                  directory.isSavingCsv && styles.disabled,
                ]}>
                <ThemedText type="smallBold" themeColor="brand">
                  {directory.isSavingCsv ? 'Saving…' : 'Save to phone'}
                </ThemedText>
              </Pressable>
            </View>
          ) : null}

          {lastSummary ? (
            <ThemedText type="caption" themeColor="textSecondary">
              Last import: {summaryLine(lastSummary)} · {formatDateTime(lastSummary.importedAt)}
              {lastSummary.issues.length > 0
                ? ` · ${lastSummary.issues.length} row${
                    lastSummary.issues.length === 1 ? '' : 's'
                  } skipped`
                : ''}
            </ThemedText>
          ) : null}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Offline map" />
        <Card style={styles.card}>
          <View style={styles.row}>
            <View style={[styles.iconPlate, { backgroundColor: theme.successMuted }]}>
              <Icon name="map-outline" size={22} color={theme.success} />
            </View>
            <View style={styles.flex}>
              <ThemedText type="smallBold">Terrain map is on this phone</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                No internet needed. Pan, zoom and contours work in the field.
              </ThemedText>
            </View>
            <Badge label="Offline ready" tone="success" />
          </View>
          <ThemedText type="caption" themeColor="textSecondary">
            The country overview and detailed Pakistan terrain are included. Everything stays on
            this phone.
          </ThemedText>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="App updates" />
        <Card style={styles.card}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <ThemedText type="smallBold">Version {appInfo.version}</ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {updates.lastCheckedAt
                  ? `Last checked ${formatDateTime(updates.lastCheckedAt)}`
                  : 'Not checked yet'}
              </ThemedText>
            </View>
            <Button
              label={updates.status === 'checking' ? 'Checking…' : 'Check now'}
              variant="secondary"
              loading={updates.status === 'checking'}
              disabled={updateUnavailable}
              onPress={() => {
                void updates.checkNow();
              }}
              style={styles.smallButton}
            />
          </View>

          {offline ? (
            <ThemedText type="caption" themeColor="textSecondary">
              Connect to the internet to check for app updates.
            </ThemedText>
          ) : null}

          {hasUpdate && updates.release ? (
            <>
              <ThemedText type="smallBold">
                Version {updates.release.version} is available
              </ThemedText>
              {updates.release.notes ? (
                <ThemedText type="caption" themeColor="textSecondary" numberOfLines={3}>
                  {summarizeNotes(updates.release.notes, 220)}
                </ThemedText>
              ) : null}
              <Button
                label="Download update"
                icon="download-outline"
                onPress={() => {
                  const release = updates.release;
                  if (!release) return;
                  void Linking.openURL(
                    selectApkUrl(release, updates.supportedAbis) ?? release.pageUrl,
                  );
                }}
              />
            </>
          ) : updates.status === 'error' ? (
            <ThemedText type="caption" themeColor="danger">
              {updates.error ?? 'The update check failed.'}
            </ThemedText>
          ) : updates.status === 'up-to-date' ? (
            <ThemedText type="caption" themeColor="success">
              You are on the latest version.
            </ThemedText>
          ) : null}

          <ThemedText type="caption" themeColor="textSecondary">
            Updates are checked only when you tap the button.
          </ThemedText>
        </Card>
      </View>

      <View style={styles.section}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="About, credits and privacy"
          onPress={() => router.push('/about')}
          style={({ pressed }) => [
            styles.aboutRow,
            { borderColor: theme.border },
            pressed && styles.pressed,
          ]}>
          <Icon name="information-circle-outline" size={20} color={theme.textSecondary} />
          <ThemedText type="small" style={styles.flex}>
            About, credits & privacy
          </ThemedText>
          <Icon name="open-outline" size={18} color={theme.textSecondary} />
        </Pressable>
      </View>

      <Modal
        visible={configOpen}
        animationType="slide"
        transparent
        onRequestClose={closeConfig}
        accessibilityViewIsModal>
        <KeyboardAvoidingView behavior="height" style={styles.modalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close private source settings"
            onPress={closeConfig}
            style={styles.backdrop}
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: theme.card,
                borderColor: theme.border,
                paddingBottom: Math.max(insets.bottom, Spacing.three),
              },
            ]}>
            <View style={styles.sheetHeader}>
              <ThemedText type="subheading">Private data source</ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close private source settings"
                hitSlop={12}
                onPress={closeConfig}>
                <Icon name="close" size={24} color={theme.text} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetContent}>
              <ThemedText type="small" themeColor="textSecondary">
                Paste the configuration link from PARS, or enter the endpoint and token manually.
              </ThemedText>

              <View style={styles.segment}>
                <Button
                  label="Paste link"
                  variant={mode === 'link' ? 'primary' : 'secondary'}
                  onPress={() => setMode('link')}
                  style={styles.flex}
                />
                <Button
                  label="Manual"
                  variant={mode === 'manual' ? 'primary' : 'secondary'}
                  onPress={() => setMode('manual')}
                  style={styles.flex}
                />
              </View>

              {mode === 'manual' ? (
                <>
                  <Field
                    label="Endpoint"
                    value={endpoint}
                    onChangeText={setEndpoint}
                    placeholder="https://…/directory.csv"
                    keyboardType="url"
                  />
                  <Field
                    label="Token"
                    value={token}
                    onChangeText={setToken}
                    placeholder="Shared access token"
                    secureTextEntry
                  />
                  <Field
                    label="Label"
                    value={label}
                    onChangeText={setLabel}
                    placeholder="Private data source"
                  />
                </>
              ) : (
                <Field
                  label="Configuration link"
                  value={link}
                  onChangeText={setLink}
                  placeholder="https://…/setup#…"
                  multiline
                />
              )}

              {configError ? (
                <ThemedText type="caption" themeColor="danger">
                  {configError}
                </ThemedText>
              ) : null}
            </ScrollView>

            <View style={styles.sheetFooter}>
              <Button
                label="Save private source"
                onPress={() => {
                  void (mode === 'link' ? applyLink() : applyManual());
                }}
                disabled={mode === 'link' ? link.trim().length === 0 : !endpoint || !token}
              />
              {remote ? (
                <Button
                  label={confirmClear ? 'Confirm remove' : 'Remove private source'}
                  variant="ghost"
                  onPress={() => {
                    if (confirmClear) {
                      void clearRemote();
                    } else {
                      setConfirmClear(true);
                    }
                  }}
                />
              ) : null}
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </Screen>
    </EdgeTabSwipe>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry = false,
  keyboardType = 'default',
  multiline = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'url';
  multiline?: boolean;
}) {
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
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType={keyboardType}
        multiline={multiline}
        accessibilityLabel={label}
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          {
            color: theme.text,
            borderColor: theme.border,
            backgroundColor: theme.backgroundElement,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: 96,
  },
  section: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  card: {
    gap: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  flex: {
    flex: 1,
  },
  iconPlate: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  remoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  smallButton: {
    minHeight: 44,
  },
  csvSaveButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.one,
  },
  disabled: {
    opacity: 0.5,
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 56,
    paddingHorizontal: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.6,
  },
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.38)',
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    maxHeight: '88%',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  sheetContent: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  segment: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  field: {
    gap: 4,
  },
  input: {
    minHeight: 50,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
  },
  inputMultiline: {
    minHeight: 76,
    textAlignVertical: 'top',
  },
  sheetFooter: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(127,127,127,0.2)',
  },
});
