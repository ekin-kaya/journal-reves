// Programme le rappel quotidien auprès du système du téléphone.

import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  getPermissionsAsync,
  IosAuthorizationStatus,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  SchedulableTriggerInputTypes,
  setNotificationChannelAsync,
  setNotificationHandler,
  type NotificationPermissionsStatus,
} from 'expo-notifications';
import { Platform } from 'react-native';

export type ReminderTime = { hour: number; minute: number };

const REMINDER_ID = 'journal-reves.daily-reminder';
const CHANNEL_ID = 'journal-reves.reminders';

// Le rappel reste visible si le Journal est déjà ouvert.
setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function getDailyReminder(): Promise<ReminderTime | null> {
  const scheduled = await getAllScheduledNotificationsAsync();
  const data = scheduled.find(({ identifier }) => identifier === REMINDER_ID)?.content.data;
  const hour = data?.hour;
  const minute = data?.minute;
  return typeof hour === 'number' && typeof minute === 'number' ? { hour, minute } : null;
}

function allowsNotifications(permissions: NotificationPermissionsStatus) {
  return permissions.granted || permissions.ios?.status === IosAuthorizationStatus.PROVISIONAL;
}

export async function scheduleDailyReminder({ hour, minute }: ReminderTime): Promise<boolean> {
  if (Platform.OS === 'android') {
    // Android a besoin d'un canal avant de pouvoir demander l'autorisation.
    await setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Rappels du journal',
      importance: AndroidImportance.HIGH,
    });
  }

  let permissions = await getPermissionsAsync();
  if (!allowsNotifications(permissions) && permissions.canAskAgain) {
    permissions = await requestPermissionsAsync();
  }
  if (!allowsNotifications(permissions)) return false;

  // Le même identifiant remplace l'ancien rappel si l'heure change.
  await scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: {
      title: 'Journal de rêves',
      body: 'Tu te souviens de ton rêve ? Prends un moment pour le noter.',
      data: { hour, minute },
      sound: 'default',
    },
    trigger: {
      type: SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
    },
  });

  return true;
}

export async function cancelDailyReminder(): Promise<void> {
  await cancelScheduledNotificationAsync(REMINDER_ID);
}
