import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as live from '@/data/live';
import { useLoad } from '@/data/useLoad';
import { colors, space } from '@/theme/tokens';
import { Display, Hairline, Muted, Txt } from '@/ui/kit';

const sampleItems = [
  { t: 'Noa logged a match. Confirm it?', s: 'Yesterday 20:30 · auto-confirms in 18 h' },
  { t: 'Amit confirmed your win. +0.04', s: 'Tue 16 Dec' },
  { t: 'You moved up to #3 in Tuesday Night Crew', s: 'Tue 16 Dec' },
];

async function load() {
  const { pending, recent } = await live.loadMyMatches(5);
  return [
    ...pending.filter((m) => m.waitingForMe).map((m) => ({ t: `${m.byName} logged a match. Confirm it?`, s: `${m.dateLabel}${m.autoInHours != null ? ` · auto-confirms in ${m.autoInHours} h` : ''}` })),
    ...recent.map((m) => {
      const d = m.levelAfter != null && m.levelBefore != null ? m.levelAfter - m.levelBefore : 0;
      return { t: `${m.won ? 'Win' : 'Loss'} confirmed${m.kind === 'friendly' ? ' (friendly)' : `. ${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}`}`, s: m.dateLabel };
    }),
  ];
}

export default function Alerts() {
  const top = useSafeAreaInsets().top;
  const { data } = useLoad(load, () => sampleItems);
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 12, paddingHorizontal: space.screen }}>
      <Display style={{ fontSize: 24, marginBottom: 12 }}>Alerts</Display>
      {data?.length === 0 && <Muted>Nothing yet. Results and confirmations show up here.</Muted>}
      {(data ?? []).map((i, k) => (
        <Pressable key={k} onPress={() => router.push('/')}>
          <Hairline /><View style={{ paddingVertical: 14 }}><Txt>{i.t}</Txt><Muted style={{ fontSize: 12 }}>{i.s}</Muted></View>
        </Pressable>
      ))}
    </ScrollView>
  );
}
