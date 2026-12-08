import './styles.css';
import { DEFAULT_COPY_FORMAT, formatCopyDate, isCopyFormat } from '../core/format';
import { DEFAULT_TIMEZONES, SUPPORTED_TIMEZONES } from '../core/timezone';
import { loadSettings, saveSettings } from '../storage';
import type { CopyFormat, Timezone } from '../types';

/** Sample instant used to preview each copy format. */
const COPY_EXAMPLE = new Date(Date.UTC(2026, 11, 8, 16, 30, 0));

function element<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`Settings layout is missing ${selector}.`);
  return found;
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

const combobox = element<HTMLElement>('#timezone-combobox');
const searchInput = element<HTMLInputElement>('#timezone-search');
const resultsList = element<HTMLUListElement>('#timezone-results');
const selectedList = element<HTMLUListElement>('#selected-list');
const selectedEmpty = element<HTMLElement>('#selected-empty');
const formatInputs = Array.from(
  document.querySelectorAll<HTMLInputElement>('input[name="copy-format"]'),
);
const saveButton = element<HTMLButtonElement>('#save');
const resetButton = element<HTMLButtonElement>('#reset');
const status = element<HTMLElement>('#status');

let selected: Timezone[] = [];
let copyFormat: CopyFormat = DEFAULT_COPY_FORMAT;
let filtered: Timezone[] = [];
let highlightedIndex = 0;
let resultsOpen = false;

function createRemoveButton(timezone: Timezone): HTMLButtonElement {
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'btn btn-ghost btn-xs btn-square';
  remove.title = `Remove ${timezone.label}`;
  remove.setAttribute('aria-label', `Remove ${timezone.label}`);
  remove.textContent = '✕';
  remove.addEventListener('click', () => {
    selected = selected.filter((entry) => entry.id !== timezone.id);
    status.textContent = '';
    render();
  });
  return remove;
}

function createSelectedRow(timezone: Timezone): HTMLLIElement {
  const item = document.createElement('li');
  item.className =
    'flex items-center justify-between gap-3 rounded-box border border-base-300 bg-base-100 px-3 py-2';

  const info = document.createElement('div');
  const heading = document.createElement('div');
  heading.className = 'flex items-center gap-2';

  const flag = document.createElement('span');
  flag.className = 'text-lg leading-none';
  flag.textContent = timezone.flag;
  flag.setAttribute('aria-hidden', 'true');

  const label = document.createElement('p');
  label.className = 'font-medium';
  label.textContent = timezone.label;

  const zone = document.createElement('p');
  zone.className = 'text-xs text-base-content/60';
  zone.textContent = timezone.timezone;

  heading.append(flag, label);
  info.append(heading, zone);

  item.append(info, createRemoveButton(timezone));
  return item;
}

function createResultOption(timezone: Timezone, index: number): HTMLLIElement {
  const item = document.createElement('li');
  item.setAttribute('role', 'option');
  item.id = `timezone-option-${index}`;
  item.dataset.index = String(index);
  item.setAttribute('aria-selected', String(index === highlightedIndex));

  const button = document.createElement('button');
  button.type = 'button';
  // Options are virtual: focus stays in the search input so Tab cannot wander
  // through every result. Arrow keys move the highlight, Enter adds.
  button.tabIndex = -1;
  button.className = 'flex w-full items-center gap-2 text-left';
  if (index === highlightedIndex) button.classList.add('bg-base-200');

  const flag = document.createElement('span');
  flag.className = 'text-lg leading-none';
  flag.textContent = timezone.flag;
  flag.setAttribute('aria-hidden', 'true');

  const text = document.createElement('span');
  text.className = 'flex min-w-0 flex-col';

  const label = document.createElement('span');
  label.className = 'font-medium';
  label.textContent = timezone.label;

  const zone = document.createElement('span');
  zone.className = 'truncate text-xs text-base-content/60';
  zone.textContent = timezone.timezone;

  text.append(label, zone);
  button.append(flag, text);
  button.addEventListener('click', () => addTimezone(timezone));
  item.append(button);
  return item;
}

function addTimezone(timezone: Timezone): void {
  if (selected.some((entry) => entry.id === timezone.id)) return;

  selected = [...selected, timezone];
  status.textContent = '';
  searchInput.value = '';
  highlightedIndex = 0;
  resultsOpen = false;
  render();
  searchInput.focus();
}

function closeResults(): void {
  resultsOpen = false;
  resultsList.hidden = true;
  searchInput.setAttribute('aria-expanded', 'false');
  searchInput.removeAttribute('aria-activedescendant');
}

function openResults(): void {
  if (searchInput.disabled) return;
  resultsOpen = true;
  renderResults();
}

