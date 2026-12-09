# Red Couch

A shared movie and series watch list with a 1960s cinema look. Keep lists alone or share them by email; everyone on a list has equal access.

[![License: MIT](https://img.shields.io/badge/license-MIT-e24e30.svg)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-2b8080)
![TanStack Start](https://img.shields.io/badge/TanStack-Start-edb336)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-2b8080)

![Red Couch — movies table](docs/images/movies-light.png)

## Features

- Movies and series in separate tabs, with lists you can share by email
- Search powered by TMDB (poster, cast, genres, year, seasons) or manual entry
- IMDb and Rotten Tomatoes scores via OMDb, plus hand-typed Tomatometer/Popcornmeter
- Per-season watch status for series (To watch · Watching · Watched)
- Thumbs grading, filters, sorting and a default list
- Layouts for phone, tablet and desktop; light and dark mode

## Screenshots

| Series with season progress (dark) | Title detail with per-season status |
| --- | --- |
| ![Series table](docs/images/series-dark.png) | ![Detail panel](docs/images/detail.png) |

| Phone, light and dark | Sign in |
| --- | --- |
| ![Phone layout](docs/images/phone.png) | ![Sign-in screen](docs/images/signin.png) |

## Tech

React 19, TanStack Start (Vite, server functions), Tailwind CSS v4, shadcn/ui, and a Supabase-compatible Postgres backend with auth and row-level security. Tests run with Vitest.

## Run it locally

You need Node.js 20.19+ or 22.12+ (or Bun) and your own Supabase project (free tier works).

1. **Install**
   ```sh
   git clone https://github.com/olofmansson/red-couch-oss.git
   cd red-couch-oss
   npm install
   ```
2. **Configure** — copy `.env.example` to `.env` and fill in your project's URL, publishable key and project ID.
3. **Create the database** — set `DATABASE_URL` to your database connection string (project settings > Database) and apply the SQL files in `drizzle/migrations/` in filename order:
   ```sh
   for f in drizzle/migrations/*.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f" || break; done
   ```
   (or run `npx drizzle-kit migrate` with the same `DATABASE_URL` set).
4. **Sign-in** — in your project's auth settings:
   - Enable email/password sign-in and keep **Confirm email** on. Shared lists are matched by email address, so unconfirmed addresses would let anyone claim lists shared with someone else.
   - Set the **Site URL** to `http://localhost:8080` and add `http://localhost:8080/auth` to the **Redirect URLs** (later also your deployed URL and `<deployed URL>/auth`).
   - Google is optional: create an OAuth client (type *Web application*) in Google Cloud, add `https://<your-project-ref>.supabase.co/auth/v1/callback` as an authorized redirect URI, then enter the client ID and secret under Authentication > Providers > Google. After sign-in Google returns to `/auth`, which finishes the session.
5. **Movie data (optional)** — get a free [TMDB](https://www.themoviedb.org/settings/api) key and an [OMDb](https://www.omdbapi.com/apikey.aspx) key and add them to `.env`. Without them the app still works with manual entry; scores just won't fetch.
6. **Start**
   ```sh
   npm run dev     # http://localhost:8080
   npm test        # run the tests
   ```

### Settings

| Variable | Required | What it does |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | yes | Backend URL used by the browser |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | yes | Public (anon) key used by the browser |
| `VITE_SUPABASE_PROJECT_ID` | yes | Backend project ID |
| `SUPABASE_URL` | yes | Same URL, read by server functions |
| `SUPABASE_PUBLISHABLE_KEY` | yes | Same key, read by server functions |
| `TMDB_API_KEY` | no | Search with posters, cast, genres and seasons (v3 key or v4 `eyJ…` token). Without it, titles are added by hand. |
| `OMDB_API_KEY` | no | IMDb and Rotten Tomatoes scores. Without it, scores stay empty (Tomatometer/Popcornmeter can still be typed in). |

### What the database sets up

The migrations add a trigger on `auth.users`: when someone signs up, it creates their profile, default streaming services (Netflix, HBO Max, Disney+, Amazon Prime Video) and a personal list, and connects any lists already shared with their email.

### Deploy your own

`npm run build` produces a TanStack Start app targeting Cloudflare Workers. Deploy it to any host that runs TanStack Start, set the same environment variables there, and add the deployed URL to your auth redirect URLs.

`supabase/config.toml` contains a placeholder project ID — replace `your-project-id` with your own if you use the Supabase CLI.

## Project layout

- `src/routes/` — pages (file-based routing)
- `src/components/watch/` — app screens and widgets
- `src/lib/domain.ts` — pure business rules, tested in `src/test/domain.test.ts`
- `src/lib/data.ts` — data reads and writes
- `src/lib/media.functions.ts` — server-only calls to TMDB and OMDb
- `drizzle/migrations/` — database schema and access rules

Architecture rules are listed in `AGENTS.md`. Contributions are welcome — see `CONTRIBUTING.md`.

## Credits

- Movie and series data, posters and cast come from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.
- IMDb and Rotten Tomatoes scores come from the [OMDb API](https://www.omdbapi.com/). Red Couch is not affiliated with IMDb or Rotten Tomatoes.

## License

MIT — see `LICENSE`.
