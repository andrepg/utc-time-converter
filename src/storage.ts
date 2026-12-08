import type { LastSelection } from './types';

const LAST_SELECTION_KEY = 'lastSelection';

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
