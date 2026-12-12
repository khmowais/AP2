import { router, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DetailHeader } from '@/components/ui/detail-header';
import { InfoBanner } from '@/components/ui/info-banner';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { looksLikeConfigLink } from '@/domain/remote-config';
import { useDirectory } from '@/providers/directory-provider';

type Status = 'idle' | 'applying' | 'applied' | 'error';

/**
 * Landing screen for `ap2directory://configure#…` links.
 *
 * The configuration payload lives in the URL fragment, which expo-router does
 * not expose as a route param, so the original URL is read from expo-linking.
 */
export default function ConfigureScreen() {
  const directory = useDirectory();
  const url = Linking.useURL();
  const params = useLocalSearchParams<{ config?: string; endpoint?: string; token?: string }>();
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const appliedRef = useRef(false);

  const candidate = useMemo(() => {
    if (url && looksLikeConfigLink(url)) return url;
    if (typeof params.config === 'string' && params.config.length > 0) return params.config;
    if (typeof params.endpoint === 'string' && typeof params.token === 'string') {
      const query = new URLSearchParams({
        endpoint: params.endpoint,
        token: params.token,
      });
      return `ap2directory://configure?${query.toString()}`;
    }
    return null;
  }, [params.config, params.endpoint, params.token, url]);

  useEffect(() => {
    if (!candidate || appliedRef.current) return;
    appliedRef.current = true;
    setStatus('applying');

    directory
      .applyConfigLink(candidate)
      .then(() => {
        setStatus('applied');
        setMessage('The remote data source has been saved on this device.');
      })
      .catch((error: unknown) => {
        setStatus('error');
        setMessage(
          error instanceof Error ? error.message : 'The configuration link could not be applied.',
        );
      });
  }, [candidate, directory]);

  const handleDownload = async () => {
    setStatus('applying');
    try {
      const summary = await directory.refreshRemote();
      setStatus('applied');
      setMessage(
        `Downloaded ${summary.totalRows} rows: ${summary.added} added, ${summary.updated} updated.`,
      );
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof Error ? error.message : 'The download failed.');
    }
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <DetailHeader label="Remote data source" />

      <View style={styles.body}>
        <ThemedText type="heading">Configuration link</ThemedText>

        {status === 'idle' ? (
          <InfoBanner
            tone="neutral"
            icon="link-outline"
            title="No configuration found"
            message="Open the private configuration link on this device, or paste it in Settings → Set up private source."
          />
        ) : null}

        {status === 'applying' ? (
          <InfoBanner
            tone="brand"
            icon="sync-outline"
            title="Working…"
            message="Applying the configuration and contacting the data source."
          />
        ) : null}

        {status === 'applied' && message ? (
          <InfoBanner tone="success" icon="checkmark" title="Configuration saved" message={message} />
        ) : null}

        {status === 'error' && message ? (
          <InfoBanner tone="danger" icon="alert-circle-outline" title="Could not configure" message={message} />
        ) : null}

        <Card style={styles.stack}>
          <Button label="Open Settings" icon="options-outline" onPress={() => router.replace('/settings')} />
          {status === 'applied' ? (
            <Button
              label="Download / update data"
              icon="download-outline"
              variant="secondary"
              onPress={() => {
                void handleDownload();
              }}
            />
          ) : null}
        </Card>

        <ThemedText type="caption" themeColor="textSecondary">
          The access token is stored with the device keystore. The configuration link itself is not
          stored after it is applied.
        </ThemedText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: Spacing.six,
  },
  body: {
    gap: Spacing.three,
    padding: Spacing.three,
  },
  stack: {
    gap: Spacing.two,
  },
});
