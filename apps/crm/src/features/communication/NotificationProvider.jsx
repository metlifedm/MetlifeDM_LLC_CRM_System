import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getNotificationSectionForPath } from '../../app/navigation.js';
import { getRealtimeSocket } from '../../services/realtime.js';
import { notificationsApi } from './communication.service.js';
import { NotificationContext } from './notification-context.js';

const typeSections = {
  message: 'messages',
  announcement: 'announcements',
  task: 'tasks',
  leave: 'leave',
  project: 'projects',
  finance: 'finance',
  system: 'system',
};

function sectionOf(notification) {
  return (
    notification.section ||
    getNotificationSectionForPath(notification.link || '') ||
    typeSections[notification.type] ||
    'system'
  );
}

function withReadSection(items, section, readAt = new Date().toISOString()) {
  return items.map((item) =>
    !item.readAt && sectionOf(item) === section ? { ...item, readAt } : item,
  );
}

export function NotificationProvider({ children }) {
  const location = useLocation();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [unreadBySection, setUnreadBySection] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  const refreshTimer = useRef();
  const readingSections = useRef(new Set());

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const data = await notificationsApi.list({ limit: 100 });
      if (!mounted.current) return;
      setItems(data.notifications);
      setUnread(data.unread);
      setUnreadBySection(data.unreadBySection || {});
      setError('');
    } catch (requestError) {
      if (mounted.current) setError(requestError.message);
    } finally {
      if (mounted.current && !silent) setLoading(false);
    }
  }, []);

  const scheduleRefresh = useCallback(() => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => refresh({ silent: true }), 150);
  }, [refresh]);

  useEffect(() => {
    mounted.current = true;
    const timer = window.setTimeout(refresh, 0);
    const socket = getRealtimeSocket();
    const onNewNotification = (notification) => {
      setItems((current) => {
        if (current.some((item) => item._id === notification._id)) return current;
        return [notification, ...current].slice(0, 100);
      });
      setUnread((current) => current + 1);
      setUnreadBySection((current) => {
        const section = sectionOf(notification);
        return { ...current, [section]: (current[section] || 0) + 1 };
      });
    };
    socket.on('notification:new', onNewNotification);
    socket.on('notification:read', scheduleRefresh);
    socket.on('notification:section-read', scheduleRefresh);
    socket.on('notification:all-read', scheduleRefresh);
    return () => {
      mounted.current = false;
      window.clearTimeout(timer);
      window.clearTimeout(refreshTimer.current);
      socket.off('notification:new', onNewNotification);
      socket.off('notification:read', scheduleRefresh);
      socket.off('notification:section-read', scheduleRefresh);
      socket.off('notification:all-read', scheduleRefresh);
    };
  }, [refresh, scheduleRefresh]);

  const markRead = useCallback(
    async (notification) => {
      if (notification.readAt) return;
      await notificationsApi.read(notification._id);
      const section = sectionOf(notification);
      setItems((current) =>
        current.map((item) =>
          item._id === notification._id ? { ...item, readAt: new Date().toISOString() } : item,
        ),
      );
      setUnread((current) => Math.max(0, current - 1));
      setUnreadBySection((current) => ({
        ...current,
        [section]: Math.max(0, (current[section] || 0) - 1),
      }));
      scheduleRefresh();
    },
    [scheduleRefresh],
  );

  const markSectionRead = useCallback(
    async (section) => {
      if (!section || readingSections.current.has(section)) return;
      readingSections.current.add(section);
      try {
        await notificationsApi.readSection(section);
        const sectionUnread = unreadBySection[section] || 0;
        setItems((current) => withReadSection(current, section));
        setUnread((current) => Math.max(0, current - sectionUnread));
        setUnreadBySection((current) => ({ ...current, [section]: 0 }));
        scheduleRefresh();
      } finally {
        readingSections.current.delete(section);
      }
    },
    [scheduleRefresh, unreadBySection],
  );

  const markAllRead = useCallback(async () => {
    await notificationsApi.readAll();
    const readAt = new Date().toISOString();
    setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt || readAt })));
    setUnread(0);
    setUnreadBySection({});
    scheduleRefresh();
  }, [scheduleRefresh]);

  const activeSection = getNotificationSectionForPath(location.pathname);
  const activeSectionUnread = unreadBySection[activeSection] || 0;
  useEffect(() => {
    if (!loading && activeSectionUnread > 0)
      void markSectionRead(activeSection).catch((requestError) => {
        if (mounted.current) setError(requestError.message);
      });
  }, [activeSection, activeSectionUnread, loading, markSectionRead]);

  const value = useMemo(
    () => ({
      items,
      unread,
      unreadBySection,
      loading,
      error,
      refresh,
      markRead,
      markSectionRead,
      markAllRead,
    }),
    [
      items,
      unread,
      unreadBySection,
      loading,
      error,
      refresh,
      markRead,
      markSectionRead,
      markAllRead,
    ],
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}
