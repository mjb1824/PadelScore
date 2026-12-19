import { View } from 'react-native';
import { SetScore } from '@/lib/score';
import { colors, fonts } from '@/theme/tokens';
import { Txt } from './kit';

/** Two rows of set scores; the winner of each set is bright, the loser muted. */
export function ScoreLines({ top, bottom, sets, size = 16 }: { top: string; bottom: string; sets: SetScore[]; size?: number }) {
  const cell = (v: number, win: boolean, k: number) => (
    <Txt key={k} style={{ width: size * 1.6, textAlign: 'center', fontFamily: fonts.display, fontSize: size, color: win ? colors.text : colors.muted }}>{v}</Txt>
  );
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Txt style={{ flex: 1, fontFamily: fonts.bodyBold }}>{top}</Txt>
        {sets.map((s, i) => cell(s.a, s.a > s.b, i))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Txt style={{ flex: 1, color: colors.muted }}>{bottom}</Txt>
        {sets.map((s, i) => cell(s.b, s.b > s.a, i))}
      </View>
    </View>
  );
}
