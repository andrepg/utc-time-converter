import './styles.css';
import { parseUtcDate } from '../core/date';
import { DEFAULT_TIMEZONES, convertToTimezone } from '../core/timezone';
import { loadLastSelection, onLastSelectionChanged } from '../storage';
import type { ConversionResult, LastSelection } from '../types';

const utcValue = document.querySelector<HTMLElement>('#utc-value');
const results = document.querySelector<HTMLUListElement>('#results');
const emptyState = document.querySelector<HTMLElement>('#empty-state');

if (!utcValue || !results || !emptyState) {
  throw new Error('Popup layout is missing required elements.');
}

const utcValueEl = utcValue;
const resultsEl = results;
const emptyStateEl = emptyState;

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
  const label = document.createElement('p');
  label.className = 'font-semibold';
  label.textContent = result.label;
  const date = document.createElement('p');
  date.className = 'text-xs text-base-content/60';
  date.textContent = result.date;
  info.append(label, date);

  const time = document.createElement('span');
  time.className = 'font-mono text-lg tabular-nums';
  time.textContent = result.time;

  body.append(info, time);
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
  if (!selection) {
    renderEmpty();
    return;
  }

  const date = parseUtcDate(selection.utcDate) ?? new Date(selection.timestamp);
  renderResults(
    selection.utcDate,
    DEFAULT_TIMEZONES.map((timezone) => convertToTimezone(date, timezone)),
  );
}

let liveUpdateReceived = false;

// The background opens this popup right after starting the storage write, so a
// change may land while the initial read is still in flight.
onLastSelectionChanged((selection) => {
  liveUpdateReceived = true;
  render(selection);
});

async function init(): Promise<void> {
  const selection = await loadLastSelection();
  if (!liveUpdateReceived) render(selection);
}

void init();
