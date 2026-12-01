# daily-journ

A visual day planner for tasks, events, routines and habits, with a journal.

## Requirements

- Node.js 22.13 or later
- pnpm 10
- For database work: [Supabase CLI](https://supabase.com/docs/guides/cli) and Docker

## Getting started

```bash
pnpm install
pnpm dev
```

## Commands

| Command           | What it does                                 |
| ----------------- | -------------------------------------------- |
| `pnpm dev`        | Start the development server                 |
| `pnpm build`      | Type-check and build to `dist/`              |
| `pnpm preview`    | Serve the built app locally                  |
| `pnpm check`      | Check formatting, lint, types and unit tests |
| `pnpm format`     | Format all files                             |
| `pnpm test:watch` | Run unit tests on every change               |
| `pnpm test:e2e`   | Run browser tests (desktop and mobile)       |

Before running browser tests for the first time:

```bash
pnpm exec playwright install chromium
```

To connect the app to a database, copy `.env.example` to `.env` and fill in your Supabase
project's URL and publishable key.

## Database

Create a project at [Supabase](https://supabase.com), then apply the database changes to it:

```bash
supabase login
supabase link
supabase db push
```

Run `supabase db push` again after any update that adds files to `supabase/migrations/`. The
Postgres version in `supabase/config.toml` must match your project's.

To work on the database locally, with Docker running:

| Command         | What it does                                      |
| --------------- | ------------------------------------------------- |
| `pnpm db:start` | Start a local database and apply the migrations   |
| `pnpm db:test`  | Test the access rules                             |
| `pnpm db:types` | Regenerate the TypeScript types from the database |

## Deployment

The app is deployed to Cloudflare Pages. In the Cloudflare dashboard, create a Pages project
connected to your copy of this repository, with these settings:

| Setting                | Value            |
| ---------------------- | ---------------- |
| Project name           | Any name         |
| Production branch      | `main`           |
| Build command          | `pnpm run build` |
| Build output directory | `dist`           |

Every push to `main` then deploys automatically.
