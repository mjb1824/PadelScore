import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { levelName, startingLevel } from '@/lib/levels';
import { takeNextPath, useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors, fonts, space } from '@/theme/tokens';
import { Button, Display, Label, Muted, Txt } from '@/ui/kit';

const QS: { q: string; a: string[] }[] = [
  { q: 'How often do you play?', a: ['Just starting', 'A few times a year', 'Monthly', 'Weekly', 'Several times a week'] },
  { q: 'When did you start?', a: ['This year', '6–12 months', '1–1.5 years', '1.5–3 years', '3+ years'] },
  { q: 'Which can you do reliably in a match?', a: ['Keep a rally going', 'Play off the back wall', 'Volley and lob on purpose', 'Bandeja and víbora', 'Finish points overhead'] },
];

function Choice({ options, value, onPick }: { options: string[]; value: number | null; onPick: (i: number) => void }) {
  return (
    <View style={{ gap: 8, marginTop: 10 }}>
      {options.map((o, i) => (
        <Pressable key={o} onPress={() => onPick(i)} style={{ padding: 14, borderRadius: 12, backgroundColor: value === i ? colors.limeTint : colors.surface, borderWidth: 1, borderColor: value === i ? colors.lime : 'transparent' }}>
          <Txt>{o}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

export default function Onboarding() {
  const top = useSafeAreaInsets().top;
  const { session, refreshProfile } = useSession();
  const [name, setName] = useState('');
  const [hand, setHand] = useState<number | null>(null);
  const [side, setSide] = useState<number | null>(null);
  const [ans, setAns] = useState<(number | null)[]>([null, null, null]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const done = name.trim().length > 1 && hand !== null && side !== null && ans.every((a) => a !== null);
  const level = done ? startingLevel(ans[0]!, ans[1]!, ans[2]!) : null;

  const save = async () => {
    if (!session || level === null || busy) return;
    setBusy(true); setErr(null);
    const { error } = await supabase.from('players').insert({
      id: session.user.id, display_name: name.trim(), level, rd: 1.0,
      hand: hand === 0 ? 'right' : 'left', side: ['right', 'left', 'both'][side!],
    });
    // 23505: the profile was already saved, e.g. the answer got lost on a bad connection.
    if (error && error.code !== '23505') { setBusy(false); return setErr(error.message); }
    await refreshProfile();
    // Came from a confirm link: go back to it to confirm or claim the match.
    router.replace(((await takeNextPath()) ?? '/') as never);
  };

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 24, paddingHorizontal: space.screen, paddingBottom: 60 }}>
      <Display style={{ fontSize: 26 }}>Welcome</Display>
      <Muted style={{ marginTop: 4 }}>A few taps and you'll have a starting level.</Muted>
      <View style={{ marginTop: 24 }}><Label>Your name</Label></View>
      <TextInput value={name} onChangeText={setName} placeholder="First and last name" placeholderTextColor={colors.muted}
        style={{ height: 52, borderRadius: 12, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 16, fontFamily: fonts.body, fontSize: 16, marginTop: 8 }} />
      <View style={{ marginTop: 24 }}><Label>Strong hand</Label></View>
      <Choice options={['Right', 'Left']} value={hand} onPick={setHand} />
      <View style={{ marginTop: 24 }}><Label>Court side</Label></View>
      <Choice options={['Right (drive)', 'Left (revés)', 'Both']} value={side} onPick={setSide} />
      {QS.map((q, i) => (
        <View key={q.q} style={{ marginTop: 24 }}>
          <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 16 }}>{q.q}</Txt>
          <Choice options={q.a} value={ans[i]} onPick={(v) => setAns((a) => a.map((x, j) => (j === i ? v : x)))} />
        </View>
      ))}
      {level !== null && (
        <View style={{ marginTop: 24 }}>
          <Label>Your starting level</Label>
          <Txt style={{ fontFamily: fonts.display, fontSize: 48, lineHeight: 54, color: colors.lime }}>{level.toFixed(2)}</Txt>
          <Muted>{levelName(level)} · New. Your first 10 matches will tune this.</Muted>
        </View>
      )}
      {err && <Txt style={{ color: colors.loss, marginTop: 12 }}>{err}</Txt>}
      <Button title={busy ? '…' : 'Start playing'} disabled={!done || busy} onPress={save} style={{ marginTop: 24, height: 52 }} />
    </ScrollView>
  );
}
