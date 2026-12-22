import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { monthInfo } from '@/data/models';
import { BEST_OF, lossPoints, MIN_MATCHES_TO_RANK, PLAY_BONUS_MAX, winPoints } from '@/lib/points';
import { colors, fonts, space } from '@/theme/tokens';
import { goBack } from '@/ui/goBack';
import { Display, Hairline, Label, Muted, SectionTitle, Txt } from '@/ui/kit';

/** How the monthly crew ranking works, moved off the Crew screen (review, 19 Dec). Numbers come from src/lib/points. */
export default function Points() {
  const top = useSafeAreaInsets().top;
  const { month, daysLeft } = monthInfo();
  const example = Math.round(winPoints(4.2, 0.4) * 10) / 10;
  const rows: [string, string][] = [
    ['Win', `Opponents' average level × 10, more the less likely the win. Beat a 4.20 pair when you had a 40% chance: ${example} points.`],
    ['Loss', `${lossPoints(true)} points if you won a set, ${lossPoints(false)} if not.`],
    ['Friendly', 'No points.'],
    ['With a guest', 'Half points until they join the app.'],
  ];
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 8, paddingBottom: 40 }}>
      <Pressable onPress={goBack} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: space.screen }}>
        <Txt style={{ fontSize: 22 }}>‹</Txt><Display>How points work</Display>
      </Pressable>
      <View style={{ paddingHorizontal: space.screen, marginTop: 18 }}>
        <Label>{`${month} ranking`}</Label>
        <Txt style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 46, color: colors.text }}>{daysLeft} days left</Txt>
        <Muted style={{ fontSize: 14, marginTop: 8 }}>Every month starts from zero, so anyone can win it.</Muted>
      </View>
      <SectionTitle title="Points per match" />
      <View style={{ paddingHorizontal: space.screen }}>
        {rows.map(([l, t]) => (
          <View key={l}><Hairline />
            <View style={{ flexDirection: 'row', gap: 10, paddingVertical: 12 }}>
              <Txt style={{ width: 96, fontFamily: fonts.bodyBold }}>{l}</Txt>
              <Muted style={{ flex: 1 }}>{t}</Muted>
            </View>
          </View>
        ))}
      </View>
      <SectionTitle title="Your month" />
      <Txt style={{ paddingHorizontal: space.screen, color: colors.body }}>
        Your best {BEST_OF} matches count, plus 1 point for every match you play (up to {PLAY_BONUS_MAX}). Play {MIN_MATCHES_TO_RANK} matches in the month to be ranked. A match counts for the crew when 3 of the 4 players are in it.
      </Txt>
    </ScrollView>
  );
}
