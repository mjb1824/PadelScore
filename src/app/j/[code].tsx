import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as live from '@/data/live';
import { useSession } from '@/lib/session';
import { colors, space } from '@/theme/tokens';
import { Button, Display, Label, Logo, Muted, Txt } from '@/ui/kit';

/** The crew invite shared in WhatsApp. Opens before sign-in: shows the crew, then joins it in one tap. */
export default function JoinLink() {
  const top = useSafeAreaInsets().top;
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session, ready, hasProfile } = useSession();
  const [crew, setCrew] = useState<live.LinkCrew | null | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setErr(null);
    try { setCrew(await live.crewByCode(code)); } catch (e) { setErr((e as Error).message); }
  }, [code]);
  const userId = session?.user.id;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useFocusEffect(useCallback(() => { if (ready) load(); }, [ready, userId, hasProfile, load]));

  const join = async () => {
    setBusy(true); setErr(null);
    try { await live.joinCrew(code); router.replace('/crew'); } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  const signIn = (mode: 'up' | 'in') => router.push({ pathname: '/sign-in', params: { next: `/j/${code}`, mode } });

  let body: React.ReactNode;
  if (crew === undefined) {
    body = err ? <Button title="Try again" kind="secondary" style={{ marginTop: 24 }} onPress={load} /> : <Muted style={{ marginTop: 24 }}>Loading…</Muted>;
  } else if (!crew) {
    body = (
      <>
        <Display style={{ fontSize: 24, marginTop: 24 }}>Link not found</Display>
        <Muted style={{ marginTop: 6 }}>This crew link doesn't work. Ask whoever sent it for a new one.</Muted>
        <Button title="Open the app" kind="secondary" style={{ marginTop: 16 }} onPress={() => router.replace('/')} />
      </>
    );
  } else {
    body = (
      <>
        <Label>Crew invite</Label>
        <Display style={{ fontSize: 28, marginTop: 4 }}>{crew.name}</Display>
        <Muted style={{ marginTop: 4 }}>{[`${crew.members} player${crew.members === 1 ? '' : 's'}`, crew.club].filter(Boolean).join(' · ')}</Muted>
        {!session || hasProfile === false ? (
          <>
            <Txt style={{ marginTop: 20 }}>Log your scores, track your level and climb the crew's monthly ranking. It's free.</Txt>
            <Button title="Create account" style={{ marginTop: 16, height: 52 }} onPress={() => signIn('up')} />
            <Button title="I have an account" kind="secondary" style={{ marginTop: 10 }} onPress={() => signIn('in')} />
          </>
        ) : crew.joined ? (
          <>
            <Txt style={{ marginTop: 20 }}>You're already in this crew.</Txt>
            <Button title="Open the crew" style={{ marginTop: 16, height: 52 }} onPress={() => router.replace('/crew')} />
          </>
        ) : (
          <Button title={busy ? '…' : 'Join the crew'} disabled={busy} style={{ marginTop: 24, height: 52 }} onPress={join} />
        )}
      </>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 28, paddingHorizontal: space.screen, paddingBottom: 40 }}>
      <Logo style={{ marginBottom: 24 }} />
      {body}
      {err && <Txt style={{ color: colors.loss, marginTop: 12 }}>{err}</Txt>}
    </ScrollView>
  );
}
