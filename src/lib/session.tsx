import { Session } from '@supabase/supabase-js';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { safePath } from './path';
import { supabase } from './supabase';

// On phones the email link opens padelscore://...#access_token=...&refresh_token=... ; turn it into a session.
async function sessionFromLink(url: string | null) {
  if (!url || !url.includes('access_token')) return;
  const params = new URLSearchParams(url.split('#')[1] ?? url.split('?')[1] ?? '');
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (access_token && refresh_token) await supabase.auth.setSession({ access_token, refresh_token });
}

type Ctx = { session: Session | null; ready: boolean; hasProfile: boolean | null; demo: boolean; setDemo: (v: boolean) => void; refreshProfile: () => Promise<void> };
const SessionCtx = createContext<Ctx>({ session: null, ready: false, hasProfile: null, demo: false, setDemo: () => {}, refreshProfile: async () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [hasProfile, setHasProfile] = useState<boolean | null>(null);
  const [demo, setDemo] = useState(false);

  const refreshProfile = async () => {
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) return setHasProfile(null);
    const { data, error } = await supabase.from('players').select('id').eq('id', s.session.user.id).maybeSingle();
    // No answer isn't "no profile": a dropped connection must not send a player back to first-run setup.
    if (error) return;
    setHasProfile(!!data);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); refreshProfile(); }).catch(() => setReady(true));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); refreshProfile(); });
    let linkSub: { remove: () => void } | undefined;
    if (Platform.OS !== 'web') {
      Linking.getInitialURL().then(sessionFromLink);
      linkSub = Linking.addEventListener('url', (e) => sessionFromLink(e.url));
    }
    return () => { sub.subscription.unsubscribe(); linkSub?.remove(); };
  }, []);

  return <SessionCtx.Provider value={{ session, ready, hasProfile, demo, setDemo, refreshProfile }}>{children}</SessionCtx.Provider>;
}
export const useSession = () => useContext(SessionCtx);

// The dot on the Home tab: how many matches wait for me (to confirm, or a dispute to settle). Home sets it when it loads.
let homeDot = 0;
const dotListeners = new Set<(n: number) => void>();
export function setHomeDot(n: number) { homeDot = n; dotListeners.forEach((f) => f(n)); }
export function useHomeDot(): number {
  const [n, setN] = useState(homeDot);
  useEffect(() => { dotListeners.add(setN); return () => { dotListeners.delete(setN); }; }, []);
  return n;
}

// Where to go after sign-in or first-run setup, e.g. back to the confirm link that brought a new player here.
const NEXT_KEY = 'padelscore.next';
export const setNextPath = (path: string | null) => (path ? AsyncStorage.setItem(NEXT_KEY, path) : AsyncStorage.removeItem(NEXT_KEY)).catch(() => {});
export async function takeNextPath(): Promise<string | null> {
  const p = await AsyncStorage.getItem(NEXT_KEY).catch(() => null);
  if (p) await AsyncStorage.removeItem(NEXT_KEY).catch(() => {});
  return safePath(p);
}
