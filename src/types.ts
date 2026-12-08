export interface Timezone {
  id: string;
  label: string;
  timezone: string;
  /** Country/region flag emoji used to help identify the zone. */
  flag: string;
}

/** Format used when a converted date/time is copied to the clipboard. */
export type CopyFormat = 'iso' | 'localed' | 'dmy';

export interface Settings {
  timezones: Timezone[];
  /** Clipboard format for copied dates. Copied values never include seconds. */
  copyFormat: CopyFormat;
}

export interface LastSelection {
  utcDate: string;
  timestamp: number;
}

export interface ConversionResult extends Timezone {
  date: string;
  time: string;
}
