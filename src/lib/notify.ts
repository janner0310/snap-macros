// Local notifications on the phone (expo-notifications). The web build uses notify.web.ts.
import * as Notifications from 'expo-notifications';
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications';
import { Platform } from 'react-native';
import type { Planned } from '@/lib/reminders';

export const remindersSupported = true;
export type Permission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

const CHANNEL = 'reminders';

/** Show reminders as a banner even while the app is open, without a sound. */
export function setForegroundHandler() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

/** Android needs a channel, and Android 13+ only shows the permission prompt once one exists. */
async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Reminders',
    description: 'Meal, water, supplement and weigh-in reminders',
    importance: AndroidImportance.HIGH,
  });
}

const toPermission = (s: Notifications.NotificationPermissionsStatus): Permission =>
  s.granted || s.ios?.status === IosAuthorizationStatus.PROVISIONAL ? 'granted' : s.status === 'denied' ? 'denied' : 'undetermined';

export async function getPermission(): Promise<Permission> {
  return toPermission(await Notifications.getPermissionsAsync());
}

export async function askPermission(): Promise<Permission> {
  await ensureChannel();
  return toPermission(await Notifications.requestPermissionsAsync());
}

/** Replace every scheduled reminder with this list. */
export async function applySchedule(list: Planned[]) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!list.length) return;
  await ensureChannel();
  for (const r of list)
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, data: { url: r.url }, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
}

const urlOf = (r: Notifications.NotificationResponse | null) => {
  const url = r?.notification.request.content.data?.url;
  return r?.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER && typeof url === 'string' && url.startsWith('/') ? url : null;
};

/** The screen a tapped reminder opened the app with (once), if any. */
export async function takeLaunchUrl() {
  const url = urlOf(await Notifications.getLastNotificationResponseAsync());
  if (url) await Notifications.clearLastNotificationResponseAsync();
  return url;
}

/** Call `fn` with the screen to open whenever a reminder is tapped while the app runs. */
export function onReminderTap(fn: (url: string) => void) {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const url = urlOf(r);
    if (url) {
      fn(url);
      Notifications.clearLastNotificationResponseAsync();
    }
  });
  return () => sub.remove();
}
