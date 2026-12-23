import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import { setNextPath, takeNextPath, useSession } from '@/lib/session';
import { safePath } from '@/lib/path';
import { supabase } from '@/lib/supabase';
import { colors, fonts, space } from '@/theme/tokens';
import { Button, Logo, Muted, Txt } from '@/ui/kit';

/** Asks the server for the welcome email. It sends once per new account. Quiet if the server function is missing. */
async function sendWelcomeEmail() {
  const { error } = await supabase.functions.invoke('welcome-email', { body: {} });
  if (error) console.warn('welcome-email:', error.message);
}

// v1 sign-in: email + password ("Confirm email" is off in Supabase). Password reset sends an email, which needs custom SMTP in Supabase.
// Later: email code once a sender is set up, then WhatsApp verification.
export default function SignIn() {
  const top = useSafeAreaInsets().top;
  const { setDemo } = useSession();
  // ?next=/c/<code> or /j/<code>: came from a shared link. ?mode=up: straight to Create account.
  const params = useLocalSearchParams<{ next?: string; mode?: string }>();
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>(params.mode === 'up' ? 'up' : 'in');
  const [sentReset, setSentReset] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ok = email.includes('@') && (mode === 'reset' || password.length >= 8);

  const go = async () => {
    setBusy(true); setErr(null);
    if (mode === 'reset') {
      // The email links to /reset, where they choose a new password. Needs an email sender set up in Supabase.
      const redirectTo = Platform.OS === 'web' ? `${window.location.origin}/reset` : Linking.createURL('/reset');
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      setBusy(false);
      if (error) setErr(error.message); else setSentReset(true);
      return;
    }
    const creds = { email: email.trim(), password };
    const next = safePath(params.next);
    // A new player goes through first-run setup before the link; remember where to go back to.
    if (next) await setNextPath(next);
    const { error } = mode === 'up' ? await supabase.auth.signUp(creds) : await supabase.auth.signInWithPassword(creds);
    setBusy(false);
    if (error) return setErr(error.message);
    // Not awaited: a slow or failed welcome email must never hold up a new player.
    if (mode === 'up') sendWelcomeEmail();
    if (mode === 'in') router.replace(((await takeNextPath()) ?? '/') as never);
    else router.replace('/');
  };
  const input = { height: 52, borderRadius: 12, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 16, fontFamily: fonts.body, fontSize: 16, marginTop: 12 } as const;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: top + 60, paddingHorizontal: space.screen }}>
      <Logo size={30} />
      <Txt style={{ color: colors.body, marginTop: 8, fontSize: 15 }}>Your level, your scores and your crew's ranking.</Txt>
      <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={colors.muted} autoCapitalize="none" autoComplete="email" keyboardType="email-address" style={[input, { marginTop: 40 }]} />
      {mode !== 'reset' && <TextInput value={password} onChangeText={setPassword} placeholder={mode === 'up' ? 'Password (8+ characters)' : 'Password'} placeholderTextColor={colors.muted} secureTextEntry autoComplete={mode === 'up' ? 'new-password' : 'current-password'} onSubmitEditing={() => ok && go()} style={input} />}
      {params.next && mode !== 'reset' && <Muted style={{ marginTop: 10 }}>{`${mode === 'up' ? 'Create an account, then you can' : 'Sign in to'} ${params.next.startsWith('/j/') ? 'join the crew' : 'confirm the match'}.`}</Muted>}
      {sentReset ? (
        <Txt style={{ marginTop: 16, color: colors.body }}>Check your email for a link to choose a new password. It can take a minute; look in spam too.</Txt>
      ) : (
        <Button title={busy ? '…' : mode === 'up' ? 'Create account' : mode === 'reset' ? 'Email me a reset link' : 'Sign in'} disabled={busy || !ok} onPress={go} style={{ marginTop: 12, height: 52 }} />
      )}
      {err && <Txt style={{ color: colors.loss, marginTop: 12 }}>{err}</Txt>}
      {mode === 'in' && (
        <Pressable onPress={() => { setMode('reset'); setErr(null); }} style={{ marginTop: 14 }}>
          <Txt style={{ color: colors.cyan }}>Forgot password?</Txt>
        </Pressable>
      )}
      <Pressable onPress={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(null); setSentReset(false); }} style={{ marginTop: 16 }}>
        <Muted>{mode === 'in' ? 'New here? ' : mode === 'reset' ? 'Remembered it? ' : 'Have an account? '}<Txt style={{ color: colors.cyan }}>{mode === 'in' ? 'Create an account' : 'Sign in'}</Txt></Muted>
      </Pressable>
      <Pressable onPress={() => { setDemo(true); router.replace('/'); }} style={{ marginTop: 32 }}>
        <Txt style={{ color: colors.cyan }}>Look around with sample data</Txt>
      </Pressable>
    </View>
  );
}
