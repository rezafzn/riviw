# Riviw

Riviw is an AI-native academic research studio and manuscript editor unifying workspace file management, citation staging, dual-mode authoring (Document & Typst), inline AI citation auditing, and bibliography verification.

## Prerequisites

- Node.js 22+
- npm 10+

## Getting Started

1. Install dependencies (this also configures `.githooks` via the `prepare` script):

```bash
npm install
```

2. Start the development server:

```bash
npm run dev
```

3. Open the local URL printed by Vite in your browser.

## Available Scripts & Gates

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local Vite development server |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run strict TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint (includes directory and cross-feature import bans) |
| `npm test` | Run unit and integration tests with Vitest |

## Architecture

- `src/platform/`: Shared foundation (`tokens/`, `ui/`, `store/`, `shell/`). Cannot import from `src/features/`.
- `src/features/`: Isolated feature folders (`workspace-files/`, `open-manuscript/`, `folders/`, `saved-citations/`, `citation-groups/`, `document-editor/`, `citation-table/`). Features cannot import from one another.
- `AGENTS.md`: Single source of truth for working rules, multi-agent branching, and the CI rules map (`lite` level).
