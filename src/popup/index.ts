import './styles.css';
import { parseUtcDate } from '../core/date';
import { DEFAULT_COPY_FORMAT, formatCopyDate } from '../core/format';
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
const results = document.querySelector<HTMLUListElement>('#results');
const emptyState = document.querySelector<HTMLElement>('#empty-state');
const openSettings = document.querySelector<HTMLButtonElement>('#open-settings');
const copyUtc = document.querySelector<HTMLButtonElement>('#copy-utc');
const copyStatus = document.querySelector<HTMLElement>('#copy-status');

if (!utcValue || !results || !emptyState || !openSettings || !copyUtc || !copyStatus) {
  throw new Error('Popup layout is missing required elements.');
}

const utcValueEl = utcValue;
const resultsEl = results;
const emptyStateEl = emptyState;
const copyUtcEl = copyUtc;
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

function renderEmpty(): void {
  utcValueEl.textContent = 'No UTC timestamp selected yet';
  resultsEl.replaceChildren();
  resultsEl.hidden = true;
  emptyStateEl.hidden = false;
}

function createResultRow(result: ConversionResult): HTMLLIElement {
  const item = document.createElement('li');
  item.className = 'card border border-base-300 bg-base-100';

  const body = document.createElement('div');
  body.className = 'flex items-center justify-between gap-3 p-3';

  const info = document.createElement('div');
  info.className = 'min-w-0';

  const heading = document.createElement('div');
  heading.className = 'flex items-center gap-2';

  const flag = document.createElement('span');
  flag.className = 'text-lg leading-none';
  flag.textContent = result.flag;
  flag.setAttribute('aria-hidden', 'true');

  const label = document.createElement('p');
  label.className = 'truncate font-semibold';
  label.textContent = result.label;
  label.title = result.timezone;

  const date = document.createElement('p');
  date.className = 'text-xs text-base-content/60';
  date.textContent = result.date;

  heading.append(flag, label);
  info.append(heading, date);

  const actions = document.createElement('div');
  actions.className = 'flex items-center gap-1';

  const time = document.createElement('span');
  time.className = 'font-mono text-lg tabular-nums';
  time.textContent = result.time;

  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'btn btn-ghost btn-xs btn-square';
  setupCopyButton(copy, `Copy ${result.label} date and time`, () =>
    selectedDate ? formatCopyDate(selectedDate, result.timezone, copyFormat) : '',
  );

  actions.append(time, copy);
  body.append(info, actions);
  item.append(body);
  return item;
}

function renderResults(utcDate: string, converted: ConversionResult[]): void {
  utcValueEl.textContent = utcDate;
  emptyStateEl.hidden = true;
  resultsEl.hidden = false;
  resultsEl.replaceChildren(...converted.map(createResultRow));
}

function render(selection: LastSelection | null): void {
  latestSelection = selection;

  if (!selection) {
    selectedDate = null;
    copyUtcEl.disabled = true;
    renderEmpty();
    return;
  }

  const date = parseUtcDate(selection.utcDate) ?? new Date(selection.timestamp);
  selectedDate = date;
  copyUtcEl.disabled = false;

  renderResults(
    selection.utcDate,
    timezones.map((timezone) => convertToTimezone(date, timezone)),
  );
}

function applySettings(settings: Settings): void {
  timezones = settings.timezones;
  copyFormat = settings.copyFormat;
}

setupCopyButton(copyUtcEl, 'Copy selected UTC date and time', () =>
  selectedDate ? formatCopyDate(selectedDate, 'UTC', copyFormat) : '',
);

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
