# Contributing to Red Couch

Thanks for helping out! Small, focused pull requests are easiest to review.

## Setup

Follow **Run it locally** in the README. You need your own backend project; never point a fork at someone else's database.

## Before opening a pull request

```sh
npm test         # Vitest
npm run build    # make sure it builds
npx eslint <changed files>             # ESLint
npx prettier --write <changed files>   # Prettier
```

Many existing files are not Prettier-formatted yet, so `npm run lint` on the whole project reports formatting errors that are not yours. Lint and format only the files you change, and keep repo-wide reformatting out of feature pull requests.

## Where things live

- Business rules (series status, rating staleness, member removal, grades) are pure functions in `src/lib/domain.ts`. Change a rule → add or update a test in `src/test/domain.test.ts`.
- Database changes go in a new file in `drizzle/migrations/`; never edit an applied migration. Every table needs row-level security and grants.
- TMDB/OMDb calls stay in server functions (`src/lib/media.functions.ts`) so keys never reach the browser.
- Use the design tokens in `src/styles.css` — no hard-coded colours.
- See `AGENTS.md` for the full list of architecture rules.

## Pull requests

- Describe what changed and why; add a screenshot for visual changes (phone and computer if layout is affected).
- Keep unrelated refactors out.
- Never commit `.env` or any keys.
