import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, CalendarCheck2, CalendarDays, Check, CheckCircle2, ChevronLeft, ChevronRight,
  CircleDollarSign, Database, Download, FileJson, FileSpreadsheet, HardDrive, LayoutDashboard,
  ListFilter, MapPin, Pencil, Plus, Printer, RotateCcw, Search, ShieldCheck, Trash2, Upload,
  UserCheck, UsersRound, WalletCards, X,
} from 'lucide-react';
import type { AttendanceRecord, Dataset, DayEntryPayload, Filters, LedgerTab, Payment, PeriodMode, Worker } from './types';
import {
  addDays, buildStats, csv, downloadFile, emptyDataset, findDuplicates, formatDate, getDataAnchor,
  getPeriodRange, inRange, money, nextId, num, today, toISO, validateDataset, validDate,
} from './lib/core';
import { QuickEntry } from './components/QuickEntry';
import { EmptyState, Modal, SectionHeader } from './components/ui';

const STORAGE_KEY = 'masar-workspace-v3';
type View = 'week' | 'payroll' | 'ledger' | 'data';

function loadDataset(): Dataset {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyDataset();
    const parsed = JSON.parse(raw);
    const result = validateDataset(parsed.dataset ?? parsed);
    return result.ok ? result.data : emptyDataset();
  } catch {
    return emptyDataset();
  }
}

function activeFilters(): Filters {
  const date = today();
  return { mode: 'week', weekOffset: 0, weekStart: 5, day: date, customFrom: addDays(date, -6), customTo: date, workerId: 'all', query: '' };
}

interface Toast { message: string; kind: 'success' | 'warning' }

