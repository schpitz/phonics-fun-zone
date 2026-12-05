# ABC Fun (phonics-fun-zone)

Kids' English-learning React app, originally built in Lovable and now developed with Claude Code.
Vite + React + TypeScript + Tailwind + shadcn/ui, no backend (data lives in `localStorage`).

## Read first
- `ARCHITECTURE.md` for structure and data layer
- `AGENTS.md` for project rules (screen ids, TTS conventions)
- `roadmap.md` for task status

## Commands
- `npm run dev` to start the dev server
- `npm run build` for a production build
- `npm test` for the Vitest suite, `npm run lint` for ESLint
- Use npm (`package-lock.json`); `bun.lockb` is a Lovable leftover.

## Workflow
- Work on `claude-dev`, never directly on `main`. Merge via pull request.
- Tag `lovable-final-2026-12-05` is the pre-Claude rollback point. Don't move or delete it.
- Run build, lint and tests before committing.
- Lovable syncs with `main`; avoid editing in Lovable while Claude work is unmerged.
