import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as live from '@/data/live';
import { openWhatsApp } from '@/data/links';
import { MatchView, Person, teamLabel } from '@/data/models';
import { SAMPLE_ME } from '@/data/sampleViews';
import { markSeen } from '@/data/seenResults';
import { useLoad } from '@/data/useLoad';
import { setsText } from '@/lib/score';
import { winChance } from '@/lib/rating';
import { colors, fonts, space } from '@/theme/tokens';
import { Button, Card, delta, Muted, Txt, Waiting } from '@/ui/kit';
import { goBack } from '@/ui/goBack';
import { ScoreLines } from '@/ui/ScoreLines';

type Data = { m: MatchView; meId: string; points: { crew: string; points: number; rank: number }[] };

const sample = (): Data => ({
  meId: SAMPLE_ME,
  m: {
    id: 'p1', playedAt: '', dateLabel: 'Yesterday 20:30', club: 'Padel Israel TAU', kind: 'competitive', status: 'confirmed', won: true, byName: 'Noa R.',
    us: [{ id: 'me', name: 'Marco B.', short: 'You', initials: 'MB', level: 4.16, levelBefore: 4.12 }, { id: 'yoni', name: 'Yoni L.', short: 'Yoni L.', initials: 'YL', level: 3.9, levelBefore: 3.9 }],
    them: [{ id: 'amit', name: 'Amit Shalev', short: 'Amit S.', initials: 'AS', level: 4.3, levelBefore: 4.3 }, { id: null, name: 'Noa R.', short: 'Noa R.', initials: 'NR', level: null, guest: true }],
    sets: [{ a: 6, b: 4 }, { a: 3, b: 6 }, { a: 10, b: 7, superTiebreak: true }], waitingForMe: false, autoInHours: null, levelBefore: 4.12, levelAfter: 4.16, weight: 0.5,
  },
  points: [{ crew: 'Tuesday Night Crew', points: 12.4, rank: 3 }],
});

async function load(id: string): Promise<Data> {
  const [meId, m, points] = await Promise.all([live.myId(), live.loadMatch(id), live.myMatchPoints(id)]);
  if (!m) throw new Error('Match not found.');
  if (m.status === 'confirmed' && m.confirmedAt) await markSeen(meId, m.confirmedAt);
  return { m, meId, points };
}

/** Team level before the match; a guest counts at their partner's level, as in src/lib/settle. */
const teamBefore = (t: [Person, Person]) => {
  const l = t.map((p) => p.levelBefore ?? null);
  const a = l[0] ?? l[1] ?? 0, b = l[1] ?? l[0] ?? 0;
  return (a + b) / 2;
};

/** Counts from the old level to the new one after a short beat, then shows the change. No animation with reduced motion. */
function LevelReveal({ from, to }: { from: number; to: number }) {
  const [t, setT] = useState(0); // 0 old level, 1 new level
  useEffect(() => {
    const WAIT = 350, RUN = 1100;
    let frame = 0, off = false;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => {
      if (off) return;
      if (still) return setT(1);
      const start = Date.now();
      const step = () => {
        const next = Math.min(1, Math.max(0, (Date.now() - start - WAIT) / RUN));
        setT(next);
        if (next < 1) frame = requestAnimationFrame(step);
      };
      step();
    });
    return () => { off = true; cancelAnimationFrame(frame); };
  }, [from, to]);
  const d = to - from;
  const color = t === 0 ? colors.text : d >= 0 ? colors.lime : colors.loss;
  const shown = from + d * (1 - Math.pow(1 - t, 3));
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Txt style={{ fontFamily: fonts.display, fontSize: 28, color: colors.muted }}>{from.toFixed(2)} →</Txt>
        <Txt style={{ fontFamily: fonts.display, fontSize: 72, lineHeight: 80, color }}>{shown.toFixed(2)}</Txt>
      </View>
      <Txt style={{ color, fontFamily: fonts.display, fontSize: 20, opacity: t < 1 ? 0 : 1 }}>{d >= 0 ? '▲' : '▼'} {Math.abs(d).toFixed(2)}</Txt>
    </>
  );
}

