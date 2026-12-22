import { useLocalSearchParams } from 'expo-router';
import * as live from '@/data/live';
import { sampleChart, sampleProfile } from '@/data/sampleViews';
import { useLoad } from '@/data/useLoad';
import { Waiting } from '@/ui/kit';
import { ProfileView } from '@/ui/ProfileView';

async function load(id: string) {
  const [p, chart] = await Promise.all([live.loadProfile(id), live.loadChart(id)]);
  if (!p) throw new Error('Player not found.');
  return { p, chart };
}

export default function Player() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, reload, demo } = useLoad(() => load(id), () => ({ p: sampleProfile(id), chart: sampleChart() }), [id]);
  if (!data) return <Waiting error={error} onRetry={reload} />;
  const follow = async () => {
    if (demo) return;
    await live.setFollow(id, !data.p.iFollow).catch(() => {});
    await reload();
  };
  return <ProfileView p={data.p} chart={data.chart} demo={demo} onFollow={follow} />;
}
