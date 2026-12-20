// The web preview has no local notifications: reminders only run in the phone app.
import type { Planned } from '@/lib/reminders';

export const remindersSupported = false;
export type Permission = 'granted' | 'denied' | 'undetermined' | 'unsupported';

export function setForegroundHandler() {}
export async function getPermission(): Promise<Permission> {
  return 'unsupported';
}
export async function askPermission(): Promise<Permission> {
  return 'unsupported';
}
export async function applySchedule(_list: Planned[]) {}
export async function takeLaunchUrl(): Promise<string | null> {
  return null;
}
export function onReminderTap(_fn: (url: string) => void) {
  return () => {};
}
