import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Image as ImageIcon,
  Music,
  UserPlus,
  MapPin,
  Smile,
  MessageCircle,
  Calendar,
  Video,
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldCheck,
  Lock,
  KeyRound,
  UserCog,
  CheckCircle2,
  SlidersHorizontal,
  Trash2,
  X,
  MoreHorizontal,
  Bell,
  Heart,
  UserCheck,
  Check,
  BadgeCheck,
  Settings,
  Camera,
  ChevronDown,
  Eye,
  Plus,
  Share2,
  ThumbsUp,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { activateUser } from '@/store/useAppStore';

export type WaslTabKey =
  | 'feed'
  | 'chats'
  | 'contacts'
  | 'notifications'
  | 'reels'
  | 'profile';

export interface StoryItem {
  id: string;
  title: string;
  image?: string;
  mediaType?: 'image' | 'video';
  badgeCount?: number;
  isCreate?: boolean;
  isMusic?: boolean;
  storyType?: 'text' | 'music' | 'camera' | 'media';
  content?: string;
  musicTitle?: string;
  themeId?: string;
  viewsCount?: number;
}

export interface FriendItem {
  id: string;
  name: string;
  avatar?: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  actor_name: string;
  actor_avatar?: string | null;
  type: 'like' | 'comment' | 'friend_request';
  message: string;
  preview_text?: string | null;
  sender_id?: string | null;
  is_read: boolean;
  created_at: string;
}

interface SwitchableAccount {
  id: string;
  name: string;
  avatar?: string;
  phoneOrEmail?: string;
  unreadCount?: number;
  lastUsedAt: number;
}

interface ReelEntry {
  id: string;
  user_id?: string | null;
  author: string;
  authorAvatar?: string;
  caption: string;
  likes: number;
  comments: number;
  shares: number;
  videoUrl: string;
  created_at?: string;
}

interface WaslHeaderBarProps {
  activeTab: WaslTabKey;
  onSelectTab: (tab: WaslTabKey) => void;
  unreadChatsCount?: number;
  currentUserName?: string;
  userAvatar?: string;
  friends?: FriendItem[];
  stories?: StoryItem[];
  onCreateStorySubmit?: (storyText: string, storyImage?: string) => void;
  onCreatePostSubmit?: (postText: string, postImage?: string) => void;
  onSelectStory?: (story: StoryItem) => void;
  onSelectFriend?: (friend: FriendItem) => void;
  onOpenSwitchAccount?: () => void;
  onLogout?: () => void;
}

const FOUNDER_USER_IDS = new Set<string>([
  '9925c38d-c91d-47b6-9da2-f9042d4142d4',
]);

const REELS_LOCAL_CACHE_KEY = 'wasl_persisted_reels_v1';

function formatCompactCount(num: number): string {
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1).replace(/\.0$/, '')} مليون`;
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(0)} ألف`;
  }
  return String(num);
}

export function isVerifiedFounderId(userId?: string | null): boolean {
  if (!userId || typeof userId !== 'string') return false;
  return FOUNDER_USER_IDS.has(userId.trim());
}

export function VerifiedBlueBadge({ size = 15 }: { size?: number }) {
  return (
    <span
      title="حساب موثّق رسمياً"
      aria-label="حساب موثّق رسمياً"
      className="inline-flex items-center justify-center shrink-0 text-[#1877F2]"
    >
      <BadgeCheck size={size} className="fill-[#1877F2] text-white" />
    </span>
  );
}

const MEDIA_BUCKET = 'wasl-media';
const PRIVACY_STORAGE_KEY = 'wasl_account_is_public_v1';
const DARK_MODE_STORAGE_KEY = 'wasl_dark_mode_v1';
const LANG_STORAGE_KEY = 'wasl_lang_v1';
const SAVED_ACCOUNTS_KEY = 'wasl_saved_accounts_v1';
const ACTIVE_SWITCHED_ACCOUNT_KEY = 'wasl_active_switched_account_v1';
const NAME_COOLDOWN_DAYS = 7;
const NAME_COOLDOWN_MS = NAME_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

const BG_THEMES = [
  { id: 'none', label: 'افتراضي', className: 'bg-transparent text-white' },
  {
    id: 'sunset',
    label: 'غروب',
    className:
      'bg-gradient-to-br from-amber-500 via-orange-500 to-pink-600 text-white rounded-2xl p-4 min-h-[135px] flex items-center',
  },
  {
    id: 'violet',
    label: 'بنفسجي',
    className:
      'bg-gradient-to-br from-purple-500 to-indigo-600 text-white rounded-2xl p-4 min-h-[135px] flex items-center',
  },
  {
    id: 'berry',
    label: 'توتي',
    className:
      'bg-gradient-to-br from-pink-600 via-rose-600 to-purple-700 text-white rounded-2xl p-4 min-h-[135px] flex items-center',
  },
  {
    id: 'dark',
    label: 'داكن',
    className:
      'bg-slate-950 text-white rounded-2xl p-4 min-h-[135px] flex items-center border border-slate-700',
  },
  {
    id: 'crimson',
    label: 'قرمزي',
    className:
      'bg-gradient-to-br from-rose-600 to-red-700 text-white rounded-2xl p-4 min-h-[135px] flex items-center',
  },
  {
    id: 'neon',
    label: 'نيون',
    className:
      'bg-gradient-to-br from-fuchsia-600 to-purple-700 text-white rounded-2xl p-4 min-h-[135px] flex items-center',
  },
  {
    id: 'light',
    label: 'أبيض',
    className: 'bg-white text-slate-900 rounded-2xl p-4 min-h-[135px] flex items-center',
  },
];

const SWATCH_COLORS: Record<string, string> = {
  none: 'bg-slate-800 border border-slate-600',
  sunset: 'bg-gradient-to-tr from-amber-500 to-pink-500',
  violet: 'bg-purple-500',
  berry: 'bg-gradient-to-tr from-pink-600 to-purple-700',
  dark: 'bg-black border border-slate-600',
  crimson: 'bg-rose-600',
  neon: 'bg-fuchsia-600',
  light: 'bg-white',
};

const TEXT_STORY_THEMES: {
  id: 'blue' | 'orange' | 'red' | 'coral' | 'mint' | 'magenta' | 'dark' | 'indigo';
  bgClass: string;
  swatchClass: string;
}[] = [
  { id: 'blue', bgClass: 'bg-[#4A89DC]', swatchClass: 'bg-[#4A89DC]' },
  { id: 'orange', bgClass: 'bg-[#F39C12]', swatchClass: 'bg-[#F39C12]' },
  { id: 'red', bgClass: 'bg-[#E74C3C]', swatchClass: 'bg-[#E74C3C]' },
  {
    id: 'coral',
    bgClass: 'bg-gradient-to-br from-rose-400 to-amber-400',
    swatchClass: 'bg-gradient-to-tr from-rose-400 to-amber-400',
  },
  {
    id: 'mint',
    bgClass: 'bg-gradient-to-br from-emerald-400 to-sky-400',
    swatchClass: 'bg-gradient-to-tr from-emerald-400 to-sky-400',
  },
  { id: 'magenta', bgClass: 'bg-[#E040FB]', swatchClass: 'bg-[#E040FB]' },
  { id: 'dark', bgClass: 'bg-[#121417]', swatchClass: 'bg-[#121417] border border-white/30' },
  {
    id: 'indigo',
    bgClass: 'bg-gradient-to-br from-indigo-600 to-rose-500',
    swatchClass: 'bg-gradient-to-tr from-indigo-600 to-rose-500',
  },
];

const STORY_BG_STYLES: Record<string, string> = {
  blue: 'from-[#4A89DC] to-[#357ABD]',
  orange: 'from-[#F39C12] to-[#E67E22]',
  red: 'from-[#E74C3C] to-[#C0392B]',
  coral: 'from-rose-400 to-amber-400',
  mint: 'from-emerald-400 to-sky-400',
  magenta: 'from-fuchsia-500 to-purple-600',
  dark: 'from-slate-900 via-slate-950 to-black',
  indigo: 'from-indigo-600 to-rose-500',
  sunset: 'from-amber-500 via-orange-500 to-pink-600',
  violet: 'from-purple-600 via-indigo-600 to-blue-700',
  berry: 'from-pink-600 via-rose-600 to-purple-700',
  neon: 'from-cyan-600 via-teal-600 to-purple-700',
};

function isValidAvatarUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('data:video/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/')
  );
}

function readCachedReels(): ReelEntry[] {
  try {
    const raw = localStorage.getItem(REELS_LOCAL_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item: any) =>
          item &&
          typeof item.videoUrl === 'string' &&
          (item.videoUrl.startsWith('http://') || item.videoUrl.startsWith('https://'))
      )
      .map((item: any, idx: number) => ({
        id: String(item.id || `reel-cached-${idx}`),
        user_id: item.user_id || null,
        author: String(item.author || 'مستخدم وِصل').trim() || 'مستخدم وِصل',
        authorAvatar: isValidAvatarUrl(item.authorAvatar)
          ? String(item.authorAvatar).trim()
          : undefined,
        caption: String(item.caption || 'مقطع ريلز').trim() || 'مقطع ريلز',
        likes: typeof item.likes === 'number' ? item.likes : 0,
        comments: typeof item.comments === 'number' ? item.comments : 0,
        shares: typeof item.shares === 'number' ? item.shares : 0,
        videoUrl: String(item.videoUrl).trim(),
        created_at: item.created_at,
      }));
  } catch {
    return [];
  }
}

function writeCachedReels(list: ReelEntry[]): void {
  try {
    const permanentOnly = list.filter(
      (r) => r.videoUrl.startsWith('http://') || r.videoUrl.startsWith('https://')
    );
    localStorage.setItem(REELS_LOCAL_CACHE_KEY, JSON.stringify(permanentOnly.slice(0, 30)));
  } catch {
    // تجاهل
  }
}

function formatNotificationTime(isoDate: string): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return 'الآن';
  const diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'الآن';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} د`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs} س`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 7) return `${diffDays} ي`;
  const diffWeeks = Math.floor(diffDays / 7);
  return `${diffWeeks} أ`;
}

function isTodayNotification(isoDate: string): boolean {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function getScopedProfileKey(uid: string | null): string {
  return `wasl_account_profile_${uid || 'guest'}`;
}

function getScopedNameLockKey(uid: string | null): string {
  return `wasl_account_name_lock_${uid || 'guest'}`;
}

function readScopedAccountProfile(uid: string | null): {
  name: string;
  avatar?: string;
  lastNameChangedAt: number | null;
} {
  if (!uid) {
    return { name: '', avatar: undefined, lastNameChangedAt: null };
  }
  try {
    const raw = localStorage.getItem(getScopedProfileKey(uid));
    const lockRaw = localStorage.getItem(getScopedNameLockKey(uid));
    const parsedLock = lockRaw ? Number(lockRaw) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      const n =
        typeof parsed?.name === 'string'
          ? parsed.name.trim()
          : typeof parsed?.full_name === 'string'
            ? parsed.full_name.trim()
            : '';
      const av = isValidAvatarUrl(parsed?.avatar || parsed?.avatar_url)
        ? String(parsed.avatar || parsed.avatar_url).trim()
        : undefined;
      return {
        name: n,
        avatar: av,
        lastNameChangedAt:
          typeof parsedLock === 'number' && !Number.isNaN(parsedLock) && parsedLock > 0
            ? parsedLock
            : null,
      };
    }
  } catch {
    // تجاهل
  }
  return { name: '', avatar: undefined, lastNameChangedAt: null };
}

function writeScopedAccountProfile(
  uid: string | null,
  data: { name?: string; avatar?: string; lastNameChangedAt?: number | null }
): void {
  if (!uid) return;
  try {
    const key = getScopedProfileKey(uid);
    const prevRaw = localStorage.getItem(key);
    const prev = prevRaw ? JSON.parse(prevRaw) : {};
    const nextName = data.name !== undefined ? data.name.trim() : prev.name || '';
    const nextAvatar =
      data.avatar !== undefined
        ? isValidAvatarUrl(data.avatar)
          ? data.avatar.trim()
          : undefined
        : prev.avatar;

    localStorage.setItem(
      key,
      JSON.stringify({
        ...prev,
        id: uid,
        name: nextName,
        full_name: nextName,
        avatar: nextAvatar || null,
        avatar_url: nextAvatar || null,
      })
    );

    if (typeof data.lastNameChangedAt === 'number' && data.lastNameChangedAt > 0) {
      localStorage.setItem(getScopedNameLockKey(uid), String(data.lastNameChangedAt));
    }
  } catch {
    // تجاهل
  }
}

function readLocalSavedAccounts(): SwitchableAccount[] {
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item: any, idx: number) => ({
        id: String(item?.id || `acc-${idx}`),
        name: String(item?.name || 'مستخدم وِصل').trim() || 'مستخدم وِصل',
        avatar: isValidAvatarUrl(item?.avatar) ? String(item.avatar).trim() : undefined,
        phoneOrEmail:
          typeof item?.phoneOrEmail === 'string' && item.phoneOrEmail.trim()
            ? item.phoneOrEmail.trim()
            : typeof item?.emailOrPhone === 'string' && item.emailOrPhone.trim()
              ? item.emailOrPhone.trim()
              : undefined,
        unreadCount:
          typeof item?.unreadCount === 'number' && item.unreadCount > 0
            ? item.unreadCount
            : 0,
        lastUsedAt: typeof item?.lastUsedAt === 'number' ? item.lastUsedAt : Date.now(),
      }))
      .sort((a, b) => b.lastUsedAt - a.lastUsedAt);
  } catch {
    return [];
  }
}

function writeLocalSavedAccounts(list: SwitchableAccount[]): void {
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(list.slice(0, 15)));
  } catch {
    // تجاهل
  }
}

function readActiveSwitchedAccount(): { id: string; name: string; avatar?: string } | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SWITCHED_ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.id || !parsed?.name) return null;
    return {
      id: String(parsed.id),
      name: String(parsed.name).trim(),
      avatar: isValidAvatarUrl(parsed.avatar) ? String(parsed.avatar).trim() : undefined,
    };
  } catch {
    return null;
  }
}

