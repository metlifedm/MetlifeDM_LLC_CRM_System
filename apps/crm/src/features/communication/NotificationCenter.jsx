import { Bell, CheckCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getRealtimeSocket } from '../../services/realtime.js';
import { notificationsApi } from './communication.service.js';

export function NotificationCenter() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const load = useCallback(async () => {
    try {
      const data = await notificationsApi.list({ limit: 10 });
      setItems(data.notifications);
      setUnread(data.unread);
    } catch {
      // The notification center must not block the rest of the CRM shell.
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    const socket = getRealtimeSocket();
    const onNotification = (notification) => {
      setItems((current) => [notification, ...current].slice(0, 10));
      setUnread((current) => current + 1);
    };
    socket.on('notification:new', onNotification);
    return () => {
      clearTimeout(timer);
      socket.off('notification:new', onNotification);
    };
  }, [load]);
  async function openItem(item) {
    if (!item.readAt) {
      await notificationsApi.read(item._id);
      setItems((current) =>
        current.map((value) =>
          value._id === item._id ? { ...value, readAt: new Date().toISOString() } : value,
        ),
      );
      setUnread((current) => Math.max(0, current - 1));
    }
    setOpen(false);
    if (item.link) navigate(item.link);
  }
  async function readAll() {
    await notificationsApi.readAll();
    setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date() })));
    setUnread(0);
  }
  return (
    <div className="relative">
      <button
        className="relative grid size-10 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-navy dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`${unread} unread notifications`}
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] font-black leading-4 text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-[min(92vw,24rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <div>
              <p className="font-black text-navy dark:text-white">Notifications</p>
              <p className="text-xs text-slate-500">{unread} unread</p>
            </div>
            {unread > 0 && (
              <button
                className="inline-flex items-center gap-1 text-xs font-bold text-gold-dark"
                onClick={readAll}
              >
                <CheckCheck className="size-4" /> Read all
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto p-2">
            {items.length ? (
              items.map((item) => (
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