export default function App() {
  const [dataset, setDataset] = useState<Dataset>(loadDataset);
  const [filters, setFilters] = useState<Filters>(activeFilters);
  const [view, setView] = useState<View>('week');
  const [ledgerTab, setLedgerTab] = useState<LedgerTab>('attendance');
  const [toast, setToast] = useState<Toast | null>(null);
  const [workerModal, setWorkerModal] = useState<{ worker?: Worker } | null>(null);
  const [paymentModal, setPaymentModal] = useState<{ workerId?: number; amount?: number } | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; text: string; label: string; action: () => void } | null>(null);
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ dataset })); } catch { /* private mode */ }
  }, [dataset]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const anchor = useMemo(() => getDataAnchor(dataset), [dataset]);
  const range = useMemo(() => getPeriodRange(filters, anchor), [filters, anchor]);
  const workers = useMemo(() => dataset.workers.filter((worker) => {
    const byId = filters.workerId === 'all' || worker.id === filters.workerId;
    const byQuery = !filters.query.trim() || worker.name.includes(filters.query.trim());
    return byId && byQuery;
  }), [dataset.workers, filters.workerId, filters.query]);
  const workerIds = useMemo(() => new Set(workers.map((worker) => worker.id)), [workers]);
  const attendance = useMemo(() => dataset.attendance.filter((record) => workerIds.has(record.workerId) && inRange(record.date, range)), [dataset.attendance, workerIds, range]);
  const payments = useMemo(() => dataset.payments.filter((payment) => workerIds.has(payment.workerId) && inRange(payment.date, range)), [dataset.payments, workerIds, range]);
  const stats = useMemo(() => buildStats(workers, attendance, payments), [workers, attendance, payments]);
  const totals = useMemo(() => stats.reduce((acc, item) => ({ earned: acc.earned + item.earned, paid: acc.paid + item.paid, balance: acc.balance + item.balance, days: acc.days + item.fullDays + item.partialDays / 2 }), { earned: 0, paid: 0, balance: 0, days: 0 }), [stats]);
  const duplicates = useMemo(() => findDuplicates(dataset.attendance), [dataset.attendance]);
  const duplicateKeys = useMemo(() => new Set(duplicates.map((group) => group.key)), [duplicates]);
  const sortedAttendance = useMemo(() => [...attendance].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id), [attendance]);
  const sortedPayments = useMemo(() => [...payments].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id), [payments]);
  const allTime = useMemo(() => buildStats(dataset.workers, dataset.attendance, dataset.payments), [dataset]);

  const notify = (message: string, kind: Toast['kind'] = 'success') => setToast({ message, kind });
  const updateFilter = (patch: Partial<Filters>) => setFilters((current) => ({ ...current, ...patch }));

  const saveWorker = (value: { name: string; rate: number }) => {
    if (workerModal?.worker) {
      const id = workerModal.worker.id;
      setDataset((current) => ({ ...current, workers: current.workers.map((worker) => worker.id === id ? { ...worker, ...value } : worker) }));
      notify('تم تحديث بيانات العامل.');
    } else {
      setDataset((current) => ({ ...current, workers: [...current.workers, { id: nextId(current.workers), ...value }] }));
      notify('تمت إضافة العامل.');
    }
    setWorkerModal(null);
  };

  const deleteWorker = (worker: Worker) => setConfirm({
    title: `حذف ${worker.name}؟`,
    text: 'سيتم حذف العامل وجميع سجلات حضوره وسلفه نهائيًا.',
    label: 'حذف العامل',
    action: () => {
      setDataset((current) => ({
        ...current,
        workers: current.workers.filter((item) => item.id !== worker.id),
        attendance: current.attendance.filter((record) => record.workerId !== worker.id),
        payments: current.payments.filter((payment) => payment.workerId !== worker.id),
      }));
      notify('تم حذف العامل وحركاته.', 'warning');
    },
  });

  const addPayment = (payment: Omit<Payment, 'id'>) => {
    setDataset((current) => ({ ...current, payments: [...current.payments, { id: nextId(current.payments), ...payment }] }));
    setPaymentModal(null);
    notify(`تم تسجيل ${payment.kind || 'دفعة'} بمبلغ ${money(payment.amount)} ر.ي.`);
  };

  const deletePayment = (id: number) => {
    setDataset((current) => ({ ...current, payments: current.payments.filter((payment) => payment.id !== id) }));
    notify('تم حذف السلفة وتحديث الرصيد.', 'warning');
  };

  const deleteAttendance = (id: number) => {
    setDataset((current) => ({ ...current, attendance: current.attendance.filter((record) => record.id !== id) }));
    notify('تم حذف سجل الحضور.', 'warning');
  };

  const saveDay = (payload: DayEntryPayload) => {
    const { workerId, date } = payload;
    const existing = dataset.attendance.filter((record) => record.workerId === workerId && record.date === date).sort((a, b) => a.id - b.id);
    const primary = existing[0];
    const details = {
      status: payload.status === 'none' ? 'غائب' : payload.status,
      amount: payload.amount,
      workLocation: payload.workLocation,
      workItem: payload.workItem,
      paymentSource: payload.paymentSource,
      overtimeDetails: payload.overtimeDetails,
      overtimeAmount: payload.overtimeAmount,
    };
    let nextAttendance: AttendanceRecord[] = dataset.attendance;
    if (payload.status === 'none') {
      nextAttendance = dataset.attendance.filter((record) => !(record.workerId === workerId && record.date === date));
    } else if (primary) {
      nextAttendance = dataset.attendance.map((record) => record.id === primary.id ? { ...record, ...details, status: details.status as AttendanceRecord['status'] } : record);
    } else {
      nextAttendance = [...dataset.attendance, { id: nextId(dataset.attendance), workerId, date, ...details, status: details.status as AttendanceRecord['status'] }];
    }
    let paymentId = nextId(dataset.payments);
    const newPayments: Payment[] = payload.advances.map((advance) => ({ id: paymentId++, workerId, date, amount: advance.amount, source: advance.source, note: advance.note, kind: 'سلفة' }));
    setDataset((current) => ({
      ...current,
      attendance: nextAttendance,
      payments: [...current.payments, ...newPayments],
      settings: {
        sources: [...new Set([...current.settings.sources, payload.paymentSource, ...payload.advances.map((advance) => advance.source)].filter(Boolean))],
        locations: [...new Set([...current.settings.locations, payload.workLocation].filter(Boolean))],
        workItems: [...new Set([...current.settings.workItems, payload.workItem].filter(Boolean))],
      },
    }));
    notify(`تم حفظ يوم ${formatDate(date)}${newPayments.length ? ` مع ${newPayments.length} سلفة` : ''}.`);
  };

  const resetAll = () => setConfirm({
    title: 'مسح جميع البيانات؟',
    text: 'سيتم حذف العمال والحضور والسلف نهائيًا والعودة إلى نظام فارغ.',
    label: 'مسح الكل',
    action: () => { setDataset(emptyDataset()); setFilters(activeFilters()); notify('تم تصفير النظام بالكامل.', 'warning'); },
  });

  const exportJSON = () => {
    downloadFile(JSON.stringify({ ...dataset, exported_at: new Date().toISOString() }, null, 2), `masar-backup-${today()}.json`, 'application/json;charset=utf-8');
    notify('تم تنزيل النسخة الاحتياطية.');
  };

  const exportCSV = () => {
    const rows: Array<Array<string | number>> = [
      ['العامل', 'الأجرة اليومية', 'أيام كاملة', 'أيام جزئية', 'الأجر المستحق', 'المدفوع', 'الرصيد', 'الفترة'],
      ...stats.map((item) => [item.worker.name, item.worker.rate, item.fullDays, item.partialDays, item.earned, item.paid, item.balance, range.label]),
    ];
    downloadFile(csv(rows), `masar-payroll-${range.start || 'all'}.csv`, 'text/csv;charset=utf-8');
    notify('تم تصدير كشف الأجور.');
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const result = validateDataset(parsed);
      if (!result.ok) notify(result.error, 'warning');
      else { setDataset(result.data); setFilters(activeFilters()); notify('تم استيراد النسخة بنجاح.'); }
    } catch {
      notify('تعذر قراءة الملف؛ تأكد أنه JSON صالح.', 'warning');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
      setImportOpen(false);
    }
  };

  const nav: Array<{ id: View; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'week', label: 'الأسبوع', icon: LayoutDashboard },
    { id: 'payroll', label: 'كشف الأجور', icon: CircleDollarSign },
    { id: 'ledger', label: 'السجل', icon: CalendarDays },
    { id: 'data', label: 'البيانات', icon: Database },
  ];

  return (
    <div dir="rtl" className="app-bg">
      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => importFile(event.target.files?.[0])} />

      <aside className="no-print fixed inset-y-0 right-0 z-40 hidden w-[232px] flex-col bg-[#0d2b24] px-4 py-6 text-white xl:flex">
        <div className="flex items-center gap-3 px-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#d9aa4a] text-[#13382e]"><CalendarCheck2 size={22} /></span>
          <div><strong className="block text-xl">مَسار</strong><small className="text-[10px] text-white/45">الحضور والأجور اليومية</small></div>
        </div>
        <div className="mt-8 px-2 text-[9px] font-bold tracking-[0.16em] text-white/30">مساحة العمل</div>
        <nav className="mt-2 space-y-1">
          {nav.map((item) => (
            <button key={item.id} type="button" onClick={() => setView(item.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${view === item.id ? 'bg-white/10 text-white' : 'text-white/55 hover:bg-white/5 hover:text-white'}`}>
              <item.icon size={17} className={view === item.id ? 'text-[#e3b65f]' : 'text-white/40'} />{item.label}
              {view === item.id && <span className="mr-auto h-1.5 w-1.5 rounded-full bg-[#e3b65f]" />}
            </button>
          ))}
        </nav>
        <div className="mt-7 border-t border-white/10 pt-4">
          <div className="px-2 text-[9px] font-bold tracking-[0.16em] text-white/30">إضافة سريعة</div>
          <button type="button" onClick={() => setWorkerModal({})} className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs text-white/60 hover:bg-white/5 hover:text-white"><Plus size={16} /> عامل جديد</button>
          <button type="button" onClick={() => setPaymentModal({})} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs text-white/60 hover:bg-white/5 hover:text-white"><WalletCards size={16} /> دفعة / سلفة</button>
        </div>
        <div className="mt-auto rounded-xl border border-white/10 bg-white/5 p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-white/70"><HardDrive size={13} className="text-[#d9aa4a]" /> حفظ محلي تلقائي</div>
          <p className="mt-1.5 text-[10px] leading-5 text-white/40">بياناتك على هذا الجهاز فقط. نزّل نسخة احتياطية دوريًا.</p>
          <button type="button" onClick={exportJSON} className="mt-2 flex items-center gap-1 text-[10px] font-bold text-[#e3b65f]"><Download size={12} /> نسخة احتياطية</button>
        </div>
      </aside>

      <div className="content-shell min-h-screen xl:mr-[232px]">
        <header className="no-print app-topbar sticky top-0 z-30 border-b border-[#dde5d8] bg-[#f7f9f3]/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 xl:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#173e35] text-[#d9aa4a]"><CalendarCheck2 size={17} /></span>
              <strong className="text-base text-[#17352c]">مَسار</strong>
            </div>
            <div className="hidden flex-wrap gap-1 rounded-xl border border-[#dce4d8] bg-white p-1 sm:flex xl:hidden">
              {nav.map((item) => <button key={item.id} type="button" onClick={() => setView(item.id)} className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${view === item.id ? 'bg-[#173e35] text-white' : 'text-[#6b7c72]'}`}>{item.label}</button>)}
            </div>
            <div className="mr-auto flex items-center gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary !min-h-[34px] !py-1.5 text-[11px]"><Upload size={14} /><span className="hidden sm:inline">استيراد</span></button>
              <button type="button" onClick={exportJSON} className="btn-secondary !min-h-[34px] !py-1.5 text-[11px]"><Download size={14} /><span className="hidden sm:inline">نسخة احتياطية</span></button>
              <button type="button" onClick={() => setPaymentModal({})} className="btn-gold !min-h-[34px] !py-1.5 text-[11px]"><WalletCards size={14} /> سلفة</button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1320px] px-4 pb-28 pt-4 sm:px-6 sm:pb-10">
          <section className="overflow-hidden rounded-2xl bg-[#0d2b24] p-5 text-white sm:p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#e3c37e]"><span className="rounded-full border border-[#d9aa4a]/30 bg-[#d9aa4a]/10 px-2.5 py-1">نظام فارغ — أضف بياناتك</span><span className="text-white/40">{formatDate(range.start || anchor)} — {formatDate(range.end || anchor)}</span></div>
                <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">الحضور والأجور في مكان واحد</h1>
                <p className="mt-2 max-w-xl text-[11px] leading-6 text-white/55 sm:text-xs">سجل التحضير اليومي، سلف العمال ومصادر الدفع، واعرف صافي الأسبوع لكل عامل دون جداول خارجية.</p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
                <HeroStat label="المستحق" value={totals.earned} />
                <HeroStat label="السلف والمدفوع" value={totals.paid} gold />
                <HeroStat label="الصافي" value={totals.balance} />
                <HeroStat label="أيام العمل" value={totals.days} plain />
              </div>
            </div>
          </section>

          {view !== 'week' && (
            <FilterBar filters={filters} anchor={anchor} workers={dataset.workers} onChange={updateFilter} onReset={() => setFilters(activeFilters())} resultLabel={range.label} />
          )}

          {view === 'week' && (
            <section className="mt-5">
              <SectionHeader eyebrow="الإدخال السريع" title="اضغط على اليوم وسجّل التفاصيل" description="شبكة أسبوعية من الجمعة إلى الخميس. كل يوم يحتوي التحضير، اليومية، الموقع، بند العمل، مصدر الدفع، العمل الإضافي وعدة سلف." action={
                <div className="no-print flex flex-wrap gap-2">
                  <button type="button" onClick={() => setWorkerModal({})} className="btn-secondary"><UsersRound size={15} /> عامل جديد</button>
                  <button type="button" onClick={() => setPaymentModal({})} className="btn-primary"><WalletCards size={15} /> سلفة / دفعة</button>
                </div>
              } />
              <QuickEntry dataset={dataset} defaultDate={anchor} onSave={saveDay} onDeletePayment={deletePayment} onAddWorker={() => setWorkerModal({})} />
            </section>
          )}

          {view === 'payroll' && (
            <section className="mt-5">
              <SectionHeader eyebrow="كشف الأجور" title="صافي مستحق كل عامل" description="المستحق ناقص السلف والمدفوعات. الأرقام محسوبة من السجلات المطابقة للفترة المحددة." action={
                <div className="no-print flex flex-wrap gap-2">
                  <button type="button" onClick={exportCSV} className="btn-secondary"><FileSpreadsheet size={15} /> CSV</button>
                  <button type="button" onClick={() => window.print()} className="btn-secondary"><Printer size={15} /> طباعة</button>
                </div>
              } />
              <div className="card mt-4 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="data-table min-w-[820px]">
                    <thead><tr><th>العامل</th><th>الأيام</th><th>المستحق</th><th>المدفوع</th><th>الصافي</th><th>نسبة الصرف</th><th>إجراء</th></tr></thead>
                    <tbody>
                      {stats.map((item) => {
                        const percent = item.earned ? Math.min(100, Math.round((item.paid / item.earned) * 100)) : 0;
                        return (
                          <tr key={item.worker.id}>
                            <td><div className="flex items-center gap-2.5"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#eaf1e6] text-xs font-bold text-[#416351]">{item.worker.name.charAt(0)}</span><div><strong className="block text-xs text-[#26463a]">{item.worker.name}</strong><small>الأجرة {money(item.worker.rate)} ر.ي</small></div></div></td>
                            <td><strong className="text-xs">{num(item.fullDays + item.partialDays / 2)}</strong><span className="mr-1 text-[10px] text-[#8b9790]">يوم</span>{item.partialDays > 0 && <span className="mt-0.5 block text-[9px] text-[#a27b30]">{item.partialDays} جزئي</span>}</td>
                            <td className="text-xs font-bold text-[#20503f]">{money(item.earned)} <small>ر.ي</small></td>
                            <td className="text-xs font-semibold text-[#987123]">{money(item.paid)} <small>ر.ي</small></td>
                            <td><span className={`badge ${item.balance > 0 ? 'badge-green' : item.balance < 0 ? 'badge-gold' : 'badge-empty'}`}>{money(item.balance)} ر.ي</span></td>
                            <td><div className="flex items-center gap-2"><div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#e8ede4]"><div className="h-full rounded-full bg-[#d3a342]" style={{ width: `${percent}%` }} /></div><span className="text-[10px] text-[#7c8981]">{percent}%</span></div></td>
                            <td><button type="button" onClick={() => setPaymentModal({ workerId: item.worker.id, amount: Math.max(0, item.balance) || undefined })} className="btn-secondary !min-h-[30px] !py-1 text-[10px]"><WalletCards size={12} /> سلفة</button></td>
                          </tr>
                        );
                      })}
                    </tbody>
                    {stats.length > 0 && <tfoot><tr><td>الإجمالي</td><td>{num(totals.days)} يوم</td><td>{money(totals.earned)} ر.ي</td><td>{money(totals.paid)} ر.ي</td><td colSpan={3}>{money(totals.balance)} ر.ي</td></tr></tfoot>}
                  </table>
                </div>
                {!stats.length && <EmptyState title="لا يوجد عمال مطابقون" text="أضف عاملًا أو عدّل البحث والتصفية." action={<button type="button" onClick={() => setWorkerModal({})} className="btn-primary"><Plus size={15} /> إضافة عامل</button>} />}
              </div>
            </section>
          )}

          {view === 'ledger' && (
            <section className="mt-5">
              <SectionHeader eyebrow="السجل" title="كل حركة قابلة للمراجعة" description="سجلات الحضور والسلف والمدفوعات ضمن الفترة المحددة، مع التفاصيل التي أُدخلت عبر شبكة الأسبوع." action={
                <div className="no-print flex flex-wrap gap-2">
                  <button type="button" onClick={() => setWorkerModal({})} className="btn-secondary"><UsersRound size={15} /> عامل</button>
                  <button type="button" onClick={() => setPaymentModal({})} className="btn-primary"><Plus size={15} /> دفعة / سلفة</button>
                </div>
              } />
              <div className="card mt-4 overflow-hidden">
                <div className="no-print flex gap-1 border-b border-[#e1e7dd] px-3 pt-2">
                  {([['attendance', 'الحضور', CalendarCheck2], ['payments', 'المدفوعات', WalletCards], ['workers', 'العمال', UsersRound]] as const).map(([id, label, Icon]) => (
                    <button key={id} type="button" onClick={() => setLedgerTab(id)} className={`relative flex items-center gap-1.5 px-3 py-2.5 text-[11px] font-bold ${ledgerTab === id ? 'text-[#174d3d]' : 'text-[#849189]'}`}>
                      <Icon size={14} />{label}<span className="rounded bg-[#eef2e9] px-1.5 text-[9px]">{id === 'attendance' ? sortedAttendance.length : id === 'payments' ? sortedPayments.length : workers.length}</span>
                      {ledgerTab === id && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#17785f]" />}
                    </button>
                  ))}
                </div>
                <div className="overflow-x-auto">
                  {ledgerTab === 'attendance' && (
                    <table className="data-table min-w-[900px]">
                      <thead><tr><th>التاريخ</th><th>العامل</th><th>التحضير</th><th>الأجر</th><th>الموقع / البند</th><th>مصدر الدفع</th><th>إضافي</th><th /></tr></thead>
                      <tbody>{sortedAttendance.map((record) => {
                        const worker = dataset.workers.find((item) => item.id === record.workerId);
                        return (
                          <tr key={record.id}>
                            <td><strong className="block text-[11px]">{formatDate(record.date)}</strong></td>
                            <td className="text-xs font-semibold">{worker?.name || `#${record.workerId}`}</td>
                            <td><span className={`badge ${record.status === 'كامل' ? 'badge-full' : record.status === 'جزئي' ? 'badge-partial' : 'badge-absent'}`}>{record.status}</span></td>
                            <td className="text-xs font-bold">{money(record.amount)} <small>ر.ي</small></td>
                            <td><span className="text-[10px] text-[#63796c]">{record.workLocation || '—'}{record.workItem ? ` · ${record.workItem}` : ''}</span>{duplicateKeys.has(`${record.workerId}|${record.date}`) && <span className="mr-1 inline-flex items-center gap-0.5 text-[9px] text-[#9a711e]"><AlertTriangle size={10} /> تكرار</span>}</td>
                            <td className="text-[10px] text-[#77877d]">{record.paymentSource || '—'}</td>
                            <td className="text-[10px] text-[#a17625]">{record.overtimeAmount ? `${money(record.overtimeAmount)} · ${record.overtimeDetails || 'عمل إضافي'}` : '—'}</td>
                            <td><button type="button" onClick={() => deleteAttendance(record.id)} className="icon-btn danger" aria-label="حذف"><Trash2 size={14} /></button></td>
                          </tr>
                        );
                      })}</tbody>
                    </table>
                  )}
                  {ledgerTab === 'payments' && (
                    <table className="data-table min-w-[780px]">
                      <thead><tr><th>التاريخ</th><th>العامل</th><th>النوع</th><th>المبلغ</th><th>مصدر الدفع</th><th>ملاحظة</th><th /></tr></thead>
                      <tbody>{sortedPayments.map((payment) => {
                        const worker = dataset.workers.find((item) => item.id === payment.workerId);
                        return (
                          <tr key={payment.id}>
                            <td className="text-[11px]">{formatDate(payment.date)}</td>
                            <td className="text-xs font-semibold">{worker?.name || `#${payment.workerId}`}</td>
                            <td><span className="badge badge-gold">{payment.kind || 'دفعة'}</span></td>
                            <td className="text-xs font-bold text-[#987123]">{money(payment.amount)} <small>ر.ي</small></td>
                            <td className="text-[10px]">{payment.source || '—'}</td>
                            <td className="text-[10px] text-[#7b8a81]">{payment.note || '—'}</td>
                            <td><button type="button" onClick={() => deletePayment(payment.id)} className="icon-btn danger" aria-label="حذف"><Trash2 size={14} /></button></td>
                          </tr>
                        );
                      })}</tbody>
                    </table>
                  )}
                  {ledgerTab === 'workers' && (
                    <table className="data-table min-w-[820px]">
                      <thead><tr><th>العامل</th><th>الأجرة اليومية</th><th>سجلات الحضور</th><th>إجمالي السلف</th><th>الرصيد الكلي</th><th /></tr></thead>
                      <tbody>{workers.map((worker) => {
                        const item = allTime.find((stat) => stat.worker.id === worker.id);
                        return (
                          <tr key={worker.id}>
                            <td className="text-xs font-semibold">{worker.name}</td>
                            <td className="text-xs font-bold">{money(worker.rate)} <small>ر.ي</small></td>
                            <td className="text-[11px]">{item?.entries || 0} سجل <span className="block text-[9px] text-[#8b9790]">{money(item?.earned || 0)} ر.ي</span></td>
                            <td className="text-[11px] text-[#987123]">{item?.payments.length || 0} دفعة <span className="block text-[9px] text-[#8b9790]">{money(item?.paid || 0)} ر.ي</span></td>
                            <td><span className={`badge ${(item?.balance || 0) < 0 ? 'badge-gold' : 'badge-green'}`}>{money(item?.balance || 0)} ر.ي</span></td>
                            <td><div className="flex gap-1"><button type="button" onClick={() => setWorkerModal({ worker })} className="icon-btn" aria-label="تعديل"><Pencil size={14} /></button><button type="button" onClick={() => deleteWorker(worker)} className="icon-btn danger" aria-label="حذف"><Trash2 size={14} /></button></div></td>
                          </tr>
                        );
                      })}</tbody>
                    </table>
                  )}
                </div>
                {((ledgerTab === 'attendance' && !sortedAttendance.length) || (ledgerTab === 'payments' && !sortedPayments.length) || (ledgerTab === 'workers' && !workers.length)) && (
                  <EmptyState title="لا توجد سجلات في هذه الفترة" text="غيّر الفترة من شريط التصفية أو ابدأ بإضافة عامل وتدوين يومه." />
                )}
              </div>
            </section>
          )}

          {view === 'data' && (
            <section className="mt-5">
              <SectionHeader eyebrow="البيانات" title="النسخ والسلامة والإعدادات" description="نزّل نسخة احتياطية، استورد ملفًا سابقًا، أو راجع السجلات المكررة. كل البيانات مخزنة محليًا على جهازك." />
              <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
                <div className="space-y-4">
                  <div className="card p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2"><span className={`flex h-9 w-9 items-center justify-center rounded-lg ${duplicates.length ? 'bg-[#fff3dc] text-[#a57924]' : 'bg-[#e9f4ed] text-[#17785f]'}`}>{duplicates.length ? <AlertTriangle size={18} /> : <ShieldCheck size={18} />}</span><div><h3 className="text-xs font-bold">تكرارات الحضور</h3><p className="text-[10px] text-[#7e8b83]">{duplicates.length ? `${duplicates.length} مجموعات تحتاج مراجعة.` : 'لا يوجد تكرار في نفس اليوم.'}</p></div></div>
                      {duplicates.length > 4 && <button type="button" onClick={() => setShowDuplicates((value) => !value)} className="btn-secondary !py-1.5 text-[10px]">{showDuplicates ? 'أقل' : 'الكل'}</button>}
                    </div>
                    {duplicates.length > 0 && <div className="mt-3 divide-y divide-[#edf0e9] rounded-xl border border-[#e6ebe2]">{duplicates.slice(0, showDuplicates ? undefined : 4).map((group) => {
                      const worker = dataset.workers.find((item) => item.id === group.workerId);
                      return <div key={group.key} className="flex items-center gap-2 px-3 py-2 text-[10px]"><span className="font-semibold">{worker?.name || group.workerId}</span><span className="text-[#8b9790]">{formatDate(group.date)}</span><span className="text-[#a17625]">{group.records.length} سجلات</span><span className="mr-auto text-[#a3ada6]">#{group.records.map((record) => record.id).join(', #')}</span></div>;
                    })}</div>}
                  </div>
                  <div className="card p-4 sm:p-5">
                    <h3 className="text-xs font-bold">الإعدادات المقترحة</h3>
                    <p className="mt-1 text-[10px] leading-5 text-[#7e8b83]">تظهر هذه القيم كاقتراحات سريعة داخل نموذج الإدخال، وتُحدّث تلقائيًا عند كتابة قيم جديدة.</p>
                    <div className="mt-3 space-y-2.5">
                      <SettingRow label="مصادر الدفع" items={dataset.settings.sources} />
                      <SettingRow label="مواقع العمل" items={dataset.settings.locations} />
                      <SettingRow label="بنود العمل" items={dataset.settings.workItems} />
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="card p-4 text-center">
                    <div className="grid grid-cols-3 gap-2">
                      <MiniStat value={dataset.workers.length} label="عامل" />
                      <MiniStat value={dataset.attendance.length} label="حضور" />
                      <MiniStat value={dataset.payments.length} label="سلفة" />
                    </div>
                    <div className="mt-3 space-y-2">
                      <button type="button" onClick={exportJSON} className="btn-primary w-full"><FileJson size={15} /> تنزيل نسخة JSON</button>
                      <button type="button" onClick={() => fileRef.current?.click()} className="btn-secondary w-full"><Upload size={15} /> استيراد نسخة</button>
                      <button type="button" onClick={resetAll} className="btn-secondary w-full !text-[#9b5e43]"><RotateCcw size={15} /> مسح جميع البيانات</button>
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#d5e5d8] bg-[#eef6ee] p-4">
                    <div className="flex items-center gap-2 text-xs font-bold"><CheckCircle2 size={16} className="text-[#2e7d5f]" /> النظام فارغ وجاهز</div>
                    <p className="mt-1.5 text-[10px] leading-5 text-[#6d7c72]">لا توجد بيانات سابقة. كل ما تسجله يُحفظ على هذا الجهاز فقط ولا يُرسل إلى خادم.</p>
                  </div>
                </div>
              </div>
            </section>
          )}
        </main>

        <footer className="no-print border-t border-[#dce3d8] px-6 py-5 text-center text-[10px] text-[#849189]">مَسار · سجل الحضور والأجور اليومية · بيانات محلية على جهازك</footer>
      </div>

      <nav className="no-print fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-2xl border border-white/10 bg-[#12382e]/97 p-1.5 text-white shadow-2xl backdrop-blur xl:hidden">
        {nav.map((item) => (
          <button key={item.id} type="button" onClick={() => setView(item.id)} className={`flex min-w-[62px] flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[9px] ${view === item.id ? 'bg-white/10 text-[#e7bd6c]' : 'text-white/60'}`}><item.icon size={18} />{item.label}</button>
        ))}
      </nav>

      {workerModal && <WorkerModal worker={workerModal.worker} names={dataset.workers.map((worker) => worker.name)} onClose={() => setWorkerModal(null)} onSave={saveWorker} />}
      {paymentModal && <PaymentModal dataset={dataset} initialWorker={paymentModal.workerId} initialAmount={paymentModal.amount} onClose={() => setPaymentModal(null)} onSave={addPayment} />}
      {confirm && <Modal open onClose={() => setConfirm(null)} title={confirm.title} description={confirm.text}><div className="flex gap-2"><button type="button" onClick={() => { confirm.action(); setConfirm(null); }} className="btn-danger flex-1">{confirm.label}</button><button type="button" onClick={() => setConfirm(null)} className="btn-secondary">إلغاء</button></div></Modal>}

      {toast && (
        <div role="status" className="fixed bottom-24 left-3 right-3 z-[120] flex items-center gap-2 rounded-xl border border-white/10 bg-[#13392f] p-3 text-white shadow-2xl sm:bottom-5 sm:left-auto sm:right-5 sm:max-w-sm">
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${toast.kind === 'warning' ? 'bg-[#d59c48]/15 text-[#e6b969]' : 'bg-[#75b395]/15 text-[#8ed0ad]'}`}>{toast.kind === 'warning' ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}</span>
          <p className="flex-1 text-[11px] leading-5 text-white/85">{toast.message}</p>
          <button type="button" onClick={() => setToast(null)} className="text-white/40" aria-label="إغلاق"><X size={14} /></button>
        </div>
      )}
    </div>
  );
}

function FilterBar({ filters, anchor, workers, onChange, onReset, resultLabel }: {
  filters: Filters; anchor: string; workers: Worker[]; onChange: (patch: Partial<Filters>) => void; onReset: () => void; resultLabel: string;
}) {
  return (
    <div className="no-print card mt-4 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl border border-[#dce4d8] bg-white p-0.5">
          {([['week', 'هذا الأسبوع'], ['day', 'يوم'], ['custom', 'فترة'], ['all', 'الكل']] as Array<[PeriodMode, string]>).map(([mode, label]) => (
            <button key={mode} type="button" onClick={() => onChange(mode === 'week' ? { mode, weekOffset: 0 } : { mode })} className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold ${filters.mode === mode ? 'bg-[#173e35] text-white' : 'text-[#6b7c72]'}`}>{label}</button>
          ))}
        </div>
        {filters.mode === 'week' && (
          <div className="flex items-center rounded-lg border border-[#dce4d8] bg-white">
            <button type="button" onClick={() => onChange({ weekOffset: filters.weekOffset - 1 })} className="icon-btn !h-8 !w-7" aria-label="السابق"><ChevronRight size={15} /></button>
            <button type="button" onClick={() => onChange({ weekOffset: 0 })} className="min-w-[150px] px-1 text-[10px] font-bold text-[#365247]">{resultLabel}</button>
            <button type="button" onClick={() => onChange({ weekOffset: filters.weekOffset + 1 })} className="icon-btn !h-8 !w-7" aria-label="التالي"><ChevronLeft size={15} /></button>
          </div>
        )}
        {filters.mode === 'day' && <input type="date" value={filters.day} onChange={(event) => event.target.value && onChange({ day: event.target.value })} className="input !min-h-[32px] !w-auto !py-1 text-[10px]" />}
        {filters.mode === 'custom' && <div className="flex items-center gap-1"><input type="date" value={filters.customFrom} onChange={(event) => event.target.value && onChange({ customFrom: event.target.value })} className="input !min-h-[32px] !w-auto !py-1 text-[10px]" /><span className="text-[#98a39c]">—</span><input type="date" value={filters.customTo} onChange={(event) => event.target.value && onChange({ customTo: event.target.value })} className="input !min-h-[32px] !w-auto !py-1 text-[10px]" /></div>}
        <button type="button" onClick={onReset} className="icon-btn !h-8 !w-8 border border-[#dce4d8] bg-white" aria-label="إعادة التصفية"><RotateCcw size={13} /></button>
        <span className="hidden text-[10px] text-[#7f8d84] sm:inline">{formatDate(anchor, 'short')} آخر بيانات</span>
        <div className="mr-auto flex flex-1 items-center gap-1.5 sm:flex-none">
          <label className="relative flex-1 sm:flex-none"><Search size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#98a39c]" /><input value={filters.query} onChange={(event) => onChange({ query: event.target.value })} placeholder="بحث" className="input !min-h-[32px] !py-1 pr-8 text-[10px] sm:w-[140px]" /></label>
          <select value={filters.workerId} onChange={(event) => onChange({ workerId: event.target.value === 'all' ? 'all' : Number(event.target.value) })} className="select !min-h-[32px] !w-auto max-w-[150px] !py-1 text-[10px]"><option value="all">كل العمال</option>{workers.map((worker) => <option key={worker.id} value={worker.id}>{worker.name}</option>)}</select>
        </div>
      </div>
    </div>
  );
}

