import { DEFAULT_COPY_FORMAT, isCopyFormat } from './core/format';
import { sanitizeTimezones } from './core/timezone';
import type { LastSelection, Settings } from './types';

const LAST_SELECTION_KEY = 'lastSelection';
const SETTINGS_KEY = 'settings';

export async function saveLastSelection(utcDate: string, timestamp: number): Promise<void> {
  const selection: LastSelection = { utcDate, timestamp };
  await chrome.storage.local.set({ [LAST_SELECTION_KEY]: selection });
}

export async function loadLastSelection(): Promise<LastSelection | null> {
  const stored = await chrome.storage.local.get(LAST_SELECTION_KEY);
  const selection = stored[LAST_SELECTION_KEY] as LastSelection | undefined;
  return selection ?? null;
}

/** Subscribes to last-selection changes while the popup is open. */
export function onLastSelectionChanged(
  callback: (selection: LastSelection | null) => void,
): void {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;

    const change = changes[LAST_SELECTION_KEY];
    if (!change) return;

    callback((change.newValue as LastSelection | undefined) ?? null);
  });
}

function sanitizeSettings(value: unknown): Settings {
  const stored = (typeof value === 'object' && value !== null ? value : {}) as Partial<Settings>;

  return {
    timezones: sanitizeTimezones(stored.timezones),
    copyFormat: isCopyFormat(stored.copyFormat) ? stored.copyFormat : DEFAULT_COPY_FORMAT,
  };
}

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get(SETTINGS_KEY);
  return sanitizeSettings(stored[SETTINGS_KEY]);
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ [SETTINGS_KEY]: sanitizeSettings(settings) });
}

/** Subscribes to settings changes while the popup is open. */
export function onSettingsChanged(callback: (settings: Settings) => void): void {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;

    const change = changes[SETTINGS_KEY];
    if (!change) return;

    callback(sanitizeSettings(change.newValue));
  });
}
