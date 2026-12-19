import { Session } from '@supabase/supabase-js';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';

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
    const { data } = await supabase.from('players').select('id').eq('id', s.session.user.id).maybeSingle();
    setHasProfile(!!data);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); refreshProfile(); }).catch(() => setReady(true));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); refreshProfile(); });
    return () => sub.subscription.unsubscribe();
  }, []);

  return <SessionCtx.Provider value={{ session, ready, hasProfile, demo, setDemo, refreshProfile }}>{children}</SessionCtx.Provider>;
}
export const useSession = () => useContext(SessionCtx);
