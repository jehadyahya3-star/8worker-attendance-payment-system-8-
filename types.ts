export type AttendanceStatus = 'كامل' | 'جزئي' | 'غائب';

export interface Worker {
  id: number;
  name: string;
  rate: number;
}

export interface AttendanceRecord {
  id: number;
  workerId: number;
  date: string;
  status: AttendanceStatus;
  amount: number;
  workLocation?: string;
  workItem?: string;
  paymentSource?: string;
  overtimeDetails?: string;
  overtimeAmount?: number;
}

export interface Payment {
  id: number;
  workerId: number;
  date: string;
  amount: number;
  source?: string;
  note?: string;
  kind?: 'سلفة' | 'دفعة';
}

export interface DatasetSettings {
  sources: string[];
  locations: string[];
  workItems: string[];
}

export interface Dataset {
  exported_at: string;
  workers: Worker[];
  attendance: AttendanceRecord[];
  payments: Payment[];
  settings: DatasetSettings;
}

export type PeriodMode = 'week' | 'day' | 'custom' | 'all';
export type WeekStart = 0 | 1 | 5 | 6;
export type LedgerTab = 'attendance' | 'payments' | 'workers';

export interface Filters {
  mode: PeriodMode;
  weekOffset: number;
  weekStart: WeekStart;
  day: string;
  customFrom: string;
  customTo: string;
  workerId: number | 'all';
  query: string;
}

export interface WorkerStats {
  worker: Worker;
  earned: number;
  paid: number;
  balance: number;
  fullDays: number;
  partialDays: number;
  absentDays: number;
  entries: number;
  payments: Payment[];
}

export interface PeriodRange {
  start: string;
  end: string;
  label: string;
}

export interface DayAdvanceInput {
  amount: number;
  source: string;
  note: string;
}

export interface DayEntryPayload {
  workerId: number;
  date: string;
  status: AttendanceStatus | 'none';
  amount: number;
  workLocation: string;
  workItem: string;
  paymentSource: string;
  overtimeDetails: string;
  overtimeAmount: number;
  advances: DayAdvanceInput[];
}
