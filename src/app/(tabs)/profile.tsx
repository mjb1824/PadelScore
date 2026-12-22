import { router } from 'expo-router';
import * as live from '@/data/live';
import { SAMPLE_ME, sampleChart, sampleProfile } from '@/data/sampleViews';
import { useLoad } from '@/data/useLoad';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { Waiting } from '@/ui/kit';
import { ProfileView } from '@/ui/ProfileView';

async function load() {
  const id = await live.myId();
  const [p, chart] = await Promise.all([live.loadProfile(id), live.loadChart(id)]);
  if (!p) throw new Error('Finish setting up your profile first.');
  return { p, chart };
}

export default function Profile() {
  const { setDemo } = useSession();
  const { data, error, reload, demo } = useLoad(load, () => ({ p: sampleProfile(SAMPLE_ME), chart: sampleChart() }));
  if (!data) return <Waiting error={error} onRetry={reload} />;
  const signOut = async () => {
    if (demo) setDemo(false); else await supabase.auth.signOut();
    router.replace('/sign-in');
  };
  return <ProfileView p={data.p} chart={data.chart} own demo={demo} onSignOut={signOut} />;
}
