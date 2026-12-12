import { Bell, CheckCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useNotifications } from './notification-context.js';

export function NotificationCenter() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const centerRef = useRef(null);
  const { items, unread, markRead, markAllRead } = useNotifications();
  useEffect(() => {
    function closeCenter(event) {
      if (event.key === 'Escape') setOpen(false);
      if (event.type === 'pointerdown' && !centerRef.current?.contains(event.target))
        setOpen(false);
    }
    document.addEventListener('pointerdown', closeCenter);
    document.addEventListener('keydown', closeCenter);
    return () => {
      document.removeEventListener('pointerdown', closeCenter);
      document.removeEventListener('keydown', closeCenter);
    };
  }, []);
  async function openItem(item) {
    try {
      await markRead(item);
      setOpen(false);
      if (item.link) navigate(item.link);
    } catch {
      // The full notification center exposes request failures without blocking the CRM shell.
    }
  }
  async function readAll() {
    try {
      await markAllRead();
    } catch {
      // Keep the compact header menu usable during a transient API failure.
    }
  }
  return (
    <div ref={centerRef} className="relative">
      <button
        className="relative grid size-10 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-navy dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`${unread} unread notifications`}
        aria-expanded={open}
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-black leading-4 text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed left-4 right-4 top-[4.75rem] z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:left-auto sm:right-0 sm:top-12 sm:w-[min(92vw,24rem)] dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <div>
              <p className="font-black text-navy dark:text-white">Notifications</p>
              <p className="text-xs text-slate-500">{unread} unread</p>
            </div>
            {unread > 0 && (
              <button
                className="inline-flex items-center gap-1 text-xs font-bold text-gold-dark"
                type="button"
                onClick={readAll}
              >
                <CheckCheck className="size-4" /> Read all
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto p-2">
            {items.length ? (
              items.slice(0, 10).map((item) => (
                <button
                  key={item._id}
                  className={`block w-full rounded-xl px-3 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800 ${item.readAt ? '' : 'bg-gold/5'}`}
                  onClick={() => openItem(item)}
                >
                  <p className="text-sm font-bold text-slate-800 dark:text-white">{item.title}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">{item.body}</p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    {new Intl.DateTimeFormat(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(item.createdAt))}
                  </p>
                </button>
              ))
            ) : (
              <p className="px-4 py-10 text-center text-sm text-slate-500">No notifications yet</p>
            )}
          </div>
          <Link
            className="block border-t border-slate-100 px-4 py-3 text-center text-sm font-bold text-gold-dark dark:border-slate-800"
            to="/notifications"
            onClick={() => setOpen(false)}
          >
            View notification center
          </Link>
        </div>
      )}
    </div>
  );
}
