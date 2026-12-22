import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useSession } from '@/lib/session';

/** Loads from Supabase, or from the sample data in sample-data mode. Reloads whenever the screen comes into view. */
export function useLoad<T>(live: () => Promise<T>, sample: () => T, deps: unknown[] = []) {
  const { demo } = useSession();
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const newest = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(async () => {
    const run = ++newest.current; // a slow earlier load must not overwrite a newer one
    setError(null);
    try {
      const fresh = demo ? sample() : await live();
      if (run === newest.current) setData(fresh);
    } catch (e) {
      if (run === newest.current) setError((e as Error).message);
    }
  }, [demo, ...deps]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return { data, error, reload: load, demo };
}
