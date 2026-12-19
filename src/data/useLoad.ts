import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useSession } from '@/lib/session';

/** Loads from Supabase, or from the sample data in sample-data mode. Reloads whenever the screen comes into view. */
export function useLoad<T>(live: () => Promise<T>, sample: () => T, deps: unknown[] = []) {
  const { demo } = useSession();
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(async () => {
    setError(null);
    try {
      setData(demo ? sample() : await live());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [demo, ...deps]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return { data, error, loading, reload: load, demo };
}
