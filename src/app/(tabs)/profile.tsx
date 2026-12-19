import { router } from 'expo-router';
import { View } from 'react-native';
import * as live from '@/data/live';
import { SAMPLE_ME, sampleChart, sampleProfile } from '@/data/sampleViews';
import { useLoad } from '@/data/useLoad';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors } from '@/theme/tokens';
import { ProfileView } from '@/ui/ProfileView';

async function load() {
  const id = await live.myId();
  const [p, chart] = await Promise.all([live.loadProfile(id), live.loadChart(id)]);
  return { p: p!, chart };
}

export default function Profile() {
  const { setDemo } = useSession();
  const { data, demo } = useLoad(load, () => ({ p: sampleProfile(SAMPLE_ME), chart: sampleChart() }));
  if (!data) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  const signOut = async () => {
    if (demo) setDemo(false); else await supabase.auth.signOut();
    router.replace('/sign-in');
  };
  return <ProfileView p={data.p} chart={data.chart} own demo={demo} onSignOut={signOut} />;
}
