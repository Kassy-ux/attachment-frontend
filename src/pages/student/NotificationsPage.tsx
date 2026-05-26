import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Bell, CheckCheck, Trash2, BookOpen, FileText, Star, AlertCircle, Info } from 'lucide-react';
import { notificationApi } from '../../api';
import { PageHeader, PageLoader, EmptyState } from '../../components/ui';
import type{ Notification, NotificationType } from '../../types';
import toast from 'react-hot-toast';
import { clsx } from 'clsx';
import { getErrorMessage } from '../../lib/errors';

const typeConfig: Record<NotificationType, { icon: React.ReactNode; color: string; bg: string }> = {
  report_submission: { icon: <FileText size={16} />, color: 'text-blue-600', bg: 'bg-blue-50' },
  deadline:         { icon: <AlertCircle size={16} />, color: 'text-red-600', bg: 'bg-red-50' },
  supervisor_feedback: { icon: <Star size={16} />, color: 'text-purple-600', bg: 'bg-purple-50' },
  task_approval:    { icon: <BookOpen size={16} />, color: 'text-green-600', bg: 'bg-green-50' },
  general:          { icon: <Info size={16} />, color: 'text-slate-600', bg: 'bg-slate-100' },
};

const normalizeNotifications = (payload: unknown) => {
  if (Array.isArray(payload)) {
    return {
      notifications: (payload as Notification[]).map((item) => ({
        ...item,
        id: item.id ?? item._id ?? item.createdAt,
        title: item.title ?? 'Notification',
        type: item.type ?? 'general',
        isRead: item.isRead ?? item.read ?? false,
      })),
      unreadCount: (payload as Notification[]).filter((item) => !(item.isRead ?? item.read ?? false)).length,
    };
  }

  if (payload && typeof payload === 'object') {
    const data = payload as { notifications?: unknown; unreadCount?: unknown };
    const notifications = Array.isArray(data.notifications)
      ? (data.notifications as Notification[]).map((item) => ({
          ...item,
          id: item.id ?? item._id ?? item.createdAt,
          title: item.title ?? 'Notification',
          type: item.type ?? 'general',
          isRead: item.isRead ?? item.read ?? false,
        }))
      : [];
    const unreadCount = typeof data.unreadCount === 'number'
      ? data.unreadCount
      : notifications.filter((item) => !item.isRead).length;

    return { notifications, unreadCount };
  }

  return { notifications: [] as Notification[], unreadCount: 0 };
};

export default function NotificationsPage() {
  const qc = useQueryClient();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationApi.getAll().then(r => normalizeNotifications(r.data.data)),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number | string) => notificationApi.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => { toast.success('All marked as read'); qc.invalidateQueries({ queryKey: ['notifications'] }); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number | string) => notificationApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unread = data?.unreadCount ?? 0;
  const notifications = data?.notifications ?? [];

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={unread > 0 ? `${unread} unread` : 'All caught up'}
        action={
          unread > 0 ? (
            <button onClick={() => markAllMutation.mutate()} disabled={markAllMutation.isPending} className="btn-secondary text-sm">
              <CheckCheck size={15} /> Mark all read
            </button>
          ) : undefined
        }
      />

      {isError && (
        <div className="card mb-4 border-yellow-100 bg-yellow-50 p-4 text-sm text-yellow-800">
          {getErrorMessage(error, 'Could not load notifications.')}
        </div>
      )}

      {isLoading ? <PageLoader /> : notifications.length === 0 ? (
        <EmptyState
          icon={<Bell size={32} />}
          title="No notifications"
          description="You're all caught up! Notifications will appear here."
        />
      ) : (
        <div className="space-y-2">
          {notifications.map((notif: Notification) => {
            const config = typeConfig[notif.type] || typeConfig.general;
            return (
              <div
                key={notif.id}
                onClick={() => !notif.isRead && markReadMutation.mutate(notif.id)}
                className={clsx(
                  'card p-4 flex items-start gap-4 cursor-pointer hover:shadow-md transition-all',
                  !notif.isRead && 'ring-2 ring-primary-100 border-primary-100'
                )}
              >
                {/* Icon */}
                <div className={clsx('p-2.5 rounded-xl shrink-0', config.bg, config.color)}>
                  {config.icon}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className={clsx('text-sm font-semibold', notif.isRead ? 'text-slate-600' : 'text-slate-900')}>
                      {notif.title}
                    </p>
                    {!notif.isRead && (
                      <span className="w-2 h-2 bg-primary-500 rounded-full shrink-0 mt-1.5" />
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{notif.message}</p>
                  <p className="text-xs text-slate-400 mt-1.5">
                    {format(new Date(notif.createdAt), 'dd MMM yyyy · HH:mm')}
                  </p>
                </div>

                {/* Delete */}
                <button
                  onClick={e => { e.stopPropagation(); deleteMutation.mutate(notif.id); }}
                  className="p-1.5 text-slate-300 hover:text-red-400 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
