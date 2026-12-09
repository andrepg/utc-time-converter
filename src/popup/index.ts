import './styles.css';
import { parseUtcDate } from '../core/date';
import { COPY_FORMAT_LABELS, DEFAULT_COPY_FORMAT, formatCopyDate } from '../core/format';
import { DEFAULT_TIMEZONES, convertToTimezone } from '../core/timezone';
import {
  loadLastSelection,
  loadSettings,
  onLastSelectionChanged,
  onSettingsChanged,
} from '../storage';
import type { ConversionResult, CopyFormat, LastSelection, Settings, Timezone } from '../types';

const COPY_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="size-4" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M8 7.5V5.25A2.25 2.25 0 0 1 10.25 3h7.5A2.25 2.25 0 0 1 20 5.25v7.5A2.25 2.25 0 0 1 17.75 15H15.5M4 9.75A2.25 2.25 0 0 1 6.25 7.5h7.5A2.25 2.25 0 0 1 16 9.75v7.5A2.25 2.25 0 0 1 13.75 19.5h-7.5A2.25 2.25 0 0 1 4 17.25v-7.5Z" /></svg>';
const CHECK_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.8" stroke="currentColor" class="size-4 text-success" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>';

const utcValue = document.querySelector<HTMLElement>('#utc-value');
const utcLocale = document.querySelector<HTMLElement>('#utc-locale');
const results = document.querySelector<HTMLUListElement>('#results');
const emptyState = document.querySelector<HTMLElement>('#empty-state');
const openSettings = document.querySelector<HTMLButtonElement>('#open-settings');
const copyStatus = document.querySelector<HTMLElement>('#copy-status');

if (!utcValue || !utcLocale || !results || !emptyState || !openSettings || !copyStatus) {
  throw new Error('Popup layout is missing required elements.');
}

const utcValueEl = utcValue;
const utcLocaleEl = utcLocale;
const resultsEl = results;
const emptyStateEl = emptyState;
const copyStatusEl = copyStatus;

let timezones: Timezone[] = DEFAULT_TIMEZONES.map((timezone) => ({ ...timezone }));
let copyFormat: CopyFormat = DEFAULT_COPY_FORMAT;
let latestSelection: LastSelection | null = null;
let selectedDate: Date | null = null;
let settingsLoaded = false;
let liveUpdateReceived = false;
let settingsLiveUpdateReceived = false;

openSettings.addEventListener('click', () => {
  void chrome.tabs.create({ url: chrome.runtime.getURL('settings/index.html') });
});

function announce(message: string): void {
  copyStatusEl.textContent = message;
}

/**
 * Both header lines describe the selected instant (never the current clock):
 * the UTC date exactly as a copy button would write it, and the same UTC date
 * in the browser's locale for a human-readable reference.
 */
function renderHeader(): void {
  if (!selectedDate) {
    utcValueEl.textContent = 'No timestamp selected';
    utcValueEl.title = 'Select a timestamp to convert';
    utcLocaleEl.textContent = 'No timestamp selected';
    utcLocaleEl.title = '';
    return;
  }

  utcValueEl.textContent = formatCopyDate(selectedDate, 'UTC', copyFormat);
  utcValueEl.title = `Selected UTC, copied as ${COPY_FORMAT_LABELS[copyFormat]}`;
  utcLocaleEl.textContent = formatCopyDate(selectedDate, 'UTC', 'localed');
  utcLocaleEl.title = 'Selected UTC in your browser locale';
}

function copyWithFallback(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  const copied = document.execCommand('copy');
  area.remove();
  return copied;
}

async function copyText(text: string): Promise<boolean> {
  if (!text) return false;

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the execCommand fallback.
    }
  }

  try {
    return copyWithFallback(text);
  } catch {
    return false;
  }
}

function setupCopyButton(
  button: HTMLButtonElement,
  ariaLabel: string,
  getText: () => string,
): void {
  button.innerHTML = COPY_ICON;
  button.title = ariaLabel;
  button.setAttribute('aria-label', ariaLabel);

  let resetTimer: number | undefined;

  button.addEventListener('click', async () => {
    const text = getText();
    if (!text) return;

    const copied = await copyText(text);
    button.innerHTML = copied ? CHECK_ICON : COPY_ICON;
    button.title = copied ? 'Copied' : 'Could not copy';
    announce(copied ? 'Copied to clipboard' : 'Could not copy to clipboard');

    if (resetTimer !== undefined) window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      button.innerHTML = COPY_ICON;
      button.title = ariaLabel;
    }, 1500);
  });
}

