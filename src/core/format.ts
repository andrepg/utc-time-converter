import type { CopyFormat } from '../types';

export const DEFAULT_COPY_FORMAT: CopyFormat = 'iso';

/** Short names for the clipboard formats, used in the popup and Settings. */
export const COPY_FORMAT_LABELS: Record<CopyFormat, string> = {
  iso: 'ISO 8601',
  localed: 'Locale',
  dmy: 'DD/MM/YYYY',
};

const COPY_FORMATS: CopyFormat[] = ['iso', 'localed', 'dmy'];

export function isCopyFormat(value: unknown): value is CopyFormat {
  return typeof value === 'string' && COPY_FORMATS.includes(value as CopyFormat);
}

interface DateTimeParts {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
}

function getDateTimeParts(utcDate: Date, timeZone: string): DateTimeParts {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(utcDate);

  const values = new Map(parts.map((part) => [part.type, part.value]));

  return {
    year: values.get('year') ?? '',
    month: values.get('month') ?? '',
    day: values.get('day') ?? '',
    hour: values.get('hour') ?? '',
    minute: values.get('minute') ?? '',
  };
}

/**
 * Formats a UTC instant as the wall-clock date/time of `timeZone`, without seconds.
 * - `iso`: `2026-12-08T13:30` (no offset on purpose, it is local wall time)
 * - `localed`: browser-locale date/time, e.g. `Dec 8, 2026, 1:30 PM`
 * - `dmy`: `08/12/2026 13:30`
 */
export function formatCopyDate(utcDate: Date, timeZone: string, format: CopyFormat): string {
  if (format === 'localed') {
    return new Intl.DateTimeFormat(undefined, {
      timeZone,
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(utcDate);
  }

  const { year, month, day, hour, minute } = getDateTimeParts(utcDate, timeZone);

  if (format === 'iso') return `${year}-${month}-${day}T${hour}:${minute}`;
  return `${day}/${month}/${year} ${hour}:${minute}`;
}
