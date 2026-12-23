// @ts-expect-error: the app has no Node types, and only this test reads files.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { colors } from '../../theme/tokens';
import { welcomeEmail } from '../../../supabase/functions/welcome-email/email';

const appUrl = 'https://app.example';

describe('welcome email', () => {
  it('every picture it shows is in public/email', () => {
    const { html } = welcomeEmail({ appUrl });
    const files = [...html.matchAll(/src="https:\/\/app\.example\/(email\/[^"]+)"/g)].map((m) => m[1]);
    expect(files).toHaveLength(6);
    for (const f of files) expect(existsSync(`public/${f}`), f).toBe(true);
  });
  it('links to the app in both the HTML and the plain text', () => {
    const { html, text } = welcomeEmail({ appUrl });
    expect(html).toContain(`href="${appUrl}"`);
    expect(text).toContain(appUrl);
  });
  it('uses the app colours', () => {
    const { html } = welcomeEmail({ appUrl });
    for (const c of [colors.bg, colors.text, colors.body, colors.muted, colors.lime, colors.onLime]) expect(html).toContain(c);
  });
  it('stays well under the 102 KB where Gmail cuts emails off', () => {
    expect(new TextEncoder().encode(welcomeEmail({ appUrl }).html).length).toBeLessThan(50_000);
  });
});