function createResultRow(result: ConversionResult): HTMLLIElement {
  const item = document.createElement('li');
  item.className =
    'card border border-base-300 bg-base-100 transition-colors duration-150 hover:border-primary/40 hover:bg-primary/10';

  const body = document.createElement('div');
  body.className = 'flex items-center gap-3 p-3';

  // Column 1: flag emoji.
  const flag = document.createElement('span');
  flag.className = 'w-5 shrink-0 text-center text-lg leading-none';
  flag.textContent = result.flag;
  flag.setAttribute('aria-hidden', 'true');

  // Column 2 (middle): city/country on the first line, IANA timezone below.
  // It sizes to its own content and only gives up width when the row is tight;
  // the text is truncated with an ellipsis so rows never grow taller.
  const identity = document.createElement('div');
  identity.className = 'min-w-0 flex-initial';

  const label = document.createElement('p');
  label.className = 'truncate text-sm font-semibold';
  label.textContent = result.label;
  label.title = result.label;

  const zone = document.createElement('p');
  zone.className = 'truncate text-[11px] text-base-content/60';
  zone.textContent = result.timezone;
  zone.title = result.timezone;

  identity.append(label, zone);

  // Column 3: the converted date + time, pushed to the trailing edge. The
  // timestamp is itself a copy target, so the value looks and acts clickable.
  const when = document.createElement('button');
  when.type = 'button';
  when.className =
    'ml-auto shrink-0 cursor-pointer rounded-md px-2 py-1 font-mono text-sm tabular-nums transition-colors hover:bg-base-content/10 focus-visible:bg-base-content/10 focus-visible:outline-none';
  when.textContent = `${result.date} ${result.time}`;
  when.title = `Copy ${result.label} date and time`;
  when.setAttribute('aria-label', `Copy ${result.label} date and time`);

  // Column 4: copy the date/time in the configured format.
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'btn btn-ghost btn-xs btn-square shrink-0';
  setupCopyButton(copy, `Copy ${result.label} date and time`, () =>
    selectedDate ? formatCopyDate(selectedDate, result.timezone, copyFormat) : '',
  );

  // Reuse the button's handler so the clipboard call, the check-mark flash and
  // the live-region announcement stay identical for both affordances.
  when.addEventListener('click', () => copy.click());

  body.append(flag, identity, when, copy);
  item.append(body);
  return item;
}

function render(selection: LastSelection | null): void {
  latestSelection = selection;

  const date = selection
    ? (parseUtcDate(selection.utcDate) ?? new Date(selection.timestamp))
    : null;
  selectedDate = date;
  renderHeader();

  if (!date) {
    resultsEl.replaceChildren();
    resultsEl.hidden = true;
    emptyStateEl.hidden = false;
    return;
  }

  emptyStateEl.hidden = true;
  resultsEl.hidden = false;
  resultsEl.replaceChildren(
    ...timezones.map((timezone) => createResultRow(convertToTimezone(date, timezone))),
  );
}

function applySettings(settings: Settings): void {
  timezones = settings.timezones;
  copyFormat = settings.copyFormat;
}

// The background opens this popup right after starting the storage write, so a
// change may land while the initial read is still in flight.
onLastSelectionChanged((selection) => {
  liveUpdateReceived = true;
  latestSelection = selection;
  if (settingsLoaded) render(selection);
});

onSettingsChanged((settings) => {
  settingsLiveUpdateReceived = true;
  applySettings(settings);
  if (settingsLoaded) render(latestSelection);
});

async function init(): Promise<void> {
  const [selectionResult, settingsResult] = await Promise.allSettled([
    loadLastSelection(),
    loadSettings(),
  ]);

  if (settingsResult.status === 'fulfilled' && !settingsLiveUpdateReceived) {
    applySettings(settingsResult.value);
  }

  if (!liveUpdateReceived && selectionResult.status === 'fulfilled') {
    latestSelection = selectionResult.value;
  }

  settingsLoaded = true;
  render(latestSelection);
}

void init();
