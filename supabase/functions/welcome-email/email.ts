// The welcome email: subject, HTML and plain text. No imports, so it runs in the server function and in tests.
// Email apps ignore most modern CSS, so this is tables and inline styles. The colours are the ones in src/theme/tokens.ts.
// The pictures are in public/email and load from the live site. Design: the "Padel Score welcome email" canvas.

const c = { bg: '#060A12', text: '#E8F6FF', body: '#C9D8E6', muted: '#8FA6BF', lime: '#D4FF3A', onLime: '#0A0F06', hairline: '#1B2636' };
const font = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;";

const features = [
  { img: 'level.png', alt: 'Example: level 4.12, going up', title: 'Know your real level', line: 'It moves after every match.' },
  { img: 'score.png', alt: 'Example: a score confirmed by the other team', title: 'Scores that count', line: 'You enter the sets. The other team taps to confirm.' },
  { img: 'ranking.png', alt: 'Example: you in second place in your crew', title: "Climb your crew's ranking", line: 'A new race every month.' },
];

const WHY = 'Great games get played, then forgotten in the WhatsApp chat. We made Padel Score so yours add up, at any club, with the people you play with.';
const WHO = "You signed up with this address. Wasn't you? Just reply.";
const HERO_ALT = 'A padel player about to hit a glowing ball';
const PREVIEW = "Every match counts. Here's why we made it.";

export type Email = { subject: string; html: string; text: string };

/** `appUrl` has no slash at the end. */
export function welcomeEmail({ appUrl }: { appUrl: string }): Email {
  const img = (name: string) => `${appUrl}/email/${name}`;
  const feature = (f: (typeof features)[number]) => `
<tr><td class="pad" style="padding:32px 40px 0;font-size:0;text-align:left;">
<!--[if mso]><table role="presentation" width="520" cellpadding="0" cellspacing="0" border="0"><tr><td width="302" valign="middle"><![endif]-->
<div class="col" style="display:inline-block;width:100%;max-width:302px;vertical-align:middle;">
<img class="card" src="${img(f.img)}" alt="${f.alt}" width="270" style="display:block;width:270px;height:auto;border:0;${font}font-size:14px;line-height:20px;color:${c.muted};">
</div>
<!--[if mso]></td><td width="218" valign="middle"><![endif]-->
<div class="col words" style="display:inline-block;width:100%;max-width:218px;vertical-align:middle;">
<h2 style="margin:0;${font}font-size:20px;line-height:27px;font-weight:bold;color:${c.text};">${f.title}</h2>
<p style="margin:4px 0 0;${font}font-size:16px;line-height:24px;color:${c.body};">${f.line}</p>
</div>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>Welcome to Padel Score</title>
<style>
:root { color-scheme: dark; supported-color-schemes: dark; }
@media (max-width: 599px) {
  .pad { padding-left: 24px !important; padding-right: 24px !important; }
  .col { max-width: 100% !important; }
  .card { width: 100% !important; }
  .words { padding-top: 16px !important; }
  .title { font-size: 36px !important; line-height: 41px !important; }
  .button { width: 100% !important; }
  .wide { display: none !important; }
  .phone { display: block !important; max-height: none !important; }
}
</style>
</head>
<body style="margin:0;padding:0;background-color:${c.bg};">
<div style="display:none;max-height:0;overflow:hidden;color:${c.bg};">${PREVIEW}${'&#847;&zwnj;&nbsp;'.repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${c.bg}" style="background-color:${c.bg};">
<tr><td align="center">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
<tr><td class="pad" style="padding:28px 40px 0;text-align:left;">
<img src="${img('logo.png')}" alt="PADEL SCORE // IL" width="184" height="28" style="display:block;border:0;${font}font-size:20px;font-weight:bold;color:${c.text};">
</td></tr>
<tr><td style="padding:4px 0 0;">
<img class="wide" src="${img('hero-wide.jpg')}" alt="${HERO_ALT}" width="600" style="display:block;width:100%;height:auto;border:0;${font}font-size:14px;color:${c.muted};">
<!--[if !mso]><!-->
<div class="phone" style="display:none;max-height:0;overflow:hidden;">
<img src="${img('hero-phone.jpg')}" alt="${HERO_ALT}" width="390" style="display:block;width:100%;height:auto;border:0;${font}font-size:14px;color:${c.muted};">
</div>
<!--<![endif]-->
</td></tr>
<tr><td class="pad" style="padding:8px 40px 0;text-align:left;">
<h1 class="title" style="margin:0;${font}font-size:44px;line-height:50px;font-weight:bold;letter-spacing:-0.5px;color:${c.text};">Every match counts.</h1>
<p style="margin:14px 0 24px;${font}font-size:17px;line-height:26px;color:${c.body};">${WHY}</p>
<table role="presentation" class="button" width="260" cellpadding="0" cellspacing="0" border="0" style="width:260px;"><tr>
<td align="center" bgcolor="${c.lime}" style="border-radius:12px;background-color:${c.lime};">
<a href="${appUrl}" style="display:block;padding:16px 12px;${font}font-size:16px;line-height:20px;font-weight:bold;color:${c.onLime};text-decoration:none;">Open Padel Score</a>
</td></tr></table>
</td></tr>${features.map(feature).join('')}
<tr><td class="pad" style="padding:44px 40px 32px;text-align:left;">
<p style="margin:0;border-top:1px solid ${c.hairline};padding-top:18px;${font}font-size:13px;line-height:20px;color:${c.muted};">${WHO}</p>
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;

  const text = ['PADEL SCORE // IL', 'Every match counts.', WHY, `Open Padel Score: ${appUrl}`, features.map((f) => `- ${f.title}. ${f.line}`).join('\n'), WHO].join('\n\n') + '\n';
  return { subject: 'Welcome to Padel Score', html, text };
}
