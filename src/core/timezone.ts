import type { ConversionResult, Timezone } from '../types';

function createTimezone(timezone: string, label: string, flag: string): Timezone {
  return { id: timezone, label, timezone, flag };
}

/**
 * Curated set of IANA timezones the user can pick from in Settings.
 * Keep labels short; they are shown on the popup cards.
 */
export const SUPPORTED_TIMEZONES: Timezone[] = [
  createTimezone('America/Argentina/Buenos_Aires', 'Argentina', '🇦🇷'),
  createTimezone('America/New_York', 'New York', '🇺🇸'),
  createTimezone('America/Chicago', 'Chicago', '🇺🇸'),
  createTimezone('America/Denver', 'Denver', '🇺🇸'),
  createTimezone('America/Los_Angeles', 'Los Angeles', '🇺🇸'),
  createTimezone('America/Anchorage', 'Anchorage', '🇺🇸'),
  createTimezone('Pacific/Honolulu', 'Honolulu', '🇺🇸'),
  createTimezone('America/Toronto', 'Toronto', '🇨🇦'),
  createTimezone('America/Vancouver', 'Vancouver', '🇨🇦'),
  createTimezone('America/Mexico_City', 'Mexico City', '🇲🇽'),
  createTimezone('America/Bogota', 'Bogotá', '🇨🇴'),
  createTimezone('America/Lima', 'Lima', '🇵🇪'),
  createTimezone('America/Santiago', 'Santiago', '🇨🇱'),
  createTimezone('America/Sao_Paulo', 'São Paulo', '🇧🇷'),
  createTimezone('America/Montevideo', 'Montevideo', '🇺🇾'),
  createTimezone('America/Caracas', 'Caracas', '🇻🇪'),
  createTimezone('America/Panama', 'Panama', '🇵🇦'),
  createTimezone('America/Havana', 'Havana', '🇨🇺'),

  createTimezone('Europe/London', 'London', '🇬🇧'),
  createTimezone('Europe/Dublin', 'Dublin', '🇮🇪'),
  createTimezone('Europe/Lisbon', 'Lisbon', '🇵🇹'),
  createTimezone('Europe/Madrid', 'Madrid', '🇪🇸'),
  createTimezone('Europe/Paris', 'Paris', '🇫🇷'),
  createTimezone('Europe/Berlin', 'Berlin', '🇩🇪'),
  createTimezone('Europe/Rome', 'Rome', '🇮🇹'),
  createTimezone('Europe/Amsterdam', 'Amsterdam', '🇳🇱'),
  createTimezone('Europe/Brussels', 'Brussels', '🇧🇪'),
  createTimezone('Europe/Vienna', 'Vienna', '🇦🇹'),
  createTimezone('Europe/Zurich', 'Zurich', '🇨🇭'),
  createTimezone('Europe/Stockholm', 'Stockholm', '🇸🇪'),
  createTimezone('Europe/Oslo', 'Oslo', '🇳🇴'),
  createTimezone('Europe/Copenhagen', 'Copenhagen', '🇩🇰'),
  createTimezone('Europe/Helsinki', 'Helsinki', '🇫🇮'),
  createTimezone('Europe/Warsaw', 'Warsaw', '🇵🇱'),
  createTimezone('Europe/Prague', 'Prague', '🇨🇿'),
  createTimezone('Europe/Budapest', 'Budapest', '🇭🇺'),
  createTimezone('Europe/Athens', 'Athens', '🇬🇷'),
  createTimezone('Europe/Istanbul', 'Istanbul', '🇹🇷'),
  createTimezone('Europe/Moscow', 'Moscow', '🇷🇺'),
  createTimezone('Europe/Kyiv', 'Kyiv', '🇺🇦'),
  createTimezone('Atlantic/Reykjavik', 'Reykjavik', '🇮🇸'),

  createTimezone('Africa/Cairo', 'Cairo', '🇪🇬'),
  createTimezone('Africa/Johannesburg', 'Johannesburg', '🇿🇦'),
  createTimezone('Africa/Lagos', 'Lagos', '🇳🇬'),
  createTimezone('Africa/Nairobi', 'Nairobi', '🇰🇪'),

  createTimezone('Asia/Dubai', 'Dubai', '🇦🇪'),
  createTimezone('Asia/Riyadh', 'Riyadh', '🇸🇦'),
  createTimezone('Asia/Tehran', 'Tehran', '🇮🇷'),
  createTimezone('Asia/Karachi', 'Karachi', '🇵🇰'),
  createTimezone('Asia/Kolkata', 'Mumbai', '🇮🇳'),
  createTimezone('Asia/Dhaka', 'Dhaka', '🇧🇩'),
  createTimezone('Asia/Bangkok', 'Bangkok', '🇹🇭'),
  createTimezone('Asia/Jakarta', 'Jakarta', '🇮🇩'),
  createTimezone('Asia/Singapore', 'Singapore', '🇸🇬'),
  createTimezone('Asia/Kuala_Lumpur', 'Kuala Lumpur', '🇲🇾'),
  createTimezone('Asia/Manila', 'Manila', '🇵🇭'),
  createTimezone('Asia/Hong_Kong', 'Hong Kong', '🇭🇰'),
  createTimezone('Asia/Shanghai', 'Shanghai', '🇨🇳'),
  createTimezone('Asia/Taipei', 'Taipei', '🇹🇼'),
  createTimezone('Asia/Seoul', 'Seoul', '🇰🇷'),
  createTimezone('Asia/Tokyo', 'Tokyo', '🇯🇵'),

  createTimezone('Australia/Perth', 'Perth', '🇦🇺'),
  createTimezone('Australia/Brisbane', 'Brisbane', '🇦🇺'),
  createTimezone('Australia/Adelaide', 'Adelaide', '🇦🇺'),
  createTimezone('Australia/Sydney', 'Sydney', '🇦🇺'),
  createTimezone('Australia/Melbourne', 'Melbourne', '🇦🇺'),
  createTimezone('Pacific/Auckland', 'Auckland', '🇳🇿'),
];

const DEFAULT_TIMEZONE_IDS = [
  'America/Argentina/Buenos_Aires',
  'America/New_York',
  'Europe/London',
  'Asia/Tokyo',
];

export const DEFAULT_TIMEZONES: Timezone[] = DEFAULT_TIMEZONE_IDS.map((id) => {
  const timezone = SUPPORTED_TIMEZONES.find((entry) => entry.id === id);
  if (!timezone) throw new Error(`Missing default timezone: ${id}`);
  return timezone;
});

/**
 * Restores a persisted timezone list into the curated catalog.
 * Drops unknown, duplicated, or malformed entries and falls back to defaults.
 */
export function sanitizeTimezones(value: unknown): Timezone[] {
  if (!Array.isArray(value)) return DEFAULT_TIMEZONES.map((timezone) => ({ ...timezone }));

  const seen = new Set<string>();
  const result: Timezone[] = [];

  for (const item of value) {
    if (typeof item !== 'object' || item === null) continue;

    const timezoneId = (item as { timezone?: unknown }).timezone;
    if (typeof timezoneId !== 'string') continue;

    const match = SUPPORTED_TIMEZONES.find((timezone) => timezone.timezone === timezoneId);
    if (!match || seen.has(match.id)) continue;

    seen.add(match.id);
    result.push({ ...match });
  }

  return result.length > 0 ? result : DEFAULT_TIMEZONES.map((timezone) => ({ ...timezone }));
}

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
