# UTC Converter

A small Chrome extension (Manifest V3) that turns one selected UTC timestamp into the local time of every timezone you care about.

Select text shaped like `2026-12-08 16:30:00` on any page, right-click, choose **Convert UTC Date Time**, and the toolbar popup opens with that instant rendered for your configured zones. Every row (and the header) can be copied to the clipboard in your preferred format.

## Features

- **Right-click conversion** — the context-menu item only appears when text is selected.
- **Strict UTC input** — only an exact `YYYY-MM-DD HH:MM:SS` selection is accepted and it is always interpreted as UTC, never as local time. Impossible dates such as `2026-02-30` are rejected.
- **Per-timezone rows** — flag, city/country, IANA id, converted date and time, and a copy button per row.
- **UTC header** — the selected instant in your active copy format, plus the same instant rendered in your browser locale.
- **Configurable zones** — pick any subset of ~70 curated IANA timezones, searchable in Settings.
- **Three clipboard formats** — ISO 8601, browser locale, or `DD/MM/YYYY hh:mm`. Copies never include seconds.
- **Live updates** — the popup reacts to storage changes, so converting again while it is open just re-renders.
- **No tracking, no network calls** — everything stays in `chrome.storage.local`.

## Install (unpacked)

The extension is not published to the Chrome Web Store yet, so build it from source:

```bash
git clone https://github.com/andrepg/utc-time-converter.git
cd utc-time-converter
npm install
npm run build
```

Then:

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select the generated `dist/` folder.
3. Keep the folder around; every rebuild requires **Reload** on the extension card.

Requires Chrome 127+ because the popup is opened automatically with `chrome.action.openPopup()`.

## Usage

1. Select a timestamp such as `2026-12-08 16:30:00` on any page.
2. Right-click → **Convert UTC Date Time**.
3. The popup opens showing:
   - the selected UTC instant in your copy format and in your browser locale;
   - one row per configured timezone.
4. Click a row's copy icon (or the timestamp itself) to copy that value.

Example using the default zones — `2026-12-08 16:30:00` UTC becomes:

| Zone                          | Local time               |
| ----------------------------- | ------------------------ |
| Argentina (`Buenos Aires`)    | 08 Dec, 13:30            |
| New York                      | 08 Dec, 11:30            |
| London                        | 08 Dec, 16:30            |
| Tokyo                         | 09 Dec, 01:30 (next day) |

Open Settings with the gear icon in the popup header.

## Settings

- **Timezones** — a searchable combobox (matches city or IANA id, accent-insensitive) adds zones; each row can be removed. At least one zone is required to save. Defaults are Argentina, New York, London, and Tokyo.
- **Copy format** — pick one of:

| Format        | Example               |
| ------------- | --------------------- |
| ISO 8601      | `2026-12-08T13:30`    |
| Locale        | `Dec 8, 2026, 1:30 PM` |
| DD/MM/YYYY    | `08/12/2026 13:30`    |

Both settings persist to `chrome.storage.local` and are validated on read — unknown or duplicate zones are dropped, and an unknown format falls back to ISO 8601.

## Development

```bash
npm install
npm run run        # vite build --watch into dist/
npm run build      # typecheck + production build into dist/
npm run typecheck  # types only
npm run package    # build + zip dist/ into utc-time-converter.zip
```

There is no HMR dev server for extensions: keep `npm run run` going and press **Reload** on the extension card after each rebuild.

### Tech stack

- TypeScript with no UI framework, router, or state library — plain DOM.
- Vite with Tailwind CSS and DaisyUI, compiled locally (an MV3 CSP blocks the Tailwind CDN).
- Chrome APIs: `contextMenus`, `storage`, `action`, `runtime`.

### Project structure

```
public/manifest.json          copied verbatim into dist/
src/background.ts             context menu + saving the validated selection
src/popup/                    Action popup (HTML, TS, Tailwind entry)
src/settings/                 Settings page (searchable zone picker + formats)
src/core/date.ts              exact UTC parsing/formatting
src/core/timezone.ts          timezone catalog, defaults, sanitizing, conversion
src/core/format.ts            clipboard formatting
src/storage.ts                typed wrappers around chrome.storage.local
src/types.ts                  shared types
vite.config.ts                multi-page build (popup, settings, background)
```

### Adding a timezone

Append an entry to `SUPPORTED_TIMEZONES` in `src/core/timezone.ts` with a unique IANA id, a short `label`, and a flag emoji. The popup is 440px wide so the longest id fits; check the length of the new id before adding one that is longer than `America/Argentina/Buenos_Aires`.

## Permissions

| Permission     | Why                                                        |
| -------------- | ---------------------------------------------------------- |
| `contextMenus` | Adds the **Convert UTC Date Time** item to the right-click menu. |
| `storage`      | Persists the last selection and the user's settings locally. |

The extension has no host permissions, no content scripts, and makes no network requests.

## Notes and limitations

- Only the selected instant is shown — the popup never displays the current wall-clock time.
- Copied values intentionally omit seconds.
- UTC is the source of truth, so it is not listed as a target zone in Settings.
- No icons yet and no automated test suite; verify changes by loading `dist/` unpacked.
