import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ContactActions } from '@/components/contact/contact-actions';
import { CapabilityBadges } from '@/components/operators/capability-badges';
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
import { formatDistanceKm, haversineKm } from '@/domain/distance';
import { formatLocation } from '@/domain/format';
import { toMaidenhead } from '@/domain/maidenhead';
import { findExactCallsign } from '@/domain/search';
import { useDirectory } from '@/providers/directory-provider';
import { useUserLocation } from '@/hooks/use-user-location';

export default function OperatorScreen() {
  const { callsign } = useLocalSearchParams<{ callsign: string }>();
  const { operators } = useDirectory();
  const location = useUserLocation();
  const [distanceKm, setDistanceKm] = useState<number | null>(null);

  const operator = callsign ? findExactCallsign(operators, callsign) : undefined;

  if (!operator) {
    return (
      <Screen>
        <DetailHeader label="Operator" />
        <EmptyState
          icon="person-outline"
          title="Callsign not found"
          message="This callsign is not in the current directory. You can update the directory in Settings."
          actionLabel="Open directory"
          onAction={() => router.replace('/directory')}
        />
      </Screen>
    );
  }

  const canShowOnMap = operator.countryCode === 'PK' && operator.location !== null;

  const showDistance = async () => {
    if (!operator.location) return;
    const coordinate = await location.requestLocation();
    if (!coordinate) return;
    setDistanceKm(haversineKm(coordinate, operator.location));
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <DetailHeader label="Operator record" />

      <View style={styles.hero}>
        <ThemedText type="code" themeColor="brand" style={styles.callsign}>
          {operator.callsign}
        </ThemedText>
        <ThemedText type="heading" style={styles.name}>
          {operator.name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {formatLocation(operator)}
        </ThemedText>
        <View style={styles.badges}>
          <Badge
            label={operator.countryCode === 'PK' ? operator.region ?? 'Pakistan' : operator.country}
            tone="brand"
          />
          {operator.phone ? <Badge label="Contactable" tone="success" dot /> : null}
          {operator.countryCode !== 'PK' ? <Badge label="Overseas" tone="accent" /> : null}
        </View>
      </View>

      {operator.phone ? (
        <View style={styles.padded}>
          <Card style={styles.contactCard}>
            <ContactActions operator={operator} />
          </Card>
        </View>
      ) : (
        <View style={styles.padded}>
          <InfoBanner
            tone="neutral"
            icon="call-outline"
            title="No phone number on file"
            message="No contact details are published for this operator."
          />
        </View>
      )}

      <View style={styles.actions}>
        {canShowOnMap ? (
          <Button
            label="Show on map"
            icon="map-outline"
            onPress={() =>
              router.navigate({
                pathname: '/',
                params: { focusCallsign: operator.callsign },
              })
            }
            style={styles.actionButton}
          />
        ) : null}
        <Button
          label="Log contact"
          icon="book-outline"
          variant="secondary"
          onPress={() =>
            router.push({
              pathname: '/log-entry',
              params: { callsign: operator.callsign },
            })
          }
          style={styles.actionButton}
        />
        {operator.location ? (
          <Button
            label={distanceKm === null ? 'Distance from me' : formatDistanceKm(distanceKm)}
            icon="navigate-outline"
            variant="secondary"
            loading={location.status === 'requesting'}
            onPress={() => {
              void showDistance();
            }}
            style={styles.actionButton}
          />
        ) : null}
      </View>

      {location.error ? (
        <View style={styles.padded}>
          <InfoBanner
            tone="warning"
            icon="location-outline"
            title="Distance unavailable"
            message={location.error}
          />
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle
          title="Operating bands"
          caption="Bands this operator has reported they can work"
        />
        <Card>
          <CapabilityBadges bands={operator.capabilities} grouped />
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Location" />
        <Card style={styles.stack}>
          <DetailRow label="City" value={operator.city} />
          <DetailRow label="Region" value={operator.region ?? 'Not listed'} />
          <DetailRow label="Country" value={operator.country} />
          {operator.location ? (
            <>
              <DetailRow
                label="Approx. coordinates"
                value={`${operator.location.latitude.toFixed(3)}, ${operator.location.longitude.toFixed(3)}`}
                mono
              />
              <DetailRow
                label="Maidenhead locator"
                value={toMaidenhead(operator.location.latitude, operator.location.longitude)}
                mono
              />
            </>
          ) : (
            <ThemedText type="caption" themeColor="textSecondary">
              No map coordinate is available for this record.
            </ThemedText>
          )}
          {distanceKm !== null ? (
            <DetailRow label="Straight-line distance" value={formatDistanceKm(distanceKm)} />
          ) : null}
          <ThemedText type="caption" themeColor="textSecondary">
            City-level only. Not for navigation or emergencies.
          </ThemedText>
        </Card>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Source & notes" />
        <Card style={styles.stack}>
          <DetailRow label="Source" value="PARS 2023 operator list (Kaggle mirror)" />
          <DetailRow
            label="Source row"
            value={operator.sourceRow ? String(operator.sourceRow) : 'Not recorded'}
          />
          <DetailRow label="Source city" value={operator.sourceCity ?? 'Not recorded'} />
          {operator.notes ? (
            <DetailRow label="Notes" value={operator.notes} />
          ) : (
            <ThemedText type="caption" themeColor="textSecondary">
              No additional notes for this record.
            </ThemedText>
          )}
        </Card>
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
  contactCard: {
    padding: 14,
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
});
