# AGENTS.md

CI Level: `lite` (Workflow Mode: `relaxed-main`)

## Current Workflow Mode (`relaxed-main`)
- Work directly on `main` while the codebase is small; dedicated `<agent>/<feature-folder>` branches are not required right now.
- **Only commit and push when the user explicitly approves.**
- **Keep all CI verification gates:** every change must pass `npm run typecheck && npm run lint && npm test && npm run build` before requesting commit approval.
- **Returning to the full `lite` multi-agent workflow:** When the codebase grows, restore strict `lite` enforcement by:
  1. Re-enabling the `main`/`master` block in `.githooks/pre-commit` and turning on GitHub branch protection on `main`.
  2. Re-activating the Multi-Agent & Thread Rules (1–11) below (`<agent>/<feature-folder>` branches, worktree isolation, one PR per feature).
  3. Changing the `Protected default branch` row in the Rules Map back to `Mechanical`.

## Working Rules
- **CodeGraph first:** Check `.codegraph/` at the repository root. If missing, run `codegraph init`. Before using grep, find, or file reads to understand or locate code, query CodeGraph (`codegraph_explore` MCP tool or `codegraph explore "<symbols or question>"`). If `codegraph` is not installed, ask the user to install it.
- **Empirical answers:** Every claim about code, behavior, bugs, or fixes must rest on evidence gathered in this session (command output, test result, file path with line number, or reproduction). Reproduce a bug before fixing it and show the same reproduction passing after the fix. Label any unverified claim `not verified` with the command that would verify it.

## Architecture & Module Boundaries
- `src/platform/` holds the shared deterministic foundation: `tokens/`, `ui/`, `store/`, `shell/`.
- `src/features/` holds isolated user-visible feature folders (`workspace-files/`, `open-manuscript/`, `folders/`, `saved-citations/`, `citation-groups/`, `document-editor/`, `citation-table/`).
- `src/platform/**` may never import from `src/features/**`.
- `src/features/<A>/**` may never import from `src/features/<B>/**`. Cross-feature navigation uses `src/platform/shell` routes and `src/platform/store` contracts.

## Multi-Agent & Thread Rules (Active when returning to full `lite` workflow)
1. One sub-agent or thread owns exactly one branch, and a branch has exactly one owner.
2. Never commit to a branch you do not own, and never to the default branch (`main`).
3. Create a branch only when work is assigned, never for exploration, audits, or read-only tasks.
4. Name branches `<agent>/<feature-folder>`.
5. Two agents never work in the same feature folder at the same time. Serialize overlapping work.
6. Local threads use their own git worktree. Cloud sessions use their own isolated checkout. Never share a working directory.
7. Commit often on your own branch. Rebase on `main` and run every gate before opening a PR.
8. Open a PR only when the branch holds a completed change (whole feature folder, whole user-visible behavior, one cross-folder refactor, or a gate change). Never open a PR for partial work.
9. A PR opens only when all gates pass locally (`npm run typecheck && npm run lint && npm test && npm run build`).
10. One branch yields one PR at a time. Delete the branch after merge.
11. The orchestrator assigns feature folder and branch before work starts and records ownership. If you find a problem in a folder you do not own, report it and do not fix it.

## Rules Map

| Rule | Mechanism | File | Check Command |
| --- | --- | --- | --- |
| Strict import ban (`platform` vs `features`) | Mechanical (`no-restricted-imports`) | `eslint.config.js` | `npm run lint` |
| One folder per feature (no cross-feature imports) | Mechanical (`no-restricted-imports`) | `eslint.config.js` | `npm run lint` |
| Strict type and compiler settings | Mechanical (`tsc`) | `tsconfig.json` | `npm run typecheck` |
| Unit and integration tests | Mechanical (`vitest`) | `vite.config.ts` | `npm test` |
| Production build check | Mechanical (`vite`) | `vite.config.ts` | `npm run build` |
| Protected default branch (`main`) | Disabled (`relaxed-main`; restore `.githooks/pre-commit` + GitHub branch protection for full `lite`) | `.githooks/pre-commit` | `git commit` on `main` |
| Secrets never in repository | Mechanical (`.gitignore` + hosting secrets) | `.gitignore` | `git status` |
| CodeGraph index | Tooling (`.codegraph/`) | `.codegraph/` | `codegraph explore "<query>"` |
| Portability across agents | Structural (`AGENTS.md` + thin pointers) | `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` | N/A |
| Every correction becomes a gate | Process (add lint/type/test on correction) | `AGENTS.md` | `npm run lint && npm run typecheck && npm test` |
| No comments in code | Prose only (enforced at `Full`) | `AGENTS.md` | N/A |
| No hardcoded colors/sizes/fonts outside tokens | Prose only (enforced at `Full`) | `AGENTS.md` | N/A |
| No timers/sleeps/retries hiding races | Prose only (enforced at `Full`) | `AGENTS.md` | N/A |
| No unsolicited markdown files | Prose only | `AGENTS.md` | N/A |
| Terse commit messages, no commentary | Prose only | `AGENTS.md` | N/A |
| LOC/diff/file counts never a metric | Prose only | `AGENTS.md` | N/A |
| Branch naming `<agent>/<feature-folder>` & worktree isolation | Prose only (CI check at `Full`) | `AGENTS.md` | N/A |
| PR description headings ("Gates passed", "Invariants verified") | Prose only (enforced at `Full`) | `AGENTS.md` | N/A |
