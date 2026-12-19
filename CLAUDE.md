# Padel Score // IL

Read AGENTS.md (Expo rules) first.

- Product spec: the "Padel Score // IL build plan" doc. Screens: the "Padel app – Tel Aviv screens" canvas.
- v1 scope (decided 18 Dec): Home, Enter score + confirm, levels (How levels work), crews with the monthly ranking, profiles. Open games, map, classes and events come later.
- All level, score and points maths lives in `src/lib/` as pure functions with tests in `src/lib/__tests__`. Never duplicate it in screens or server code.
- Design tokens: `src/theme/tokens.ts`. No hard-coded colours in screens.
- Style: calm and clean like the How levels work screen: hairlines over boxes, few outlines, lime only for your team and primary actions.
- Terms: say "ranking", never "ladder". Level names: Beginner, Improver, Intermediate, Advanced, Competition, Pro.
- Run `npm test` and `npm run typecheck` before pushing.
- Supabase: every new table or function gets its GRANTs (to `authenticated`, and `service_role` where a server function needs it) in the same migration as its policies. New projects don't grant them automatically. Profile fields are protected by the column-level update grant in `0002_grants.sql`, not by `revoke`.
