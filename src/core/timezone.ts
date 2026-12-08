import type { ConversionResult, Timezone } from '../types';

export const DEFAULT_TIMEZONES: Timezone[] = [
  {
    id: 'argentina',
    label: 'Argentina',
    timezone: 'America/Argentina/Buenos_Aires',
  },
  {
    id: 'new-york',
    label: 'New York',
    timezone: 'America/New_York',
  },
  {
    id: 'london',
    label: 'London',
    timezone: 'Europe/London',
  },
  {
    id: 'tokyo',
    label: 'Tokyo',
    timezone: 'Asia/Tokyo',
  },
];

export function convertToTimezone(utcDate: Date, timezone: Timezone): ConversionResult {
  const date = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone.timezone,
    day: '2-digit',
    month: 'short',
  }).format(utcDate);

  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone.timezone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(utcDate);

  return { ...timezone, date, time };
}
