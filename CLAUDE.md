# ABC Fun (phonics-fun-zone)

Kids' English-learning React app, originally built in Lovable and now developed with Claude Code.
Vite + React + TypeScript + Tailwind + shadcn/ui, PWA, no backend (data lives in `localStorage`).

## Quick start (new conversation)
Everything below is already set up. Just open the folder and start working.

- **Local folder:** `/Users/lioraccelx/Dev/English_App` (clone of the GitHub repo)
- **GitHub repo:** https://github.com/schpitz/phonics-fun-zone
- **Working branch:** `claude-dev` (check with `git branch --show-current`; switch with `git switch claude-dev`)
- **Rollback tag:** `lovable-final-2026-12-05`, the last Lovable state, equal to the original `main`. Never move or delete it.
- **Start of every session:** `git pull` on `claude-dev`, then read `ARCHITECTURE.md`, `AGENTS.md` and `roadmap.md`.

## Preview and Vercel
- **claude-dev preview (work in progress):** https://phonics-fun-zone-git-claude-dev-schpitz.vercel.app/
- **Production (`main`, still the Lovable version until merged):** https://phonics-fun-zone.vercel.app/
- Pushing to `claude-dev` redeploys the preview automatically (about a minute). Every push to any other branch or PR gets its own preview URL too.
- **Check a deploy:** Vercel dashboard, project `schpitz/phonics-fun-zone`, Deployments tab, pick the `claude-dev` entry. Status and build logs are there.
- **Quick check from the terminal:** `curl -s -o /dev/null -w "%{http_code}\n" <preview-url>/` should print 200, and `<preview-url>/some/page` should also print 200 (SPA rewrite in `vercel.json`).
- Deployment Protection is disabled so external people can open previews without a Vercel login. If a preview redirects to `vercel.com/sso-api`, protection was turned back on (Project Settings, Deployment Protection).
- Vercel builds with its detected Vite defaults: `npm run build`, output `dist`.

## Local setup (already done on this Mac)
- Node and npm come from Homebrew at `/opt/homebrew/bin`. If `npm` is not found, run `export PATH=/opt/homebrew/bin:$PATH`.
- Dependencies are installed in `node_modules`. If missing, run `npm install`. Prefer `npm install` over `npm ci` (the original Lovable lockfile was out of sync with `package.json`; it was regenerated, but `npm install` is the safe choice).
- Inside Claude Code's sandbox, npm cannot write to `~/.npm`. Add `--cache "$TMPDIR/npm-cache"` and allow `registry.npmjs.org`.
- Git author is set for this repo only: `rosenspitz <rosenspitz@gmail.com>`. Do not change the global git config.

## Commands
- `npm run dev` for the dev server (port 8080)
- `npm run build` for a production build
- `npm test` for the Vitest suite (17 tests pass at the time of writing)
- `npm run lint` for ESLint. There are known pre-existing lint errors (for example `require()` in `tailwind.config.ts`); don't treat them as caused by your change.
- Use npm (`package-lock.json`). `bun.lockb` is a Lovable leftover.

## Workflow
1. Work on `claude-dev`, never directly on `main`.
2. Run build and tests before every commit (lint if you touched the affected files).
3. Commit with a clear message, then `git push` (upstream is already set to `origin/claude-dev`). Pushing needs network access to `github.com` and an existing GitHub login on this Mac (`gh auth login` was done). If a push asks for a username, stop and ask the user to log in; never enter credentials.
4. After pushing, wait for the Vercel deploy and verify the preview URL loads before reporting done.
5. To release: open a pull request from `claude-dev` into `main` and merge it. Merging updates the production URL.
6. To roll back: `git switch main && git reset --hard lovable-final-2026-12-05` locally, or revert the merge on GitHub. Ask the user before force-pushing anything.

## Things to know
- Lovable syncs two-way with `main`. Avoid editing in Lovable while `claude-dev` is unmerged, or changes will conflict.
- The app has no router (one page; `App` renders `Index` directly), but keep `vercel.json`: it rewrites all paths to `index.html` so deep links and refreshes still load the app.
- The user is non-technical: explain choices simply and say what needs their action (logins, clicks on Vercel/GitHub).
- Docs: `ARCHITECTURE.md` (structure and data layer), `AGENTS.md` (rules: screen ids in `src/data/screens.ts`, TTS conventions), `roadmap.md` (task status), `CODEX.md` (older agent notes).
