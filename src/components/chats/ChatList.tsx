import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, CheckCheck, Search } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Avatar } from '@/components/UserCard';

const ACTIVE_SWITCHED_ACCOUNT_KEY = 'wasl_active_switched_account_v1';

function readSwitchedAccountId(): string | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_SWITCHED_ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.id === 'string' && parsed.id.trim()
      ? parsed.id.trim()
      : null;
  } catch {
    return null;
  }
}

export default function ChatList({
  className = '',
  onOpen,
}: {
  className?: string;
  onOpen?: (id: string) => void;
}) {
  const { conversations, activeConversationId, openConversation, profile } =
    useAppStore() as Record<string, any>;
  const [query, setQuery] = useState('');
  const [switchedUserId, setSwitchedUserId] = useState<string | null>(() =>
    readSwitchedAccountId()
  );

  useEffect(() => {
    const handleAccountSwitched = (event: Event) => {
      const customEvent = event as CustomEvent<{ id?: string }>;
      const nextId =
        customEvent?.detail?.id && String(customEvent.detail.id).trim()
          ? String(customEvent.detail.id).trim()
          : readSwitchedAccountId();
      setSwitchedUserId(nextId);
      setQuery('');
    };

    window.addEventListener('wasl:account-switched', handleAccountSwitched);
    return () => {
      window.removeEventListener('wasl:account-switched', handleAccountSwitched);
    };
  }, []);

  const currentUserId = switchedUserId || profile?.id || null;

  const handleOpen = useCallback(
    (id: string) => {
      openConversation(id);
      onOpen?.(id);
    },
    [openConversation, onOpen]
  );

  const safeConversations: any[] = Array.isArray(conversations) ? conversations : [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return safeConversations;
    return safeConversations.filter(
      (c: any) =>
        (c.user?.name || '').toLowerCase().includes(q) ||
        (c.user?.username || '').toLowerCase().includes(q)
    );
  }, [safeConversations, query]);

  return (
    <aside
      className={`flex h-full flex-col border-slate-800 md:w-80 md:border-e lg:w-96 ${className}`}
    >
      <div className="space-y-3 p-4">
        <h2 className="text-xl font-bold text-white">المحادثات</h2>
        <div className="relative">
          <Search
            size={16}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث في المحادثات..."
            className="w-full rounded-full border border-slate-700/70 bg-slate-800/60 py-2.5 pr-10 pl-4 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-500/60"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {filtered.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-slate-500">
            لا توجد محادثات مطابقة
          </p>
        )}
        {filtered.map((conv: any) => {
          const msgs = Array.isArray(conv.messages) ? conv.messages : [];
          const last = msgs[msgs.length - 1] as any;
          const active = conv.id === activeConversationId;
          const isFromMe =
            last?.senderId === 'me' ||
            (currentUserId && last?.senderId && String(last.senderId) === String(currentUserId));
          const isRead = Boolean(
            last?.isRead ??
              last?.is_read ??
              last?.readAt ??
              last?.read_at ??
              (conv.unread === 0 && isFromMe)
          );

          return (
            <button
              key={conv.id}
              type="button"
              onClick={() => handleOpen(conv.id)}
              className={`flex w-full items-center gap-3 rounded-xl p-3 text-right transition ${
                active
                  ? 'bg-gradient-to-l from-cyan-600/15 to-purple-600/10'
                  : 'hover:bg-slate-800/60'
              }`}
            >
              <Avatar src={conv.user?.avatar} online={conv.user?.isOnline} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">
                  {conv.user?.name || 'مستخدم وِصل'}
                </p>
                <div className="flex items-center gap-1.5 min-w-0">
                  {last &&
                    isFromMe &&
                    (isRead ? (
                      <span
                        title="تمت القراءة"
                        aria-label="تمت القراءة"
                        className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#4599FF] shrink-0"
                      >
                        <CheckCheck size={14} className="text-[#4599FF]" />
                      </span>
                    ) : (
                      <span
                        title="وصلت"
                        aria-label="وصلت"
                        className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-400 shrink-0"
                      >
                        <Check size={14} className="text-slate-400" />
                      </span>
                    ))}
                  <p
                    className={`truncate text-xs ${
                      isFromMe ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    {last
                      ? `${isFromMe ? 'أنت: ' : ''}${last.text ?? last.body ?? ''}`
                      : 'ابدأ المحادثة الآن'}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="text-[10px] text-slate-500">{last?.createdAt ?? ''}</span>
                {conv.unread > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-white shadow-md shadow-emerald-900/50">
                    {conv.unread}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
