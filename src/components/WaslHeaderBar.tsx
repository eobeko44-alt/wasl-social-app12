import React, { useEffect, useState } from 'react';
import { Check, CheckCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export interface ChatThreadItem {
  id: string;
  peerId?: string;
  peerName: string;
  peerAvatar?: string;
  lastMessage?: string;
  lastMessageTime?: string;
  unreadCount?: number;
  isLastMessageFromMe?: boolean;
  isReadByPeer?: boolean;
  isDelivered?: boolean;
  lastSeen?: string | null;
}

interface ActiveFriendPresence {
  id: string;
  name: string;
  avatar?: string;
  isOnline: boolean;
  lastSeenLabel?: string;
}

interface WaslChatsPresenceBarProps {
  currentUserId?: string | null;
  currentUserName?: string;
  currentUserAvatar?: string;
  chats?: ChatThreadItem[];
  onSelectChat?: (chat: ChatThreadItem) => void;
}

const ONLINE_WINDOW_MS = 5 * 60 * 1000;

function isRecentlyActive(lastSeen?: string | null): boolean {
  if (!lastSeen) return false;
  const ts = new Date(lastSeen).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= ONLINE_WINDOW_MS;
}

function formatLastSeenShort(lastSeen?: string | null): string {
  if (!lastSeen) return '';
  const ts = new Date(lastSeen).getTime();
  if (Number.isNaN(ts)) return '';
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 60) return `${diffMin} د`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs} س`;
  return 'أمس';
}

function isSafeUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const t = url.trim();
  return (
    t.startsWith('http://') ||
    t.startsWith('https://') ||
    t.startsWith('data:image/') ||
    t.startsWith('blob:') ||
    t.startsWith('/')
  );
}

export function MessageReadReceipt({
  isFromMe,
  isRead,
  isDelivered = true,
}: {
  isFromMe?: boolean;
  isRead?: boolean;
  isDelivered?: boolean;
}) {
  if (!isFromMe) return null;

  if (isRead) {
    return (
      <span
        title="تمت القراءة"
        aria-label="تمت القراءة"
        className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#4599FF]"
      >
        <CheckCheck size={14} className="text-[#4599FF]" />
        <span>تمت القراءة</span>
      </span>
    );
  }

  if (isDelivered) {
    return (
      <span
        title="تم التوصيل"
        aria-label="تم التوصيل"
        className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-400"
      >
        <CheckCheck size={14} className="text-slate-400" />
        <span>وصلت</span>
      </span>
    );
  }

  return (
    <span
      title="تم الإرسال"
      aria-label="تم الإرسال"
      className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-400"
    >
      <Check size={14} className="text-slate-400" />
      <span>أُرسلت</span>
    </span>
  );
}

export function WaslChatsPresenceBar({
  currentUserId,
  currentUserName = 'أنت',
  currentUserAvatar,
  chats = [],
  onSelectChat,
}: WaslChatsPresenceBarProps) {
  const [activeUsers, setActiveUsers] = useState<ActiveFriendPresence[]>([]);

  useEffect(() => {
    if (!currentUserId) return;

    const pingPresence = () => {
      void supabase
        .from('profiles')
        .update({ last_seen: new Date().toISOString() })
        .eq('id', currentUserId);
    };

    pingPresence();
    const interval = window.setInterval(pingPresence, 60000);
    return () => window.clearInterval(interval);
  }, [currentUserId]);

  useEffect(() => {
    let cancelled = false;

    const loadActiveProfiles = async () => {
      try {
        const thresholdIso = new Date(Date.now() - ONLINE_WINDOW_MS).toISOString();
        const { data, error } = await supabase
          .from('profiles')
          .select('id, full_name, avatar_url, last_seen')
          .gte('last_seen', thresholdIso)
          .order('last_seen', { ascending: false })
          .limit(20);

        if (!cancelled && !error && Array.isArray(data)) {
          const mapped: ActiveFriendPresence[] = data
            .filter((row: any) => row?.id && row.id !== currentUserId)
            .map((row: any) => ({
              id: String(row.id),
              name:
                typeof row.full_name === 'string' && row.full_name.trim()
                  ? row.full_name.trim()
                  : 'مستخدم وِصل',
              avatar: isSafeUrl(row.avatar_url) ? String(row.avatar_url).trim() : undefined,
              isOnline: true,
            }));
          setActiveUsers(mapped);
        }
      } catch {
        // تجاهل
      }
    };

    void loadActiveProfiles();
    const timer = window.setInterval(() => void loadActiveProfiles(), 45000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [currentUserId]);

  const fallbackFromChats: ActiveFriendPresence[] = chats
    .filter((c) => c.peerId && c.peerId !== currentUserId)
    .map((c) => ({
      id: String(c.peerId),
      name: c.peerName,
      avatar: isSafeUrl(c.peerAvatar) ? c.peerAvatar : undefined,
      isOnline: isRecentlyActive(c.lastSeen),
      lastSeenLabel: formatLastSeenShort(c.lastSeen),
    }));

  const stripUsers: ActiveFriendPresence[] =
    activeUsers.length > 0
      ? activeUsers
      : fallbackFromChats.filter((u) => u.isOnline);

  return (
    <div dir="rtl" className="w-full bg-[#0A0F1C] text-slate-100 select-none">
      {/* 1. شريط الأصدقاء النشطين العلوي */}
      <div className="flex items-start gap-3.5 overflow-x-auto px-4 py-3 border-b border-slate-800/90">
        {/* بطاقة المستخدم الحالي النشط */}
        <div className="flex flex-col items-center gap-1.5 shrink-0 w-16">
          <div className="relative">
            {isSafeUrl(currentUserAvatar) ? (
              <img
                src={currentUserAvatar}
                alt={currentUserName}
                loading="lazy"
                decoding="async"
                className="h-14 w-14 rounded-full object-cover border border-white/15"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-800 border border-white/15 text-base font-black text-cyan-300">
                {(currentUserName || 'أ').slice(0, 1)}
              </div>
            )}
            <span
              title="نشط الآن"
              className="absolute bottom-0.5 left-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-[#0A0F1C]"
            />
          </div>
          <span className="text-[11px] font-bold text-slate-200 truncate w-full text-center">
            أنت
          </span>
        </div>

        {/* الأصدقاء النشطون حالياً */}
        {stripUsers.map((user) => (
          <div
            key={user.id}
            className="flex flex-col items-center gap-1.5 shrink-0 w-16"
          >
            <div className="relative">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  loading="lazy"
                  decoding="async"
                  className="h-14 w-14 rounded-full object-cover border border-white/15"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-cyan-600/30 to-purple-600/30 border border-white/15 text-base font-black text-cyan-200">
                  {user.name.slice(0, 1)}
                </div>
              )}
              <span
                title="نشط الآن"
                className="absolute bottom-0.5 left-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-[#0A0F1C]"
              />
            </div>
            <span className="text-[11px] font-bold text-slate-200 truncate w-full text-center">
              {user.name}
            </span>
          </div>
        ))}
      </div>

      {/* 2. قائمة المحادثات مع نقطة النشاط الخضراء وعلامة قراءة الرسالة */}
      {chats.length > 0 && (
        <div className="divide-y divide-white/5">
          {chats.map((chat) => {
            const peerOnline = isRecentlyActive(chat.lastSeen);
            const avatarSrc = isSafeUrl(chat.peerAvatar) ? chat.peerAvatar : undefined;

            return (
              <button
                key={chat.id}
                type="button"
                onClick={() => onSelectChat?.(chat)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-right hover:bg-slate-900/60 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    {avatarSrc ? (
                      <img
                        src={avatarSrc}
                        alt={chat.peerName}
                        loading="lazy"
                        decoding="async"
                        className="h-12 w-12 rounded-full object-cover border border-white/15"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-800 border border-white/15 text-sm font-black text-cyan-300">
                        {chat.peerName.slice(0, 1)}
                      </div>
                    )}
                    {peerOnline && (
                      <span
                        title="نشط الآن"
                        className="absolute bottom-0 left-0 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-[#0A0F1C]"
                      />
                    )}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-white truncate">
                        {chat.peerName}
                      </span>
                      {peerOnline && (
                        <span className="text-[10px] font-bold text-emerald-400">
                          نشط الآن
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <MessageReadReceipt
                        isFromMe={chat.isLastMessageFromMe}
                        isRead={chat.isReadByPeer}
                        isDelivered={chat.isDelivered}
                      />
                      <span className="truncate">
                        {chat.lastMessage || 'ابدأ المحادثة الآن'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  {chat.lastMessageTime && (
                    <span className="text-[10px] text-slate-400">
                      {chat.lastMessageTime}
                    </span>
                  )}
                  {typeof chat.unreadCount === 'number' && chat.unreadCount > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[10px] font-black text-white">
                      {chat.unreadCount}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
