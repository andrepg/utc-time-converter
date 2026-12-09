# AGENTS.md

## Status
Scaffolded and building. The MVP structure, the Vite/Tailwind/DaisyUI build, a working `background → chrome.storage.local → popup` slice, and a functional Settings page exist. Settings lets the user pick popup timezones from `SUPPORTED_TIMEZONES` and the clipboard format, and persists both. The popup header shows the selected UTC value in the active copy format plus the same instant in browser-locale form, then one row per timezone with its own copy button. Still missing: extension icons and any test suite.

## What this is
A Chrome Manifest V3 extension ("UTC Converter"). The user selects text shaped like `2026-12-08 16:30:00` on any page, right-clicks → "Convert UTC Date Time", and the Action popup shows that UTC instant in the configured copy format plus a locale-rendered reference, then one row per configured IANA timezone. Each row has a copy button that writes its date/time in the chosen clipboard format. Only the selected instant is shown — the popup never displays the current wall-clock time.

## Scope guardrails (do NOT add)
- Four pieces: Background service worker, Action popup, Settings page, `chrome.storage.local`.
- No content scripts or injected page UI.
- Settings only selects from `SUPPORTED_TIMEZONES`; no free-form timezone input or editable labels.
- Defaults come from `DEFAULT_TIMEZONES` (Argentina, New York, London, Tokyo); the customized list must stay a subset of `SUPPORTED_TIMEZONES`.
- UTC is the source, not a conversion target, so it is intentionally absent from `SUPPORTED_TIMEZONES`; do not add it back as a selectable zone.
- Clipboard formats are the fixed set in `src/core/format.ts` (`iso`, `localed`, `dmy`); no free-form format strings. Copied values never include seconds.
- No UI framework, router, or state library — plain TypeScript + DOM.
- If scope feels missing, add it to the spec, don't silently build it.

## Data flow
1. `background.ts` registers a `contextMenus` item, shown only when `info.selectionText` is non-empty.
2. Validate the selection matches **exactly** `YYYY-MM-DD HH:MM:SS`; interpret it as **UTC**. Reject anything else.
3. Persist `{ utcDate, timestamp }` (LastSelection) to `chrome.storage.local`.
4. Open the Action popup automatically with `chrome.action.openPopup()` (Chrome 127+). The save is started first but **not awaited**.
5. Popup reads the last selection and saved settings (timezones + copy format) on open and renders conversions with `Intl.DateTimeFormat` using IANA ids. It listens to `chrome.storage.onChanged` for both keys in case a write lands after the initial read, and keeps working with `DEFAULT_TIMEZONES` if settings cannot be read.
6. If there is no previous selection, show an informative empty state.
7. The popup header has two lines about the selected instant only — never the current clock: the UTC date in the active copy format (top) and the same UTC instant in browser-locale form (bottom) — plus the gear that opens Settings. Each timezone row has four columns — the flag emoji, then city/country over the IANA id (sized to its own content, ellipsized if the row is ever too tight), then the converted date + time, then the copy button. The timestamp is a button too and copies on click, delegating to the copy button's handler. Rows tint on hover (`hover:bg-primary/10` + `hover:border-primary/40`). Copying uses `formatCopyDate()` (no seconds) and briefly swaps the icon to a check mark.
8. The gear button in that header opens `settings/index.html` in a new tab.
9. Settings reads the saved list and format. A searchable combobox adds entries from `SUPPORTED_TIMEZONES` (filter by city or IANA name), rows remove them, radios pick the clipboard format, and `saveSettings()` persists both. Saving requires at least one timezone. If the initial read fails the page shows an error and keeps Save disabled instead of overwriting stored settings with defaults.

## Layout
- `src/background.ts` — registers the context menu and saves valid selections.
- `src/popup/{index.html,index.ts,styles.css}` — the Action popup.
- `src/settings/{index.html,index.ts,styles.css}` — Settings page for choosing popup timezones and the copy format.
- `src/core/{date.ts,timezone.ts,format.ts}` — exact UTC parsing/formatting, the timezone catalog, defaults, sanitizing, IANA conversion, and clipboard formatting.
- `src/storage.ts`, `src/types.ts`.
- `public/manifest.json` — copied verbatim into `dist/`.
- `vite.config.ts`, `tsconfig.json`, `package.json`.

Static extension assets (manifest, icons) belong in repo-root `public/`, never in `src/`.

