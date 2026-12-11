import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowDownLeft, CalendarDays, Check, ChevronLeft, ChevronRight,
  MapPin, Plus, Search, Trash2, UsersRound, WalletCards,
} from 'lucide-react';
import type { AttendanceStatus, Dataset, DayAdvanceInput, DayEntryPayload } from '../types';
import { addDays, formatDate, listDates, money, shortDate, startOfWeek, today, validDate, weekday } from '../lib/core';
import { Modal } from './ui';

const WEEK_START = 5;
const STATUS_LABEL: Record<AttendanceStatus | 'none', string> = { 'كامل': 'كامل', 'جزئي': 'نصف', 'غائب': 'غياب', none: '—' };

interface Props {
  dataset: Dataset;
  defaultDate: string;
  onSave: (payload: DayEntryPayload) => void;
  onDeletePayment: (id: number) => void;
  onAddWorker: () => void;
}

export function QuickEntry({ dataset, defaultDate, onSave, onDeletePayment, onAddWorker }: Props) {
  const [cursor, setCursor] = useState(() => (validDate(defaultDate) ? defaultDate : today()));
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<{ workerId: number; date: string } | null>(null);

  const weekStart = startOfWeek(cursor, WEEK_START);
  const week = useMemo(() => listDates(weekStart, addDays(weekStart, 6)), [weekStart]);
  const settings = dataset.settings;

  const rows = useMemo(() => dataset.workers.map((worker) => {
    const days = week.map((date) => {
      const attendance = dataset.attendance.filter((record) => record.workerId === worker.id && record.date === date);
      const payments = dataset.payments.filter((payment) => payment.workerId === worker.id && payment.date === date);
      const wage = attendance.reduce((sum, record) => sum + record.amount + (record.overtimeAmount || 0), 0);
      const advance = payments.reduce((sum, payment) => sum + payment.amount, 0);
      return { date, attendance, payments, primary: attendance[0], wage, advance, net: wage - advance };
    });
    return {
      worker,
      days,
      earned: days.reduce((sum, day) => sum + day.wage, 0),
      advance: days.reduce((sum, day) => sum + day.advance, 0),
      net: days.reduce((sum, day) => sum + day.net, 0),
      entered: days.filter((day) => day.attendance.length).length,
    };
  }), [dataset, week]);

  const visible = rows.filter((row) => !query.trim() || row.worker.name.includes(query.trim()));
  const totals = rows.reduce((acc, row) => ({ earned: acc.earned + row.earned, advance: acc.advance + row.advance, net: acc.net + row.net }), { earned: 0, advance: 0, net: 0 });
  const todayISO = today();

  return (
    <div className="card mt-5 overflow-hidden">
      <div className="no-print border-b border-[#dfe6dc] bg-[#f7f9f3] p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl border border-[#d9e1d6] bg-white p-1">
              <button type="button" onClick={() => setCursor(addDays(weekStart, -7))} className="icon-btn" aria-label="الأسبوع السابق"><ChevronRight size={17} /></button>
              <label className="flex items-center gap-1.5 px-1">
                <CalendarDays size={14} className="text-[#8b9890]" />
                <input type="date" aria-label="اختيار تاريخ" value={cursor} onChange={(event) => event.target.value && validDate(event.target.value) && setCursor(event.target.value)} className="w-[130px] bg-transparent py-1.5 text-xs font-bold text-[#315247] outline-none" />
              </label>
              <button type="button" onClick={() => setCursor(addDays(weekStart, 7))} className="icon-btn" aria-label="الأسبوع التالي"><ChevronLeft size={17} /></button>
            </div>
            <button type="button" onClick={() => setCursor(todayISO)} className="btn-secondary !py-2 text-[11px]">هذا الأسبوع</button>
            <div className="hidden items-center gap-1.5 text-[11px] font-semibold text-[#4c6659] sm:flex">{formatDate(weekStart)} — {formatDate(week[6])}</div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex-1 sm:flex-none">
              <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94a098]" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="بحث باسم العامل" className="input !min-h-[36px] w-full pr-8 text-xs sm:w-[190px]" />
            </label>
            <button type="button" onClick={onAddWorker} className="btn-secondary !min-h-[36px] !py-2 text-[11px]"><UsersRound size={14} /> عامل</button>
            <button type="button" disabled={!dataset.workers.length} onClick={() => setEditing({ workerId: visible[0]?.worker.id || dataset.workers[0].id, date: cursor })} className="btn-primary !min-h-[36px] !py-2 text-[11px]"><Plus size={14} /> إدخال يوم</button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#e3e8df] pt-2 text-[10px] text-[#7c8b82]">
          <span className="font-bold text-[#315247]">{rows.length} عاملًا</span>
          <span>أجور الأسبوع <strong className="text-[#1f5a45]">{money(totals.earned)} ر.ي</strong></span>
          <span>السلف <strong className="text-[#9a7222]">{money(totals.advance)} ر.ي</strong></span>
          <span>الصافي <strong className={totals.net < 0 ? 'text-[#a76b2a]' : 'text-[#1f5a45]'}>{money(totals.net)} ر.ي</strong></span>
          <span className="mr-auto hidden text-[#94a098] sm:inline">اضغط على أي يوم للتحضير والسلف والموقع</span>
        </div>
      </div>

      {dataset.workers.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#eaf2e7] text-[#36715a]"><UsersRound size={26} /></span>
          <h3 className="mt-4 text-base font-bold text-[#315247]">النظام فارغ وجاهز للبدء</h3>
          <p className="mt-2 max-w-md text-[11px] leading-6 text-[#819087]">أضف العامل الأول وحدد أجرته اليومية، ثم ستظهر شبكة الأسبوع لتسجيل التحضير والسلف ومصادر الدفع لكل يوم.</p>
          <button type="button" onClick={onAddWorker} className="btn-primary mt-5"><Plus size={16} /> إضافة أول عامل</button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="week-grid">
            <thead>
              <tr>
                <th className="worker-col">العامل</th>
                {week.map((date) => <th key={date} className={date === todayISO ? 'today' : ''}>{weekday(date)}<span className="mt-0.5 block text-[9px] font-normal text-[#98a39c]">{shortDate(date)}</span></th>)}
                <th className="total-col">الصافي</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <tr key={row.worker.id}>
                  <td className="worker-col">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#eaf1e6] text-[11px] font-extrabold text-[#426653]">{row.worker.name.charAt(0)}</span>
                      <div className="min-w-0">
                        <strong className="block truncate text-[11px] text-[#29483b]">{row.worker.name}</strong>
                        <span className="mt-0.5 block text-[9px] text-[#8b9790]">{row.entered}/7 أيام · {money(row.worker.rate)}</span>
                      </div>
                    </div>
                  </td>
                  {row.days.map((day) => (
                    <td key={day.date}>
                      <button type="button" onClick={() => setEditing({ workerId: row.worker.id, date: day.date })} className={`day-cell ${day.attendance.length ? '' : 'empty'}`} aria-label={`إدخال ${row.worker.name} في ${formatDate(day.date)}`}>
                        <span className={`badge ${!day.primary ? 'badge-empty' : day.primary.status === 'كامل' ? 'badge-full' : day.primary.status === 'جزئي' ? 'badge-partial' : 'badge-absent'}`}>{day.primary ? STATUS_LABEL[day.primary.status] : '+'}</span>
                        {day.attendance.length > 0 ? (
                          <>
                            <span className="wage">{money(day.wage)}</span>
                            {day.primary?.paymentSource && <span className="meta">{day.primary.paymentSource}</span>}
                            {day.primary?.workLocation && <span className="meta">📍 {day.primary.workLocation}</span>}
                            {day.advance > 0 && <span className="advance">سلفة {money(day.advance)}</span>}
                            <span className={`net ${day.net < 0 ? 'neg' : ''}`}>صافي {money(day.net)}</span>
                          </>
                        ) : day.advance > 0 ? (
                          <><span className="advance">سلفة {money(day.advance)}</span><span className="net neg">صافي −{money(day.net)}</span></>
                        ) : <span className="hint">إضافة</span>}
                      </button>
                    </td>
                  ))}
                  <td className="total-col"><span className={row.net < 0 ? 'text-[#a76b2a]' : 'text-[#1d5442]'}>{money(row.net)}</span></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td className="worker-col">إجمالي الأسبوع</td>
                {week.map((date) => {
                  const earned = rows.reduce((sum, row) => sum + (row.days.find((day) => day.date === date)?.wage || 0), 0);
                  return <td key={date}>{earned ? money(earned) : '—'}</td>;
                })}
                <td className="total-col">{money(totals.net)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <div className="no-print border-t border-[#e2e8de] bg-[#fafcf7] px-4 py-2.5 text-[10px] leading-5 text-[#7a8980]">
        كل خلية تعرض الحالة، الأجر، مصدر الدفع، الموقع، السلف والصافي. اضغط عليها لتعديل اليوم أو إضافة أكثر من سلفة.
      </div>

      {editing && (
        <DayDialog
          key={`${editing.workerId}-${editing.date}`}
          dataset={dataset}
          initialWorkerId={editing.workerId}
          initialDate={editing.date}
          onDeletePayment={onDeletePayment}
          onAddWorker={onAddWorker}
          onClose={() => setEditing(null)}
          onSave={(payload) => { onSave(payload); setEditing(null); }}
        />
      )}
    </div>
  );
}

function DayDialog({ dataset, initialWorkerId, initialDate, onClose, onSave, onDeletePayment, onAddWorker }: {
  dataset: Dataset;
  initialWorkerId: number;
  initialDate: string;
  onClose: () => void;
  onSave: (payload: DayEntryPayload) => void;
  onDeletePayment: (id: number) => void;
  onAddWorker: () => void;
}) {
  const settings = dataset.settings;
  const [workerId, setWorkerId] = useState(initialWorkerId);
  const [date, setDate] = useState(initialDate);
  const [status, setStatus] = useState<AttendanceStatus | 'none'>('كامل');
  const [amount, setAmount] = useState('');
  const [location, setLocation] = useState(settings.locations[0] || '');
  const [item, setItem] = useState(settings.workItems[0] || '');
  const [paySource, setPaySource] = useState(settings.sources[0] || '');
  const [overtimeDetails, setOvertimeDetails] = useState('');
  const [overtimeAmount, setOvertimeAmount] = useState('0');
  const [advances, setAdvances] = useState<DayAdvanceInput[]>([{ amount: 0, source: settings.sources[0] || '', note: '' }]);
  const [error, setError] = useState('');
  const worker = dataset.workers.find((w) => w.id === workerId);

  const existing = useMemo(() => dataset.attendance.filter((a) => a.workerId === workerId && a.date === date).sort((a, b) => a.id - b.id), [dataset.attendance, workerId, date]);
  const existingPayments = useMemo(() => dataset.payments.filter((p) => p.workerId === workerId && p.date === date), [dataset.payments, workerId, date]);

  useEffect(() => {
    const primary = existing[0];
    setStatus(primary?.status || 'كامل');
    setAmount(String(primary?.amount ?? worker?.rate ?? 0));
    setLocation(primary?.workLocation || settings.locations[0] || '');
    setItem(primary?.workItem || settings.workItems[0] || '');
    setPaySource(primary?.paymentSource || settings.sources[0] || '');
    setOvertimeDetails(primary?.overtimeDetails || '');
    setOvertimeAmount(String(primary?.overtimeAmount || 0));
  }, [workerId, date, existing, worker, settings]);

  const inactive = status === 'none' || status === 'غائب';
  const paidDay = status === 'كامل' || status === 'جزئي';
  const existingAdv = existingPayments.reduce((sum, p) => sum + p.amount, 0);
  const newAdv = advances.reduce((sum, a) => sum + (Number(a.amount) || 0), 0);
  const wage = paidDay ? (Number(amount) || 0) + (Number(overtimeAmount) || 0) : 0;
  const net = wage - existingAdv - newAdv;

  const submit = () => {
    if (!worker) return setError('اختر العامل.');
    if (!validDate(date)) return setError('أدخل تاريخًا صحيحًا.');
    if (paidDay) {
      if (!Number.isFinite(Number(amount)) || Number(amount) < 0) return setError('أدخل قيمة اليومية.');
      if (!location.trim()) return setError('موقع العمل مطلوب.');
      if (!paySource.trim()) return setError('مصدر الدفع مطلوب.');
      if (!Number.isFinite(Number(overtimeAmount)) || Number(overtimeAmount) < 0) return setError('مبلغ العمل الإضافي غير صالح.');
    }
    if (advances.some((a) => Number(a.amount) > 0 && !a.source.trim())) return setError('حدد مصدر الدفع لكل سلفة.');
    onSave({
      workerId, date, status,
      amount: paidDay ? Number(amount) || 0 : 0,
      workLocation: paidDay ? location.trim() : '',
      workItem: paidDay ? item.trim() : '',
      paymentSource: paidDay ? paySource.trim() : '',
      overtimeDetails: paidDay ? overtimeDetails.trim() : '',
      overtimeAmount: paidDay ? Number(overtimeAmount) || 0 : 0,
      advances: advances.filter((a) => Number(a.amount) > 0).map((a) => ({ amount: Number(a.amount), source: a.source.trim(), note: a.note.trim() })),
    });
  };

  return (
    <Modal open onClose={onClose} wide title={existing.length ? 'تعديل سجل اليوم' : 'إضافة سجل يوم'} description={`${formatDate(date, 'full')}${worker ? ` · ${worker.name}` : ''}`}>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field"><span>العامل</span><select className="select" value={workerId} onChange={(event) => setWorkerId(Number(event.target.value))}>{dataset.workers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
          <label className="field"><span>التاريخ</span><input className="input" type="date" value={date} onChange={(event) => event.target.value && setDate(event.target.value)} /><small>{formatDate(date, 'full')}</small></label>
          <label className="field"><span>التحضير</span><select className="select" value={status} onChange={(event) => setStatus(event.target.value as AttendanceStatus | 'none')}><option value="كامل">كامل</option><option value="جزئي">جزئي / نصف يوم</option><option value="غائب">غائب</option><option value="none">بدون سجل (حذف اليوم)</option></select></label>
          <label className="field"><span>اليومية (ر.ي)</span><input className="input" type="number" min="0" step="50" disabled={inactive} value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={String(worker?.rate || 0)} /><small>الأجرة الافتراضية {money(worker?.rate || 0)} ر.ي</small></label>
          <label className="field"><span>موقع العمل *</span><input className="input" list="quick-locations" disabled={inactive} value={location} onChange={(event) => setLocation(event.target.value)} placeholder="مكتب، ورشة، مشروع…" /><datalist id="quick-locations">{settings.locations.map((value) => <option key={value} value={value} />)}</datalist><span className="flex flex-wrap gap-1">{settings.locations.map((value) => <button type="button" key={value} disabled={inactive} onClick={() => setLocation(value)} className={`chip ${location === value ? 'active' : ''}`}>{value}</button>)}</span></label>
          <label className="field"><span>بند العمل</span><input className="input" list="quick-items" disabled={inactive} value={item} onChange={(event) => setItem(event.target.value)} placeholder="تحميل، حراسة، صيانة…" /><datalist id="quick-items">{settings.workItems.map((value) => <option key={value} value={value} />)}</datalist><span className="flex flex-wrap gap-1">{settings.workItems.map((value) => <button type="button" key={value} disabled={inactive} onClick={() => setItem(value)} className={`chip ${item === value ? 'active' : ''}`}>{value}</button>)}</span></label>
          <label className="field sm:col-span-2"><span>مصدر الدفع *</span><input className="input" list="quick-sources" disabled={inactive} value={paySource} onChange={(event) => setPaySource(event.target.value)} placeholder="نقدي، عهدة، محفظة…" /><datalist id="quick-sources">{settings.sources.map((value) => <option key={value} value={value} />)}</datalist><span className="flex flex-wrap gap-1">{settings.sources.map((value) => <button type="button" key={value} disabled={inactive} onClick={() => setPaySource(value)} className={`chip ${paySource === value ? 'active' : ''}`}>{value}</button>)}</span></label>
          <label className="field"><span>تفاصيل العمل الإضافي</span><input className="input" disabled={inactive} value={overtimeDetails} onChange={(event) => setOvertimeDetails(event.target.value)} placeholder="تحميل بضاعة / حراسة ليلية" /></label>
          <label className="field"><span>مبلغ العمل الإضافي (ر.ي)</span><input className="input" type="number" min="0" step="50" disabled={inactive} value={overtimeAmount} onChange={(event) => setOvertimeAmount(event.target.value)} /></label>
        </div>

        <div className="rounded-2xl border border-[#e2e8de] bg-[#f6f9f2] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#486356]"><WalletCards size={15} className="text-[#a87a24]" /> السلف اليومية</span>
            <button type="button" onClick={() => setAdvances((current) => [...current, { amount: 0, source: settings.sources[0] || '', note: '' }])} className="btn-secondary !py-1.5 text-[10px]"><Plus size={13} /> سلفة أخرى</button>
          </div>
          {existingPayments.length > 0 && (
            <div className="mt-2.5 space-y-1.5">
              <span className="text-[10px] font-semibold text-[#8a7a5a]">سلف محفوظة مسبقًا ({money(existingAdv)} ر.ي)</span>
              {existingPayments.map((payment) => (
                <div key={payment.id} className="flex items-center gap-2 rounded-lg border border-[#e9ddc5] bg-[#fffbf1] px-2.5 py-1.5 text-[10px]">
                  <ArrowDownLeft size={13} className="text-[#a47724]" /><strong className="text-[#9b7528]">{money(payment.amount)} ر.ي</strong><span className="text-[#8a806e]">{payment.source || 'بدون مصدر'}</span>
                  <button type="button" onClick={() => onDeletePayment(payment.id)} className="icon-btn danger mr-auto !h-6 !w-6" aria-label="حذف السلفة"><Trash2 size={12} /></button>
                </div>
              ))}
            </div>
          )}
          <div className="mt-2 space-y-1.5">
            {advances.map((advance, index) => (
              <div key={index} className="grid gap-1.5 rounded-lg border border-[#e2e8de] bg-white p-1.5 sm:grid-cols-[100px_1fr_1fr_auto]">
                <input className="mini-input" type="number" min="0" step="50" placeholder="المبلغ" value={advance.amount || ''} onChange={(event) => setAdvances((current) => current.map((itemRow, i) => i === index ? { ...itemRow, amount: Number(event.target.value) || 0 } : itemRow))} />
                <input className="mini-input" list="quick-sources" placeholder="مصدر الدفع" value={advance.source} onChange={(event) => setAdvances((current) => current.map((itemRow, i) => i === index ? { ...itemRow, source: event.target.value } : itemRow))} />
                <input className="mini-input" placeholder="ملاحظة (اختياري)" value={advance.note} onChange={(event) => setAdvances((current) => current.map((itemRow, i) => i === index ? { ...itemRow, note: event.target.value } : itemRow))} />
                <button type="button" onClick={() => setAdvances((current) => current.length === 1 ? [{ amount: 0, source: settings.sources[0] || '', note: '' }] : current.filter((_, i) => i !== index))} className="icon-btn danger !h-8 !w-8" aria-label="حذف السطر"><Trash2 size={13} /></button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#173e35] p-3.5 text-white">
          <div><span className="block text-[9px] text-white/55">إجمالي الأجر</span><strong className="mt-1 block text-xs sm:text-sm">{money(wage)} <small className="text-[8px] font-normal">ر.ي</small></strong></div>
          <div><span className="block text-[9px] text-white/55">إجمالي السلف</span><strong className="mt-1 block text-xs text-[#ecc675] sm:text-sm">{money(existingAdv + newAdv)} <small className="text-[8px] font-normal">ر.ي</small></strong></div>
          <div><span className="block text-[9px] text-white/55">صافي اليوم</span><strong className={`mt-1 block text-xs sm:text-sm ${net < 0 ? 'text-[#f0bd7a]' : 'text-white'}`}>{money(net)} <small className="text-[8px] font-normal">ر.ي</small></strong></div>
        </div>

        {error && <p className="flex gap-2 rounded-lg bg-[#fff0ed] px-3 py-2 text-[11px] leading-5 text-[#a34334]"><AlertTriangle size={14} className="shrink-0" />{error}</p>}
        {existing.length > 1 && <p className="rounded-lg bg-[#fff6e3] px-3 py-2 text-[10px] leading-5 text-[#987024]">يوجد {existing.length} سجلات لهذا اليوم؛ سيُعدّل الأقدم وتبقى البقية للمراجعة.</p>}
        {!dataset.workers.length && <button type="button" onClick={onAddWorker} className="btn-secondary w-full">إضافة عامل أولًا</button>}

        <div className="flex gap-2 border-t border-[#e2e7df] pt-3">
          <button type="button" onClick={submit} className="btn-primary flex-1"><Check size={16} /> حفظ اليوم</button>
          <button type="button" onClick={onClose} className="btn-secondary">إلغاء</button>
        </div>
        {existing[0]?.workLocation && <p className="flex items-center gap-1 text-[10px] text-[#94a098]"><MapPin size={11} /> آخر موقع مسجل: {existing[0].workLocation}</p>}
      </div>
    </Modal>
  );
}
