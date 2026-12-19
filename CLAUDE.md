# CLAUDE.md

Jarvest Reminder: an Electron tray app (Windows-first, also builds for mac/Linux) that reminds users to run a **Harvest** timer during work hours and starts timers from their in-progress **Jira** tickets. Package name `jarvest-reminder`; the folder is still named `jarvest-timer` (old app name).

## Commands

```bash
npm install
npm run dev        # electron-vite dev (HMR for renderer)
npm run build      # compile to out/
npm run package    # build + electron-builder → dist/ (NSIS on Windows)
```

There are **no tests, no linter, no formatter** configured. To type-check:

```bash
npx tsc --noEmit -p tsconfig.web.json    # renderer + shared
npx tsc --noEmit -p tsconfig.node.json   # main + preload + shared
```

Known existing errors (don't mistake them for regressions): `tsconfig.node.json` reports TS6059 because `electron.vite.config.ts` is outside `rootDir`. The build itself (esbuild via electron-vite) does not type-check.

## Environment / secrets

- OAuth client IDs/secrets come from `.env` (`MAIN_VITE_HARVEST_CLIENT_ID`, `..._SECRET`, `MAIN_VITE_JIRA_CLIENT_ID`, `..._SECRET`; see `.env.example`). They are read with `import.meta.env` in `src/main/services/oauth.ts` and **baked into the main bundle at build time**. Never commit `.env`.
- OAuth redirect uses a local HTTP server on fixed port **34115** (`/auth/harvest/callback`, `/auth/jira/callback`).

## Architecture

Three electron-vite targets, plus shared types:

- `src/main/` — main process; all API calls and app logic live here.
  - `index.ts` — bootstrap: single-instance lock, tray, IPC, updater, scheduler; restarts scheduler on `powerMonitor` `resume` / `unlock-screen`.
  - `scheduler.ts` — core timing logic. Work-hour checks aligned to `workStart + n·checkPeriod`; EOD checks from `workEnd` every `checkPeriod` until midnight; midnight restart. Uses `setTimeout`/`setInterval` (frozen during sleep → hence power-event restarts).
  - `windows.ts` — creates frameless/transparent `BrowserWindow`s for notifications (bottom-right), settings, and the custom tray menu. **Only one notification window at a time**: `showNotification` destroys every window except settings.
  - `tray.ts` — tray icon (colored/blinking status dot via `icon.ts`), status refresh, tray-menu actions.
  - `ipc-handlers.ts` — every `ipcMain.handle` channel.
  - `offline-state.ts` (persisted; modes `'today'` | `'manual'`) and `eod-state.ts` (in-memory, per-day "EOD summary shown" flag).
  - `updater.ts` — electron-updater against GitHub releases, daily check, post-update success notification.
  - `services/config.ts` — single `electron-store` holding `config` (`AppConfig`), offline state, update versions, daily-scrum prefs.
  - `services/harvest.ts`, `services/jira.ts` — REST clients via `net.fetch`, 30s timeout, **auto-refresh token on 401 and retry once**.
  - `services/oauth.ts` — authorize/refresh/disconnect flows for both providers.
- `src/preload/index.ts` — exposes `window.jarvest` via `contextBridge`. `JarvestApi` type is exported from here and used in `src/renderer/env.d.ts`.
- `src/renderer/` — React 18 + Tailwind. **One bundle, many windows**: `App.tsx` picks the component from the `?view=` query param (`NotificationView` type). Notifications wrap content in `NotificationShell`, which measures its height and calls `resizeNotification` so main resizes the window.
- `src/shared/types.ts` — `AppConfig` + `DEFAULT_CONFIG`, Harvest/Jira types, `NotificationView`, `TrayMenuState`. Alias `@shared` (and `@renderer`) in `electron.vite.config.ts`, though most imports use relative paths.

### Key behaviors

- Jira ticket → Harvest project/task mapping uses Harvest's `/platform` suggestion API (`getPlatformSuggestion`); if no mapping exists, starting a timer fails with a user-facing error.
- Jira "my tickets" = JQL `assignee = <me> AND status = "In Progress"` via `/rest/api/3/search/jql`.
- Offline mode suppresses reminders but still polls; if a running timer is detected it auto-exits offline (`handleGoOnline('timer-detected')`). Going offline stops any running timer.
- Stopping a timer outside work hours triggers the `eod-summary` notification.

## Adding things

- **New IPC call**: add `ipcMain.handle` in `ipc-handlers.ts` → add the method in `src/preload/index.ts` → call `window.jarvest.<method>` in renderer. (`IpcChannels` in `shared/types.ts` is documentation only and is incomplete; don't rely on it.)
- **New notification view**: add to `NotificationView` union → add a `case` in `App.tsx` → use `NotificationShell` → trigger with `showNotification('<view>', params?)` from main.
- **New persisted setting**: extend `AppConfig` and `DEFAULT_CONFIG`. electron-store defaults don't deep-merge into an already-saved `config`, so handle missing fields in existing user stores.
- Logging convention: `console.log('[scheduler] ...')`, `[power]`, `[ipc]` prefixes.
- Brand colors: orange `#F27A20`, blue `#1558BC`.

## Branching & release rules (GitHub Flow + tags)

`main` **is** the release branch: every push to `main` runs `.github/workflows/release.yml` (windows-latest), which builds and publishes a GitHub release to `thanguc/jarvest-reminder` with OAuth secrets from GitHub Secrets. The workflow skips publishing if tag `v<package.json version>` already exists. Releases are published **directly (not as drafts)** via `releaseType: release` in `electron-builder.yml`: merging a PR with a version bump ships it to every user through auto-update, with no manual review step.

1. **Never commit or push directly to `main`.** All changes go through a PR from a short-lived branch.
2. **Branch name: `<type>/<short-kebab-description>`**, type ∈ `feat`, `fix`, `chore`, `ci`, `docs`, `refactor`. **Never put a version number in a branch name.** Branch from an up-to-date `main`; delete it after merge.
3. **No `release/*` or `hotfix/*` branches.** Users auto-update to the latest release, so a hotfix is just a `fix/*` PR with a patch bump.
4. **Version bump lives inside the PR that ships**, as its last commit: `chore: bump version to x.y.z` (only `package.json` / `package-lock.json` / `resources/release-notes.md`). **Always rewrite `resources/release-notes.md` in that commit**: it becomes the GitHub release body and the in-app "What's new", and the release workflow fails if it is empty or does not mention the new version (start it with `### What's new in x.y.z`). Write it for users (what changed for them), not as a commit list. Semver: `fix` → patch, `feat` → minor, breaking change (e.g. stored config incompatible) → major. PRs that shouldn't ship (docs, CI, refactor-only) don't bump; the release guard then skips publishing.
5. **Tags `vX.Y.Z` + GitHub Releases are the source of truth for versions**, not branch names. Check with `git tag --sort=-v:refname` or `gh release list`. Don't create or move tags by hand; the tag is created when CI publishes the release. If a run fails midway and leaves a draft release, delete the draft and re-run the workflow.
6. Commit messages use Conventional Commit prefixes: `feat:`, `fix:`, `chore:`, `ci:`, `docs:`, `refactor:`. Don't add the version to feature commit messages.
7. Before opening a PR, run the type-checks above and confirm no new errors.

`docs/index.html` is the public privacy-policy page.