function HeroStat({ label, value, gold, plain }: { label: string; value: number; gold?: boolean; plain?: boolean }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
      <span className="block text-[9px] text-white/45">{label}</span>
      <strong className={`mt-0.5 block text-base ${gold ? 'text-[#e9c477]' : 'text-white'}`}>{money(value)}{!plain && <small className="mr-1 text-[8px] font-normal text-white/40">ر.ي</small>}</strong>
    </div>
  );
}

function SettingRow({ label, items }: { label: string; items: string[] }) {
  return <div><span className="block text-[10px] font-semibold text-[#5e7567]">{label}</span><div className="mt-1 flex flex-wrap gap-1">{items.map((item) => <span key={item} className="rounded-md border border-[#e2e8de] bg-[#f7faf4] px-2 py-0.5 text-[9px] text-[#68796f]">{item}</span>)}</div></div>;
}

function MiniStat({ value, label }: { value: number; label: string }) {
  return <div className="rounded-lg bg-[#f3f6ee] px-1 py-2.5"><strong className="block text-base text-[#274b3c]">{num(value)}</strong><span className="text-[9px] text-[#86938b]">{label}</span></div>;
}

function WorkerModal({ worker, names, onSave, onClose }: { worker?: Worker; names: string[]; onSave: (value: { name: string; rate: number }) => void; onClose: () => void }) {
  const [name, setName] = useState(worker?.name || '');
  const [rate, setRate] = useState(String(worker?.rate ?? 2500));
  const [error, setError] = useState('');
  const submit = () => {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (clean.length < 3) return setError('أدخل اسم العامل كاملًا.');
    if (names.some((item) => item === clean && item !== worker?.name)) return setError('الاسم مسجل مسبقًا.');
    if (!Number.isFinite(Number(rate)) || Number(rate) <= 0) return setError('أدخل أجرة يومية صحيحة.');
    onSave({ name: clean, rate: Number(rate) });
  };
  return (
    <Modal open onClose={onClose} title={worker ? 'تعديل بيانات العامل' : 'إضافة عامل جديد'} description="تُستخدم الأجرة اليومية كقيمة افتراضية عند تسجيل الحضور.">
      <div className="space-y-3">
        <label className="field"><span>اسم العامل</span><input className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder="الاسم الكامل" autoFocus /></label>
        <label className="field"><span>الأجرة اليومية (ر.ي)</span><input className="input" type="number" min="0" step="100" value={rate} onChange={(event) => setRate(event.target.value)} /><span className="flex flex-wrap gap-1">{[2000, 2500, 3000, 4000].map((value) => <button type="button" key={value} onClick={() => setRate(String(value))} className={`chip ${Number(rate) === value ? 'active' : ''}`}>{num(value)}</button>)}</span></label>
        {error && <p className="rounded-lg bg-[#fff0ed] px-3 py-2 text-[11px] text-[#a34334]">{error}</p>}
        <div className="flex gap-2 border-t border-[#e3e8e0] pt-3"><button type="button" onClick={submit} className="btn-primary flex-1"><Check size={15} />{worker ? 'حفظ التعديلات' : 'إضافة العامل'}</button><button type="button" onClick={onClose} className="btn-secondary">إلغاء</button></div>
      </div>
    </Modal>
  );
}

