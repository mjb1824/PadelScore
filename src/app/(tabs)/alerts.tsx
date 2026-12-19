import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, space } from '@/theme/tokens';
import { Display, Hairline, Muted, Txt } from '@/ui/kit';

const items = [
  { t: 'Noa logged a match. Confirm it?', s: 'Yesterday 20:30 · auto-confirms in 18 h' },
  { t: 'Amit confirmed your win. +0.04', s: 'Tue 16 Dec' },
  { t: 'You moved up to #3 in Tuesday Night Crew', s: 'Tue 16 Dec' },
];
export default function Alerts() {
  const top = useSafeAreaInsets().top;
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 12, paddingHorizontal: space.screen }}>
      <Display style={{ fontSize: 24, marginBottom: 12 }}>Alerts</Display>
      {items.map((i, k) => (
        <View key={k}><Hairline /><View style={{ paddingVertical: 14 }}><Txt>{i.t}</Txt><Muted style={{ fontSize: 12 }}>{i.s}</Muted></View></View>
      ))}
    </ScrollView>
  );
}
