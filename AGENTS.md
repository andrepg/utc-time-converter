# AGENTS.md

## Status
Scaffolded and building. The MVP structure, the Vite/Tailwind/DaisyUI build, and a working `background → chrome.storage.local → popup` slice exist. Still missing: copy buttons, extension icons, and any test suite.

## What this is
A Chrome Manifest V3 extension ("UTC Converter"). The user selects text shaped like `2026-12-08 16:30:00` on any page, right-clicks → "Convert UTC", and the Action popup shows that UTC instant converted into a fixed list of IANA timezones.

## Scope guardrails (do NOT add)
- Exactly three pieces: Background service worker, Action popup, `chrome.storage.local`.
- No content scripts, no injected page UI, no options page, no timezone CRUD/settings screen.
- Timezones are fixed in `DEFAULT_TIMEZONES` in `src/core/timezone.ts` (edit in code). Initial set: Argentina, New York, London, Tokyo.
- No UI framework, router, or state library — plain TypeScript + DOM.
- If scope feels missing, add it to the spec, don't silently build it.

## Data flow
1. `background.ts` registers a `contextMenus` item, shown only when `info.selectionText` is non-empty.
2. Validate the selection matches **exactly** `YYYY-MM-DD HH:MM:SS`; interpret it as **UTC**. Reject anything else.
3. Persist `{ utcDate, timestamp }` (LastSelection) to `chrome.storage.local`.
4. Open the Action popup automatically with `chrome.action.openPopup()` (Chrome 127+). The save is started first but **not awaited**.
5. Popup reads the last selection + timezones on open and renders conversions with `Intl.DateTimeFormat` using IANA ids. It also listens to `chrome.storage.onChanged` in case the save lands after the initial read.
6. If there is no previous selection, show an informative empty state.
7. Popup supports copying a single result and copying all results.

## Layout
- `src/background.ts` — registers the context menu and saves valid selections.
- `src/popup/{index.html,index.ts,styles.css}` — the Action popup.
- `src/core/{date.ts,timezone.ts}` — exact UTC parsing/formatting and IANA conversion.
- `src/storage.ts`, `src/types.ts`.
- `public/manifest.json` — copied verbatim into `dist/`.
- `vite.config.ts`, `tsconfig.json`, `package.json`.

Static extension assets (manifest, icons) belong in repo-root `public/`, never in `src/`.

## Gotchas (verified platform behavior)
- **Tailwind + DaisyUI are compiled locally** via `@tailwindcss/vite` (see `src/popup/styles.css`). Do not switch to the Tailwind Play CDN — MV3 extension pages block remote scripts via CSP.
- **Vite root is `src/`** and `publicDir` points at repo-root `public/`. Add pages under `src/popup/`, static files under `public/`.
- **The worker is a module entry.** `vite.config.ts` pins it to `dist/background.js`, which imports hashed chunks from `assets/`; keep `"type": "module"` in the manifest. `base: './'` makes popup assets relative (`../assets/...`) — that is intentional.
- **`chrome.action.openPopup()` needs a user gesture and Chrome 127+.** Call it synchronously inside `contextMenus.onClicked`, before any `await` — awaiting the storage write first drops the gesture and the call rejects (`... is not available without a user gesture`).
- **MV3 service workers are ephemeral.** Never hold the last selection in a module variable; always go through `chrome.storage.local`.
- **`npm run dev` cannot be loaded as an extension.** Build to `dist/`, then load unpacked at `chrome://extensions` (Developer mode).
- Manifest essentials: permissions `contextMenus` + `storage`; `action.default_popup` → `popup/index.html`; `background.service_worker` → `background.js` with `"type": "module"`.
- Input is UTC by definition — never reinterpret the selection in the browser's local timezone.

## Commands
- `npm run build` — typecheck (`tsc --noEmit`) then `vite build` into `dist/`.
- `npm run typecheck` — types only.
- `npm run dev` — `vite build --watch` (there is no HMR dev server for extensions).
- Reload the unpacked `dist/` in `chrome://extensions` after each rebuild. Use npm; `package-lock.json` is the source of truth.

## Verification (no test suite yet)
Build, load unpacked, select a known timestamp, and check the conversions. Example from the design: `2026-12-08 16:30:00` UTC → Argentina 13:30, New York 11:30, London 16:30, Tokyo next day 01:30.
