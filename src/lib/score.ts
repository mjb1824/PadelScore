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

/** True if this pair of box values is a finished set (or super tie-break). Empty boxes are not. */
const finished = (x: string, y: string, superTiebreak: boolean) =>
  x !== '' && y !== '' && checkSet({ a: +x, b: +y, superTiebreak }).ok;

/**
 * Could a box holding this one digit still be the start of a two-digit score (10-8, 11-9, 12-10)?
 * A "1" alone with the other box empty might be 1-6 or 10-8, so we wait for the next key.
 */
function couldGrow(d: string, other: string, superTiebreak: boolean): boolean {
  if (d !== '1' && !(superTiebreak && d === '2' && other !== '')) return false;
  if (other === '') return true;
  if (finished(d, other, superTiebreak)) return false;
  for (let x = 0; x <= 9; x++) if (finished(d + x, other, superTiebreak)) return true;
  return false;
}

export type KeyResult = {
  /** The box's new value. */
  value: string;
  /** Move the cursor to the next box. */
  move: boolean;
  /** The key belongs in the next box instead: type it there. */
  carry?: string;
};

/**
 * One digit typed on the Enter score keypad into a box holding `cur`, whose partner box in the same set holds `other`.
 * Most games are one digit, so the cursor jumps after one. A "1" waits when a two-digit score (10-8, 11-9) is possible:
 * the next digit either extends it, or, if that makes no sense, goes to the next box.
 */
export function typeDigit(cur: string, other: string, key: string, superTiebreak = false): KeyResult {
  const pending = cur.length === 1 && couldGrow(cur, other, superTiebreak);
  if (pending) {
    const two = cur + key;
    const fits = other === '' ? +two <= (superTiebreak ? 19 : 12) : finished(two, other, superTiebreak);
    return fits ? { value: two, move: true } : { value: cur, move: true, carry: key };
  }
  // An empty box, or one that already held a full score (tapped to fix): start it again.
  return { value: key, move: !couldGrow(key, other, superTiebreak) };
}

/** Same sets, same order, same scores. Both read team A first. */
export function sameSets(x: SetScore[], y: SetScore[]): boolean {
  return x.length === y.length && x.every((s, i) => s.a === y[i]!.a && s.b === y[i]!.b && !!s.superTiebreak === !!y[i]!.superTiebreak);
}

/** "6-4 3-6 10-8" */
export const setsText = (sets: SetScore[]) => sets.map((s) => `${s.a}-${s.b}`).join(' ');
