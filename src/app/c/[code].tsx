import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as live from '@/data/live';
import { dateLabel, MatchView, shortName } from '@/data/models';
import { useSession } from '@/lib/session';
import { colors, fonts, space } from '@/theme/tokens';
import { Button, Display, Hairline, Label, Muted, Txt } from '@/ui/kit';
import { ScoreLines } from '@/ui/ScoreLines';

/**
 * The confirm link shared in WhatsApp. Opens before sign-in: shows the match, then
 * - a player in it confirms in one tap (or says the score is wrong),
 * - a guest signs up on the way and taps "That's me" to take their spot (the claim link),
 * - anyone else is told it isn't their match.
 */
export default function ConfirmLink() {
  const top = useSafeAreaInsets().top;
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session, ready, hasProfile } = useSession();
  const [m, setM] = useState<live.LinkMatch | null | undefined>(undefined);
  const [mine, setMine] = useState<MatchView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const here = `/c/${code}`;

  const load = useCallback(async () => {
    setErr(null);
    try {
      const found = await live.matchByCode(code);
      setM(found);
      setMine(found?.mySlot ? await live.loadMatch(found.id) : null);
    } catch (e) { setErr((e as Error).message); setM(null); }
  }, [code]);
  // Also when coming back from "Wrong score", so the page never offers to confirm a score that has changed.
  const userId = session?.user.id;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => { if (ready) load(); }, [ready, userId, hasProfile, load]));

  const run = async (f: () => Promise<void>) => {
    setBusy(true); setErr(null);
    try { await f(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const confirm = () => run(async () => {
    await live.confirmMatch(mine!.id);
    router.replace({ pathname: '/result', params: { id: mine!.id } });
  });
  const claim = (slot: number) => run(async () => { await live.claimGuest(code, slot); await load(); });
  const signIn = (mode: 'up' | 'in') => router.push({ pathname: '/sign-in', params: { next: here, mode } });

  const shell = (children: React.ReactNode) => (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 28, paddingHorizontal: space.screen, paddingBottom: 40 }}>
      <Txt style={{ fontFamily: fonts.display, fontSize: 18, letterSpacing: 0.5 }}>PADEL SCORE <Txt style={{ fontFamily: fonts.display, fontSize: 18, color: colors.cyan }}>//</Txt> IL</Txt>
      {children}
    </ScrollView>
  );

  if (m === undefined) return shell(<Muted style={{ marginTop: 24 }}>Loading…</Muted>);
  if (!m) return shell(
    <>
      <Display style={{ fontSize: 24, marginTop: 24 }}>Link not found</Display>
      <Muted style={{ marginTop: 6 }}>{err ?? 'This match link doesn\'t work. Ask whoever sent it for a new one.'}</Muted>
      <Button title="Open the app" kind="secondary" style={{ marginTop: 16 }} onPress={() => router.replace('/')} />
    </>,
  );

  const team = (t: 1 | 2) => m.players.filter((p) => (p.slot <= 2) === (t === 1));
  const names = (t: 1 | 2) => team(t).map((p) => shortName(p.name)).join(' & ');
  const guests = m.players.filter((p) => p.guest);
  const open = m.status === 'pending' || m.status === 'disputed';
  const signedIn = !!session && hasProfile !== false;

  let action: React.ReactNode;
  if (!signedIn) {
    action = (
      <>
        <Txt style={{ marginTop: 4 }}>{guests.length && open ? 'Played in this match? Create a free account to confirm the score and get your level.' : 'Sign in to confirm the score.'}</Txt>
        <Button title="Create account" style={{ marginTop: 14, height: 52 }} onPress={() => signIn('up')} />
        <Button title="I have an account" kind="secondary" style={{ marginTop: 10 }} onPress={() => signIn('in')} />
      </>
    );
  } else if (mine) {
    action = m.status === 'confirmed' ? (
      <>
        <Txt>Confirmed and counted.</Txt>
        <Button title="See the result" kind="secondary" style={{ marginTop: 14 }} onPress={() => router.replace({ pathname: '/result', params: { id: mine.id } })} />
      </>
    ) : m.status === 'disputed' ? (
      <>
        <Txt>The two teams entered different scores, so it's on hold until you agree.</Txt>
        <Button title="See both scores" style={{ marginTop: 14 }} onPress={() => router.replace('/')} />
      </>
    ) : m.status === 'pending' && mine.waitingForMe ? (
      <>
        <Button title={busy ? '…' : 'Confirm'} disabled={busy} style={{ height: 56 }} onPress={confirm} />
        <Button title="Wrong score" kind="secondary" disabled={busy} style={{ marginTop: 10 }} onPress={() => router.push({ pathname: '/score', params: { fix: mine.id } })} />
      </>
    ) : m.status === 'pending' ? (
      <Txt>Your team has confirmed. It counts once the other team confirms, or after 24 h.</Txt>
    ) : (
      <Txt>This match didn't count: the score wasn't a valid padel score.</Txt>
    );
  } else if (open && guests.length) {
    action = (
      <>
        <Label>Which one are you?</Label>
        {guests.map((g) => (
          <View key={g.slot}>
            <Pressable disabled={busy} onPress={() => claim(g.slot)} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14 }}>
              <Txt style={{ fontFamily: fonts.bodyBold }}>{g.name}</Txt>
              <Txt style={{ color: colors.cyan }}>{busy ? '…' : "That's me"}</Txt>
            </Pressable>
            <Hairline />
          </View>
        ))}
        <Muted style={{ fontSize: 12, marginTop: 8 }}>The match joins your profile and counts in full. Then you confirm the score.</Muted>
      </>
    );
  } else {
    action = <Txt>{m.status === 'confirmed' && guests.length ? 'This match was already counted, so it can\'t be claimed now. Your next matches count in full.' : "You're not in this match, so you can't confirm it."}</Txt>;
  }

  return shell(
    <>
      <Display style={{ fontSize: 24, marginTop: 24 }}>{m.loggedBy ?? 'Someone'} entered a match</Display>
      <Muted style={{ marginTop: 4 }}>{[dateLabel(m.playedAt), m.club, m.kind === 'friendly' ? 'Friendly' : null].filter(Boolean).join(' · ')}</Muted>
      <View style={{ marginTop: 20 }}><ScoreLines top={names(1)} bottom={names(2)} sets={m.sets} size={20} /></View>
      <Hairline style={{ marginTop: 20, marginBottom: 16 }} />
      {action}
      {err && <Txt style={{ color: colors.loss, marginTop: 12 }}>{err}</Txt>}
    </>,
  );
}