## Gotchas (verified platform behavior)
- **Tailwind + DaisyUI are compiled locally** via `@tailwindcss/vite` (see `src/popup/styles.css`). Do not switch to the Tailwind Play CDN — MV3 extension pages block remote scripts via CSP.
- **Vite root is `src/`** and `publicDir` points at repo-root `public/`. Add pages under `src/popup/`, static files under `public/`.
- **The worker is a module entry.** `vite.config.ts` pins it to `dist/background.js`, which imports hashed chunks from `assets/`; keep `"type": "module"` in the manifest. `base: './'` makes popup assets relative (`../assets/...`) — that is intentional.
- **New extension pages must be added to `build.rollupOptions.input`** in `vite.config.ts`; Vite will not emit an HTML file into `dist/` otherwise.
- **Two storage keys:** `lastSelection` and `settings` (`{ timezones, copyFormat }`). `loadSettings()` runs the stored list through `sanitizeTimezones()` (drops unknown/duplicate zones, falls back to `DEFAULT_TIMEZONES` for an empty/invalid list) and coerces an unknown `copyFormat` to `DEFAULT_COPY_FORMAT` (`iso`).
- **Copy formats live in `src/core/format.ts`** (`iso`, `localed`, `dmy`). `dmy`/`iso` are built from `Intl.DateTimeFormat.formatToParts` with `hourCycle: 'h23'` so midnight is `00`, not `24`; `localed` delegates to the browser locale. None include seconds.
- **Copying uses `navigator.clipboard.writeText()`** inside a click handler, with a `document.execCommand('copy')` textarea fallback. No `clipboardWrite` permission is declared, so keep copies on a real user gesture.
- **Every `SUPPORTED_TIMEZONES` entry needs a `flag` emoji**; the popup and Settings render it. Some Windows setups show country flags as letter pairs, so keep `label` as the primary identifier.
- **Popup rows never wrap.** The row is flag | city/country + IANA id | date + time | copy, and the middle column is `flex-initial` so it fits its content; the body is `w-[440px]`, sized so the longest id (`America/Argentina/Buenos_Aires`, 30 chars) fits. Truncation with a tooltip is only a safety net, so check the longest id before adding new zones.
- **DaisyUI ships no JS components.** The timezone picker is a hand-written combobox in `src/settings/index.ts` (DaisyUI `input` + `menu`); its search is accent-insensitive and matches `label` + `timezone`.
- **Combobox focus stays in the search input.** Option buttons are `tabIndex = -1`, `mousedown` on an option is prevented, and Escape is handled on the combobox wrapper — otherwise Tab would walk through every option. The list closes after each add and reopens on typing, ArrowDown, Enter, or clicking the input.
- **`chrome.tabs.create` needs no `tabs` permission.** The Settings page is opened at `chrome.runtime.getURL('settings/index.html')`.
- **`chrome.action.openPopup()` needs a user gesture and Chrome 127+.** Call it synchronously inside `contextMenus.onClicked`, before any `await` — awaiting the storage write first drops the gesture and the call rejects (`... is not available without a user gesture`).
- **MV3 service workers are ephemeral.** Never hold the last selection in a module variable; always go through `chrome.storage.local`.
- **`npm run run` cannot be loaded as an extension.** Build to `dist/`, then load unpacked at `chrome://extensions` (Developer mode).
- Manifest essentials: permissions `contextMenus` + `storage`; `action.default_popup` → `popup/index.html`; `background.service_worker` → `background.js` with `"type": "module"`.
- Input is UTC by definition — never reinterpret the selection in the browser's local timezone.

## Commands
- `npm run run` — `vite build --watch` (rebuilds on change; there is no HMR dev server for extensions).
- `npm run build` — typecheck (`tsc --noEmit`) then `vite build` into `dist/`.
- `npm run package` — `build`, then zip `dist/` into repo-root `utc-time-converter.zip` for upload (requires the `zip` CLI; the archive is gitignored).
- `npm run typecheck` — types only.
- Reload the unpacked `dist/` in `chrome://extensions` after each rebuild. Use npm; `package-lock.json` is the source of truth.

## Verification (no test suite yet)
Build, load unpacked, select a known timestamp, and check the conversions. Example from the design: `2026-12-08 16:30:00` UTC → Argentina 13:30, New York 11:30, London 16:30, Tokyo next day 01:30.
