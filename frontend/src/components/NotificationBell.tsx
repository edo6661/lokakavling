import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  CheckCheck,
  ClipboardCheck,
  CreditCard,
  FileText,
  Loader2,
  RefreshCw,
  Wallet,
  Users,
} from 'lucide-react';
import { invalidateQueriesForNotification } from '../utils/notificationQueryInvalidation';
import { useNotifications } from '../hooks/queries/useNotifications';
import { formatDateLocale } from '../utils/i18nFormatters';
import type { NotificationItem, NotificationType } from '../types/models/notification';

const TYPE_CONFIG: Record<
  NotificationType,
  { icon: typeof Bell; bg: string; text: string; label: string }
> = {
  SPK_PENGAJUAN_BARU: {
    icon: FileText,
    bg: 'bg-[#FEF4E6]',
    text: 'text-[#9E5810]',
    label: 'SPK',
  },
  SPK_MENUNGGU_APPROVAL: {
    icon: FileText,
    bg: 'bg-[#FEF4E6]',
    text: 'text-[#9E5810]',
    label: 'SPK',
  },
  SPK_APPROVAL_SELESAI: {
    icon: ClipboardCheck,
    bg: 'bg-[#EAF2F8]',
    text: 'text-[#23537D]',
    label: 'SPK',
  },
  SPK_DISETUJUI: {
    icon: ClipboardCheck,
    bg: 'bg-[#EAF2F8]',
    text: 'text-[#23537D]',
    label: 'SPK',
  },
  SPK_DIBAYAR: {
    icon: Wallet,
    bg: 'bg-[#E8F5EE]',
    text: 'text-[#1B6B4F]',
    label: 'SPK',
  },
  UPLOAD_BUKTI: {
    icon: CreditCard,
    bg: 'bg-[#E6EFEA]',
    text: 'text-[#14332D]',
    label: 'Finance',
  },
  GANTI_KAVLING: {
    icon: RefreshCw,
    bg: 'bg-[#FEF4E6]',
    text: 'text-[#9E5810]',
    label: 'Sales',
  },
  KODE_BILLING_PPH: {
    icon: FileText,
    bg: 'bg-[#FCECEB]',
    text: 'text-[#B43C32]',
    label: 'PPh',
  },
  AGENT_PENCAIRAN: {
    icon: Users,
    bg: 'bg-[#E6EFEA]',
    text: 'text-[#14332D]',
    label: 'Agent',
  },
};

