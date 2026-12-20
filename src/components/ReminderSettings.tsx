// Réglage de l'heure et de l'activation du rappel quotidien.

import { Button, Column, Host } from '@expo/ui';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import {
  cancelDailyReminder,
  getDailyReminder,
  scheduleDailyReminder,
  type ReminderTime,
} from '@/lib/dream-reminders';

const DEFAULT_TIME: ReminderTime = { hour: 7, minute: 30 };

function formatTime({ hour, minute }: ReminderTime): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export default function ReminderSettings() {
  const theme = useTheme();
  const [time, setTime] = useState(DEFAULT_TIME);
  const [scheduled, setScheduled] = useState<ReminderTime | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  useEffect(() => {
    let active = true;

    async function loadReminder() {
      try {
        const reminder = await getDailyReminder();
        if (!active) return;
        setScheduled(reminder);
        if (reminder) setTime(reminder);
      } catch (error) {
        console.error(error);
        if (active) setError('Impossible de lire le rappel actuel.');
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadReminder();
    return () => {
      active = false;
    };
  }, []);

  async function saveReminder(enable: boolean) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      if (!enable) {
        await cancelDailyReminder();
        setScheduled(null);
        return;
      }
      if (await scheduleDailyReminder(time)) {
        setScheduled(time);
      } else {
        setError('Autorise les notifications dans les réglages du téléphone pour recevoir le rappel.');
      }
    } catch (error) {
      console.error(error);
      setError('Impossible de modifier le rappel. Réessaie.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const pickerValue = new Date();
  pickerValue.setHours(time.hour, time.minute, 0, 0);
  const controlsDisabled = loading || saving;
  const picker = (
    <DateTimePicker
      value={pickerValue}
      mode="time"
      display={Platform.OS === 'ios' ? 'compact' : 'default'}
      presentation="dialog"
      is24Hour
      locale="fr_FR"
      themeVariant={theme.scheme}
      disabled={controlsDisabled}
      onValueChange={(_event, picked) => {
        setShowPicker(false);
        setTime({ hour: picked.getHours(), minute: picked.getMinutes() });
      }}
      onDismiss={() => setShowPicker(false)}
    />
  );

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
        Rappel quotidien
      </Text>
      <Text style={{ color: theme.textSecondary }}>
        Choisis une heure pour penser à noter tes rêves au réveil.
      </Text>
      <Text accessibilityLiveRegion="polite" style={{ color: theme.text, fontWeight: '600' }}>
        {loading ? 'Chargement du rappel…' : scheduled
          ? `Rappel programmé tous les jours à ${formatTime(scheduled)}.`
          : 'Rappel désactivé.'}
      </Text>
      {Platform.OS === 'ios' ? (
        <View style={styles.timeRow}>
          <Text style={{ color: theme.text }}>Heure du rappel</Text>
          {picker}
        </View>
      ) : (
        <>
          <Host matchContents={{ vertical: true }} colorScheme={theme.scheme}>
            <Button
              variant="outlined"
              label={`Heure du rappel : ${formatTime(time)}`}
              disabled={controlsDisabled}
              onPress={() => setShowPicker(true)}
            />
          </Host>
          {showPicker && picker}
        </>
      )}
      {error && <Text accessibilityRole="alert" style={{ color: theme.error }}>{error}</Text>}
      <Host matchContents={{ vertical: true }} colorScheme={theme.scheme}>
        <Column spacing={8}>
          <Button
            label={scheduled ? 'Enregistrer l’heure' : 'Activer le rappel'}
            disabled={controlsDisabled}
            onPress={() => saveReminder(true)}
          />
          {scheduled && (
            <Button
              variant="text"
              label="Désactiver le rappel"
              disabled={controlsDisabled}
              onPress={() => saveReminder(false)}
            />
          )}
        </Column>
      </Host>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  title: { fontSize: 24, fontWeight: '600' },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
});
