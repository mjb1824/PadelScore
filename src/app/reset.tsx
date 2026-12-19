import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors, fonts, space } from '@/theme/tokens';
import { Button, Display, Muted, Txt } from '@/ui/kit';

/** Opened from the password reset email: the link signs you in, then you choose a new password. */
export default function ResetPassword() {
  const top = useSafeAreaInsets().top;
  const { session, ready } = useSession();
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setErr(error.message); else router.replace('/');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: top + 60, paddingHorizontal: space.screen }}>
      <Display style={{ fontSize: 26 }}>New password</Display>
      {!ready ? <Muted style={{ marginTop: 12 }}>Loading…</Muted> : !session ? (
        <>
          <Txt style={{ marginTop: 12, color: colors.body }}>This link has expired or was already used. Ask for a new one from the sign-in page.</Txt>
          <Button title="Back to sign in" kind="secondary" style={{ marginTop: 16 }} onPress={() => router.replace('/sign-in')} />
        </>
      ) : (
        <>
          <Muted style={{ marginTop: 6 }}>For {session.user.email}</Muted>
          <TextInput value={password} onChangeText={setPassword} placeholder="New password (8+ characters)" placeholderTextColor={colors.muted} secureTextEntry autoComplete="new-password" autoFocus
            onSubmitEditing={() => password.length >= 8 && save()}
            style={{ height: 52, borderRadius: 12, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 16, fontFamily: fonts.body, fontSize: 16, marginTop: 24 }} />
          <Button title={busy ? '…' : 'Save and sign in'} disabled={busy || password.length < 8} onPress={save} style={{ marginTop: 12, height: 52 }} />
          {err && <Txt style={{ color: colors.loss, marginTop: 12 }}>{err}</Txt>}
        </>
      )}
    </View>
  );
}
