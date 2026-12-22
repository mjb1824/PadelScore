import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as live from '@/data/live';
import { SAMPLE_ME, sampleProfile } from '@/data/sampleViews';
import { useLoad } from '@/data/useLoad';
import { LEVELS, levelName, reliability, reliabilityLabel, SETTLED_AT } from '@/lib/levels';
import { colors, fonts, space } from '@/theme/tokens';
import { goBack } from '@/ui/goBack';
import { Display, Hairline, Label, Muted, SectionTitle, Txt, Waiting } from '@/ui/kit';

async function loadMe() {
  const me = await live.loadProfile(await live.myId());
  if (!me) throw new Error('Finish setting up your profile first.');
  return me;
}

export default function Levels() {
  const top = useSafeAreaInsets().top;
  const { data: me, error, reload } = useLoad(loadMe, () => sampleProfile(SAMPLE_ME));
  if (!me) return <Waiting error={error} onRetry={reload} />;
  const mine = levelName(me.level);
  const ranges = ['0.5–1.9', '2.0–2.9', '3.0–3.9', '4.0–4.9', '5.0–5.9', '6.0–7.0'];
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 8, paddingBottom: 40 }}>
      <Pressable onPress={goBack} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: space.screen }}>
        <Txt style={{ fontSize: 22 }}>‹</Txt><Display>How levels work</Display>
      </Pressable>
      <View style={{ paddingHorizontal: space.screen, marginTop: 18 }}>
        <Label>Your level</Label>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
          <Txt style={{ fontFamily: fonts.display, fontSize: 52, lineHeight: 58, color: colors.lime }}>{me.level.toFixed(2)}</Txt>
          <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 16 }}>{mine}</Txt>
        </View>
        <Muted style={{ fontSize: 14, marginTop: 8 }}>One number from 0.5 to 7.0 for every player, so any four people can find a fair match.</Muted>
      </View>
      <SectionTitle title="The six levels" />
      <View style={{ paddingHorizontal: space.screen }}>
        {LEVELS.map((l, i) => (
          <View key={l.name}><Hairline />
            <View style={{ flexDirection: 'row', gap: 10, paddingVertical: 12 }}>
              <Txt style={{ width: 64, fontFamily: fonts.mono, fontSize: 12, color: l.name === mine ? colors.lime : colors.muted }}>{ranges[i]}</Txt>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontFamily: fonts.bodyBold, color: l.name === mine ? colors.lime : colors.text }}>{l.name}</Txt>
                <Muted style={{ fontSize: 12 }}>{l.description}</Muted>
              </View>
            </View>
          </View>
        ))}
      </View>
      <SectionTitle title="How it moves" />
      <Txt style={{ paddingHorizontal: space.screen, color: colors.body }}>Before each match we work out your chance of winning from the two teams' average levels. Win and your level goes up, lose and it goes down. Beating a stronger pair moves it a lot; beating a weaker pair moves it a little. Sets won 6–0 or 6–1 add a small bonus.</Txt>
      <SectionTitle title="Level reliability" />
      <View style={{ paddingHorizontal: space.screen }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt style={{ color: colors.body }}>How sure we are of your level</Txt><Display style={{ color: colors.cyan }}>{reliability(me.rd)}%</Display></View>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.track, marginTop: 8 }}><View style={{ width: `${reliability(me.rd)}%`, height: 6, borderRadius: 3, backgroundColor: colors.cyan }} /></View>
        <Muted style={{ fontSize: 12, marginTop: 6 }}>{reliabilityLabel(me.matches)} · {me.matches} matches. Settled at {SETTLED_AT}.</Muted>
        <Txt style={{ color: colors.body, marginTop: 12 }}>Every match makes it more certain. For your first 10 matches your level moves fast so it finds you quickly. Once you're settled, it moves slowly and one bad night won't sink it.</Txt>
      </View>
    </ScrollView>
  );
}
