import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { colors, fonts, space } from '@/theme/tokens';
import { Button, Card, Muted, Txt } from '@/ui/kit';
import { ScoreLines } from '@/ui/ScoreLines';

export default function Result() {
  const top = useSafeAreaInsets().top;
  const [bal, setBal] = useState('Balanced');
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 16, paddingBottom: 40 }}>
      <View style={{ alignItems: 'center', paddingHorizontal: space.screen }}>
        <Txt style={{ fontSize: 12, color: colors.lime }}>✓ Amit confirmed</Txt>
        <Muted style={{ marginTop: 16 }}>Your new level</Muted>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Txt style={{ fontFamily: fonts.display, fontSize: 28, color: colors.muted }}>4.12 →</Txt>
          <Txt style={{ fontFamily: fonts.display, fontSize: 72, lineHeight: 80, color: colors.lime }}>4.16</Txt>
        </View>
        <Txt style={{ color: colors.lime, fontFamily: fonts.display, fontSize: 20 }}>▲ 0.04</Txt>
        <Txt style={{ textAlign: 'center', marginTop: 10 }}>You beat a stronger pair (4.18 vs your 4.01). You had a 41% chance.</Txt>
        <Muted style={{ textAlign: 'center', fontSize: 12, marginTop: 4 }}>Half weight because Noa is a guest. Another +0.04 when she claims the match.</Muted>
      </View>
      <Card style={{ marginTop: 20 }}>
        <ScoreLines top="You & Yoni L." bottom="Amit S. & Noa R." sets={[{ a: 6, b: 4 }, { a: 3, b: 6 }, { a: 10, b: 7, superTiebreak: true }]} />
        <Txt style={{ marginTop: 10, fontSize: 13 }}><Txt style={{ color: colors.lime, fontFamily: fonts.bodyBold, fontSize: 13 }}>+12 points</Txt> · up to #3 in Tuesday Night Crew</Txt>
        <Muted style={{ fontSize: 12 }}>Half of 25 while Noa is a guest</Muted>
      </Card>
      <View style={{ paddingHorizontal: space.screen, marginTop: 20 }}>
        <Txt style={{ fontFamily: fonts.bodyBold }}>Was the game balanced?</Txt>
        <Muted style={{ fontSize: 12 }}>Private. Helps catch players at the wrong level.</Muted>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          {['Too easy', 'Balanced', 'Too hard'].map((b) => (
            <Pressable key={b} onPress={() => setBal(b)} style={{ flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: bal === b ? colors.cyan : 'rgba(143,166,191,0.35)', backgroundColor: bal === b ? 'rgba(77,243,255,0.12)' : 'transparent' }}>
              <Txt style={{ fontSize: 13 }}>{b}</Txt>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: space.screen, marginTop: 30 }}>
        <Button title="Share to WhatsApp" style={{ flex: 1, backgroundColor: colors.whatsapp }} />
        <Button title="Done" kind="secondary" style={{ flex: 1 }} onPress={() => router.back()} />
      </View>
    </ScrollView>
  );
}
