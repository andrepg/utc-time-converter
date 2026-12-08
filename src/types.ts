export interface Timezone {
  id: string;
  label: string;
  timezone: string;
}

export interface Settings {
  timezones: Timezone[];
}

export interface LastSelection {
  utcDate: string;
  timestamp: number;
}

export interface ConversionResult extends Timezone {
  date: string;
  time: string;
}
