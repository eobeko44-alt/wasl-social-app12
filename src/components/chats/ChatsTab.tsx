import React, { useCallback, useEffect, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { supabase } from '@/lib/supabase';
import ChatList from './ChatList';
import ChatWindow from './ChatWindow';

interface OpenChatEventDetail {
  userId?: string;
  userName?: string;
  avatar?: string;
}

interface ActiveFriendPresence {
  id: string;
  name: string;
  avatar?: string;
}

const ACTIVE_SWITCHED_ACCOUNT_KEY = 'wasl_active_switched_account_v1';

function readSwitchedAccount(): { id?: string; name?: string; avatar?: string } | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_SWITCHED_ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      id: typeof parsed.id === 'string' ? parsed.id : undefined,
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : undefined,
      avatar:
        typeof parsed.avatar === 'string' && parsed.avatar.trim()
          ? parsed.avatar.trim()
          : undefined,
    };
  } catch {
    return null;
  }
}

function isSafeAvatarUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/')
  );
}

export default function ChatsTab() {
  const store = useAppStore() as any;
  const { openConversation } = store;
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');
  const [activeUsers, setActiveUsers] = useState<ActiveFriendPresence[]>([]);
  const [switchedAccount, setSwitchedAccount] = useState<{
    id?: string;
    name?: string;
    avatar?: string;
  } | null>(() => readSwitchedAccount());

  const handleBack = () => setMobileView('list');

  const handleOpen = (id: string) => {
    openConversation(id);
    setMobileView('chat');
  };

  useEffect(() => {
    const onOpenChatEvent = (event: Event) => {
      const customEvent = event as CustomEvent<OpenChatEventDetail>;
      const detail = customEvent.detail;
      if (detail?.userId) {
        openConversation(detail.userId, {
          userName: detail.userName,
          avatar: detail.avatar,
        });
        setMobileView('chat');
      }
    };

    window.addEventListener('wasl-open-chat', onOpenChatEvent);
    return () => {
      window.removeEventListener('wasl-open-chat', onOpenChatEvent);
    };
  }, [openConversation]);

  const currentUserId: string | null =
    switchedAccount?.id ?? store?.currentUser?.id ?? store?.user?.id ?? store?.profile?.id ?? null;
  const currentUserName: string =
    switchedAccount?.name ??
    store?.currentUser?.name ??
    store?.currentUser?.full_name ??
    store?.user?.name ??
    store?.profile?.name ??
    'أنت';
  const currentUserAvatar: string | undefined =
    switchedAccount?.avatar ??
    store?.currentUser?.avatar ??
    store?.currentUser?.avatar_url ??
    store?.user?.avatar ??
    store?.profile?.avatar;

  const loadActive = useCallback(
    async (signal?: { cancelled: boolean }) => {
      const fiveMinutesAgoIso = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, full_name, avatar_url, last_seen')
          .gte('last_seen', fiveMinutesAgoIso)
          .order('last_seen', { ascending: false })
          .limit(20);

        if (!signal?.cancelled && !error && Array.isArray(data)) {
          const list: ActiveFriendPresence[] = data
            .filter((row: any) => row?.id && String(row.id) !== String(currentUserId || ''))
            .map((row: any) => ({
              id: String(row.id),
              name:
                typeof row.full_name === 'string' && row.full_name.trim()
                  ? row.full_name.trim()
                  : 'مستخدم وِصل',
              avatar: isSafeAvatarUrl(row.avatar_url) ? String(row.avatar_url).trim() : undefined,
            }));
          setActiveUsers(list);
        }
      } catch {
        // تجاهل الخطأ لو العمود غير موجود بعد
      }
    },
    [currentUserId]
  );

  useEffect(() => {
    const handleAccountSwitched = (event: Event) => {
      const customEvent = event as CustomEvent<{
        id?: string;
        name?: string;
        avatar?: string;
      }>;
      const nextDetail = customEvent?.detail;
      if (nextDetail?.id || nextDetail?.name) {
        setSwitchedAccount({
          id: nextDetail.id ? String(nextDetail.id) : undefined,
          name: nextDetail.name ? String(nextDetail.name).trim() : undefined,
          avatar:
            typeof nextDetail.avatar === 'string' && nextDetail.avatar.trim()
              ? nextDetail.avatar.trim()
              : undefined,
        });
      } else {
        setSwitchedAccount(readSwitchedAccount());
      }
      setMobileView('list');
    };

    window.addEventListener('wasl:account-switched', handleAccountSwitched);
    return () => {
      window.removeEventListener('wasl:account-switched', handleAccountSwitched);
    };
  }, []);

  useEffect(() => {
    const signal = { cancelled: false };
    void loadActive(signal);
    const interval = window.setInterval(() => void loadActive(signal), 45000);
    return () => {
      signal.cancelled = true;
      window.clearInterval(interval);
    };
  }, [loadActive]);

  const storeConversations: any[] = Array.isArray(store?.conversations)
    ? store.conversations
    : [];

  const onlineFromStore: ActiveFriendPresence[] = storeConversations
    .filter((c: any) => c?.user?.isOnline)
    .map((c: any, i: number) => ({
      id: String(c?.user?.id ?? c?.id ?? `online-${i}`),
      name: String(c?.user?.name || 'صديق وِصل'),
      avatar: isSafeAvatarUrl(c?.user?.avatar) ? String(c.user.avatar) : undefined,
    }));

  const barUsers: ActiveFriendPresence[] =
    activeUsers.length > 0 ? activeUsers : onlineFromStore;

  return (
    <div
      dir="rtl"
      className="mx-auto flex h-[calc(100vh-8rem)] max-w-6xl overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70"
    >
      <div
        className={`w-full md:w-auto md:flex md:flex-col overflow-y-auto ${
          mobileView === 'list' ? 'flex flex-col' : 'hidden'
        }`}
      >
        <div className="flex items-start gap-3.5 overflow-x-auto px-4 py-3 border-b border-slate-800 bg-[#0A0F1C]">
          <div className="flex flex-col items-center gap-1.5 shrink-0 w-16">
            <div className="relative">
              {isSafeAvatarUrl(currentUserAvatar) ? (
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

          {barUsers.map((person) => (
            <button
              key={person.id}
              type="button"
              onClick={() => handleOpen(person.id)}
              className="flex flex-col items-center gap-1.5 shrink-0 w-16 text-center"
            >
              <div className="relative">
                {person.avatar ? (
                  <img
                    src={person.avatar}
                    alt={person.name}
                    loading="lazy"
                    decoding="async"
                    className="h-14 w-14 rounded-full object-cover border border-white/15"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-cyan-600/30 to-purple-600/30 border border-white/15 text-base font-black text-cyan-200">
                    {person.name.slice(0, 1)}
                  </div>
                )}
                <span
                  title="نشط الآن"
                  className="absolute bottom-0.5 left-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-[#0A0F1C]"
                />
              </div>
              <span className="text-[11px] font-bold text-slate-200 truncate w-full text-center">
                {person.name}
              </span>
            </button>
          ))}
        </div>

        <div className="flex-1">
          <ChatList className="md:border-e" onOpen={handleOpen} />
        </div>
      </div>

      <div
        className={`flex-1 md:flex ${
          mobileView === 'chat' ? 'flex' : 'hidden'
        }`}
      >
        <ChatWindow onBack={handleBack} />
      </div>
    </div>
  );
}
