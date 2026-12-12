import { Bell, CheckCheck, Mail, Save } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  PageHeader,
} from '../../components/OrganizationUI.jsx';
import { getRealtimeSocket } from '../../services/realtime.js';
import { notificationsApi } from './communication.service.js';

const channels = ['messages', 'announcements', 'tasks', 'leave', 'projects', 'finance', 'system'];

export function NotificationsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [preferences, setPreferences] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [notificationData, preferenceData] = await Promise.all([
        notificationsApi.list({ limit: 100 }),
        notificationsApi.preferences(),
      ]);
      setItems(notificationData.notifications);
      setUnread(notificationData.unread);
      setPreferences(preferenceData.preferences);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(load, 0);
    const socket = getRealtimeSocket();
    const onNotification = (notification) => {
      setItems((current) => [notification, ...current]);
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
      setUnread((value) => Math.max(0, value - 1));
      setItems((current) =>
        current.map((entry) =>
          entry._id === item._id ? { ...entry, readAt: new Date().toISOString() } : entry,
        ),
      );
    }
    if (item.link) navigate(item.link);
  }
  async function readAll() {
    setBusy(true);
    try {
      await notificationsApi.readAll();
      setUnread(0);
      setItems((current) =>
        current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })),
      );
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  function toggle(group, channel) {
    setPreferences((current) => ({
      ...current,
      [group]: { ...current[group], [channel]: !current[group][channel] },
    }));
  }
  async function savePreferences() {
    setBusy(true);
    try {
      const data = await notificationsApi.updatePreferences({
        inApp: preferences.inApp,
        email: preferences.email,
      });
      setPreferences(data.preferences);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Notification center"
        title="Notifications"
        description="Review CRM activity and control in-app and optional Brevo email delivery."
        action={
          unread ? (
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
              disabled={busy}
              onClick={readAll}
            >
              <CheckCheck className="size-4" /> Mark all read
            </button>
          ) : null
        }
      />
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
          <section>
            {items.length ? (
              <div className="space-y-2">
                {items.map((item) => (
                  <button
                    key={item._id}
                    className={`flex w-full gap-4 rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md ${item.readAt ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900' : 'border-gold/50 bg-gold/5'}`}
                    onClick={() => openItem(item)}
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-navy text-gold">
                      <Bell className="size-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-black text-navy dark:text-white">
                        {item.title}
                      </span>
                      <span className="mt-1 block text-sm text-slate-500">{item.body}</span>
                      <span className="mt-1 block text-xs text-slate-400">
                        {new Intl.DateTimeFormat(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(item.createdAt))}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                title="No notifications"
                description="Messages, announcements, tasks, leave decisions, and system events will appear here."
              />
            )}
          </section>
          {preferences && (
            <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center gap-2 font-black text-navy dark:text-white">
                <Mail className="size-5 text-gold-dark" /> Delivery preferences
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Email delivery requires Brevo configuration on the server.
              </p>
              <div className="mt-4 grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-3 text-sm">
                <span className="font-bold text-slate-500">Event</span>
                <span className="text-xs font-bold text-slate-500">In-app</span>
                <span className="text-xs font-bold text-slate-500">Email</span>
                {channels.map((channel) => (
                  <div className="contents" key={channel}>
                    <span className="capitalize">{channel}</span>
                    <input
                      type="checkbox"
                      checked={preferences.inApp[channel]}
                      onChange={() => toggle('inApp', channel)}
                    />
                    <input
                      type="checkbox"
                      checked={preferences.email[channel]}
                      onChange={() => toggle('email', channel)}
                    />
                  </div>
                ))}
              </div>
              <button
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-sm font-bold text-white"
                disabled={busy}
                onClick={savePreferences}
              >
                <Save className="size-4" /> Save preferences
              </button>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
