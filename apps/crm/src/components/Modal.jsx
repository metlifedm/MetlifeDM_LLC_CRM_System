import { X } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';

let openModalCount = 0;
let originalBodyOverflow = '';
let nextModalId = 0;
const modalStack = [];

export function Modal({ open, onClose, title, description, children, size = 'max-w-2xl' }) {
  useEffect(() => {
    if (!open) return undefined;
    const modalId = ++nextModalId;
    modalStack.push(modalId);
    function handleKey(event) {
      if (event.key === 'Escape' && modalStack.at(-1) === modalId) onClose();
    }
    if (openModalCount === 0) originalBodyOverflow = document.body.style.overflow;
    openModalCount += 1;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      const stackIndex = modalStack.indexOf(modalId);
      if (stackIndex !== -1) modalStack.splice(stackIndex, 1);
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) document.body.style.overflow = originalBodyOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose, open]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] grid place-items-center p-4">
      <button
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
        type="button"
        onClick={onClose}
        aria-label="Close dialog"
      />
      <section
        className={`relative max-h-[92vh] w-full ${size} overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5 dark:border-slate-800">
          <div>
            <h2 className="text-xl font-black text-navy dark:text-white">{title}</h2>
            {description && (
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>
            )}
          </div>
          <button
            className="grid size-9 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            type="button"
            onClick={onClose}
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </header>
        <div className="max-h-[calc(92vh-88px)] overflow-y-auto p-6">{children}</div>
      </section>
    </div>,
    document.body,
  );
}

export function Field({ label, children, hint }) {
  return (
    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/10 dark:border-slate-700 dark:bg-slate-800 dark:text-white';
