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
supabase db push --remote
supabase functions deploy
```

Run `supabase db push --remote` again after any update that adds files to `supabase/migrations/`, and
`supabase functions deploy` after changes in `supabase/functions/`. The Postgres version in
`supabase/config.toml` must match your project's. That file otherwise configures local development
only, so don't push it to your project with `supabase config push`.

To work on the database locally, with Docker running:

| Command         | What it does                                      |
| --------------- | ------------------------------------------------- |
| `pnpm db:start` | Start a local database and apply the migrations   |
| `pnpm db:test`  | Test the access rules                             |
| `pnpm db:types` | Regenerate the TypeScript types from the database |

## Sign-in setup

The app has one user. Do this before opening your deployed app for the first time.

1. In the Supabase dashboard, under **Authentication > URL Configuration**, set **Site URL** to
   your app's address, and add `<your address>/**` to **Redirect URLs**. For local development,
   also add `http://localhost:5173/**`.
2. Keep new sign-ups allowed. The database accepts only the first account.
3. Open the app and create your account right away. Until you do, anyone who has the address can.

Supabase's built-in email service sends about 2 emails an hour, and only to members of your
Supabase organization. Use one of those addresses for the account, or
[set up your own email service](https://supabase.com/docs/guides/auth/auth-smtp). This covers
account confirmation, password resets and email changes. An email change may need confirming from
both the old and new addresses.

If you mistype your email during setup, delete the user under **Authentication > Users** and set
up again.

## Deployment

The app is deployed to Cloudflare Pages. In the Cloudflare dashboard, create a Pages project
connected to your copy of this repository, with these settings:

| Setting                | Value            |
| ---------------------- | ---------------- |
| Project name           | Any name         |
| Production branch      | `main`           |
| Build command          | `pnpm run build` |
| Build output directory | `dist`           |

Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as environment variables in the Pages
project, with the same values as in your `.env`. They are applied when the app is built, so deploy
again after changing them.

Every push to `main` then deploys automatically.

## Installing on a phone or computer

Open your deployed app, then:

- **iPhone and iPad:** in Safari, tap **Share**, then **Add to Home Screen**.
- **Android:** in Chrome, open the menu and choose **Install app** or **Add to Home screen**.
- **Computer:** in Chrome or Edge, use the install button in the address bar.

The same instructions, and an Install button where the browser offers one, are under
**Settings > Install app**. The installed app needs a connection to show and save your data. When a
new version has been deployed, it offers a **Reload** button.

The service worker only runs in a built app, so try it with `pnpm build && pnpm preview`, not
`pnpm dev`. The icons are in `public/`.
