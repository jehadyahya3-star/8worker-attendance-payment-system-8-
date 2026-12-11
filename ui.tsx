import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';

export function Modal({ open, onClose, title, description, children, wide = false }: {
  open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey); };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-[#071713]/65 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={title} className={`max-h-[94vh] w-full overflow-y-auto rounded-t-[24px] border border-white/60 bg-[#fbfcf8] shadow-2xl sm:rounded-[24px] ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}`}>
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#dfe5dc] bg-[#fbfcf8]/97 px-5 py-4 backdrop-blur">
          <div>
            <h2 className="text-lg font-bold text-[#10251f]">{title}</h2>
            {description && <p className="mt-1 text-xs leading-5 text-[#6c7972]">{description}</p>}
          </div>
          <button type="button" onClick={onClose} className="icon-btn shrink-0" aria-label="إغلاق"><X size={18} /></button>
        </header>
        <div className="p-5 sm:p-6">{children}</div>
      </section>
    </div>,
    document.body,
  );
}

export function SectionHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <div className="mb-2 flex items-center gap-2 text-[10px] font-bold tracking-wider text-[#9a792e]"><span className="h-px w-6 bg-[#cba14c]" />{eyebrow}</div>
        <h2 className="text-xl font-extrabold tracking-tight text-[#183b30] sm:text-2xl">{title}</h2>
        <p className="mt-2 text-xs leading-6 text-[#748279] sm:text-sm">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#edf2e9] text-[#809087]"><Search size={20} /></span>
      <h3 className="mt-3 text-sm font-bold text-[#345247]">{title}</h3>
      <p className="mt-1.5 max-w-md text-[11px] leading-5 text-[#849189]">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
