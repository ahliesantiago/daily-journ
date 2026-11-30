# daily-journ

A visual day planner for tasks, events, routines and habits, with a journal.

## Requirements

- Node.js 22.13 or later
- pnpm 10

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
