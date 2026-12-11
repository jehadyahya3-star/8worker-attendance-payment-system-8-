import type {
  AttendanceRecord, Dataset, Filters, Payment, PeriodRange, WeekStart, Worker, WorkerStats,
} from '../types';

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const moneyFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
const numFormat = new Intl.NumberFormat('en-US');

export function money(value: number): string {
  return moneyFormat.format(Number.isFinite(value) ? value : 0);
}

export function num(value: number): string {
  return numFormat.format(Number.isFinite(value) ? value : 0);
}

export function parseDate(value: string): Date {
  if (!DATE_RE.test(value)) return new Date(NaN);
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function toISO(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function today(): string {
  return toISO(new Date());
}

export function addDays(value: string, days: number): string {
  const date = parseDate(value);
  if (Number.isNaN(date.getTime())) return value;
  date.setDate(date.getDate() + days);
  return toISO(date);
}

export function validDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = parseDate(value);
  return !Number.isNaN(d.getTime()) && toISO(d) === value;
}

export function startOfWeek(value: string, weekStart: WeekStart): string {
  const date = parseDate(validDate(value) ? value : today());
  const diff = (date.getDay() - weekStart + 7) % 7;
  date.setDate(date.getDate() - diff);
  return toISO(date);
}

export function listDates(start: string, end: string): string[] {
  if (!validDate(start) || !validDate(end)) return [];
  const out: string[] = [];
  let cursor = start;
  for (let guard = 0; cursor <= end && guard < 400; guard += 1) {
    out.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return out;
}

export function formatDate(value: string, style: 'full' | 'short' | 'weekday' = 'short'): string {
  if (!validDate(value)) return '—';
  const options: Intl.DateTimeFormatOptions = style === 'full'
    ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
    : style === 'weekday'
      ? { weekday: 'long', day: 'numeric', month: 'short' }
      : { day: 'numeric', month: 'short', year: 'numeric' };
  return new Intl.DateTimeFormat('ar-YE-u-nu-latn', options).format(parseDate(value));
}

export function weekday(value: string): string {
  if (!validDate(value)) return '—';
  return new Intl.DateTimeFormat('ar-YE-u-nu-latn', { weekday: 'short' }).format(parseDate(value));
}

export function shortDate(value: string): string {
  return validDate(value) ? `${value.slice(8, 10)}-${value.slice(5, 7)}` : '—';
}

export function daysBetween(start: string, end: string): number {
  if (!validDate(start) || !validDate(end)) return 0;
  return Math.round((parseDate(end).getTime() - parseDate(start).getTime()) / 86400000) + 1;
}

export function getDataAnchor(dataset: Dataset): string {
  const dates = [...dataset.attendance.map((a) => a.date), ...dataset.payments.map((p) => p.date)].filter(validDate).sort();
  return dates.length ? dates[dates.length - 1] : today();
}

export function getPeriodRange(filters: Filters, anchor: string): PeriodRange {
  if (filters.mode === 'all') return { start: '', end: '', label: 'كل الفترات' };
  if (filters.mode === 'day') return { start: filters.day, end: filters.day, label: formatDate(filters.day, 'full') };
  if (filters.mode === 'custom') {
    const start = filters.customFrom <= filters.customTo ? filters.customFrom : filters.customTo;
    const end = filters.customFrom <= filters.customTo ? filters.customTo : filters.customFrom;
    return { start, end, label: `${formatDate(start)} — ${formatDate(end)}` };
  }
  const base = startOfWeek(anchor, filters.weekStart);
  const start = addDays(base, filters.weekOffset * 7);
  const end = addDays(start, 6);
  return { start, end, label: `${formatDate(start)} — ${formatDate(end)}` };
}

export function inRange(date: string, range: PeriodRange): boolean {
  if (!range.start || !range.end) return true;
  return date >= range.start && date <= range.end;
}

export function buildStats(workers: Worker[], attendance: AttendanceRecord[], payments: Payment[]): WorkerStats[] {
  return workers.map((worker) => {
    const ownAttendance = attendance.filter((a) => a.workerId === worker.id);
    const ownPayments = payments.filter((p) => p.workerId === worker.id);
    const earned = ownAttendance.reduce((sum, a) => sum + (a.amount || 0) + (a.overtimeAmount || 0), 0);
    const paid = ownPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
    return {
      worker,
      earned,
      paid,
      balance: earned - paid,
      fullDays: ownAttendance.filter((a) => a.status === 'كامل').length,
      partialDays: ownAttendance.filter((a) => a.status === 'جزئي').length,
      absentDays: ownAttendance.filter((a) => a.status === 'غائب').length,
      entries: ownAttendance.length,
      payments: ownPayments,
    };
  });
}

export function nextId(records: Array<{ id: number }>): number {
  return records.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
}

export function normalize(value: string): string {
  return value.trim().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ');
}

export interface DuplicateGroup {
  key: string;
  workerId: number;
  date: string;
  records: AttendanceRecord[];
}

export function findDuplicates(attendance: AttendanceRecord[]): DuplicateGroup[] {
  const map = new Map<string, AttendanceRecord[]>();
  attendance.forEach((record) => {
    const key = `${record.workerId}|${record.date}`;
    map.set(key, [...(map.get(key) || []), record]);
  });
  return [...map.entries()]
    .filter(([, records]) => records.length > 1)
    .map(([key, records]) => ({ key, workerId: records[0].workerId, date: records[0].date, records: records.sort((a, b) => a.id - b.id) }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function emptyDataset(): Dataset {
  return {
    exported_at: '',
    workers: [],
    attendance: [],
    payments: [],
    settings: {
      sources: ['نقدي', 'عهدة المشرف', 'محفظة إلكترونية', 'تحويل بنكي'],
      locations: ['مكتب', 'ورشة', 'موقع المشروع'],
      workItems: ['يومية عادية', 'تحميل وتنزيل', 'حراسة', 'صيانة'],
    },
  };
}

export function validateDataset(value: unknown): { ok: true; data: Dataset } | { ok: false; error: string } {
  if (!value || typeof value !== 'object') return { ok: false, error: 'الملف لا يحتوي على بيانات صالحة.' };
  const candidate = value as Partial<Dataset>;
  if (!Array.isArray(candidate.workers) || !Array.isArray(candidate.attendance) || !Array.isArray(candidate.payments)) {
    return { ok: false, error: 'يجب أن يحتوي الملف على workers وattendance وpayments.' };
  }
  const isId = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
  if (candidate.workers.some((w) => !w || !isId(w.id) || typeof w.name !== 'string' || !w.name.trim() || typeof w.rate !== 'number' || w.rate < 0)) {
    return { ok: false, error: 'توجد بيانات عامل غير مكتملة.' };
  }
  if (candidate.attendance.some((a) => !a || !isId(a.id) || !isId(a.workerId) || !validDate(a.date) || typeof a.amount !== 'number' || a.amount < 0 || !['كامل', 'جزئي', 'غائب'].includes(a.status))) {
    return { ok: false, error: 'توجد سجلات حضور غير صالحة.' };
  }
  if (candidate.payments.some((p) => !p || !isId(p.id) || !isId(p.workerId) || !validDate(p.date) || typeof p.amount !== 'number' || p.amount <= 0)) {
    return { ok: false, error: 'توجد دفعات غير صالحة.' };
  }
  if (new Set(candidate.workers.map((w) => w.id)).size !== candidate.workers.length) return { ok: false, error: 'معرّفات العمال مكررة.' };
  return {
    ok: true,
    data: {
      exported_at: typeof candidate.exported_at === 'string' ? candidate.exported_at : '',
      workers: candidate.workers,
      attendance: candidate.attendance,
      payments: candidate.payments,
      settings: {
        sources: [...new Set([...(emptyDataset().settings.sources), ...(candidate.settings?.sources || [])])],
        locations: [...new Set([...(emptyDataset().settings.locations), ...(candidate.settings?.locations || [])])],
        workItems: [...new Set([...(emptyDataset().settings.workItems), ...(candidate.settings?.workItems || [])])],
      },
    },
  };
}

export function downloadFile(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function csvCell(value: string | number): string {
  const text = String(value ?? '');
  const safe = typeof value === 'string' && /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function csv(rows: Array<Array<string | number>>): string {
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\n')}`;
}