function PaymentModal({ dataset, initialWorker, initialAmount, onSave, onClose }: { dataset: Dataset; initialWorker?: number; initialAmount?: number; onSave: (payment: Omit<Payment, 'id'>) => void; onClose: () => void }) {
  const [workerId, setWorkerId] = useState(initialWorker || dataset.workers[0]?.id || 0);
  const [date, setDate] = useState(today());
  const [amount, setAmount] = useState(initialAmount ? String(initialAmount) : '');
  const [source, setSource] = useState(dataset.settings.sources[0] || '');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const worker = dataset.workers.find((item) => item.id === workerId);
  const balance = useMemo(() => {
    const earned = dataset.attendance.filter((record) => record.workerId === workerId).reduce((sum, record) => sum + record.amount + (record.overtimeAmount || 0), 0);
    const paid = dataset.payments.filter((payment) => payment.workerId === workerId).reduce((sum, payment) => sum + payment.amount, 0);
    return earned - paid;
  }, [dataset, workerId]);
  const submit = () => {
    if (!worker) return setError('أضف عاملًا أولًا.');
    if (!validDate(date)) return setError('أدخل تاريخًا صحيحًا.');
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) return setError('أدخل مبلغًا أكبر من صفر.');
    if (!source.trim()) return setError('حدد مصدر الدفع.');
    onSave({ workerId, date, amount: Number(amount), source: source.trim(), note: note.trim(), kind: 'سلفة' });
  };
  return (
    <Modal open onClose={onClose} title="تسجيل سلفة أو دفعة" description="تُخصم من رصيد العامل وتظهر في تفاصيل اليوم.">
      <div className="space-y-3">
        {!dataset.workers.length ? <p className="rounded-lg bg-[#fff6e3] px-3 py-2 text-[11px] leading-5 text-[#94701f]">أضف عاملًا أولًا لتسجيل السلف.</p> : (
          <>
            <label className="field"><span>العامل</span><select className="select" value={workerId} onChange={(event) => setWorkerId(Number(event.target.value))} autoFocus>{dataset.workers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <div className="flex items-center justify-between rounded-xl border border-[#d8e6d9] bg-[#eff7f0] px-3 py-2.5"><span className="text-[10px] text-[#6f8075]">الرصيد الحالي</span><strong className="text-sm text-[#1d664d]">{money(balance)} <small className="text-[9px] font-normal">ر.ي</small></strong></div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="field"><span>التاريخ</span><input className="input" type="date" value={date} onChange={(event) => event.target.value && setDate(event.target.value)} /></label>
              <label className="field"><span>المبلغ (ر.ي)</span><input className="input" type="number" min="1" step="50" value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
            </div>
            <label className="field"><span>مصدر الدفع</span><input className="input" list="payment-sources" value={source} onChange={(event) => setSource(event.target.value)} /><datalist id="payment-sources">{dataset.settings.sources.map((item) => <option key={item} value={item} />)}</datalist><span className="flex flex-wrap gap-1">{dataset.settings.sources.map((item) => <button type="button" key={item} onClick={() => setSource(item)} className={`chip ${source === item ? 'active' : ''}`}>{item}</button>)}</span></label>
            <label className="field"><span>ملاحظة</span><input className="input" value={note} onChange={(event) => setNote(event.target.value)} placeholder="اختياري" /></label>
            <div className="flex flex-wrap gap-1">{balance > 0 && <button type="button" onClick={() => setAmount(String(balance))} className="chip">تسوية الرصيد {money(balance)}</button>}{[500, 1000, 2000].map((value) => <button type="button" key={value} onClick={() => setAmount(String(value))} className="chip">{money(value)}</button>)}</div>
          </>
        )}
        {error && <p className="rounded-lg bg-[#fff0ed] px-3 py-2 text-[11px] text-[#a34334]">{error}</p>}
        <div className="flex gap-2 border-t border-[#e3e8e0] pt-3"><button type="button" onClick={submit} className="btn-primary flex-1" disabled={!dataset.workers.length}><WalletCards size={15} /> حفظ السلفة</button><button type="button" onClick={onClose} className="btn-secondary">إلغاء</button></div>
      </div>
    </Modal>
  );
}
