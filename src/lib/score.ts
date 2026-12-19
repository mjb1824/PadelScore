// Score validation for Enter score. Scores read team A first.
export type SetScore = { a: number; b: number; superTiebreak?: boolean };

export type SetCheck = { ok: true; winner: 'a' | 'b' } | { ok: false; message: string };

export function checkSet(s: SetScore): SetCheck {
  const { a, b } = s;
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0) return { ok: false, message: 'Enter both scores.' };
  const hi = Math.max(a, b), lo = Math.min(a, b);
  const winner = a > b ? 'a' : 'b';
  if (s.superTiebreak) {
    if (hi >= 10 && hi - lo >= 2 && (hi === 10 || hi - lo === 2)) return { ok: true, winner };
    return { ok: false, message: `${a}–${b} isn't a finished super tie-break. It goes to 10, won by 2.` };
  }
  if (hi === 7 && lo === 6) return { ok: true, winner };
  if (hi >= 6 && hi - lo >= 2 && (hi === 6 || hi - lo === 2)) return { ok: true, winner };
  return {
    ok: false,
    message: `${a}–${b} isn't a finished set. A set needs 6 games and a 2-game lead (6–4, 7–5, 8–6…) or a 7–6 tie-break.`,
  };
}

export type MatchCheck = { ok: true; winner: 'a' | 'b'; setsA: number; setsB: number } | { ok: false; message: string; set?: number };

/** Best of three. Only the third set may be a super tie-break. */
export function checkMatch(sets: SetScore[]): MatchCheck {
  if (sets.length < 2 || sets.length > 3) return { ok: false, message: 'A match has 2 or 3 sets.' };
  let setsA = 0, setsB = 0;
  for (let i = 0; i < sets.length; i++) {
    if (sets[i].superTiebreak && i !== 2) return { ok: false, message: 'Only set 3 can be a super tie-break.', set: i + 1 };
    if (setsA === 2 || setsB === 2) return { ok: false, message: 'The match was already decided.', set: i + 1 };
    const c = checkSet(sets[i]);
    if (!c.ok) return { ok: false, message: `Set ${i + 1}: ${c.message}`, set: i + 1 };
    if (c.winner === 'a') setsA++; else setsB++;
  }
  if (setsA < 2 && setsB < 2) return { ok: false, message: 'One set each: add set 3.' };
  return { ok: true, winner: setsA > setsB ? 'a' : 'b', setsA, setsB };
}

/** Games per team; a super tie-break counts as one game for its winner. */
export function games(sets: SetScore[]): { a: number; b: number } {
  let a = 0, b = 0;
  for (const s of sets) {
    if (s.superTiebreak) { if (s.a > s.b) a++; else b++; }
    else { a += s.a; b += s.b; }
  }
  return { a, b };
}