const NotificationRow = ({
  notif,
  relativeTime,
  onClick,
}: {
  notif: NotificationItem;
  relativeTime: string;
  onClick: () => void;
}) => {
  const config = TYPE_CONFIG[notif.type] ?? TYPE_CONFIG.SPK_PENGAJUAN_BARU;
  const Icon = config.icon;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left px-4 py-3.5 hover:bg-[#F6F4EF] transition-colors cursor-pointer ${
        !notif.isRead ? 'bg-[#E6EFEA]/45' : ''
      }`}
    >
      <div className="flex gap-3">
        <div
          className={`w-9 h-9 rounded-[10px] ${config.bg} ${config.text} flex items-center justify-center shrink-0 mt-0.5`}
        >
          <Icon size={16} aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="inline-block text-[9px] font-bold uppercase tracking-wider text-[#6E7B77] mb-0.5">
                {config.label}
              </span>
              <p
                className={`text-[13px] leading-tight ${
                  !notif.isRead ? 'font-bold text-[#16221F]' : 'font-medium text-[#52605C]'
                }`}
              >
                {notif.title}
              </p>
            </div>
            {!notif.isRead && (
              <span className="w-2 h-2 rounded-full bg-[#C87D32] shrink-0 mt-2" />
            )}
          </div>
          <p className="text-[12px] text-[#52605C] leading-relaxed mt-1 line-clamp-2">
            {notif.message}
          </p>
          <p className="text-[10px] font-medium text-[#6E7B77] mt-1.5 tabular-nums">
            {relativeTime}
          </p>
        </div>
      </div>
    </button>
  );
};

const NotificationBell = () => {
  const { t } = useTranslation('nav');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    notifications,
    unreadCount,
    isLoading,
    markAsRead,
    markAllAsRead,
    isMarkingAll,
  } = useNotifications();

  const [isOpen, setIsOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const containerRef = useRef<HTMLDivElement>(null);

  const { unreadList, readList } = useMemo(() => {
    const unread = notifications.filter((n) => !n.isRead);
    const read = notifications.filter((n) => n.isRead);
    return { unreadList: unread, readList: read };
  }, [notifications]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const formatRelativeTime = (dateStr: string): string => {
    const date = new Date(dateStr);
    const diffMs = nowMs - date.getTime();
    const diffMin = Math.floor(diffMs / 60_000);
    if (diffMin < 1) return t('notifications.justNow');
    if (diffMin < 60) return t('notifications.minutesAgo', { count: diffMin });
    const diffHour = Math.floor(diffMin / 60);
    if (diffHour < 24) return t('notifications.hoursAgo', { count: diffHour });
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay < 7) return t('notifications.daysAgo', { count: diffDay });
    return formatDateLocale(dateStr);
  };

  const handleClickNotification = async (notif: NotificationItem) => {
    if (!notif.isRead) {
      markAsRead(notif.id);
    }
    if (notif.linkPath) {
      await invalidateQueriesForNotification(queryClient, notif);
      navigate(notif.linkPath);
      setIsOpen(false);
    }
  };

  const handleMarkAllRead = () => {
    if (unreadCount > 0) {
      markAllAsRead();
    }
  };

  const ariaLabel =
    unreadCount > 0
      ? t('notifications.ariaLabelUnread', { count: unreadCount })
      : t('notifications.ariaLabel');

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => {
          setNowMs(Date.now());
          setIsOpen((prev) => !prev);
        }}
        className={`relative w-9 h-9 flex items-center justify-center rounded-[10px] border transition-colors cursor-pointer ${
          unreadCount > 0
            ? 'border-[#F3D4A8] text-[#9E5810] bg-[#FEF4E6] hover:bg-[#FBF0E4]'
            : 'border-[#E2DDD3] bg-[#F6F4EF] text-[#52605C] hover:text-[#16221F] hover:bg-[#EFECE5]'
        }`}
        aria-label={ariaLabel}
        aria-expanded={isOpen}
      >
        <Bell size={17} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center bg-[#B43C32] text-white text-[10px] font-bold rounded-full border-2 border-white tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed right-3 top-[68px] w-[calc(100vw-1.5rem)] max-w-[390px] sm:absolute sm:right-0 sm:top-auto sm:mt-2 sm:w-[400px] bg-white rounded-[14px] shadow-[0_18px_40px_-12px_rgba(20,51,45,0.18)] border border-[#E2DDD3] overflow-hidden z-50">
          <div className="px-4 py-3.5 border-b border-[#E2DDD3] flex justify-between items-center bg-[#F6F4EF]">
            <div>
              <h3 className="font-bold text-[#16221F] text-[14px]">{t('notifications.title')}</h3>
              {unreadCount > 0 ? (
                <p className="text-[11px] text-[#52605C] mt-0.5 tabular-nums">
                  {t('notifications.unreadCount', { count: unreadCount })}
                </p>
              ) : (
                <p className="text-[11px] text-[#6E7B77] mt-0.5">{t('notifications.allRead')}</p>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={isMarkingAll}
                className="text-[11px] font-semibold text-[#14332D] hover:text-[#C87D32] transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {isMarkingAll ? (
                  <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCheck size={12} aria-hidden="true" />
                )}
                {t('notifications.markAllRead')}
              </button>
            )}
          </div>

          <div className="max-h-[400px] overflow-y-auto custom-scrollbar">
            {isLoading ? (
              <div className="p-10 flex flex-col items-center justify-center">
                <Loader2 size={24} className="text-[#6E7B77] animate-spin mb-2" aria-hidden="true" />
                <p className="text-[#52605C] text-[13px]">{t('notifications.loading')}</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-10 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 rounded-[12px] bg-[#EFECE5] flex items-center justify-center mb-3">
                  <Bell size={20} className="text-[#6E7B77]" aria-hidden="true" />
                </div>
                <p className="font-semibold text-[#16221F] text-sm">{t('notifications.empty')}</p>
                <p className="text-xs text-[#52605C] mt-1">{t('notifications.emptySubtitle')}</p>
              </div>
            ) : (
              <div className="divide-y divide-[#EFECE5]">
                {unreadList.map((notif) => (
                  <NotificationRow
                    key={notif.id}
                    notif={notif}
                    relativeTime={formatRelativeTime(notif.createdAt)}
                    onClick={() => void handleClickNotification(notif)}
                  />
                ))}
                {readList.map((notif) => (
                  <NotificationRow
                    key={notif.id}
                    notif={notif}
                    relativeTime={formatRelativeTime(notif.createdAt)}
                    onClick={() => void handleClickNotification(notif)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
