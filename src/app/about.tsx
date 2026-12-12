import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { DetailHeader } from '@/components/ui/detail-header';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { appInfo } from '@/constants/config';
import { credits } from '@/constants/credits';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

function open(url: string) {
  void WebBrowser.openBrowserAsync(url);
}

export default function AboutScreen() {
  const theme = useTheme();

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <DetailHeader label="About" />

      <View style={styles.hero}>
        <ThemedText type="heading">AP2 Directory</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Offline operator directory, repeater map and travel companion for Pakistani hams.
        </ThemedText>
        <View style={styles.badges}>
          <Badge label={`Version ${appInfo.version}`} tone="brand" />
          <Badge label="Built for PARS" tone="success" />
        </View>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Credits" />
        <Card style={styles.card}>
          <CreditRow
            name={credits.author}
            role={`Designed and built for PARS and ${credits.builtFor}`}
            icon="person-outline"
          />
          <View style={[styles.rule, { backgroundColor: theme.border }]} />
          <CreditRow
            name={credits.society}
            role="Operator data, permission and community oversight"
            icon="people-outline"
          />
          <View style={[styles.rule, { backgroundColor: theme.border }]} />
          <CreditRow
            name="OpenStreetMap contributors"
            role="Peak names and heights (ODbL)"
            icon="mountain-outline"
          />
          <View style={[styles.rule, { backgroundColor: theme.border }]} />
          <CreditRow
            name="Mapzen Terrain Tiles / AWS Open Data"
            role="Elevation, hillshade and contour data (SRTM)"
            icon="layers-outline"
          />
          <View style={[styles.rule, { backgroundColor: theme.border }]} />
          <CreditRow
            name="geoBoundaries"
            role="Simplified map boundaries (ODbL)"
            icon="map-outline"
          />
        </Card>
        <ThemedText type="caption" themeColor="textSecondary">
          Repeater records keep the source credited in each record. Terrain, boundaries and heights
          are approximate and not for navigation.
        </ThemedText>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Permission & privacy" />
        <Card style={styles.card}>
          <ThemedText type="small" themeColor="textSecondary">
            Operator data is published with permission from PARS. AP2 Directory is an independent
            project, not an official PARS product.
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            Only city-level locations are shown. Device location stays on the phone. Phone numbers
            appear only where the operator consented, and are used only when you tap call, WhatsApp
            or copy.
          </ThemedText>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Links" />
        <Card style={styles.card}>
          <LinkRow label="PARS website" url={credits.parsUrl} />
          <View style={[styles.rule, { backgroundColor: theme.border }]} />
          <LinkRow label="Project source" url={credits.projectUrl} />
        </Card>
      </View>

      <ThemedText type="caption" themeColor="textSecondary" style={styles.footer}>
        Made for the Pakistani amateur radio community. 73.
      </ThemedText>
    </Screen>
  );
}

function CreditRow({
  name,
  role,
  icon,
}: {
  name: string;
  role: string;
  icon:
    | 'person-outline'
    | 'people-outline'
    | 'mountain-outline'
    | 'layers-outline'
    | 'map-outline';
}) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <View style={[styles.icon, { backgroundColor: theme.backgroundElement }]}>
        <Icon name={icon} size={16} color={theme.textSecondary} />
      </View>
      <View style={styles.flex}>
        <ThemedText type="smallBold">{name}</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          {role}
        </ThemedText>
      </View>
    </View>
  );
}

function LinkRow({ label, url }: { label: string; url: string }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={() => open(url)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <ThemedText type="small" style={styles.flex}>
        {label}
      </ThemedText>
      <Icon name="open-outline" size={16} color={theme.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: Spacing.six,
  },
  hero: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.one,
  },
  section: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  card: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: 2,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
  },
  pressed: {
    opacity: 0.6,
  },
  footer: {
    textAlign: 'center',
    paddingTop: Spacing.two,
  },
});
