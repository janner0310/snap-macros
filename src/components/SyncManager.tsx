import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { onLocalChange } from '@/db';
import { supabase } from '@/lib/supabase';
import { getSyncStatus, syncAfterAuth, syncNow } from '@/lib/sync';

/** Runs cloud sync in the background: at start, when the app returns to the foreground,
 *  after sign-in, and a few seconds after any change on this phone. Renders nothing. */
export function SyncManager() {
  const db = useSQLiteContext();

  useEffect(() => {
    if (!supabase) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => syncNow(db), 3000);
    };

    syncNow(db);
    const offChange = onLocalChange(soon);
    const appState = AppState.addEventListener('change', (s) => s === 'active' && syncNow(db));
    const { data } = supabase.auth.onAuthStateChange((event) => {
      // Defer: calling Supabase inside this callback can deadlock the auth lock.
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(() => syncAfterAuth(db), 0);
      // The login was renewed after a bad connection: catch up.
      if (event === 'TOKEN_REFRESHED' && ['offline', 'signed_out'].includes(getSyncStatus().state)) setTimeout(() => syncAfterAuth(db), 0);
    });

    return () => {
      clearTimeout(timer);
      offChange();
      appState.remove();
      data.subscription.unsubscribe();
    };
  }, [db]);

  return null;
}
