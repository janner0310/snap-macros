// Keeps reminders current: rebuilds the schedule when the app opens, comes back to the
// front or something is logged, and opens the right screen when a reminder is tapped.
import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { onLocalChange } from '@/db';
import { onReminderTap, remindersSupported, setForegroundHandler, takeLaunchUrl } from '@/lib/notify';
import { refreshReminders } from '@/lib/remindersLoad';

export function ReminderManager() {
  const db = useSQLiteContext();

  useEffect(() => {
    if (!remindersSupported) return;
    setForegroundHandler();
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Wait a moment so a burst of changes (a whole meal logged) schedules once.
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        refreshReminders(db).catch(() => {});
      }, 1500);
    };
    soon();
    const off = onLocalChange(soon);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') soon();
    });
    return () => {
      clearTimeout(timer);
      off();
      sub.remove();
    };
  }, [db]);

  useEffect(() => {
    if (!remindersSupported) return;
    let alive = true;
    const open = (url: string) => router.push(url as Href);
    takeLaunchUrl()
      .then((url) => {
        if (alive && url) setTimeout(() => open(url), 300); // let the navigator mount first
      })
      .catch(() => {});
    const off = onReminderTap(open);
    return () => {
      alive = false;
      off();
    };
  }, []);

  return null;
}
