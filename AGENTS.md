# Yacd-meta

Pure frontend SPA dashboard for Clash / mihomo (Clash.Meta). Communicates directly with the backend `external-controller` HTTP/WebSocket API (`https://wiki.metacubex.one/api/`).

## Tech Stack

- Framework and language: React 19, TypeScript 7 (Go rewrite; incompatible with ESLint / `typescript-eslint`), Vite 8, React Router 7 (`HashRouter`).
- Styling and UI: Sass Modules + PostCSS, Radix UI, Lightweight Charts 5, react-window, dnd-kit, i18next.
- State management: TanStack Query 5 + Jotai 3 (only path for new code). Legacy custom Immer Context store (`src/store/StateProvider.tsx`) remains for `app`, `modals`, and `configs` only.
- Package manager and toolchain: Bun (enforced via `packageManager`), oxlint, oxfmt.

## Build and Check Commands

```sh
bun install       # Install dependencies
bun start         # Start dev server at http://127.0.0.1:3000 (alias: bun dev)
bun run build     # Production build; output goes to ./public
bun serve         # Preview production build
bun typecheck     # Type check (tsc --noEmit)
bun lint          # Lint (oxlint src; bun lint:fix to autofix)
bun format        # Format and sort imports (oxfmt src; bun format:check to verify)
```

- Always run `bun run build` instead of `bun build` (Bun's built-in bundler), and `bun format` instead of `bun fmt`.
- This repository has no test suite, no `*.test.*` files, and no test runner. Do not add a `test` script or run `bun test`.

## Architecture and Dependency Rules

- Enforce strict one-way layered dependencies: `app -> pages -> components -> modules -> store -> api`.
- `src/components/*` must not import from `src/api/*` at runtime (`import type` only). Place API calls and mutations in `src/modules/<feature>/hooks.ts`.
- `src/modules/*` must not import from `src/components/*`.
- Keep only feature subdirectories under `src/components/`; do not place loose `.tsx` files at its root.
- Use the `~/*` path alias (mapped to `src/*`) for cross-directory imports, and `./` within the same directory.
- Add all new server or client state via TanStack Query and Jotai. Do not add new slices to the legacy store.
- Switching or editing the active backend config clears in-flight requests and WebSockets via `window.location.reload()`. Preserve this behavior when modifying backend management logic.

## Idioms and Conventions

```ts
// Good: build requests via request-helper, call through module hooks, surface errors with readErrorMessage + toast
import { getURLAndInit, readErrorMessage } from '~/misc/request-helper';
import { toast } from '~/store/toast';

const { url, init } = getURLAndInit(apiConfig);
const res = await fetch(url + '/proxies', init);
if (!res.ok) toast('error', await readErrorMessage(res));

// Bad: importing ~/api/* in a component, hand-building Authorization headers, or displaying res.statusText directly
```

- Roll back Query cache and trigger `toast` when an optimistic update fails (see `useSwitchProxy`).
- Route all visible UI copy through `react-i18next` and `src/i18n/`; never hardcode text in components.

## Boundaries and Tooling Quirks

- **No ESLint**: TypeScript 7 removed the legacy JS compiler API, so `typescript-eslint` crashes on startup. `.oxlintrc.json` disables the `correctness` category and enables individual rules by name; add new rules individually rather than re-enabling categories (which pulls in React Compiler rules that misfire on this repo). Use the `oxlint-` prefix for inline suppressions.
- **Import sorting belongs to oxfmt**: oxlint does not check import order. `.oxfmtrc.json` configures custom `sortImports` groups; run `bun format` to fix ordering, and do not switch to predefined groups (they reorder `.module.scss` and side-effect imports).
- **Build output goes to `public/`**: `vite.config.mts` sets `build.outDir` to `public` for static hosting and gh-pages. Do not change it to `dist/`. The PWA plugin writes gitignored `public/sw.js` during builds; pass `bunx vite build --outDir <temp-dir>` for isolated build verification.
- **URL query deep links**: On startup, `src/store/app.ts` parses `hostname`, `port`, `secret`, `theme`, and `title` from URL query parameters. Keep this compatible when changing initialization or backend config code.
- **Install script allowlist**: `package.json` restricts postinstall scripts via `trustedDependencies`. Keep non-allowlisted scripts such as `@parcel/watcher` blocked.
- **Security**: Never write backend secrets, `.env` files, or credentials into repository files or git history.
