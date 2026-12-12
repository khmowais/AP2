import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import { selectApkUrl, summarizeNotes } from '@/domain/app-update';
import { useTheme } from '@/hooks/use-theme';
import { useUpdates } from '@/providers/update-provider';

/** Slim, dismissible "new version" card. Only rendered when a newer release exists. */
export function UpdateBanner() {
  const theme = useTheme();
  const { status, release, dismissed, dismiss, supportedAbis } = useUpdates();

  if (status !== 'available' || !release || dismissed) return null;

  const target = selectApkUrl(release, supportedAbis) ?? release.pageUrl;
  const notes = summarizeNotes(release.notes, 180);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.brandMuted, borderColor: theme.brand },
      ]}>
      <View style={styles.header}>
        <Badge label="Update" tone="brand" dot />
        <ThemedText type="smallBold" style={styles.title}>
          Version {release.version} is available
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss update notice"
          hitSlop={10}
          onPress={dismiss}
          style={({ pressed }) => pressed && styles.pressed}>
          <Icon name="close" size={17} color={theme.textSecondary} />
        </Pressable>
      </View>

      {notes ? (
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={3}>
          {notes}
        </ThemedText>
      ) : null}

      <View style={styles.actions}>
        <Button
          label="Download APK"
          icon="download-outline"
          onPress={() => {
            void Linking.openURL(target);
          }}
          style={styles.action}
        />
        <Button
          label="Release page"
          variant="secondary"
          icon="open-outline"
          onPress={() => {
            void Linking.openURL(release.pageUrl);
          }}
          style={styles.action}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
    marginHorizontal: Spacing.three,
    marginBottom: Spacing.two,
    padding: Spacing.two + 2,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  title: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  action: {
    flexGrow: 1,
    minHeight: 38,
    paddingHorizontal: Spacing.two,
  },
  pressed: {
    opacity: 0.6,
  },
});
