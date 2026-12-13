import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { formatBandLabel } from '@/domain/capabilities';
import {
  bandForFrequency,
  isValidLogDate,
  logEntryInputSchema,
  LOG_MODES,
  parseLogFrequency,
  todayLogDate,
  type LogEntry,
  type LogEntryInput,
  type LogMode,
} from '@/domain/logbook';
import { BAND_VALUES, type Band } from '@/domain/types';
import { useTheme } from '@/hooks/use-theme';

type FieldErrors = Partial<Record<'callsign' | 'date' | 'frequencyMHz' | 'notes', string>>;

type LogEntryFormProps = {
  entry?: LogEntry;
  initialCallsign?: string;
  initialBand?: Band | null;
  initialFrequencyMHz?: number | null;
  isHydrating: boolean;
  onSubmit: (input: LogEntryInput) => boolean;
  onDelete?: () => void;
};

function yesterdayLogDate(): string {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return todayLogDate(date);
}

export function LogEntryForm({
  entry,
  initialCallsign,
  initialBand,
  initialFrequencyMHz,
  isHydrating,
  onSubmit,
  onDelete,
}: LogEntryFormProps) {
  const theme = useTheme();
  const initialFrequency =
    entry?.frequencyMHz !== null && entry?.frequencyMHz !== undefined
      ? entry.frequencyMHz
      : initialFrequencyMHz !== null && initialFrequencyMHz !== undefined
        ? initialFrequencyMHz
        : null;
  const initialDetectedBand =
    entry?.band === undefined && initialBand === undefined && initialFrequency !== null
      ? bandForFrequency(initialFrequency)
      : null;
  const [callsign, setCallsign] = useState(
    (entry?.callsign ?? initialCallsign ?? '').toUpperCase(),
  );
  const [date, setDate] = useState(entry?.date ?? todayLogDate());
  const [band, setBand] = useState<Band | null>(
    entry?.band ?? initialBand ?? initialDetectedBand,
  );
  const [mode, setMode] = useState<LogMode | null>(entry?.mode ?? null);
  const [frequency, setFrequency] = useState(
    initialFrequency !== null ? String(initialFrequency) : '',
  );
  const [autoBand, setAutoBand] = useState<Band | null>(initialDetectedBand);
  const [rstSent, setRstSent] = useState(entry?.rstSent ?? '');
  const [rstReceived, setRstReceived] = useState(entry?.rstReceived ?? '');
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleFrequencyChange = (value: string) => {
    setFrequency(value);
    const parsed = parseLogFrequency(value);
    if (parsed !== null && parsed !== 'invalid') {
      const detected = bandForFrequency(parsed);
      if (detected) {
        setBand(detected);
        setAutoBand(detected);
        return;
      }
    }
    setAutoBand(null);
  };

  const selectBand = (value: Band | null) => {
    setBand(value);
    setAutoBand(null);
  };

  const confirmDelete = () => {
    if (!entry || !onDelete) return;
    Alert.alert('Delete contact?', `Remove ${entry.callsign} from your logbook?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: onDelete },
    ]);
  };

  const submit = () => {
    const normalizedCallsign = callsign.trim().toUpperCase().replace(/\s+/g, '');
    const normalizedDate = date.trim();
    const parsedFrequency = parseLogFrequency(frequency);
    const nextErrors: FieldErrors = {};

    if (!/^[A-Z0-9/]{2,32}$/.test(normalizedCallsign)) {
      nextErrors.callsign = 'Use 2–32 letters, digits or "/" — for example AP2ABC or AP2ABC/P.';
    }
    if (!isValidLogDate(normalizedDate)) {
      nextErrors.date = 'Enter a real calendar date as YYYY-MM-DD.';
    }
    if (parsedFrequency === 'invalid') {
      nextErrors.frequencyMHz = 'Enter a frequency in MHz, for example 145.500.';
    }
    if (notes.trim().length > 500) {
      nextErrors.notes = 'Keep notes under 500 characters.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSaveError(null);
      return;
    }

    const candidate: LogEntryInput = {
      callsign: normalizedCallsign,
      date: normalizedDate,
      band,
      mode,
      frequencyMHz: parsedFrequency === 'invalid' ? null : parsedFrequency,
      rstSent: rstSent.trim() || undefined,
      rstReceived: rstReceived.trim() || undefined,
      notes: notes.trim() || undefined,
    };

    const result = logEntryInputSchema.safeParse(candidate);
    if (!result.success) {
      const fieldErrors: FieldErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (typeof field === 'string' && !(field in fieldErrors)) {
          fieldErrors[field as keyof FieldErrors] = issue.message;
        }
      }
      setErrors(fieldErrors);
      setSaveError(null);
      return;
    }

    setErrors({});
    const saved = onSubmit(result.data);
    if (!saved) {
      setSaveError('The logbook is still loading. Try again in a moment.');
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace('/logbook');
  };

  return (
    <>
      <View style={styles.hero}>
        <ThemedText type="heading">{entry ? 'Edit contact' : 'New contact'}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Entries stay on this device. Nothing is uploaded to the shared directory.
        </ThemedText>
      </View>

      <View style={styles.section}>
        <Card style={styles.formCard}>
          <TextField
            label="Callsign"
            value={callsign}
            onChangeText={(value) => setCallsign(value.toUpperCase())}
            placeholder="AP2ABC"
            autoCapitalize="characters"
            autoFocus={!entry}
            maxLength={32}
            error={errors.callsign}
            hint="The station you worked. Portable suffixes such as /P are fine."
          />
          <TextField
            label="Date"
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            maxLength={10}
            error={errors.date}
          />
          <View style={styles.quickRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use today's date"
              onPress={() => setDate(todayLogDate())}
              style={({ pressed }) => pressed && styles.pressed}>
              <ThemedText type="smallBold" themeColor="brand">
                Today
              </ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Use yesterday's date"
              onPress={() => setDate(yesterdayLogDate())}
              style={({ pressed }) => pressed && styles.pressed}>
              <ThemedText type="smallBold" themeColor="brand">
                Yesterday
              </ThemedText>
            </Pressable>
          </View>
        </Card>
      </View>

      <View style={styles.section}>
        <Card style={styles.formCard}>
          <View style={styles.chipHeader}>
            <ThemedText type="label" themeColor="textSecondary">
              Band
            </ThemedText>
            <ThemedText type="caption" themeColor="brand">
              {band ? formatBandLabel(band) : 'Not set'}
            </ThemedText>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}>
            <Chip
              label="None"
              selected={band === null}
              onPress={() => selectBand(null)}
            />
            {BAND_VALUES.map((value) => (
              <Chip
                key={value}
                label={formatBandLabel(value)}
                selected={band === value}
                onPress={() => selectBand(value)}
              />
            ))}
          </ScrollView>

          <View style={styles.chipHeader}>
            <ThemedText type="label" themeColor="textSecondary">
              Mode
            </ThemedText>
            <ThemedText type="caption" themeColor="brand">
              {mode ?? 'Not set'}
            </ThemedText>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}>
            <Chip label="None" selected={mode === null} onPress={() => setMode(null)} />
            {LOG_MODES.map((value) => (
              <Chip
                key={value}
                label={value}
                selected={mode === value}
                onPress={() => setMode(value)}
              />
            ))}
          </ScrollView>
        </Card>
      </View>

      <View style={styles.section}>
        <Card style={styles.formCard}>
          <TextField
            label="Frequency (MHz)"
            value={frequency}
            onChangeText={handleFrequencyChange}
            placeholder="145.500"
            keyboardType="decimal-pad"
            maxLength={10}
            error={errors.frequencyMHz}
            hint={
              autoBand
                ? `${formatBandLabel(autoBand)} detected from this frequency.`
                : 'Optional. The repeater or simplex frequency you used.'
            }
          />
          <View style={styles.reportRow}>
            <View style={styles.reportField}>
              <TextField
                label="RST sent"
                value={rstSent}
                onChangeText={(value) => setRstSent(value.toUpperCase())}
                placeholder="59"
                autoCapitalize="characters"
                maxLength={8}
              />
            </View>
            <View style={styles.reportField}>
              <TextField
                label="RST received"
                value={rstReceived}
                onChangeText={(value) => setRstReceived(value.toUpperCase())}
                placeholder="59"
                autoCapitalize="characters"
                maxLength={8}
              />
            </View>
          </View>
        </Card>
      </View>

      <View style={styles.section}>
        <Card style={styles.formCard}>
          <TextField
            label="Notes"
            value={notes}
            onChangeText={setNotes}
            placeholder="Antenna, power, location, anything worth remembering"
            multiline
            maxLength={500}
            error={errors.notes}
            hint={`${notes.trim().length}/500 characters`}
          />
        </Card>
      </View>

      {saveError ? (
        <ThemedText type="small" themeColor="danger" style={styles.saveError}>
          {saveError}
        </ThemedText>
      ) : null}

      <View style={styles.actions}>
        <Button
          label={entry ? 'Save changes' : 'Save contact'}
          icon="checkmark"
          onPress={submit}
          disabled={isHydrating}
          loading={isHydrating}
        />
        {entry ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Delete this contact"
            onPress={confirmDelete}
            style={({ pressed }) => [styles.delete, pressed && styles.pressed]}>
            <Icon name="trash-outline" size={17} color={theme.danger} />
            <ThemedText type="smallBold" themeColor="danger">
              Delete contact
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  hero: {
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
  section: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  formCard: {
    gap: Spacing.three,
  },
  quickRow: {
    flexDirection: 'row',
    gap: Spacing.four,
    marginTop: -Spacing.one,
  },
  chipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingRight: Spacing.three,
  },
  reportRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  reportField: {
    flex: 1,
  },
  saveError: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  actions: {
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.six,
  },
  delete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    minHeight: 44,
  },
  pressed: {
    opacity: 0.6,
  },
});
