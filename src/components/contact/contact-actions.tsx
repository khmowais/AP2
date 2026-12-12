import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { formatPhoneNumber, toDialUri, toWhatsAppUri } from '@/domain/phone';
import type { Operator } from '@/domain/types';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ContactActionsProps = {
  operator: Pick<Operator, 'phone' | 'countryCode' | 'callsign'>;
  showNumber?: boolean;
};

/**
 * User-initiated contact actions. Nothing is sent automatically: copying writes
 * the number to the clipboard, calling opens the dialler, and WhatsApp opens the
 * click-to-chat URL.
 */
export function ContactActions({ operator, showNumber = true }: ContactActionsProps) {
  const theme = useTheme();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const phone = operator.phone;
  if (!phone) return null;

  const dialUri = toDialUri(phone, operator.countryCode);
  const whatsappUri = toWhatsAppUri(phone, operator.countryCode);

  const copyNumber = async () => {
    setError(null);
    try {
      await Clipboard.setStringAsync(phone);
      setCopied(true);
    } catch {
      setError('Could not copy the number on this device.');
    }
  };

  const openUri = async (uri: string | null, label: string) => {
    if (!uri) {
      setError(`This number could not be converted for ${label}.`);
      return;
    }
    setError(null);
    try {
      await Linking.openURL(uri);
    } catch {
      setError(`${label} is not available on this device.`);
    }
  };

  return (
    <View style={styles.container}>
      {showNumber ? (
        <View style={styles.numberRow}>
          <ThemedText type="code" style={styles.number}>
            {formatPhoneNumber(phone)}
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            Mobile
          </ThemedText>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button
          label={copied ? 'Copied' : 'Copy'}
          icon={copied ? 'checkmark' : 'copy-outline'}
          variant="secondary"
          onPress={() => {
            void copyNumber();
          }}
          style={styles.action}
        />
        <Button
          label="Call"
          icon="call-outline"
          variant="secondary"
          onPress={() => {
            void openUri(dialUri, 'Calling');
          }}
          style={styles.action}
        />
        <Button
          label="WhatsApp"
          icon="chatbubble-outline"
          variant="secondary"
          onPress={() => {
            void openUri(whatsappUri, 'WhatsApp');
          }}
          style={styles.action}
        />
      </View>

      {error ? (
        <ThemedText type="caption" style={{ color: theme.danger }}>
          {error}
        </ThemedText>
      ) : null}
      <ThemedText type="caption" themeColor="textSecondary">
        Only contact operators who have agreed to be contacted.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  numberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  number: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  action: {
    flexGrow: 1,
    flexBasis: 112,
    minHeight: 50,
    paddingHorizontal: 6,
  },
});