function renderResults(): void {
  const selectedIds = new Set(selected.map((timezone) => timezone.id));
  const available = SUPPORTED_TIMEZONES.filter((timezone) => !selectedIds.has(timezone.id));
  const query = normalize(searchInput.value.trim());

  filtered = query
    ? available.filter((timezone) =>
        normalize(`${timezone.label} ${timezone.timezone}`).includes(query),
      )
    : available;

  searchInput.disabled = available.length === 0;
  searchInput.placeholder =
    available.length === 0 ? 'All supported timezones are selected' : 'Search timezones…';

  if (searchInput.disabled) {
    closeResults();
    resultsList.replaceChildren();
    return;
  }

  if (!resultsOpen) {
    resultsList.hidden = true;
    searchInput.setAttribute('aria-expanded', 'false');
    return;
  }

  highlightedIndex = Math.min(highlightedIndex, Math.max(filtered.length - 1, 0));

  if (filtered.length === 0) {
    const empty = document.createElement('li');
    empty.setAttribute('role', 'option');
    empty.setAttribute('aria-disabled', 'true');
    empty.setAttribute('aria-selected', 'false');
    empty.className = 'px-2 py-1.5 text-sm text-base-content/60';
    empty.textContent = 'No matching timezones.';
    resultsList.replaceChildren(empty);
  } else {
    resultsList.replaceChildren(
      ...filtered.map((timezone, index) => createResultOption(timezone, index)),
    );
  }

  resultsList.hidden = false;
  searchInput.setAttribute('aria-expanded', 'true');

  const active = resultsList.querySelector<HTMLElement>(`[data-index="${highlightedIndex}"]`);
  if (active) {
    searchInput.setAttribute('aria-activedescendant', active.id);
    active.scrollIntoView({ block: 'nearest' });
  } else {
    searchInput.removeAttribute('aria-activedescendant');
  }
}

function renderSelected(): void {
  selectedList.replaceChildren(...selected.map(createSelectedRow));
  selectedList.hidden = selected.length === 0;
  selectedEmpty.hidden = selected.length > 0;
  saveButton.disabled = selected.length === 0;
}

function renderFormat(): void {
  for (const input of formatInputs) {
    input.checked = input.value === copyFormat;

    if (!isCopyFormat(input.value)) continue;

    const example = input.closest('label')?.querySelector<HTMLElement>('[data-example]');
    if (example) {
      example.textContent = formatCopyDate(COPY_EXAMPLE, 'UTC', input.value);
    }
  }
}

function render(): void {
  renderSelected();
  renderFormat();
  renderResults();
}

for (const input of formatInputs) {
  input.addEventListener('change', () => {
    if (!input.checked || !isCopyFormat(input.value)) return;

    copyFormat = input.value;
    status.textContent = '';
  });
}

searchInput.addEventListener('input', () => {
  highlightedIndex = 0;
  openResults();
});

searchInput.addEventListener('focus', () => {
  openResults();
});

// Results close after each add, so a plain click must be able to reopen them.
searchInput.addEventListener('click', () => {
  openResults();
});

searchInput.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    if (!resultsOpen) {
      openResults();
      return;
    }
    if (filtered.length === 0) return;
    highlightedIndex = (highlightedIndex + 1) % filtered.length;
    renderResults();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    if (!resultsOpen) {
      openResults();
      return;
    }
    if (filtered.length === 0) return;
    highlightedIndex = (highlightedIndex - 1 + filtered.length) % filtered.length;
    renderResults();
  } else if (event.key === 'Enter') {
    if (!resultsOpen) {
      event.preventDefault();
      openResults();
      return;
    }
    const timezone = filtered[highlightedIndex];
    if (timezone) {
      event.preventDefault();
      addTimezone(timezone);
    }
  }
});

// Escape closes the list even when focus somehow sits inside the results.
combobox.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !resultsOpen) return;

  event.preventDefault();
  closeResults();
  searchInput.focus();
});

// Keep focus in the input so clicking an option does not blur the combobox.
resultsList.addEventListener('mousedown', (event) => {
  if ((event.target as Element | null)?.closest('button')) event.preventDefault();
});

combobox.addEventListener('focusout', (event) => {
  if (!combobox.contains(event.relatedTarget as Node | null)) closeResults();
});

saveButton.addEventListener('click', async () => {
  if (selected.length === 0) return;

  saveButton.disabled = true;
  status.textContent = 'Saving…';

  try {
    await saveSettings({ timezones: selected, copyFormat });
    status.textContent = 'Saved.';
  } catch {
    status.textContent = 'Could not save settings.';
  } finally {
    saveButton.disabled = selected.length === 0;
  }
});

resetButton.addEventListener('click', () => {
  selected = DEFAULT_TIMEZONES.map((timezone) => ({ ...timezone }));
  copyFormat = DEFAULT_COPY_FORMAT;
  status.textContent = 'Defaults restored. Click Save to apply.';
  searchInput.value = '';
  highlightedIndex = 0;
  closeResults();
  render();
});

async function init(): Promise<void> {
  try {
    const settings = await loadSettings();
    selected = settings.timezones;
    copyFormat = settings.copyFormat;
  } catch {
    // Do not silently replace the saved list with defaults; load nothing and
    // keep Save disabled so a failed read cannot overwrite existing settings.
    selected = [];
    copyFormat = DEFAULT_COPY_FORMAT;
    status.textContent = 'Could not load settings. Reload the page to try again.';
  }

  render();
}

void init();
