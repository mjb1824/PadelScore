// Level names and reliability, as agreed 18 Dec.
export type LevelName = 'Beginner' | 'Improver' | 'Intermediate' | 'Advanced' | 'Competition' | 'Pro';

export const LEVELS: { min: number; name: LevelName; description: string }[] = [
  { min: 0.5, name: 'Beginner', description: 'New to padel. Learning to let the ball come off the back wall.' },
  { min: 2.0, name: 'Improver', description: 'Rallies from the back. Volleys and lobs are still hit-and-hope.' },
  { min: 3.0, name: 'Intermediate', description: 'Plays weekly. Steady volleys, and lobs to take the net.' },
  { min: 4.0, name: 'Advanced', description: 'Bandeja and víbora on purpose; plays to a plan with a partner.' },
  { min: 5.0, name: 'Competition', description: 'Plays tournaments. Finishes points overhead and controls the pace.' },
  { min: 6.0, name: 'Pro', description: 'Nationally ranked, or close to it.' },
];

export function levelName(level: number): LevelName {
  let name: LevelName = 'Beginner';
  for (const l of LEVELS) if (level >= l.min) name = l.name;
  return name;
}

/** Shown to users as "Level reliability NN%". rd runs from 1.00 (new) to 0.20 (settled). */
export function reliability(rd: number): number {
  return Math.round(100 * (1 - (rd - 0.2) / 0.8));
}

export type ReliabilityLabel = 'New' | 'Settling' | 'Settled';
/** New for the first 10 matches (levels move fast), settled from 20 (when rd reaches its floor). */
export const NEW_UNTIL = 10, SETTLED_AT = 20;
export function reliabilityLabel(matches: number): ReliabilityLabel {
  if (matches < NEW_UNTIL) return 'New';
  if (matches < SETTLED_AT) return 'Settling';
  return 'Settled';
}

/** Starting level from the 3-question quiz. q1, q2 in 0..4, q3 in 0..4. */
export function startingLevel(q1: number, q2: number, q3: number): number {
  return Math.min(5.0, round2(1.0 + 0.35 * (q1 + q2) + 0.6 * q3));
}

export const round2 = (x: number) => Math.round(x * 100) / 100;
