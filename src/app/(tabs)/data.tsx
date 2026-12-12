import { router } from 'expo-router';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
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
import { RemoteConfigError } from '@/domain/remote-config';
import type { ImportSummary } from '@/services/csv-import';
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

export default function DataScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const directory = useDirectory();
  const updates = useUpdates();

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
      setNotice('Remote source saved. Tap Update data.');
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
        label: label.trim() || 'Remote data source',
      });
      setEndpoint('');
      setToken('');
      setLabel('');
      closeConfig();
      setNotice('Remote source saved. Tap Update data.');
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
    setNotice('Remote source removed.');
  };

  const lastSummary = directory.lastSummary;
  const remote = directory.remote;
  const hasUpdate = updates.status === 'available' && updates.release;

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <Header
        eyebrow="Settings"
        title="Data"
        subtitle={
          directory.hasData
            ? `${directory.operators.length} operators · ${directory.repeaters.length} repeaters`
            : 'No directory loaded'
        }
        action={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="About and credits"
            hitSlop={8}
            onPress={() => router.push('/about')}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedText type="caption" themeColor="brand">
              About
            </ThemedText>
          </Pressable>
        }
      />

      {!directory.hasData ? (
        <View style={styles.section}>
          <InfoBanner
            tone="brand"
            icon="download-outline"
            title="Import or connect a data source"
            message="CSV from phone storage or the private remote source."
          />
        </View>
      ) : null}

      {actionError || directory.syncError ? (
        <View style={styles.section}>
          <InfoBanner
            tone="danger"
            icon="alert-circle-outline"
            title="Something failed"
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
        <View style={styles.actions}>
          <Button
            label={directory.isImporting ? 'Importing…' : 'Import CSV'}
            icon="upload-outline"
            variant="secondary"
            loading={directory.isImporting}
            onPress={() => {
              void importFile();
            }}
            style={styles.action}
          />
          <Button
            label={directory.isSyncing ? 'Updating…' : 'Update data'}
            icon="download-outline"
            loading={directory.isSyncing}
            disabled={!directory.canDownloadRemote}
            onPress={() => {
              void updateRemote();
            }}
            style={styles.action}
          />
        </View>

        <Card style={styles.remoteCard}>
          <View style={styles.row}>
            <Icon
              name={remote ? 'cloud-done-outline' : 'cloud-offline-outline'}
              size={17}
              color={remote ? theme.success : theme.textSecondary}
            />
            <View style={styles.flex}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {remote?.label ?? 'No remote source'}
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary" numberOfLines={1}>
                {remote ? remote.host : 'Apply the private configuration link'}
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
          {remote ? (
            <ThemedText type="caption" themeColor="textSecondary">
              Token {remote.tokenMasked ?? 'missing'} · {remote.tokenStorage === 'keystore'
                ? 'Keystore'
                : 'stored'}
            </ThemedText>
          ) : null}
        </Card>

        {lastSummary ? (
          <Card style={styles.summaryCard}>
            <View style={styles.row}>
              <Badge label={lastSummary.kind === 'remote' ? 'Remote' : 'Phone'} tone="neutral" />
              <ThemedText type="caption" themeColor="textSecondary" style={styles.flex}>
                {summaryLine(lastSummary)} · {formatDateTime(lastSummary.importedAt)}
              </ThemedText>
            </View>
            {lastSummary.issues.length > 0 ? (
              <ThemedText type="caption" themeColor="warning" numberOfLines={2}>
                {lastSummary.issues.length} row
                {lastSummary.issues.length === 1 ? '' : 's'} skipped · line{' '}
                {lastSummary.issues[0].line}: {lastSummary.issues[0].message}
              </ThemedText>
            ) : null}
          </Card>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionTitle title="Updates" />
        <Card style={styles.stack}>
          <View style={styles.row}>
            <ThemedText type="caption" themeColor="textSecondary" style={styles.flex}>
              Version {updates.installed.version}
              {updates.installed.buildNumber ? ` · build ${updates.installed.buildNumber}` : ''}
            </ThemedText>
            <Button
              label={updates.status === 'checking' ? 'Checking…' : 'Check'}
              variant="ghost"
              loading={updates.status === 'checking'}
              onPress={() => {
                void updates.checkNow();
              }}
              style={styles.smallButton}
            />
          </View>

          {hasUpdate && updates.release ? (
            <>
              <ThemedText type="smallBold">
                Version {updates.release.version} available
              </ThemedText>
              {updates.release.notes ? (
                <ThemedText type="caption" themeColor="textSecondary" numberOfLines={2}>
                  {summarizeNotes(updates.release.notes, 160)}
                </ThemedText>
              ) : null}
              <Button
                label="Download APK"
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
              {updates.error ?? 'Update check failed.'}
            </ThemedText>
          ) : updates.status === 'up-to-date' ? (
            <ThemedText type="caption" themeColor="textSecondary">
              Up to date · checked {formatDateTime(updates.lastCheckedAt)}
            </ThemedText>
          ) : (
            <ThemedText type="caption" themeColor="textSecondary">
              Checked once a day when the app opens.
            </ThemedText>
          )}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="This device" />
        <Card style={styles.stack}>
          <DetailRow label="Operators" value={String(directory.operators.length)} mono />
          <DetailRow label="Repeaters" value={String(directory.repeaters.length)} mono />
          <DetailRow label="Dataset" value={directory.hasData ? directory.dataset.version : 'empty'} />
          <DetailRow label="Last sync" value={formatDateTime(directory.lastSyncedAt)} />
          <DetailRow label="App" value={appInfo.version} />
        </Card>
      </View>

      <View style={styles.section}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="About and credits"
          onPress={() => router.push('/about')}
          style={({ pressed }) => [styles.aboutRow, pressed && styles.pressed]}>
          <Icon name="information-circle-outline" size={17} color={theme.textSecondary} />
          <ThemedText type="small" style={styles.flex}>
            About, credits & privacy
          </ThemedText>
          <ThemedText type="default" themeColor="textSecondary">
            ›
          </ThemedText>
        </Pressable>
      </View>

      <Modal
        visible={configOpen}
        animationType="slide"
        transparent
        onRequestClose={closeConfig}
        accessibilityViewIsModal>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalRoot}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close remote source settings"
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
              <ThemedText type="subheading">Remote source</ThemedText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close remote source settings"
                hitSlop={10}
                onPress={closeConfig}>
                <Icon name="close" size={19} color={theme.textSecondary} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetContent}>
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
                    placeholder="Shared Worker secret"
                    secureTextEntry
                  />
                  <Field
                    label="Label"
                    value={label}
                    onChangeText={setLabel}
                    placeholder="AP2 Directory"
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
                label="Save"
                onPress={() => {
                  void (mode === 'link' ? applyLink() : applyManual());
                }}
                disabled={mode === 'link' ? link.trim().length === 0 : !endpoint || !token}
              />
              {remote ? (
                <Button
                  label={confirmClear ? 'Confirm remove' : 'Remove remote source'}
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
  );
}

function DetailRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={styles.row}>
      <ThemedText type="caption" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type={mono ? 'code' : 'small'} style={styles.value} numberOfLines={1}>
        {value}
      </ThemedText>
    </View>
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
    paddingBottom: Spacing.five,
  },
  section: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  action: {
    flexGrow: 1,
    flexBasis: 140,
  },
  remoteCard: {
    gap: Spacing.one,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  smallButton: {
    minHeight: 34,
    paddingHorizontal: Spacing.two,
  },
  summaryCard: {
    gap: Spacing.one,
  },
  stack: {
    gap: Spacing.one,
  },
  value: {
    flex: 1,
    textAlign: 'right',
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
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
    backgroundColor: 'rgba(0,0,0,0.36)',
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
    gap: Spacing.two,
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
    minHeight: 42,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
    fontSize: 14,
  },
  inputMultiline: {
    minHeight: 62,
    textAlignVertical: 'top',
  },
  sheetFooter: {
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(127,127,127,0.2)',
  },
});