function getNameCooldownInfo(lastChangedAt: number | null): {
  isLocked: boolean;
  remainingLabel: string;
} {
  if (!lastChangedAt) {
    return { isLocked: false, remainingLabel: '' };
  }
  const elapsed = Date.now() - lastChangedAt;
  if (elapsed >= NAME_COOLDOWN_MS) {
    return { isLocked: false, remainingLabel: '' };
  }
  const remainingMs = NAME_COOLDOWN_MS - elapsed;
  const totalHours = Math.ceil(remainingMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;

  if (days > 0 && hours > 0) {
    return {
      isLocked: true,
      remainingLabel: `${days} يوم و${hours} ساعة`,
    };
  }
  if (days > 0) {
    return {
      isLocked: true,
      remainingLabel: `${days} ${days === 1 ? 'يوم' : 'أيام'}`,
    };
  }
  return {
    isLocked: true,
    remainingLabel: `${Math.max(1, totalHours)} ساعة`,
  };
}

export function WaslHeaderBar({
  activeTab,
  onSelectTab,
  unreadChatsCount = 0,
  currentUserName = '',
  userAvatar,
  friends = [],
  stories = [
    { id: 'create', title: 'إنشاء قصة', isCreate: true },
    { id: 'music', title: 'موسيقى', isMusic: true },
  ],
  onCreateStorySubmit,
  onCreatePostSubmit,
  onSelectStory,
  onSelectFriend,
  onOpenSwitchAccount,
  onLogout,
}: WaslHeaderBarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [globalAccounts, setGlobalAccounts] = useState<FriendItem[]>([]);
  const [searchingAccounts, setSearchingAccounts] = useState(false);
  const searchReqRef = useRef(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [notifMenuId, setNotifMenuId] = useState<string | null>(null);
  const [notifSearchOpen, setNotifSearchOpen] = useState(false);
  const [notifFilterQuery, setNotifFilterQuery] = useState('');

  const [reels, setReels] = useState<ReelEntry[]>(() => readCachedReels());
  const [loadingReels, setLoadingReels] = useState(false);
  const [uploadingReel, setUploadingReel] = useState(false);
  const [likedReelIds, setLikedReelIds] = useState<Record<string, boolean>>({});
  const [followedReelAuthors, setFollowedReelAuthors] = useState<Record<string, boolean>>({});
  const [expandedReelCaptions, setExpandedReelCaptions] = useState<Record<string, boolean>>({});
  const [reelSearchOpen, setReelSearchOpen] = useState(false);
  const [reelFilterQuery, setReelFilterQuery] = useState('');
  const [reelNotice, setReelNotice] = useState('');
  const [activePlayingReelId, setActivePlayingReelId] = useState<string | null>(null);

  const videoRefsMap = useRef<Record<string, HTMLVideoElement | null>>({});
  const reelArticleRefsMap = useRef<Record<string, HTMLElement | null>>({});

  const [tabPulse, setTabPulse] = useState(false);
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    setTabPulse(true);
    const t = window.setTimeout(() => setTabPulse(false), 250);
    return () => window.clearTimeout(t);
  }, [activeTab]);

  const [switchModalOpen, setSwitchModalOpen] = useState(false);
  const [switchAccountsList, setSwitchAccountsList] = useState<SwitchableAccount[]>([]);
  const [switchManageMode, setSwitchManageMode] = useState(false);

  const [currentUid, setCurrentUid] = useState<string | null>(() => {
    const activeSwitched = readActiveSwitchedAccount();
    return activeSwitched?.id || null;
  });
  const [overrideName, setOverrideName] = useState<string>(() => {
    const activeSwitched = readActiveSwitchedAccount();
    return activeSwitched?.name || '';
  });
  const [overrideAvatar, setOverrideAvatar] = useState<string | undefined>(() => {
    const activeSwitched = readActiveSwitchedAccount();
    return activeSwitched?.avatar;
  });
  const [lastNameChangedAt, setLastNameChangedAt] = useState<number | null>(null);

  const [cloudStories, setCloudStories] = useState<StoryItem[]>([]);
  const [viewingStory, setViewingStory] = useState<StoryItem | null>(null);
  const [storyViewsCount, setStoryViewsCount] = useState<number>(0);
  const [storyViewersList, setStoryViewersList] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const activeSwitched = readActiveSwitchedAccount();
      const uid = activeSwitched?.id || data?.session?.user?.id || null;
      setCurrentUid(uid);
      if (uid) {
        const scoped = readScopedAccountProfile(uid);
        if (scoped.lastNameChangedAt) setLastNameChangedAt(scoped.lastNameChangedAt);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const activeSwitched = readActiveSwitchedAccount();
      const uid = activeSwitched?.id || session?.user?.id || null;
      setCurrentUid(uid);
      if (activeSwitched?.name) {
        setOverrideName(activeSwitched.name);
        setOverrideAvatar(activeSwitched.avatar);
      } else if (!session) {
        setOverrideName('');
        setOverrideAvatar(undefined);
      }
      if (uid) {
        const scoped = readScopedAccountProfile(uid);
        setLastNameChangedAt(scoped.lastNameChangedAt);
      } else {
        setLastNameChangedAt(null);
      }
    });

    const onAccountSwitched = (ev: Event) => {
      const ce = ev as CustomEvent<{ id?: string; name?: string; avatar?: string }>;
      const detail = ce?.detail || readActiveSwitchedAccount();
      if (detail?.id) {
        setCurrentUid(detail.id);
      }
      if (detail?.name) {
        setOverrideName(detail.name);
        setOverrideAvatar(isValidAvatarUrl(detail.avatar) ? detail.avatar : undefined);
      }
    };

    window.addEventListener('wasl:account-switched', onAccountSwitched);

    return () => {
      active = false;
      subscription.unsubscribe();
      window.removeEventListener('wasl:account-switched', onAccountSwitched);
    };
  }, []);

  const effectiveName = overrideName || currentUserName || 'حساب وِصل';
  const effectiveAvatar = isValidAvatarUrl(overrideAvatar || userAvatar)
    ? (overrideAvatar || userAvatar)!.trim()
    : undefined;
  const isCurrentUserVerified = isVerifiedFounderId(currentUid);

  const mapDbReelRow = (row: any): ReelEntry | null => {
    const vUrl = typeof row?.video_url === 'string' ? row.video_url.trim() : '';
    if (!vUrl) return null;
    return {
      id: String(row.id),
      user_id: row.user_id ? String(row.user_id) : null,
      author:
        typeof row.author_name === 'string' && row.author_name.trim()
          ? row.author_name.trim()
          : 'مستخدم وِصل',
      authorAvatar: isValidAvatarUrl(row.author_avatar)
        ? String(row.author_avatar).trim()
        : undefined,
      caption:
        typeof row.caption === 'string' && row.caption.trim()
          ? row.caption.trim()
          : 'مقطع ريلز',
      likes: typeof row.likes_count === 'number' ? row.likes_count : 0,
      comments: typeof row.comments_count === 'number' ? row.comments_count : 0,
      shares: typeof row.shares_count === 'number' ? row.shares_count : 0,
      videoUrl: vUrl,
      created_at: row.created_at,
    };
  };

  const fetchPersistedReels = async () => {
    setLoadingReels(true);
    try {
      const { data, error } = await supabase
        .from('reels')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40);

      if (!error && Array.isArray(data)) {
        const mapped = data
          .map(mapDbReelRow)
          .filter((item): item is ReelEntry => item !== null);
        setReels(mapped);
        writeCachedReels(mapped);
      }
    } catch {
      // نبقي على الكاش المحلي في حال انقطاع الاتصال
    } finally {
      setLoadingReels(false);
    }
  };

  useEffect(() => {
    void fetchPersistedReels();

    const channel = supabase
      .channel('wasl-reels-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'reels',
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = mapDbReelRow(payload.new);
            if (!incoming) return;
            setReels((prev) => {
              const withoutTempOrDup = prev.filter(
                (r) => r.id !== incoming.id && r.videoUrl !== incoming.videoUrl
              );
              const next = [incoming, ...withoutTempOrDup];
              writeCachedReels(next);
              return next;
            });
          } else if (payload.eventType === 'UPDATE') {
            const updated = mapDbReelRow(payload.new);
            if (!updated) return;
            setReels((prev) => {
              const next = prev.map((r) => (r.id === updated.id ? updated : r));
              writeCachedReels(next);
              return next;
            });
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id?: string })?.id;
            if (!deletedId) return;
            setReels((prev) => {
              const next = prev.filter((r) => r.id !== String(deletedId));
              writeCachedReels(next);
              return next;
            });
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentUid]);

  useEffect(() => {
    if (activeTab === 'reels') {
      void fetchPersistedReels();
    } else {
      Object.values(videoRefsMap.current).forEach((vid) => {
        if (vid && !vid.paused) {
          vid.pause();
        }
      });
      setActivePlayingReelId(null);
    }
  }, [activeTab]);

  const pauseAllOtherReels = (keepReelId: string | null) => {
    Object.entries(videoRefsMap.current).forEach(([id, vid]) => {
      if (vid && id !== keepReelId && !vid.paused) {
        vid.pause();
      }
    });
  };

  const focusAndPlayReel = (reelId: string) => {
    pauseAllOtherReels(reelId);
    setActivePlayingReelId(reelId);
    const targetVid = videoRefsMap.current[reelId];
    if (targetVid && targetVid.paused) {
      void targetVid.play().catch(() => {
        // بعض المتصفحات تتطلب تفاعل المستخدم المباشر لتشغيل الصوت
      });
    }
  };

  const filteredReels = reels.filter((r) => {
    const q = reelFilterQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      r.author.toLowerCase().includes(q) || r.caption.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if (activeTab !== 'reels' || filteredReels.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestId: string | null = null;
        let bestRatio = 0.55;

        entries.forEach((entry) => {
          const rid = entry.target.getAttribute('data-reel-id');
          if (!rid) return;
          if (entry.isIntersecting && entry.intersectionRatio >= bestRatio) {
            bestRatio = entry.intersectionRatio;
            bestId = rid;
          }
        });

        if (bestId) {
          pauseAllOtherReels(bestId);
          setActivePlayingReelId(bestId);
          const el = videoRefsMap.current[bestId];
          if (el && el.paused) {
            void el.play().catch(() => {
              // تجاهل إذا منع المتصفح التشغيل التلقائي
            });
          }
        }
      },
      { threshold: [0.25, 0.55, 0.8] }
    );

    filteredReels.forEach((reel) => {
      const node = reelArticleRefsMap.current[reel.id];
      if (node) observer.observe(node);
    });

    return () => {
      observer.disconnect();
    };
  }, [activeTab, filteredReels]);

  const handleUploadReelFile = async (file: File) => {
    if (!file || uploadingReel) return;
    setUploadingReel(true);
    setReelNotice('جاري رفع مقطع الريلز...');

    const cleanCaption = file.name.replace(/\.[^/.]+$/, '').trim() || 'مقطع ريلز';
    const tempId = `reel-local-${Date.now()}`;
    const previewUrl = URL.createObjectURL(file);

    pauseAllOtherReels(tempId);
    setActivePlayingReelId(tempId);

    const optimisticEntry: ReelEntry = {
      id: tempId,
      user_id: currentUid,
      author: effectiveName || 'مستخدم وِصل',
      authorAvatar: effectiveAvatar,
      caption: cleanCaption,
      likes: 0,
      comments: 0,
      shares: 0,
      videoUrl: previewUrl,
    };

    setReels((prev) => [optimisticEntry, ...prev]);

    try {
      const uidFolder = currentUid || 'public';
      const rawExt = (file.name.split('.').pop() || 'mp4').replace(/[^a-zA-Z0-9]/g, '');
      const storagePath = `reels/${uidFolder}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${rawExt || 'mp4'}`;

      const { error: uploadError } = await supabase.storage
        .from(MEDIA_BUCKET)
        .upload(storagePath, file, {
          contentType: file.type || 'video/mp4',
          upsert: false,
        });

      if (uploadError) {
        setReelNotice('تعذر رفع الفيديو إلى التخزين السحابي، تأكد من صلاحيات Bucket.');
        window.setTimeout(() => setReelNotice(''), 3000);
        return;
      }

      const { data: pubData } = supabase.storage
        .from(MEDIA_BUCKET)
        .getPublicUrl(storagePath);

      const permanentUrl = pubData?.publicUrl || '';
      if (!permanentUrl) {
        setReelNotice('تعذر الحصول على رابط الفيديو بعد الرفع');
        window.setTimeout(() => setReelNotice(''), 2500);
        return;
      }

      const { data: insertedRow, error: insertError } = await supabase
        .from('reels')
        .insert({
          user_id: currentUid,
          author_name: effectiveName || 'مستخدم وِصل',
          author_avatar: effectiveAvatar || null,
          caption: cleanCaption,
          video_url: permanentUrl,
          likes_count: 0,
          comments_count: 0,
          shares_count: 0,
        })
        .select('*')
        .maybeSingle();

      const savedReel: ReelEntry =
        (!insertError && insertedRow && mapDbReelRow(insertedRow)) || {
          ...optimisticEntry,
          id: insertedRow?.id ? String(insertedRow.id) : tempId,
          videoUrl: permanentUrl,
        };

      setReels((prev) => {
        const next = [
          savedReel,
          ...prev.filter((r) => r.id !== tempId && r.id !== savedReel.id),
        ];
        writeCachedReels(next);
        return next;
      });

      setActivePlayingReelId(savedReel.id);
      pauseAllOtherReels(savedReel.id);
      setReelNotice('تم نشر مقطع الريلز وحفظه لجميع الحسابات');
      window.setTimeout(() => setReelNotice(''), 2200);
    } catch {
      setReelNotice('حدث خطأ أثناء رفع الفيديو');
      window.setTimeout(() => setReelNotice(''), 2500);
    } finally {
      setUploadingReel(false);
    }
  };

  useEffect(() => {
    const cleanName = (effectiveName || '').trim();
    if (!cleanName || cleanName === 'حساب وِصل') return;

    const currentList = readLocalSavedAccounts();
    const targetId =
      currentUid ||
      `user-${cleanName.toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')}`;
    const existing = currentList.find(
      (a) => a.id === targetId || a.name.toLowerCase() === cleanName.toLowerCase()
    );

    const updatedEntry: SwitchableAccount = {
      id: existing?.id || targetId,
      name: cleanName,
      avatar: effectiveAvatar || existing?.avatar,
      phoneOrEmail: existing?.phoneOrEmail,
      unreadCount: existing?.unreadCount ?? 0,
      lastUsedAt: existing?.lastUsedAt || Date.now(),
    };

    const nextList = [
      updatedEntry,
      ...currentList.filter(
        (a) => a.id !== updatedEntry.id && a.name.toLowerCase() !== cleanName.toLowerCase()
      ),
    ].sort((a, b) => b.lastUsedAt - a.lastUsedAt);

    writeLocalSavedAccounts(nextList);
  }, [currentUid, effectiveName, effectiveAvatar]);

  const fetchActiveStories = async () => {
    try {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('stories')
        .select('id, user_id, author_name, type, content, media_url, music_title, theme_id, expires_at')
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: false })
        .limit(20);

      if (!error && Array.isArray(data)) {
        const mapped: StoryItem[] = data.map((row: any) => {
          const mUrl = isValidAvatarUrl(row.media_url) ? String(row.media_url) : undefined;
          const isVid = Boolean(mUrl && /\.(mp4|webm|mov)(\?|$)/i.test(mUrl));
          return {
            id: String(row.id),
            title:
              row.type === 'music'
                ? row.music_title || row.content || 'موسيقى'
                : row.type === 'text'
                  ? (row.content || 'قصة نصية').slice(0, 18)
                  : row.author_name || 'قصة',
            image: mUrl,
            mediaType: isVid ? 'video' : 'image',
            storyType: row.type,
            content: row.content || '',
            musicTitle: row.music_title || '',
            themeId: row.theme_id || 'blue',
          };
        });
        setCloudStories(mapped);
      }
    } catch {
      // تجاهل
    }
  };

  useEffect(() => {
    void fetchActiveStories();
  }, [currentUid]);

  useEffect(() => {
    if (!currentUid) {
      setNotifications([]);
      return;
    }

    let cancelled = false;
    setLoadingNotifications(true);

    void (async () => {
      try {
        const { data, error } = await supabase
          .from('notifications')
          .select('*')
          .eq('user_id', currentUid)
          .order('created_at', { ascending: false })
          .limit(35);

        if (!cancelled && !error && Array.isArray(data)) {
          setNotifications(data as NotificationItem[]);
        }
      } finally {
        if (!cancelled) setLoadingNotifications(false);
      }
    })();

    const channel = supabase
      .channel(`wasl-notifications-${currentUid}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${currentUid}`,
        },
        (payload) => {
          if (cancelled) return;
          if (payload.eventType === 'INSERT') {
            const incoming = payload.new as NotificationItem;
            setNotifications((prev) => [incoming, ...prev.filter((n) => n.id !== incoming.id)]);
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as NotificationItem;
            setNotifications((prev) =>
              prev.map((n) => (n.id === updated.id ? updated : n))
            );
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id?: string })?.id;
            if (deletedId) {
              setNotifications((prev) => prev.filter((n) => n.id !== deletedId));
            }
          }
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [currentUid]);

  useEffect(() => {
    if (activeTab !== 'notifications' || !currentUid) return;
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    void supabase
      .from('notifications')
      .update({ is_read: true })
      .in('id', unreadIds)
      .eq('user_id', currentUid);
  }, [activeTab, currentUid, notifications]);

  const unreadNotificationsCount = notifications.filter((n) => !n.is_read).length;

  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    setNotifMenuId(null);
    if (currentUid) {
      void supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id)
        .eq('user_id', currentUid);
    }
  };

  const deleteNotificationItem = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    setNotifMenuId(null);
    if (currentUid) {
      void supabase
        .from('notifications')
        .delete()
        .eq('id', id)
        .eq('user_id', currentUid);
    }
  };

  const handleFriendRequestAction = (item: NotificationItem, action: 'confirm' | 'delete') => {
    deleteNotificationItem(item.id);
    if (action === 'confirm') {
      onSelectTab('contacts');
    }
  };

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!searchOpen || !trimmed) {
      searchReqRef.current += 1;
      setGlobalAccounts([]);
      setSearchingAccounts(false);
      return;
    }

    const reqId = ++searchReqRef.current;
    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (cancelled || reqId !== searchReqRef.current) return;
      setSearchingAccounts(true);

      void (async () => {
        try {
          const { data, error } = await supabase
            .from('profiles')
            .select('id, full_name, avatar_url')
            .ilike('full_name', `%${trimmed}%`)
            .limit(12);

          if (cancelled || reqId !== searchReqRef.current) return;

          if (!error && Array.isArray(data)) {
            const mapped: FriendItem[] = data
              .filter((row: any) => row?.id && row.id !== currentUid)
              .map((row: any) => ({
                id: String(row.id),
                name:
                  typeof row.full_name === 'string' && row.full_name.trim()
                    ? row.full_name.trim()
                    : 'حساب وِصل',
                avatar: isValidAvatarUrl(row.avatar_url)
                  ? String(row.avatar_url).trim()
                  : undefined,
              }));

            setGlobalAccounts(mapped);
          } else {
            const localFallback = friends.filter((f) =>
              f.name.toLowerCase().includes(trimmed.toLowerCase())
            );
            setGlobalAccounts(localFallback);
          }
        } catch {
          if (!cancelled && reqId === searchReqRef.current) {
            const localFallback = friends.filter((f) =>
              f.name.toLowerCase().includes(trimmed.toLowerCase())
            );
            setGlobalAccounts(localFallback);
          }
        } finally {
          if (!cancelled && reqId === searchReqRef.current) {
            setSearchingAccounts(false);
          }
        }
      })();
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchOpen, searchQuery, currentUid, friends]);

  const triggerOpenSwitchAccount = () => {
    setSwitchManageMode(false);
    setSwitchAccountsList(readLocalSavedAccounts());
    setSwitchModalOpen(true);
    onOpenSwitchAccount?.();
  };

  const handleStartFreshAccountOrProfile = async () => {
    setSwitchModalOpen(false);
    setOverrideName('');
    setOverrideAvatar(undefined);
    try {
      localStorage.removeItem(ACTIVE_SWITCHED_ACCOUNT_KEY);
    } catch {
      // تجاهل
    }
    if (onLogout) {
      onLogout();
    } else {
      await supabase.auth.signOut({ scope: 'local' });
      window.dispatchEvent(new Event('wasl-auth-reset'));
    }
  };

  const handleTriggerLogout = async () => {
    setDrawerOpen(false);
    setOverrideName('');
    setOverrideAvatar(undefined);
    try {
      localStorage.removeItem(ACTIVE_SWITCHED_ACCOUNT_KEY);
    } catch {
      // تجاهل
    }
    if (onLogout) {
      onLogout();
    } else {
      await supabase.auth.signOut({ scope: 'local' });
      window.dispatchEvent(new Event('wasl-auth-reset'));
    }
  };

  useEffect(() => {
    const handleEvent = () => {
      triggerOpenSwitchAccount();
    };
    window.addEventListener('wasl-open-switch-account', handleEvent);
    return () => {
      window.removeEventListener('wasl-open-switch-account', handleEvent);
    };
  }, []);

  const handlePickAccountFromModal = (acc: SwitchableAccount) => {
    if (switchManageMode) return;
    const now = Date.now();
    const safeAvatar = isValidAvatarUrl(acc.avatar) ? acc.avatar!.trim() : undefined;

    setCurrentUid(acc.id);
    setOverrideName(acc.name);
    setOverrideAvatar(safeAvatar);

    const updatedList = [
      { ...acc, avatar: safeAvatar, unreadCount: 0, lastUsedAt: now },
      ...switchAccountsList.filter((item) => item.id !== acc.id),
    ].sort((a, b) => b.lastUsedAt - a.lastUsedAt);
    setSwitchAccountsList(updatedList);
    writeLocalSavedAccounts(updatedList);

    const payload = {
      id: acc.id,
      name: acc.name,
      avatar: safeAvatar,
    };

    try {
      localStorage.setItem(ACTIVE_SWITCHED_ACCOUNT_KEY, JSON.stringify(payload));
    } catch {
      // تجاهل
    }

    const cleanHandle = `@${acc.name.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'user'}`;
    activateUser(acc.id, {
      name: acc.name,
      username: cleanHandle,
      ...(safeAvatar ? { avatar: safeAvatar } : { avatar: '' }),
    });

    try {
      window.dispatchEvent(new CustomEvent('wasl:account-switched', { detail: payload }));
    } catch {
      // تجاهل
    }

    setSwitchModalOpen(false);
    onSelectTab('feed');
  };

  const handleDeleteAccountFromModal = (id: string) => {
    const filtered = switchAccountsList.filter((item) => item.id !== id);
    setSwitchAccountsList(filtered);
    writeLocalSavedAccounts(filtered);
  };

  const toggleLikeReel = (reel: ReelEntry) => {
    const alreadyLiked = Boolean(likedReelIds[reel.id]);
    const nextLikes = Math.max(0, reel.likes + (alreadyLiked ? -1 : 1));
    setLikedReelIds((prev) => ({ ...prev, [reel.id]: !alreadyLiked }));
    setReels((prev) => {
      const next = prev.map((r) => (r.id === reel.id ? { ...r, likes: nextLikes } : r));
      writeCachedReels(next);
      return next;
    });

    if (!reel.id.startsWith('reel-local-')) {
      void supabase
        .from('reels')
        .update({ likes_count: nextLikes })
        .eq('id', reel.id);
    }
  };

  const toggleFollowReelAuthor = (author: string) => {
    setFollowedReelAuthors((prev) => {
      const next = !prev[author];
      setReelNotice(next ? `تمت متابعة ${author}` : `تم إلغاء متابعة ${author}`);
      window.setTimeout(() => setReelNotice(''), 1800);
      return { ...prev, [author]: next };
    });
  };

  const handleShareReel = (reel: ReelEntry) => {
    const nextShares = reel.shares + 1;
    setReels((prev) => {
      const next = prev.map((r) => (r.id === reel.id ? { ...r, shares: nextShares } : r));
      writeCachedReels(next);
      return next;
    });
    setReelNotice(`تمت مشاركة مقطع «${reel.author}»`);
    window.setTimeout(() => setReelNotice(''), 2000);

    if (!reel.id.startsWith('reel-local-')) {
      void supabase
        .from('reels')
        .update({ shares_count: nextShares })
        .eq('id', reel.id);
    }
  };

  const [editDetailsOpen, setEditDetailsOpen] = useState(false);
  const [editNameInput, setEditNameInput] = useState('');
  const [editError, setEditError] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);

  const [settingsMenuOpen, setSettingsMenuOpen] = useState(true);
  const [settingsScreenOpen, setSettingsScreenOpen] = useState(false);
  const [settingsSearch, setSettingsSearch] = useState('');
  const [settingsNotice, setSettingsNotice] = useState('');

  const [isPublicAccount, setIsPublicAccount] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(PRIVACY_STORAGE_KEY);
      if (saved !== null) return saved === 'true';
    } catch {
      // تجاهل
    }
    return true;
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(DARK_MODE_STORAGE_KEY);
      if (saved !== null) return saved === 'true';
    } catch {
      // تجاهل
    }
    return true;
  });

  const [language, setLanguage] = useState<'ar' | 'en'>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'ar') return saved;
    } catch {
      // تجاهل
    }
    return 'ar';
  });

  const showTempNotice = (msg: string) => {
    setSettingsNotice(msg);
    setTimeout(() => {
      setSettingsNotice('');
    }, 2000);
  };

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(DARK_MODE_STORAGE_KEY, String(next));
        document.documentElement.classList.toggle('dark', next);
      } catch {
        // تجاهل
      }
      return next;
    });
  };

  const toggleLanguage = () => {
    setLanguage((prev) => {
      const next = prev === 'ar' ? 'en' : 'ar';
      try {
        localStorage.setItem(LANG_STORAGE_KEY, next);
        document.documentElement.lang = next;
        document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
      } catch {
        // تجاهل
      }
      return next;
    });
  };

  const togglePrivacy = () => {
    setIsPublicAccount((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PRIVACY_STORAGE_KEY, String(next));
      } catch {
        // تجاهل
      }
      showTempNotice(next ? 'تم تحويل الحساب إلى عام' : 'تم تحويل الحساب إلى خاص');
      return next;
    });
  };

  const lockInfo = getNameCooldownInfo(lastNameChangedAt);

  const openEditDetailsModal = () => {
    setEditNameInput(effectiveName);
    setEditError('');
    setEditDetailsOpen(true);
  };

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = editNameInput.trim();
    if (!cleanedName) {
      setEditError('الرجاء إدخال الاسم أولاً');
      return;
    }

    const nameChanged = cleanedName !== effectiveName.trim();
    const currentLockState = getNameCooldownInfo(lastNameChangedAt);

    if (nameChanged && currentLockState.isLocked) {
      setEditError(
        `لا يمكنك تغيير الاسم الآن؛ مسموح بتغيير الاسم كل ${NAME_COOLDOWN_DAYS} أيام. المتبقي: ${currentLockState.remainingLabel}.`
      );
      return;
    }

    const nextLockTs = nameChanged ? Date.now() : lastNameChangedAt;
    if (nameChanged && nextLockTs) {
      setLastNameChangedAt(nextLockTs);
    }

    setOverrideName(cleanedName);
    setEditDetailsOpen(false);
    showTempNotice(
      nameChanged
        ? `تم حفظ الاسم ويمكنك تغييره مجدداً بعد ${NAME_COOLDOWN_DAYS} أيام`
        : 'تم حفظ بيانات الحساب بنجاح'
    );

    if (currentUid) {
      writeScopedAccountProfile(currentUid, {
        name: cleanedName,
        avatar: effectiveAvatar,
        lastNameChangedAt: nextLockTs,
      });

      setSavingDetails(true);
      void supabase
        .from('profiles')
        .upsert(
          {
            id: currentUid,
            full_name: cleanedName,
            avatar_url: effectiveAvatar || null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        )
        .then(() => {
          setSavingDetails(false);
        });
    }
  };

  const [newStoryScreenOpen, setNewStoryScreenOpen] = useState(false);
  const [fullTextStoryOpen, setFullTextStoryOpen] = useState(false);
  const [storyMode, setStoryMode] = useState<'gallery' | 'text' | 'music' | 'camera' | 'media'>(
    'gallery'
  );
  const [storyText, setStoryText] = useState('');
  const [textStoryColorId, setTextStoryColorId] = useState<
    'blue' | 'orange' | 'red' | 'coral' | 'mint' | 'magenta' | 'dark' | 'indigo'
  >('blue');
  const [storyMusicTitle, setStoryMusicTitle] = useState('');
  const [storyImageData, setStoryImageData] = useState<string>('');
  const [storyMediaKind, setStoryMediaKind] = useState<'image' | 'video'>('image');
  const [storySelectedFile, setStorySelectedFile] = useState<File | null>(null);
  const [galleryFolder, setGalleryFolder] = useState<'كاميرا' | 'جميع الوسائط' | 'المفضلة'>(
    'كاميرا'
  );
  const [publishingStory, setPublishingStory] = useState(false);
  const [storyNotice, setStoryNotice] = useState('');

  const storyGalleryInputRef = useRef<HTMLInputElement | null>(null);
  const storyCameraInputRef = useRef<HTMLInputElement | null>(null);

  const openNewStoryScreen = (
    initialMode: 'gallery' | 'text' | 'music' | 'camera' | 'media' = 'gallery'
  ) => {
    setStoryNotice('');
    if (initialMode === 'text') {
      setFullTextStoryOpen(true);
      return;
    }
    setStoryMode(initialMode);
    setNewStoryScreenOpen(true);
    if (initialMode === 'camera') {
      setTimeout(() => {
        storyCameraInputRef.current?.click();
      }, 60);
    }
  };

  const resetNewStoryScreen = () => {
    setStoryText('');
    setStoryMusicTitle('');
    setStoryImageData('');
    setStoryMediaKind('image');
    setStorySelectedFile(null);
    setStoryNotice('');
    setStoryMode('gallery');
    setFullTextStoryOpen(false);
    if (storyGalleryInputRef.current) storyGalleryInputRef.current.value = '';
    if (storyCameraInputRef.current) storyCameraInputRef.current.value = '';
    setNewStoryScreenOpen(false);
  };

  const handleStoryMediaPicked = (e: React.ChangeEvent<HTMLInputElement>, fromCamera = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStorySelectedFile(file);
    const isVideo = file.type.startsWith('video/');
    setStoryMediaKind(isVideo ? 'video' : 'image');
    setStoryMode(fromCamera ? 'camera' : 'media');

    const objectUrl = URL.createObjectURL(file);
    setStoryImageData(objectUrl);
  };

  const uploadStoryMediaToStorage = async (file: File, fallbackUrl: string): Promise<string> => {
    try {
      const uid = currentUid || 'guest';
      const ext = (file.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '');
      const path = `stories/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext || 'jpg'}`;
      const { error } = await supabase.storage
        .from(MEDIA_BUCKET)
        .upload(path, file, { upsert: false });
      if (error) return fallbackUrl;
      const { data: pub } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
      return pub?.publicUrl || fallbackUrl;
    } catch {
      return fallbackUrl;
    }
  };

  const handlePublishStory = async (forcedType?: 'text' | 'music' | 'camera' | 'media') => {
    if (publishingStory) return;

    const cleanText = storyText.trim();
    const cleanMusic = storyMusicTitle.trim();
    const resolvedType: 'text' | 'music' | 'camera' | 'media' =
      forcedType ||
      (storyMode === 'text'
        ? 'text'
        : storyMode === 'music'
          ? 'music'
          : storyMode === 'camera'
            ? 'camera'
            : 'media');

    if (resolvedType === 'text' && !cleanText) {
      setStoryNotice('اكتب نص القصة أولاً');
      return;
    }
    if (resolvedType === 'music' && !cleanMusic && !cleanText) {
      setStoryNotice('اكتب اسم الأغنية أو المقطع الموسيقي أولاً');
      return;
    }
    if (
      (resolvedType === 'camera' || resolvedType === 'media') &&
      !storyImageData &&
      !cleanText
    ) {
      setStoryNotice('اختر صورة أو فيديو من جهازك أولاً');
      return;
    }

    setPublishingStory(true);
    setStoryNotice('');

    try {
      let finalMediaUrl: string | undefined = storyImageData || undefined;
      if (storySelectedFile && storyImageData) {
        finalMediaUrl = await uploadStoryMediaToStorage(storySelectedFile, storyImageData);
      }

      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const chosenTheme = resolvedType === 'text' ? textStoryColorId : 'blue';

      const { data: inserted } = await supabase
        .from('stories')
        .insert({
          user_id: currentUid,
          author_name: effectiveName,
          author_avatar: effectiveAvatar || null,
          type: resolvedType,
          content: resolvedType === 'text' ? cleanText : cleanText || null,
          media_url: resolvedType === 'text' || resolvedType === 'music' ? null : finalMediaUrl || null,
          music_title: resolvedType === 'music' ? cleanMusic || cleanText : null,
          theme_id: chosenTheme,
          expires_at: expiresAt,
        })
        .select('id')
        .maybeSingle();

      const createdStory: StoryItem = {
        id: inserted?.id ? String(inserted.id) : `story-${Date.now()}`,
        title:
          resolvedType === 'music'
            ? cleanMusic || cleanText || 'موسيقى'
            : resolvedType === 'text'
              ? cleanText.slice(0, 18)
              : effectiveName,
        image: resolvedType === 'text' || resolvedType === 'music' ? undefined : finalMediaUrl,
        mediaType: storyMediaKind,
        storyType: resolvedType,
        content: cleanText,
        musicTitle: cleanMusic,
        themeId: chosenTheme,
      };

      setCloudStories((prev) => [createdStory, ...prev]);
      onCreateStorySubmit?.(
        resolvedType === 'music' ? `🎵 ${cleanMusic || cleanText}` : cleanText,
        resolvedType === 'text' || resolvedType === 'music' ? undefined : finalMediaUrl
      );

      resetNewStoryScreen();
      onSelectTab('feed');
    } catch {
      setStoryNotice('تعذر نشر القصة الآن');
    } finally {
      setPublishingStory(false);
    }
  };

  const handleOpenStoryViewer = async (story: StoryItem) => {
    if (story.isCreate) {
      openNewStoryScreen('gallery');
      return;
    }
    if (story.isMusic) {
      openNewStoryScreen('music');
      return;
    }

    onSelectStory?.(story);
    setViewingStory(story);

    try {
      if (!story.id.startsWith('story-')) {
        await supabase.from('status_views').upsert(
          {
            story_id: story.id,
            viewer_id: currentUid,
            viewer_name: effectiveName,
            viewer_avatar: effectiveAvatar || null,
          },
          { onConflict: 'story_id,viewer_id' }
        );

        const { data: viewsData } = await supabase
          .from('status_views')
          .select('viewer_name')
          .eq('story_id', story.id);

        if (Array.isArray(viewsData)) {
          setStoryViewsCount(viewsData.length);
          setStoryViewersList(
            viewsData
              .map((v: any) => v.viewer_name)
              .filter((n: unknown): n is string => typeof n === 'string' && Boolean(n.trim()))
          );
          return;
        }
      }
    } catch {
      // تجاهل
    }
    setStoryViewsCount(1);
    setStoryViewersList([effectiveName]);
  };

  const [postModalOpen, setPostModalOpen] = useState(false);
  const [postText, setPostText] = useState('');
  const [selectedTheme, setSelectedTheme] = useState<string>('none');
  const [activeExtraType, setActiveExtraType] = useState<string | null>(null);
  const [extraValue, setExtraValue] = useState('');
  const [postImageData, setPostImageData] = useState<string>('');
  const [postSelectedFile, setPostSelectedFile] = useState<File | null>(null);
  const [publishingPost, setPublishingPost] = useState(false);
  const postFileInputRef = useRef<HTMLInputElement | null>(null);
  const themeStripRef = useRef<HTMLDivElement | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const tabs: {
    key: WaslTabKey;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    { key: 'feed', label: 'العام', icon: <span>🌐</span> },
    {
      key: 'chats',
      label: 'المحادثات',
      icon: <span>💬</span>,
      badge: unreadChatsCount > 0 ? unreadChatsCount : undefined,
    },
    { key: 'contacts', label: 'الأصدقاء', icon: <span>👥</span> },
    {
      key: 'notifications',
      label: 'الإشعارات',
      icon: <Bell size={17} className="text-current" />,
      badge: unreadNotificationsCount > 0 ? unreadNotificationsCount : undefined,
    },
    { key: 'reels', label: 'الريلز', icon: <span>🎬</span> },
  ];

  const filteredNotifications = notifications.filter((n) => {
    const q = notifFilterQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (n.actor_name || '').toLowerCase().includes(q) ||
      (n.message || '').toLowerCase().includes(q) ||
      (n.preview_text || '').toLowerCase().includes(q)
    );
  });

  const todayNotifications = filteredNotifications.filter((n) => isTodayNotification(n.created_at));
  const olderNotifications = filteredNotifications.filter((n) => !isTodayNotification(n.created_at));

  const renderNotificationBadgeIcon = (type: NotificationItem['type']) => {
    if (type === 'like') {
      return (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white ring-2 ring-[#0A0F1C]">
          <Heart size={11} className="fill-white" />
        </span>
      );
    }
    if (type === 'comment') {
      return (
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-[#0A0F1C]">
          <MessageCircle size={11} className="fill-white" />
        </span>
      );
    }
    return (
      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1877F2] text-white ring-2 ring-[#0A0F1C]">
        <UserCheck size={11} />
      </span>
    );
  };

  const renderNotificationCard = (item: NotificationItem) => {
    const avatarSrc = isValidAvatarUrl(item.actor_avatar) ? item.actor_avatar!.trim() : undefined;
    const isUnread = !item.is_read;
    const actorIsVerified = isVerifiedFounderId(item.sender_id);

    return (
      <div
        key={item.id}
        className={`relative flex items-start justify-between gap-3 px-4 py-3 transition ${
          isUnread ? 'bg-[#132038]/85' : 'bg-[#0A0F1C] hover:bg-slate-900/60'
        }`}
      >
        <div
          onClick={() => markNotificationAsRead(item.id)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') markNotificationAsRead(item.id);
          }}
          className="flex flex-1 items-start gap-3 min-w-0 cursor-pointer"
        >
          <div className="relative shrink-0">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={item.actor_name}
                loading="lazy"
                decoding="async"
                className="h-12 w-12 rounded-full object-cover border border-white/15"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-cyan-600/35 to-purple-600/35 border border-white/15 text-base font-black text-cyan-200">
                {(item.actor_name || 'و').slice(0, 1)}
              </div>
            )}
            <span className="absolute -bottom-1 -left-1">
              {renderNotificationBadgeIcon(item.type)}
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-xs leading-relaxed text-slate-100">
              <span className="inline-flex items-center gap-1 font-extrabold text-white align-middle">
                <span>{item.actor_name}</span>
                {actorIsVerified && <VerifiedBlueBadge size={14} />}
              </span>{' '}
              <span className="text-slate-200">{item.message}</span>
              {item.preview_text ? (
                <span className="text-slate-300"> : &ldquo;{item.preview_text}&rdquo;</span>
              ) : null}{' '}
              <span
                className={`text-[11px] font-bold ${
                  isUnread ? 'text-[#4599FF]' : 'text-slate-400'
                }`}
              >
                • {formatNotificationTime(item.created_at)}
              </span>
            </p>

            {item.type === 'friend_request' && (
              <div
                className="flex items-center gap-2 pt-1"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => handleFriendRequestAction(item, 'confirm')}
                  className="flex-1 rounded-lg bg-[#1877F2] py-1.5 text-xs font-extrabold text-white hover:bg-[#166FE5]"
                >
                  تأكيد
                </button>
                <button
                  type="button"
                  onClick={() => handleFriendRequestAction(item, 'delete')}
                  className="flex-1 rounded-lg bg-slate-800 border border-white/10 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
                >
                  حذف
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="relative flex items-center gap-1.5 shrink-0 pt-0.5">
          {isUnread && (
            <span className="h-2.5 w-2.5 rounded-full bg-[#1877F2]" aria-label="غير مقروء" />
          )}
          <button
            type="button"
            onClick={() => setNotifMenuId((prev) => (prev === item.id ? null : item.id))}
            aria-label="خيارات الإشعار"
            className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <MoreHorizontal size={16} />
          </button>

          {notifMenuId === item.id && (
            <div className="absolute left-0 top-8 z-30 w-40 rounded-xl border border-white/15 bg-slate-900 py-1 shadow-xl">
              <button
                type="button"
                onClick={() => markNotificationAsRead(item.id)}
                className="flex w-full items-center gap-2 px-3 py-2 text-right text-xs font-bold text-slate-200 hover:bg-white/5"
              >
                <Check size={14} className="text-cyan-400" />
                <span>تعليم كمقروء</span>
              </button>
              <button
                type="button"
                onClick={() => deleteNotificationItem(item.id)}
                className="flex w-full items-center gap-2 px-3 py-2 text-right text-xs font-bold text-rose-300 hover:bg-white/5"
              >
                <Trash2 size={14} className="text-rose-400" />
                <span>حذف الإشعار</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const openPostGallery = () => {
    if (postFileInputRef.current) {
      postFileInputRef.current.value = '';
      postFileInputRef.current.click();
    } else {
      setPostModalOpen(true);
    }
  };

  const handlePickPostImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPostSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPostImageData(reader.result);
        setSelectedTheme('none');
        setPostModalOpen(true);
      }
    };
    reader.readAsDataURL(file);
  };

  const resetPostModal = () => {
    setPostText('');
    setPostImageData('');
    setPostSelectedFile(null);
    setSelectedTheme('none');
    setActiveExtraType(null);
    setExtraValue('');
    if (postFileInputRef.current) postFileInputRef.current.value = '';
    setPostModalOpen(false);
  };

  const buildFinalPostContent = (): string => {
    const main = postText.trim();
    const detail = extraValue.trim();
    if (!activeExtraType || !detail) return main;

    const prefixMap: Record<string, string> = {
      music: '🎵 يستمع إلى:',
      tag: '👥 مع:',
      location: '📍 في:',
      feeling: '😊 يشعر بـ:',
      messages: '💬 رسالة:',
      event: '📅 مناسبة:',
      live: '🔴 بث:',
    };
    const prefix = prefixMap[activeExtraType] || '';
    const extraLine = `${prefix} ${detail}`.trim();
    return main ? `${main}\n${extraLine}` : extraLine;
  };

  const uploadPostImageToStorage = async (file: File, fallbackUrl: string): Promise<string> => {
    try {
      const uid = currentUid || 'guest';
      const ext = (file.name.split('.').pop() || 'jpg').replace(/[^a-zA-Z0-9]/g, '');
      const path = `posts/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext || 'jpg'}`;

      const { error } = await supabase.storage
        .from(MEDIA_BUCKET)
        .upload(path, file, { upsert: false });

      if (error) return fallbackUrl;

      const { data: publicInfo } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
      return publicInfo?.publicUrl || fallbackUrl;
    } catch {
      return fallbackUrl;
    }
  };

  const handlePublishPostModal = () => {
    const finalContent = buildFinalPostContent();
    if ((!finalContent && !postImageData) || publishingPost) return;

    const fileSnapshot = postSelectedFile;
    const imageSnapshot = postImageData;
    const authorLabel = effectiveName;
    const userIdSnapshot = currentUid;

    onCreatePostSubmit?.(finalContent, imageSnapshot || undefined);
    resetPostModal();

    void (async () => {
      setPublishingPost(true);
      try {
        let finalImageUrl: string | undefined = imageSnapshot || undefined;
        if (fileSnapshot && imageSnapshot) {
          finalImageUrl = await uploadPostImageToStorage(fileSnapshot, imageSnapshot);
        }

        await supabase.from('posts').insert({
          user_id: userIdSnapshot,
          author_name: authorLabel,
          headline: finalImageUrl ? `نشر ${authorLabel} صورة` : `نشر ${authorLabel}`,
          content: finalContent || null,
          image_url: finalImageUrl || null,
          kind: finalImageUrl ? 'photo' : 'post',
        });
      } finally {
        setPublishingPost(false);
      }
    })();
  };

  const canSubmitPost = Boolean(buildFinalPostContent() || postImageData) && !publishingPost;
  const activeThemeObj = BG_THEMES.find((t) => t.id === selectedTheme) || BG_THEMES[0];
  const isLightTheme = selectedTheme === 'light';

  const composerOptions = [
    {
      id: 'media',
      label: 'صور/مقاطع فيديو',
      icon: <ImageIcon size={18} className="text-emerald-400" />,
      onClick: openPostGallery,
    },
    {
      id: 'music',
      label: 'الموسيقى',
      icon: <Music size={18} className="text-pink-400" />,
      onClick: () => {
        setActiveExtraType('music');
        setExtraValue('');
      },
    },
    {
      id: 'tag',
      label: 'إشارة إلى الأشخاص',
      icon: <UserPlus size={18} className="text-sky-400" />,
      onClick: () => {
        setActiveExtraType('tag');
        setExtraValue('');
      },
    },
    {
      id: 'location',
      label: 'إضافة موقع',
      icon: <MapPin size={18} className="text-rose-400" />,
      onClick: () => {
        setActiveExtraType('location');
        setExtraValue('');
      },
    },
    {
      id: 'feeling',
      label: 'شعور/نشاط',
      icon: <Smile size={18} className="text-amber-400" />,
      onClick: () => {
        setActiveExtraType('feeling');
        setExtraValue('');
      },
    },
    {
      id: 'messages',
      label: 'تلقى الرسائل',
      icon: <MessageCircle size={18} className="text-blue-400" />,
      onClick: () => {
        setActiveExtraType('messages');
        setExtraValue('مفتوح للرسائل');
      },
    },
    {
      id: 'event',
      label: 'إنشاء مناسبة',
      icon: <Calendar size={18} className="text-red-400" />,
      onClick: () => {
        setActiveExtraType('event');
        setExtraValue('');
      },
    },
    {
      id: 'live',
      label: 'بث مباشر',
      icon: <Video size={18} className="text-rose-500" />,
      onClick: () => {
        setActiveExtraType('live');
        setExtraValue('مباشر الآن');
      },
    },
  ];

  const extraPlaceholderMap: Record<string, string> = {
    music: 'اكتب اسم الأغنية أو الفنان...',
    tag: 'اكتب اسم الشخص للإشارة إليه...',
    location: 'اكتب المدينة أو المكان...',
    feeling: 'اكتب شعورك أو نشاطك الحالي...',
    messages: 'اكتب ملاحظة حول استقبال الرسائل...',
    event: 'اكتب اسم المناسبة أو موعدها...',
    live: 'اكتب عنوان البث المباشر...',
  };

  const qSettings = settingsSearch.trim().toLowerCase();
  const matchSettingsItem = (label: string) =>
    !qSettings || label.toLowerCase().includes(qSettings);

  const combinedStories: StoryItem[] = [
    ...stories,
    ...cloudStories.filter((cs) => !stories.some((s) => s.id === cs.id)),
  ];

  const activeTextStoryTheme =
    TEXT_STORY_THEMES.find((t) => t.id === textStoryColorId) || TEXT_STORY_THEMES[0];

  const activeSwitchedId = readActiveSwitchedAccount()?.id || '';

  return (
    <div dir="rtl" className="w-full bg-[#0A0F1C] text-slate-100 select-none">
      <input
        ref={storyGalleryInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={(e) => handleStoryMediaPicked(e, false)}
        className="hidden"
      />
      <input
        ref={storyCameraInputRef}
        type="file"
        accept="image/*,video/*"
        capture="environment"
        onChange={(e) => handleStoryMediaPicked(e, true)}
        className="hidden"
      />
      <input
        ref={postFileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePickPostImage}
        className="hidden"
      />

      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <span className="text-2xl font-black tracking-tight text-cyan-400">
          وِصل
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openNewStoryScreen('gallery')}
            title="قصة جديدة"
            aria-label="قصة جديدة"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 border border-slate-800 text-lg font-bold text-slate-100"
          >
            +
          </button>

          <button
            type="button"
            onClick={() => {
              setSearchOpen((prev) => !prev);
              setSearchQuery('');
              setGlobalAccounts([]);
            }}
            title="بحث عام في وِصل"
            aria-label="بحث عام في وِصل"
            className={`flex h-9 w-9 items-center justify-center rounded-full border text-sm ${
              searchOpen
                ? 'bg-cyan-500/15 border-cyan-400 text-cyan-300'
                : 'bg-slate-900 border-slate-800 text-slate-100'
            }`}
          >
            🔍
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            title="القائمة الجانبية"
            aria-label="القائمة الجانبية"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 border border-slate-800 text-base font-bold text-slate-100"
          >
            ☰
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="relative px-4 pb-2.5 border-b border-slate-800 bg-[#0A0F1C]">
          <div className="flex items-center gap-2 rounded-xl bg-slate-900 border border-slate-800 px-3 py-2">
            <Search size={14} className="text-cyan-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم أي حساب في وِصل..."
              autoFocus
              className="w-full bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setGlobalAccounts([]);
                }}
                className="text-xs text-slate-400 hover:text-white"
              >
                ✕
              </button>
            )}
          </div>

          {normalizedQuery && (
            <div className="absolute top-full left-4 right-4 z-50 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-800 bg-slate-900/98 shadow-2xl divide-y divide-slate-800">
              {globalAccounts.length > 0 ? (
                globalAccounts.map((account) => {
                  const accVerified = isVerifiedFounderId(account.id);
                  return (
                    <button
                      key={account.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onSelectFriend?.(account);
                        setSearchOpen(false);
                        setSearchQuery('');
                        setGlobalAccounts([]);
                      }}
                      className="w-full flex items-center justify-between px-3 py-2.5 text-right hover:bg-slate-800"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {account.avatar ? (
                          <img
                            src={account.avatar}
                            alt={account.name}
                            loading="lazy"
                            decoding="async"
                            className="h-8 w-8 shrink-0 rounded-full object-cover border border-slate-700"
                          />
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-xs font-black text-cyan-300">
                            {account.name.slice(0, 1)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="flex items-center gap-1 text-xs font-bold text-white">
                            <span className="truncate">{account.name}</span>
                            {accVerified && <VerifiedBlueBadge size={14} />}
                          </p>
                          <p className="text-[10px] text-slate-400">حساب في وِصل</p>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold text-cyan-400">مراسلة</span>
                    </button>
                  );
                })
              ) : (
                <p className="px-3 py-3 text-center text-xs text-slate-400">
                  {searchingAccounts
                    ? 'جاري البحث في حسابات وِصل...'
                    : `لا يوجد حساب باسم «${searchQuery.trim()}» في وِصل`}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <nav
        aria-label="أقسام التطبيق"
        className="relative grid grid-cols-5 bg-[#0A0F1C] border-b border-slate-800"
      >
        {tabPulse && (
          <div className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-[#1877F2]" />
        )}

        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onSelectTab(tab.key)}
              className={`relative flex flex-col items-center justify-center gap-1 py-2.5 px-0.5 ${
                isActive
                  ? 'text-cyan-400 bg-slate-900'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="relative flex items-center justify-center text-base leading-none">
                {tab.icon}
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -left-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-bold truncate max-w-full">{tab.label}</span>
              {isActive && (
                <span className="absolute bottom-0 inset-x-2 h-0.5 bg-cyan-400" />
              )}
            </button>
          );
        })}
      </nav>

      {activeTab === 'reels' && (
        <section aria-label="ريلز" className="bg-black text-white">
          <div className="flex items-center justify-between px-4 py-2.5 bg-black/95 border-b border-white/10">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectTab('feed')}
                aria-label="العودة للعام"
                className="flex h-8 w-8 items-center justify-center rounded-full text-white hover:bg-white/10"
              >
                <ChevronRight size={20} />
              </button>
              <h2 className="text-base font-extrabold text-white">ريلز</h2>
            </div>

            <div className="flex items-center gap-2">
              <label
                title="إضافة فيديو ريلز"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white hover:bg-white/10"
              >
                <Camera size={19} />
                <input
                  type="file"
                  accept="video/*"
                  disabled={uploadingReel}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) {
                      void handleUploadReelFile(file);
                    }
                  }}
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setReelSearchOpen((prev) => !prev);
                  setReelFilterQuery('');
                }}
                aria-label="بحث في الريلز"
                className={`flex h-9 w-9 items-center justify-center rounded-full ${
                  reelSearchOpen ? 'bg-white/20 text-cyan-300' : 'text-white hover:bg-white/10'
                }`}
              >
                <Search size={19} />
              </button>
            </div>
          </div>

          {reelSearchOpen && (
            <div className="px-4 py-2 bg-[#111318] border-b border-white/10">
              <input
                type="text"
                value={reelFilterQuery}
                onChange={(e) => setReelFilterQuery(e.target.value)}
                placeholder="ابحث في الريلز..."
                className="w-full rounded-full bg-white/10 px-4 py-1.5 text-xs text-white placeholder:text-slate-400 outline-none"
              />
            </div>
          )}

          {reelNotice && (
            <div className="bg-[#1877F2]/25 border-b border-[#1877F2]/40 px-4 py-2 text-center text-xs font-bold text-white">
              {reelNotice}
            </div>
          )}

          {loadingReels && filteredReels.length === 0 ? (
            <div className="px-4 py-12 text-center text-xs text-slate-400">
              جاري تحميل مقاطع الريلز...
            </div>
          ) : filteredReels.length === 0 ? (
            <div className="px-4 py-12 text-center space-y-3 bg-[#090B10]">
              <p className="text-sm font-extrabold text-white">لا توجد مقاطع ريلز منشورة بعد</p>
              <p className="text-xs text-slate-400 max-w-xs mx-auto">
                ارفع أول مقطع فيديو من جهازك ليظهر للجميع في ريلز وِصل.
              </p>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#1877F2] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#166FE5]">
                <Plus size={15} />
                <span>{uploadingReel ? 'جاري الرفع...' : 'إضافة فيديو ريلز'}</span>
                <input
                  type="file"
                  accept="video/*"
                  disabled={uploadingReel}
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) {
                      void handleUploadReelFile(file);
                    }
                  }}
                />
              </label>
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {filteredReels.map((reel) => {
                const isLiked = Boolean(likedReelIds[reel.id]);
                const isFollowed = Boolean(followedReelAuthors[reel.author]);
                const isExpanded = Boolean(expandedReelCaptions[reel.id]);
                const isPlaying = activePlayingReelId === reel.id;
                const authorVerified = isVerifiedFounderId(reel.user_id);

                return (
                  <article
                    key={reel.id}
                    data-reel-id={reel.id}
                    ref={(el) => {
                      reelArticleRefsMap.current[reel.id] = el;
                    }}
                    onClick={() => focusAndPlayReel(reel.id)}
                    className="relative min-h-[72vh] w-full bg-[#090B10] flex flex-col justify-between overflow-hidden"
                  >
                    <video
                      ref={(el) => {
                        videoRefsMap.current[reel.id] = el;
                      }}
                      src={reel.videoUrl}
                      controls
                      playsInline
                      loop
                      preload="metadata"
                      onPlay={() => {
                        pauseAllOtherReels(reel.id);
                        setActivePlayingReelId(reel.id);
                      }}
                      onPause={() => {
                        setActivePlayingReelId((prev) => (prev === reel.id ? null : prev));
                      }}
                      className="h-[68vh] w-full object-contain bg-black"
                    />

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black via-black/75 to-transparent" />

                    <div className="relative z-10 flex items-end justify-between gap-3 px-4 pb-4 pt-2">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          {reel.authorAvatar ? (
                            <img
                              src={reel.authorAvatar}
                              alt={reel.author}
                              className="h-9 w-9 shrink-0 rounded-full object-cover border border-white/25"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1877F2] text-xs font-black text-white border border-white/25">
                              {reel.author.slice(0, 1)}
                            </div>
                          )}

                          <span className="inline-flex items-center gap-1 truncate text-sm font-extrabold text-white">
                            <span className="truncate">{reel.author}</span>
                            {authorVerified && <VerifiedBlueBadge size={14} />}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFollowReelAuthor(reel.author);
                            }}
                            className={`shrink-0 rounded-md px-2.5 py-0.5 text-xs font-bold border transition ${
                              isFollowed
                                ? 'border-white/30 bg-white/15 text-slate-200'
                                : 'border-white/70 bg-transparent text-white hover:bg-white/10'
                            }`}
                          >
                            {isFollowed ? 'متابَع' : 'متابعة'}
                          </button>
                        </div>

                        <div className="flex items-end gap-1.5 text-xs leading-relaxed text-white/95">
                          <p className={isExpanded ? '' : 'line-clamp-1 flex-1'}>
                            {reel.caption}
                          </p>
                          {reel.caption.length > 28 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedReelCaptions((prev) => ({
                                  ...prev,
                                  [reel.id]: !prev[reel.id],
                                }));
                              }}
                              className="shrink-0 font-bold text-white/80 hover:text-white"
                            >
                              {isExpanded ? 'أقل' : 'المزيد'}
                            </button>
                          )}
                        </div>
                      </div>

                      <div
                        className="flex flex-col items-center gap-3.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => toggleLikeReel(reel)}
                          className="flex flex-col items-center gap-1 text-white"
                        >
                          <ThumbsUp
                            size={22}
                            className={isLiked ? 'fill-[#4599FF] text-[#4599FF]' : 'text-white'}
                          />
                          <span className="text-[11px] font-bold">
                            {formatCompactCount(reel.likes)}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const nextComments = reel.comments + 1;
                            setReels((prev) => {
                              const next = prev.map((r) =>
                                r.id === reel.id ? { ...r, comments: nextComments } : r
                              );
                              writeCachedReels(next);
                              return next;
                            });
                            if (!reel.id.startsWith('reel-local-')) {
                              void supabase
                                .from('reels')
                                .update({ comments_count: nextComments })
                                .eq('id', reel.id);
                            }
                          }}
                          className="flex flex-col items-center gap-1 text-white"
                        >
                          <MessageCircle size={22} className="text-white" />
                          <span className="text-[11px] font-bold">
                            {formatCompactCount(reel.comments)}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleShareReel(reel)}
                          className="flex flex-col items-center gap-1 text-white"
                        >
                          <Share2 size={22} className="text-white" />
                          <span className="text-[11px] font-bold">
                            {formatCompactCount(reel.shares)}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setReelNotice(
                              isPlaying ? `قيد التشغيل: ${reel.author}` : `مقطع من ${reel.author}`
                            );
                            window.setTimeout(() => setReelNotice(''), 1600);
                          }}
                          aria-label="المزيد من الخيارات"
                          className="flex h-7 w-7 items-center justify-center rounded-full text-white/90 hover:bg-white/10"
                        >
                          <MoreHorizontal size={20} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'notifications' && (
        <section aria-label="الإشعارات" className="bg-[#0A0F1C] border-b border-slate-800">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectTab('feed')}
                aria-label="رجوع إلى العام"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:bg-white/10"
              >
                <ChevronRight size={20} />
              </button>
              <h2 className="text-lg font-extrabold text-white">الإشعارات</h2>
            </div>

            <button
              type="button"
              onClick={() => {
                setNotifSearchOpen((prev) => !prev);
                setNotifFilterQuery('');
              }}
              aria-label="بحث في الإشعارات"
              className={`flex h-9 w-9 items-center justify-center rounded-full ${
                notifSearchOpen ? 'bg-cyan-500/20 text-cyan-300' : 'bg-white/5 text-slate-200'
              }`}
            >
              <Search size={17} />
            </button>
          </div>

          {notifSearchOpen && (
            <div className="px-4 py-2.5 border-b border-white/10 bg-slate-950/60">
              <input
                type="text"
                value={notifFilterQuery}
                onChange={(e) => setNotifFilterQuery(e.target.value)}
                placeholder="ابحث في الإشعارات..."
                className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none"
              />
            </div>
          )}

          {loadingNotifications ? (
            <div className="px-4 py-8 text-center text-xs text-slate-400">
              جاري تحميل الإشعارات...
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="px-4 py-10 text-center space-y-1.5">
              <p className="text-sm font-bold text-slate-200">لا توجد إشعارات حالياً</p>
              <p className="text-xs text-slate-400">
                ستظهر هنا التفاعلات، التعليقات، وطلبات الصداقة فور وصولها.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {todayNotifications.length > 0 && (
                <div>
                  <div className="px-4 py-2 text-xs font-extrabold text-slate-300 bg-slate-950/40">
                    اليوم
                  </div>
                  <div className="divide-y divide-white/5">
                    {todayNotifications.map(renderNotificationCard)}
                  </div>
                </div>
              )}

              {olderNotifications.length > 0 && (
                <div>
                  <div className="px-4 py-2 text-xs font-extrabold text-slate-300 bg-slate-950/40">
                    الأقدم
                  </div>
                  <div className="divide-y divide-white/5">
                    {olderNotifications.map(renderNotificationCard)}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {activeTab === 'feed' && (
        <>
          <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-slate-900">
            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              title="فتح الملف الشخصي"
              aria-label="فتح الملف الشخصي"
              className="shrink-0 rounded-full focus:outline-none"
            >
              {effectiveAvatar ? (
                <img
                  src={effectiveAvatar}
                  alt={effectiveName}
                  loading="lazy"
                  decoding="async"
                  className="h-10 w-10 rounded-full object-cover border border-slate-700"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-sm font-black text-cyan-300">
                  {effectiveName.slice(0, 1)}
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={() => setPostModalOpen(true)}
              className="flex-1 text-right rounded-full bg-slate-900 border border-slate-800 px-4 py-2 text-xs text-slate-400"
            >
              بم تفكر؟
            </button>

            <button
              type="button"
              onClick={openPostGallery}
              className="flex flex-col items-center justify-center rounded-xl px-2.5 py-1 text-emerald-400"
            >
              <span className="text-base leading-none">🖼️</span>
              <span className="text-[10px] font-bold text-slate-300 mt-0.5">صورة</span>
            </button>
          </div>

          <div className="flex gap-2.5 overflow-x-auto px-4 pt-2.5 pb-3.5 border-b border-slate-800">
            {combinedStories.map((story) => {
              if (story.isCreate) {
                return (
                  <button
                    key={story.id}
                    type="button"
                    onClick={() => openNewStoryScreen('gallery')}
                    className="relative flex h-40 w-28 shrink-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 text-center"
                  >
                    <div className="flex-1 w-full bg-slate-800/60 flex items-center justify-center">
                      {story.image ? (
                        <img
                          src={story.image}
                          alt={story.title}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover opacity-75"
                        />
                      ) : (
                        <span className="text-2xl text-slate-400">👤</span>
                      )}
                    </div>
                    <div className="relative bg-slate-900 pt-5 pb-2.5 px-1.5">
                      <span className="absolute -top-4 left-1/2 -translate-x-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-cyan-500 text-slate-950 font-black text-base border-2 border-slate-900">
                        +
                      </span>
                      <span className="block text-[11px] font-bold text-white truncate">
                        {story.title}
                      </span>
                    </div>
                  </button>
                );
              }

              if (story.isMusic) {
                return (
                  <button
                    key={story.id}
                    type="button"
                    onClick={() => openNewStoryScreen('music')}
                    className="flex h-40 w-28 shrink-0 flex-col items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-cyan-600 to-purple-700 p-2 text-white"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 text-xl">
                      🎵
                    </span>
                    <span className="text-xs font-extrabold">{story.title}</span>
                  </button>
                );
              }

              const bgClass = STORY_BG_STYLES[story.themeId || 'blue'] || STORY_BG_STYLES.blue;

              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => void handleOpenStoryViewer(story)}
                  className={`relative flex h-40 w-28 shrink-0 flex-col justify-end overflow-hidden rounded-2xl border border-slate-800 bg-gradient-to-br ${bgClass} text-right`}
                >
                  {story.image && story.mediaType === 'video' ? (
                    <video
                      src={story.image}
                      muted
                      playsInline
                      preload="metadata"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  ) : (
                    story.image && (
                      <img
                        src={story.image}
                        alt={story.title}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    )
                  )}
                  {!story.image && story.storyType === 'text' && story.content && (
                    <span className="my-auto px-2 text-center text-xs font-extrabold text-white line-clamp-4">
                      {story.content}
                    </span>
                  )}
                  {!story.image && story.storyType === 'music' && (
                    <span className="my-auto text-center text-xs font-extrabold text-white px-2">
                      🎵 {story.musicTitle || story.title}
                    </span>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
                  <span className="relative z-10 p-2 text-[11px] font-bold text-white truncate">
                    {story.title}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {fullTextStoryOpen && (
        <div
          dir="rtl"
          className={`fixed inset-0 z-[75] flex flex-col justify-between ${activeTextStoryTheme.bgClass} text-white`}
        >
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <button
              type="button"
              onClick={() => setFullTextStoryOpen(false)}
              aria-label="إغلاق"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-black/20 text-white hover:bg-black/35"
            >
              <X size={22} />
            </button>

            <button
              type="button"
              onClick={() => {
                setFullTextStoryOpen(false);
                setNewStoryScreenOpen(false);
                setSettingsSearch('');
                setSettingsScreenOpen(true);
              }}
              aria-label="الإعدادات"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-black/20 text-white hover:bg-black/35"
            >
              <Settings size={20} />
            </button>
          </div>

          {storyNotice && (
            <div className="mx-4 rounded-xl bg-black/45 px-3 py-2 text-center text-xs font-bold text-white">
              {storyNotice}
            </div>
          )}

          <div className="my-auto px-6">
            <textarea
              rows={4}
              autoFocus
              value={storyText}
              onChange={(e) => {
                setStoryNotice('');
                setStoryText(e.target.value);
              }}
              placeholder="ابدأ الكتابة"
              className="w-full resize-none bg-transparent text-center text-2xl font-extrabold text-white placeholder:text-white/85 outline-none"
            />
          </div>

          <div className="space-y-3 pb-4">
            <div className="flex items-center gap-2.5 overflow-x-auto px-4 py-1">
              {TEXT_STORY_THEMES.map((item) => {
                const selected = textStoryColorId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTextStoryColorId(item.id)}
                    aria-label={item.id}
                    className={`h-8 w-8 shrink-0 rounded-full ${item.swatchClass} ${
                      selected ? 'ring-2 ring-white scale-110' : 'opacity-90'
                    }`}
                  />
                );
              })}
            </div>

            <div className="px-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => void handlePublishStory('text')}
                disabled={publishingStory}
                className="rounded-lg bg-white/25 hover:bg-white/35 px-4 py-2 text-xs font-extrabold text-white"
              >
                {publishingStory ? 'جاري النشر...' : 'مشاركة الآن ▸'}
              </button>
            </div>
          </div>
        </div>
      )}

      {newStoryScreenOpen && !fullTextStoryOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[65] flex flex-col justify-between bg-[#0F1115] text-white overflow-y-auto"
        >
          <div>
            <div className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#181A20] px-4 py-3">
              <button
                type="button"
                onClick={resetNewStoryScreen}
                aria-label="إغلاق"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-slate-200 hover:bg-white/10"
              >
                <X size={20} />
              </button>

              <h2 className="text-sm font-black text-white">قصة جديدة</h2>

              <button
                type="button"
                onClick={() => {
                  resetNewStoryScreen();
                  setSettingsSearch('');
                  setSettingsScreenOpen(true);
                }}
                aria-label="إعدادات القصة"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-slate-200 hover:bg-white/10"
              >
                <Settings size={19} />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 px-4 pt-3.5 pb-2">
              <button
                type="button"
                onClick={() => {
                  setStoryNotice('');
                  setStoryMode('text');
                  setFullTextStoryOpen(true);
                }}
                className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-[#1A1D24] text-slate-200 hover:bg-[#222630] py-3.5 transition"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2A2E39] text-sm font-black text-white">
                  Aa
                </span>
                <span className="text-xs font-extrabold">نص</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStoryNotice('');
                  setStoryMode('music');
                }}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border py-3.5 transition ${
                  storyMode === 'music'
                    ? 'border-pink-400 bg-pink-500/15 text-pink-300'
                    : 'border-white/10 bg-[#1A1D24] text-slate-200 hover:bg-[#222630]'
                }`}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2A2E39] text-pink-400">
                  <Music size={18} />
                </span>
                <span className="text-xs font-extrabold">موسيقى</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStoryNotice('');
                  setStoryMode('camera');
                  storyCameraInputRef.current?.click();
                }}
                className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border py-3.5 transition ${
                  storyMode === 'camera'
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-300'
                    : 'border-white/10 bg-[#1A1D24] text-slate-200 hover:bg-[#222630]'
                }`}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2A2E39] text-emerald-400">
                  <Camera size={18} />
                </span>
                <span className="text-xs font-extrabold">كاميرا</span>
              </button>
            </div>

            {storyNotice && (
              <div className="mx-4 mt-1 rounded-xl border border-amber-500/35 bg-amber-950/35 px-3 py-2 text-center text-xs font-bold text-amber-200">
                {storyNotice}
              </div>
            )}

            {storyMode === 'music' && (
              <div className="mx-4 my-2 rounded-2xl border border-white/10 bg-[#181A20] p-4 space-y-3">
                <div className="rounded-2xl bg-gradient-to-br from-pink-600/40 via-purple-700/40 to-cyan-600/30 border border-white/10 p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-pink-300">
                    <Music size={16} />
                    <span>قصة موسيقية</span>
                  </div>
                  <input
                    type="text"
                    value={storyMusicTitle}
                    onChange={(e) => setStoryMusicTitle(e.target.value)}
                    placeholder="اكتب اسم الأغنية أو المقطع الموسيقي..."
                    className="w-full rounded-xl bg-black/40 border border-white/15 px-3.5 py-2.5 text-xs font-bold text-white placeholder:text-slate-400 outline-none"
                  />
                  <input
                    type="text"
                    value={storyText}
                    onChange={(e) => setStoryText(e.target.value)}
                    placeholder="تعليق قصير اختياري مع الموسيقى..."
                    className="w-full rounded-xl bg-black/30 border border-white/10 px-3.5 py-2 text-xs text-white placeholder:text-slate-400 outline-none"
                  />
                </div>
              </div>
            )}

            {storyImageData && storyMode !== 'music' && (
              <div className="mx-4 my-2 rounded-2xl border border-white/10 bg-[#181A20] p-3 space-y-2.5">
                <div className="relative overflow-hidden rounded-xl border border-white/10 bg-black">
                  {storyMediaKind === 'video' ? (
                    <video
                      src={storyImageData}
                      controls
                      playsInline
                      className="max-h-60 w-full object-contain"
                    />
                  ) : (
                    <img
                      src={storyImageData}
                      alt="معاينة القصة"
                      className="max-h-60 w-full object-cover"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setStoryImageData('');
                      setStorySelectedFile(null);
                    }}
                    className="absolute top-2 left-2 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] font-bold text-rose-300"
                  >
                    إزالة
                  </button>
                </div>
                <input
                  type="text"
                  value={storyText}
                  onChange={(e) => setStoryText(e.target.value)}
                  placeholder="إضافة نص اختياري..."
                  className="w-full rounded-xl bg-[#242730] border border-white/10 px-3 py-2 text-xs text-white placeholder:text-slate-400 outline-none"
                />
              </div>
            )}

            <div className="flex items-center justify-between px-4 py-2.5 mt-1 border-y border-white/10 bg-[#14171D]">
              <button
                type="button"
                onClick={() => {
                  const order: ('كاميرا' | 'جميع الوسائط' | 'المفضلة')[] = [
                    'كاميرا',
                    'جميع الوسائط',
                    'المفضلة',
                  ];
                  const next = order[(order.indexOf(galleryFolder) + 1) % order.length];
                  setGalleryFolder(next);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white"
              >
                <span>{galleryFolder}</span>
                <ChevronDown size={15} className="text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => storyGalleryInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 px-3 py-1 text-xs font-bold text-cyan-300"
              >
                <ImageIcon size={14} />
                <span>فتح معرض الجهاز</span>
              </button>
            </div>

            <div className="px-4 py-4">
              <button
                type="button"
                onClick={() => storyGalleryInputRef.current?.click()}
                className="w-full rounded-2xl border border-dashed border-white/20 bg-[#161920] hover:bg-[#1C2029] px-4 py-8 flex flex-col items-center justify-center gap-2.5 text-center transition"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-cyan-500/15 text-cyan-300">
                  <ImageIcon size={24} />
                </div>
                <p className="text-xs font-extrabold text-white">
                  اختر صورة أو فيديو من جهازك
                </p>
                <p className="text-[11px] text-slate-400">
                  يفتح استوديو جهازك مباشرة لاختيار ملف حقيقي وعرضه هنا
                </p>
              </button>
            </div>
          </div>

          <div className="sticky bottom-0 border-t border-white/10 bg-[#181A20] p-3.5">
            <button
              type="button"
              onClick={() => void handlePublishStory()}
              disabled={publishingStory}
              className="w-full rounded-xl bg-[#1877F2] py-3 text-xs font-extrabold text-white hover:bg-[#166fe5] disabled:opacity-50"
            >
              {publishingStory ? 'جاري نشر القصة...' : 'نشر القصة'}
            </button>
          </div>
        </div>
      )}

      {viewingStory && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[70] flex flex-col justify-between bg-black/95 p-4 text-white"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold text-white">{viewingStory.title}</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-cyan-300">
                24 ساعة
              </span>
            </div>
            <button
              type="button"
              onClick={() => setViewingStory(null)}
              aria-label="إغلاق القصة"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white"
            >
              <X size={18} />
            </button>
          </div>

          <div className="my-auto flex flex-col items-center justify-center">
            {viewingStory.image && viewingStory.mediaType === 'video' ? (
              <video
                src={viewingStory.image}
                controls
                autoPlay
                playsInline
                className="max-h-[65vh] w-full max-w-md rounded-2xl"
              />
            ) : viewingStory.image ? (
              <img
                src={viewingStory.image}
                alt={viewingStory.title}
                className="max-h-[65vh] w-full max-w-md rounded-2xl object-contain"
              />
            ) : (
              <div
                className={`w-full max-w-md rounded-3xl bg-gradient-to-br ${
                  STORY_BG_STYLES[viewingStory.themeId || 'blue'] || STORY_BG_STYLES.blue
                } p-8 text-center min-h-[240px] flex flex-col items-center justify-center gap-3`}
              >
                {viewingStory.storyType === 'music' && <Music size={32} />}
                <p className="text-lg font-black text-white whitespace-pre-line">
                  {viewingStory.musicTitle || viewingStory.content || viewingStory.title}
                </p>
                {viewingStory.storyType === 'music' && viewingStory.content && (
                  <p className="text-xs text-white/85">{viewingStory.content}</p>
                )}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-cyan-300">
              <Eye size={15} />
              <span>{storyViewsCount} مشاهدة</span>
            </span>
            <span className="text-[11px] text-slate-300 truncate max-w-[60%]">
              {storyViewersList.length > 0 ? storyViewersList.join('، ') : ''}
            </span>
          </div>
        </div>
      )}

      {postModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-white/10 bg-[#1c1d21] text-white flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-white/10 bg-[#242529] px-4 py-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={resetPostModal}
                    aria-label="رجوع"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-slate-200 hover:bg-white/10"
                  >
                    <ArrowRight size={18} />
                  </button>
                  <span className="text-sm font-bold text-white">إنشاء منشور</span>
                </div>

                <button
                  type="button"
                  onClick={handlePublishPostModal}
                  disabled={!canSubmitPost}
                  className={`rounded-lg px-3 py-1 text-xs font-bold ${
                    canSubmitPost
                      ? 'bg-[#1877F2] text-white'
                      : 'text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {publishingPost ? 'جاري...' : 'نشر'}
                </button>
              </div>

              <div className="px-4 pt-3.5 pb-2">
                <div className="flex items-center gap-3">
                  {effectiveAvatar ? (
                    <img
                      src={effectiveAvatar}
                      alt={effectiveName}
                      loading="lazy"
                      decoding="async"
                      className="h-11 w-11 shrink-0 rounded-full border border-white/15 object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-800 text-sm font-bold text-white border border-white/15">
                      {effectiveName.slice(0, 1)}
                    </div>
                  )}
                  <div>
                    <p className="flex items-center gap-1 text-sm font-bold text-white leading-tight">
                      <span>{effectiveName}</span>
                      {isCurrentUserVerified && <VerifiedBlueBadge size={15} />}
                    </p>
                    <div className="mt-1 inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#2a2b30] px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                      <span>{isPublicAccount ? 'العامة' : 'خاص'}</span>
                      <span>▾</span>
                    </div>
                  </div>
                </div>

                <div className="mt-3.5">
                  <textarea
                    rows={selectedTheme === 'none' ? 3 : 4}
                    value={postText}
                    onChange={(e) => setPostText(e.target.value)}
                    placeholder="شارك لحظة بارزة من يومك..."
                    className={`w-full resize-none outline-none ${
                      selectedTheme === 'none'
                        ? 'bg-transparent text-base text-white placeholder:text-slate-400'
                        : `${activeThemeObj.className} text-center text-lg font-bold ${
                            isLightTheme ? 'placeholder:text-slate-500' : 'placeholder:text-white/75'
                          }`
                    }`}
                  />
                </div>

                {activeExtraType && (
                  <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/10 bg-[#2a2b30] px-3 py-2">
                    <input
                      type="text"
                      value={extraValue}
                      onChange={(e) => setExtraValue(e.target.value)}
                      placeholder={extraPlaceholderMap[activeExtraType] || 'أدخل التفاصيل...'}
                      className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setActiveExtraType(null);
                        setExtraValue('');
                      }}
                      aria-label="إغلاق الإضافة"
                      className="text-slate-400 hover:text-white"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}

                {postImageData && (
                  <div className="mt-3 relative">
                    <img
                      src={postImageData}
                      alt="معاينة الصورة"
                      loading="lazy"
                      decoding="async"
                      className="max-h-56 w-full rounded-xl object-cover border border-white/10"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPostImageData('');
                        setPostSelectedFile(null);
                        if (postFileInputRef.current) postFileInputRef.current.value = '';
                      }}
                      className="mt-1.5 rounded-lg bg-rose-950/70 border border-rose-500/30 px-2.5 py-1 text-[11px] font-bold text-rose-200"
                    >
                      إزالة الصورة
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 border-t border-white/10 bg-[#242529]/80 px-3 py-2">
                <div
                  ref={themeStripRef}
                  className="flex flex-1 items-center gap-2 overflow-x-auto py-0.5"
                >
                  {BG_THEMES.map((theme) => {
                    const active = selectedTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setSelectedTheme(theme.id)}
                        aria-label={theme.label}
                        className={`h-7 w-7 shrink-0 rounded-lg ${SWATCH_COLORS[theme.id]} ${
                          active ? 'ring-2 ring-white' : 'opacity-90'
                        }`}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    themeStripRef.current?.scrollBy({ left: -120, behavior: 'smooth' });
                  }}
                  aria-label="المزيد من الألوان"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#32343a] text-slate-200"
                >
                  <ChevronLeft size={16} />
                </button>
              </div>

              <div className="divide-y divide-white/5 border-t border-white/10 bg-[#1c1d21]">
                {composerOptions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-right text-xs font-semibold text-slate-100 hover:bg-white/5"
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="sticky bottom-0 bg-[#1c1d21] p-3 border-t border-white/10">
              <button
                type="button"
                onClick={handlePublishPostModal}
                disabled={!canSubmitPost}
                className="w-full rounded-lg bg-[#1877F2] py-2.5 text-sm font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-45"
              >
                {publishingPost ? 'جاري النشر...' : 'نشر'}
              </button>
            </div>
          </div>
        </div>
      )}

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-start bg-black/65">
          <div className="w-80 max-w-[85vw] h-full overflow-y-auto bg-slate-900 border-l border-slate-800 p-4 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1 text-sm font-black text-white">
                    <span className="truncate">{effectiveName}</span>
                    {isCurrentUserVerified && <VerifiedBlueBadge size={15} />}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-300 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    openNewStoryScreen('gallery');
                  }}
                  className="w-full flex items-center justify-between rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-100"
                >
                  <span>إضافة قصة جديدة</span>
                  <span className="text-cyan-400 font-black">+</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    setSearchOpen(true);
                  }}
                  className="w-full flex items-center justify-between rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-100"
                >
                  <span>بحث عام في وِصل</span>
                  <span>🔍</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onSelectTab('profile');
                  }}
                  className="w-full flex items-center justify-between rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-100"
                >
                  <span>الملف الشخصي</span>
                  <span>👤</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    triggerOpenSwitchAccount();
                  }}
                  className="w-full flex items-center justify-between rounded-xl bg-slate-950 border border-slate-800 px-3.5 py-2.5 text-xs font-bold text-cyan-200"
                >
                  <span>تبديل الحساب</span>
                  <span>⇄</span>
                </button>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSettingsMenuOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-3 text-xs font-black text-white"
                >
                  <span className="flex items-center gap-2">
                    <span>⚙️</span>
                    <span>الإعدادات والخصوصية</span>
                  </span>
                  <span className="text-cyan-400 text-xs">{settingsMenuOpen ? '⌃' : '⌄'}</span>
                </button>

                {settingsMenuOpen && (
                  <div className="border-t border-slate-800 p-2 space-y-1.5 bg-slate-950">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        setSettingsSearch('');
                        setSettingsScreenOpen(true);
                      }}
                      className="w-full flex items-center justify-between rounded-xl bg-slate-900 border border-slate-800 px-3 py-2.5 text-xs font-bold text-slate-100"
                    >
                      <span className="flex items-center gap-2">
                        <span>👤</span>
                        <span>الإعدادات</span>
                      </span>
                      <span className="text-[11px] text-cyan-400">فتح</span>
                    </button>

                    <div className="flex items-center justify-between rounded-xl bg-slate-900 border border-slate-800 px-3 py-2.5">
                      <span className="flex items-center gap-2 text-xs font-bold text-slate-100">
                        <span>🌙</span>
                        <span>الوضع المظلم</span>
                      </span>
                      <button
                        type="button"
                        onClick={toggleDarkMode}
                        aria-label="تبديل الوضع المظلم"
                        className={`relative h-6 w-11 rounded-full ${
                          darkMode ? 'bg-cyan-500' : 'bg-slate-700'
                        }`}
                      >
                        <span
                          className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                            darkMode ? '-translate-x-6' : '-translate-x-1'
                          }`}
                        />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={toggleLanguage}
                      className="w-full flex items-center justify-between rounded-xl bg-slate-900 border border-slate-800 px-3 py-2.5 text-xs font-bold text-slate-100"
                    >
                      <span className="flex items-center gap-2">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-black text-cyan-300">
                          Aa
                        </span>
                        <span>اللغة</span>
                      </span>
                      <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300">
                        {language === 'ar' ? 'العربية' : 'English'}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleTriggerLogout()}
                className="shrink-0 w-full flex items-center justify-between rounded-xl border border-rose-500/35 bg-rose-950/35 px-3.5 py-2.5 text-xs font-bold text-rose-300"
              >
                <span>تسجيل الخروج</span>
                <span>🚪</span>
              </button>
            </div>
          </div>

          <div className="flex-1" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      {switchModalOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[70] flex flex-col justify-end bg-black/70"
          onClick={() => setSwitchModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[88vh] overflow-y-auto rounded-t-3xl border-t border-white/15 bg-[#242526] text-[#e4e6eb] shadow-2xl"
          >
            <div className="flex justify-center pt-2.5 pb-1">
              <span className="h-1 w-10 rounded-full bg-[#4e4f50]" />
            </div>

            <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10">
              <button
                type="button"
                onClick={() => setSwitchModalOpen(false)}
                aria-label="إغلاق"
                className="flex h-8 w-8 items-center justify-center rounded-full text-slate-300 hover:bg-white/10"
              >
                <X size={18} />
              </button>

              <h3 className="text-base font-extrabold text-white">تبديل الحسابات</h3>

              <button
                type="button"
                onClick={() => setSwitchManageMode((prev) => !prev)}
                aria-label="إدارة الحسابات المحفوظة"
                className={`flex h-8 w-8 items-center justify-center rounded-full ${
                  switchManageMode
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <MoreHorizontal size={18} />
              </button>
            </div>

            {switchManageMode && (
              <div className="mx-4 mt-3 rounded-xl border border-amber-500/30 bg-amber-950/30 px-3.5 py-2 text-center text-xs font-bold text-amber-200">
                اضغط على أيقونة الحذف لإزالة حساب من القائمة
              </div>
            )}

            <div className="divide-y divide-white/10 px-2 py-1">
              {switchAccountsList.length === 0 ? (
                <div className="p-8 text-center space-y-1.5">
                  <p className="text-sm font-bold text-white">لا توجد حسابات أخرى محفوظة</p>
                  <p className="text-xs text-slate-400">
                    استخدم زر «تسجيل الدخول إلى حساب آخر» لإضافة حساب.
                  </p>
                </div>
              ) : (
                switchAccountsList.map((acc) => {
                  const avatarSrc = isValidAvatarUrl(acc.avatar) ? acc.avatar : undefined;
                  const accVerified = isVerifiedFounderId(acc.id);
                  const isActiveAcc =
                    activeSwitchedId === acc.id ||
                    (!activeSwitchedId && acc.name.trim() === effectiveName.trim());

                  return (
                    <div
                      key={acc.id}
                      onClick={() => handlePickAccountFromModal(acc)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') handlePickAccountFromModal(acc);
                      }}
                      className="flex items-center justify-between gap-3 px-3 py-3 cursor-pointer hover:bg-white/5 rounded-xl transition"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        {avatarSrc ? (
                          <img
                            src={avatarSrc}
                            alt={acc.name}
                            loading="lazy"
                            decoding="async"
                            className="h-12 w-12 shrink-0 rounded-full object-cover border border-white/15"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#3a3b3c] text-lg font-black text-slate-200">
                            {acc.name.slice(0, 1)}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-bold text-white">
                              {acc.name}
                            </span>
                            {accVerified && <VerifiedBlueBadge size={15} />}
                          </div>

                          {!isActiveAcc &&
                            typeof acc.unreadCount === 'number' &&
                            acc.unreadCount > 0 && (
                              <p className="mt-0.5 text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                                <span className="h-2 w-2 rounded-full bg-[#1877F2]" />
                                <span>{acc.unreadCount} إشعاراً</span>
                              </p>
                            )}
                        </div>
                      </div>

                      {switchManageMode ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteAccountFromModal(acc.id);
                          }}
                          aria-label={`إزالة ${acc.name}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-500/15 text-rose-400"
                        >
                          <Trash2 size={16} />
                        </button>
                      ) : isActiveAcc ? (
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1877F2] text-white">
                          <Check size={15} strokeWidth={3} />
                        </span>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>

            <div className="border-t border-white/10 px-4 py-3.5">
              <button
                type="button"
                onClick={() => void handleStartFreshAccountOrProfile()}
                className="flex w-full items-center gap-3 text-right py-1 text-sm font-bold text-white hover:opacity-85"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#3a3b3c] text-white">
                  <Plus size={22} />
                </span>
                <span>تسجيل الدخول إلى حساب آخر</span>
              </button>
            </div>

            <div className="pb-4 pt-1 text-center">
              <span className="text-xs font-black tracking-wide text-slate-400">وِصل</span>
            </div>
          </div>
        </div>
      )}

      {settingsScreenOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 overflow-y-auto bg-[#18191a] text-[#e4e6eb]"
        >
          <div className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#242526] px-4 py-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSettingsScreenOpen(false)}
                aria-label="رجوع"
                className="flex h-9 w-9 items-center justify-center rounded-full text-slate-200 hover:bg-white/10"
              >
                <ChevronRight size={22} />
              </button>
              <h2 className="text-base font-extrabold text-white">الإعدادات والخصوصية</h2>
            </div>

            <button
              type="button"
              onClick={() => setSettingsScreenOpen(false)}
              aria-label="إغلاق"
              className="flex h-9 w-9 items-center justify-center rounded-full text-slate-300 hover:bg-white/10"
            >
              <Search size={18} />
            </button>
          </div>

          <div className="mx-auto max-w-2xl space-y-5 p-4 pb-10">
            <div className="flex items-center gap-2.5 rounded-full bg-[#3a3b3c] px-4 py-2.5">
              <Search size={16} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={settingsSearch}
                onChange={(e) => setSettingsSearch(e.target.value)}
                placeholder="بحث في الإعدادات"
                className="w-full bg-transparent text-xs text-white placeholder:text-slate-400 outline-none"
              />
              {settingsSearch && (
                <button
                  type="button"
                  onClick={() => setSettingsSearch('')}
                  className="text-slate-400 hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {settingsNotice && (
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2 text-xs font-bold text-cyan-300">
                {settingsNotice}
              </div>
            )}

            <div className="rounded-2xl border border-white/10 bg-[#242526] p-4 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-black tracking-wide text-cyan-400">وِصل</span>
              </div>

              <div>
                <h3 className="text-sm font-extrabold text-white">حساب وِصل</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  يمكنك إدارة بيانات ملفك الشخصي، الخصوصية، وتفضيلات الحساب في وِصل.
                </p>
              </div>

              <div className="space-y-3 pt-1">
                {matchSettingsItem('التفاصيل الشخصية الملف الشخصي') && (
                  <button
                    type="button"
                    onClick={openEditDetailsModal}
                    className="flex w-full items-center justify-between text-right py-1.5 px-2 -mx-2 rounded-xl hover:bg-white/5"
                  >
                    <span className="flex items-center gap-3 text-xs font-bold text-slate-200">
                      <UserCog size={18} className="text-cyan-400 shrink-0" />
                      <span>التفاصيل الشخصية</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-400">
                      <span>{effectiveName}</span>
                      {isCurrentUserVerified && <VerifiedBlueBadge size={13} />}
                    </span>
                  </button>
                )}

                {matchSettingsItem('كلمة السر والأمان') && (
                  <button
                    type="button"
                    onClick={() => showTempNotice('حماية الحساب نشطة وجلساتك مؤمنة')}
                    className="flex w-full items-center justify-between text-right py-1"
                  >
                    <span className="flex items-center gap-3 text-xs font-bold text-slate-200">
                      <KeyRound size={18} className="text-slate-400 shrink-0" />
                      <span>كلمة السر والأمان</span>
                    </span>
                    <span className="text-[11px] text-slate-400">نشط</span>
                  </button>
                )}

                {matchSettingsItem('تفضيلات المحتوى') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsScreenOpen(false);
                      onSelectTab('feed');
                    }}
                    className="flex w-full items-center justify-between text-right py-1"
                  >
                    <span className="flex items-center gap-3 text-xs font-bold text-slate-200">
                      <SlidersHorizontal size={18} className="text-slate-400 shrink-0" />
                      <span>تفضيلات المحتوى</span>
                    </span>
                    <span className="text-[11px] text-slate-400">العام</span>
                  </button>
                )}

                {matchSettingsItem('التحقق') && (
                  <button
                    type="button"
                    onClick={() => showTempNotice('حالة الحساب موثّقة في وِصل')}
                    className="flex w-full items-center justify-between text-right py-1"
                  >
                    <span className="flex items-center gap-3 text-xs font-bold text-slate-200">
                      <CheckCircle2 size={18} className="text-slate-400 shrink-0" />
                      <span>التحقق</span>
                    </span>
                    <span className="text-[11px] text-emerald-400">مفعّل</span>
                  </button>
                )}
              </div>

              <div className="border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={openEditDetailsModal}
                  className="text-xs font-bold text-[#4599FF] hover:underline"
                >
                  إدارة بيانات الملف الشخصي
                </button>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div>
                <h3 className="text-sm font-extrabold text-white">الأدوات والموارد</h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  تساعدك الأدوات التي نوفرها على التحكم في خصوصيتك وإدارتها.
                </p>
              </div>

              <div className="space-y-2">
                {matchSettingsItem('نوع الحساب عام خاص الخصوصية') && (
                  <div className="flex items-center justify-between rounded-xl bg-[#242526] border border-white/10 px-3.5 py-3">
                    <span className="flex items-center gap-3 text-xs font-bold text-white">
                      <Lock size={18} className="text-slate-300 shrink-0" />
                      <span>نوع الحساب: {isPublicAccount ? 'عام' : 'خاص'}</span>
                    </span>
                    <button
                      type="button"
                      onClick={togglePrivacy}
                      className="rounded-lg bg-cyan-500/15 border border-cyan-500/30 px-3 py-1 text-[11px] font-bold text-cyan-300"
                    >
                      تغيير
                    </button>
                  </div>
                )}

                {matchSettingsItem('التحقق من الخصوصية') && (
                  <button
                    type="button"
                    onClick={() =>
                      showTempNotice(
                        isPublicAccount
                          ? 'حسابك عام ويمكن للجميع متابعة منشوراتك'
                          : 'حسابك خاص ويقتصر على جهات اتصالك'
                      )
                    }
                    className="flex w-full items-center gap-3 rounded-xl bg-[#242526] border border-white/10 px-3.5 py-3 text-right text-xs font-bold text-white hover:bg-white/5"
                  >
                    <ShieldCheck size={18} className="text-slate-300 shrink-0" />
                    <span>التحقق من الخصوصية</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div>
                <h3 className="text-sm font-extrabold text-white">التفضيلات</h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  يمكنك تخصيص تجربتك على تطبيق وِصل.
                </p>
              </div>

              <div className="space-y-2">
                {matchSettingsItem('الوضع المظلم') && (
                  <div className="flex items-center justify-between rounded-xl bg-[#242526] border border-white/10 px-3.5 py-3">
                    <span className="flex items-center gap-3 text-xs font-bold text-white">
                      <span>🌙</span>
                      <span>الوضع المظلم</span>
                    </span>
                    <button
                      type="button"
                      onClick={toggleDarkMode}
                      aria-label="تبديل الوضع المظلم"
                      className={`relative h-6 w-11 rounded-full ${
                        darkMode ? 'bg-cyan-500' : 'bg-slate-600'
                      }`}
                    >
                      <span
                        className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                          darkMode ? '-translate-x-6' : '-translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                )}

                {matchSettingsItem('اللغة العربية English') && (
                  <button
                    type="button"
                    onClick={toggleLanguage}
                    className="flex w-full items-center justify-between rounded-xl bg-[#242526] border border-white/10 px-3.5 py-3 text-xs font-bold text-white hover:bg-white/5"
                  >
                    <span className="flex items-center gap-3">
                      <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-black text-cyan-300">
                        Aa
                      </span>
                      <span>اللغة</span>
                    </span>
                    <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300">
                      {language === 'ar' ? 'العربية' : 'English'}
                    </span>
                  </button>
                )}

                {matchSettingsItem('مسح الكاش المحلي') && (
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        localStorage.removeItem(PRIVACY_STORAGE_KEY);
                        localStorage.removeItem(DARK_MODE_STORAGE_KEY);
                        localStorage.removeItem(LANG_STORAGE_KEY);
                        showTempNotice('تم مسح الكاش المؤقت وبيانات الحساب محفوظة');
                      } catch {
                        showTempNotice('تعذر مسح الكاش الآن');
                      }
                    }}
                    className="flex w-full items-center gap-3 rounded-xl bg-[#242526] border border-white/10 px-3.5 py-3 text-right text-xs font-bold text-rose-300 hover:bg-white/5"
                  >
                    <Trash2 size={18} className="text-rose-400 shrink-0" />
                    <span>مسح الكاش المؤقت</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {editDetailsOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4"
        >
          <form
            onSubmit={handleSaveDetails}
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#242526] p-4 space-y-4 text-white"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-sm font-black text-white">تعديل التفاصيل الشخصية</h3>
              <button
                type="button"
                onClick={() => setEditDetailsOpen(false)}
                aria-label="إغلاق"
                className="rounded-lg bg-white/5 p-1 text-slate-400 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            {lockInfo.isLocked && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-950/40 px-3 py-2 text-[11px] font-bold text-amber-200 leading-relaxed">
                تغيير الاسم مقفل مؤقتاً (كل {NAME_COOLDOWN_DAYS} أيام). يمكنك تغيير الاسم مجدداً بعد:{' '}
                <span className="text-amber-300">{lockInfo.remainingLabel}</span>.
              </div>
            )}

            {editError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-950/40 px-3 py-2 text-[11px] font-bold text-rose-200 leading-relaxed">
                {editError}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-300">
                  الاسم في الملف الشخصي
                </label>
                <span className="text-[10px] text-slate-400">
                  متاح كل {NAME_COOLDOWN_DAYS} أيام
                </span>
              </div>
              <input
                type="text"
                value={editNameInput}
                disabled={lockInfo.isLocked}
                onChange={(e) => {
                  setEditError('');
                  setEditNameInput(e.target.value);
                }}
                placeholder="اكتب اسمك..."
                className="w-full rounded-xl border border-white/15 bg-[#18191a] px-3.5 py-2.5 text-xs font-bold text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:opacity-55 disabled:cursor-not-allowed"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditDetailsOpen(false)}
                className="flex-1 rounded-xl border border-white/10 bg-[#18191a] py-2.5 text-xs font-bold text-slate-300"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingDetails}
                className="flex-1 rounded-xl bg-cyan-600 py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
              >
                {savingDetails ? 'جاري الحفظ...' : 'حفظ التغييرات'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default WaslHeaderBar;
