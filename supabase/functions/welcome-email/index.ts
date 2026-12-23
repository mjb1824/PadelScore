// welcome-email: sends the welcome email to the signed-in player, once, right after they create their account.
// The app calls it after sign-up (src/app/sign-in.tsx). It only ever writes to the caller's own address.
//
// Secrets (Supabase → Edge Functions → Secrets): SMTP_USER (the Gmail address) and SMTP_PASS (a Gmail app password).
// Supabase blocks ports 25 and 587 from functions, so this uses 465.
//
// Deploy from the repo root: npx supabase functions deploy welcome-email --use-api --no-verify-jwt --project-ref xxwpmjxsdbdhszzvpxpd
// (it checks the caller itself). Or bundle to one file with `npm run bundle:welcome` and paste it into the dashboard editor.
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@10.6.6';
import { welcomeEmail } from './email.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const APP_URL = Deno.env.get('APP_URL') ?? 'https://padelscore-seven.vercel.app';
/** Only new accounts get it, so players who joined before this existed are never emailed. */
const NEW_FOR_MS = 24 * 3600_000;

const url = Deno.env.get('SUPABASE_URL')!;
// The project's secret key (new-style keys), or the legacy service_role key on older projects.
const secret = (() => {
  try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default as string | undefined; } catch { return undefined; }
})() ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(url, secret, { auth: { persistSession: false } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const { data: u } = await admin.auth.getUser(token);
  const user = u?.user;
  if (!user) return json({ error: 'Sign in first.' }, 401);
  if (!user.email) return json({ result: 'no_email' });
  if (Date.now() - Date.parse(user.created_at) > NEW_FOR_MS) return json({ result: 'not_new' });

  const smtpUser = Deno.env.get('SMTP_USER'), pass = Deno.env.get('SMTP_PASS');
  if (!smtpUser || !pass) { console.error('welcome-email: SMTP_USER or SMTP_PASS is not set'); return json({ error: 'Email is not set up.' }, 500); }

  // Take the player's one turn before sending: two calls at the same moment can't both send.
  const { error: taken } = await admin.from('welcome_emails').insert({ user_id: user.id });
  if (taken?.code === '23505') return json({ result: 'already_sent' });
  if (taken) { console.error('welcome-email', taken); return json({ error: 'Could not send.' }, 500); }

  try {
    const port = Number(Deno.env.get('SMTP_PORT') ?? 465);
    const mail = nodemailer.createTransport({
      host: Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com', port, secure: port === 465, auth: { user: smtpUser, pass },
      connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 30_000,
    });
    await mail.sendMail({ from: { name: 'Padel Score // IL', address: smtpUser }, to: user.email, ...welcomeEmail({ appUrl: APP_URL }) });
    return json({ result: 'sent' });
  } catch (e) {
    console.error('welcome-email', e);
    // Not sent: give the turn back, so a later call can try again.
    await admin.from('welcome_emails').delete().eq('user_id', user.id);
    return json({ error: 'Could not send.' }, 500);
  }
});