export default function Result() {
  const top = useSafeAreaInsets().top;
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload, demo } = useLoad(() => load(id!), sample, [id]);
  const [bal, setBal] = useState<string | null>(null);

  if (!data) return <Waiting error={error} onRetry={reload} />;
  const { m, meId, points } = data;
  const settled = m.status === 'confirmed' && m.levelAfter != null && m.levelBefore != null;
  const usL = teamBefore(m.us), themL = teamBefore(m.them);
  const chance = winChance(usL, themL);
  const guest = [...m.us, ...m.them].find((p) => p.guest);

  const pickBalance = async (b: string, answer: 'too_easy' | 'balanced' | 'too_hard') => {
    setBal(b);
    if (!demo) await live.saveBalance(m.id, answer).catch(() => {});
  };
  const share = () => openWhatsApp(`${teamLabel(m.us)} ${m.won ? 'beat' : 'lost to'} ${teamLabel(m.them)} ${setsText(m.sets)} · Padel Score // IL`);

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 16, paddingBottom: 40 }}>
      <View style={{ alignItems: 'center', paddingHorizontal: space.screen }}>
        <Txt style={{ fontSize: 12, color: colors.lime }}>✓ {settled ? 'Result confirmed' : 'You confirmed'}</Txt>
        {settled && m.kind !== 'friendly' ? (
          <>
            <Muted style={{ marginTop: 16 }}>Your new level</Muted>
            <LevelReveal from={m.levelBefore!} to={m.levelAfter!} />
            <Txt style={{ textAlign: 'center', marginTop: 10 }}>
              {m.won ? (themL > usL ? 'You beat a stronger pair' : 'You won') : (themL < usL ? 'You lost to a lower-rated pair' : 'You lost')} ({themL.toFixed(2)} vs your {usL.toFixed(2)}). You had a {Math.round(chance * 100)}% chance.
            </Txt>
            {m.weight === 0.5 && guest && <Muted style={{ textAlign: 'center', fontSize: 12, marginTop: 4 }}>Half weight because {guest.short} wasn't on the app. Matches count in full once all four players are.</Muted>}
          </>
        ) : settled ? (
          <Txt style={{ textAlign: 'center', marginTop: 16 }}>Friendly: levels stay the same.</Txt>
        ) : (
          <Txt style={{ textAlign: 'center', marginTop: 16 }}>Thanks. Levels update as soon as the result is processed.</Txt>
        )}
      </View>
      <Card style={{ marginTop: 20 }}>
        <ScoreLines top={teamLabel(m.us, meId)} bottom={teamLabel(m.them, meId)} sets={m.sets} />
        {points.map((p) => (
          <View key={p.crew} style={{ marginTop: 10 }}>
            <Txt style={{ fontSize: 13 }}><Txt style={{ color: colors.lime, fontFamily: fonts.bodyBold, fontSize: 13 }}>{p.points > 0 ? '+' : ''}{p.points} points</Txt>{p.rank ? ` · #${p.rank} in ${p.crew}` : ` · ${p.crew}`}</Txt>
            {m.weight === 0.5 && <Muted style={{ fontSize: 12 }}>Half points while a player isn't on the app</Muted>}
          </View>
        ))}
      </Card>
      <View style={{ paddingHorizontal: space.screen, marginTop: 20 }}>
        <Txt style={{ fontFamily: fonts.bodyBold }}>Was the game balanced?</Txt>
        <Muted style={{ fontSize: 12 }}>Private. Helps catch players at the wrong level.</Muted>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          {([['Too easy', 'too_easy'], ['Balanced', 'balanced'], ['Too hard', 'too_hard']] as const).map(([b, a]) => (
            <Pressable key={b} onPress={() => pickBalance(b, a)} style={{ flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: bal === b ? colors.cyan : colors.hairline, backgroundColor: bal === b ? colors.cyanTint : 'transparent' }}>
              <Txt style={{ fontSize: 13 }}>{b}</Txt>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: space.screen, marginTop: 30 }}>
        <Button title="Share to WhatsApp" style={{ flex: 1.4, backgroundColor: colors.whatsapp }} onPress={share} />
        <Button title="Done" kind="secondary" style={{ flex: 1 }} onPress={goBack} />
      </View>
    </ScrollView>
  );
}
