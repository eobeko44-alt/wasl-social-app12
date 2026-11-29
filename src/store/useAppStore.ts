import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { Conversation, Post, Story, User } from '@/types';
import { currentUser } from '@/data/mockData';

/* =====================================================================
 *  أدوات مساعدة
 * ===================================================================== */

let idCounter = 100;
const nextId = () => `msg-${Date.now().toString(36)}-${idCounter++}`;

function clone<T>(value: T): T {
  try {
    if (typeof structuredClone === 'function') return structuredClone(value);
  } catch {
    // نتابع إلى الطريقة البديلة
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

function isSafeImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/')
  );
}

/* =====================================================================
 *  حالة التطبيق المرتبطة بالمستخدم (user_id) - بدون بيانات تجريبية
 * ===================================================================== */

interface SharedState {
  users: User[];
  posts: Post[];
  conversations: Conversation[];
  stories: Story[];
  profile: User;
  activeConversationId: string | null;
}

const USER_KEY_PREFIX = 'wasl_user_';
const ACTIVE_USER_KEY = 'wasl_active_user_id';
const ACTIVE_SWITCHED_ACCOUNT_KEY = 'wasl_active_switched_account_v1';
const STORE_SCHEMA_VERSION = 'v2_real_only';

const storageKeyFor = (userId: string) => `${USER_KEY_PREFIX}${userId}_state_${STORE_SCHEMA_VERSION}`;

function readSwitchedAccountFromStorage(): { id?: string; name?: string; avatar?: string } | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(ACTIVE_SWITCHED_ACCOUNT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      id: typeof parsed.id === 'string' && parsed.id.trim() ? parsed.id.trim() : undefined,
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

function createEmptyProfile(): User {
  const base = clone(currentUser);
  return {
    ...base,
    avatar: isSafeImageUrl(base?.avatar) ? base.avatar : '',
  };
}

function createInitialState(): SharedState {
  return {
    users: [],
    posts: [],
    conversations: [],
    stories: [],
    profile: createEmptyProfile(),
    activeConversationId: null,
  };
}

let activeUserId: string | null = null;
let state: SharedState = createInitialState();
const stateListeners = new Set<() => void>();
let accountSwitchListenerAttached = false;

function emit() {
  stateListeners.forEach((fn) => fn());
}

function subscribeState(listener: () => void) {
  stateListeners.add(listener);
  attachAccountSwitchListener();
  return () => {
    stateListeners.delete(listener);
  };
}

function getState(): SharedState {
  return state;
}

function persistState() {
  if (!activeUserId) return;
  try {
    localStorage.setItem(storageKeyFor(activeUserId), JSON.stringify(state));
    localStorage.setItem(ACTIVE_USER_KEY, activeUserId);
  } catch {
    // تجاهل أخطاء التخزين
  }
}

function loadPersistedState(userId: string): SharedState | null {
  try {
    const raw = localStorage.getItem(storageKeyFor(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SharedState>;
    const base = createInitialState();
    const cleanedConversations: Conversation[] = Array.isArray(parsed.conversations)
      ? parsed.conversations.map((c: any) => ({
          ...c,
          id: String(c?.id || ''),
          user: {
            ...(c?.user ?? {}),
            id: String(c?.user?.id ?? c?.id ?? ''),
            name: String(c?.user?.name || 'مستخدم وِصل'),
            username: String(c?.user?.username || '@user'),
            avatar: isSafeImageUrl(c?.user?.avatar) ? String(c.user.avatar) : '',
            phone: String(c?.user?.phone || ''),
            isOnline: Boolean(c?.user?.isOnline),
            isFriend: true,
          },
          messages: Array.isArray(c?.messages) ? c.messages : [],
          unread: Number(c?.unread ?? 0),
        }))
      : [];

    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      conversations: cleanedConversations,
      stories: Array.isArray(parsed.stories) ? parsed.stories : [],
      profile: parsed.profile
        ? {
            ...base.profile,
            ...parsed.profile,
            id: userId,
            avatar: isSafeImageUrl(parsed.profile.avatar) ? parsed.profile.avatar : '',
          }
        : { ...base.profile, id: userId },
      activeConversationId:
        parsed.activeConversationId !== undefined ? parsed.activeConversationId : null,
    };
  } catch {
    return null;
  }
}

function wipeUserStorage(exceptUserId?: string | null) {
  const keepKey = exceptUserId ? storageKeyFor(exceptUserId) : null;

  const wipeFrom = (storage: Storage) => {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key) continue;
        if (key === ACTIVE_USER_KEY) {
          if (!exceptUserId) toRemove.push(key);
          continue;
        }
        if (key.startsWith(USER_KEY_PREFIX) && key !== keepKey) {
          toRemove.push(key);
        }
      }
      toRemove.forEach((k) => storage.removeItem(k));
    } catch {
      // تجاهل
    }
  };

  wipeFrom(localStorage);
  wipeFrom(sessionStorage);
}

function updateState(updater: (s: SharedState) => Partial<SharedState>) {
  state = { ...state, ...updater(state) };
  persistState();
  emit();
}

/* =====================================================================
 *  واجهات التحكم بالحساب (تُستدعى من AuthGate أو تبديل الحساب)
 * ===================================================================== */

export function activateUser(userId: string | null | undefined, seed?: Partial<User>) {
  if (!userId) {
    deactivateUser();
    return;
  }

  const switched = readSwitchedAccountFromStorage();
  const effectiveName =
    (seed?.name && String(seed.name).trim()) ||
    (switched?.id === userId && switched?.name) ||
    '';
  const effectiveAvatar =
    (seed?.avatar && isSafeImageUrl(seed.avatar) ? String(seed.avatar).trim() : '') ||
    (switched?.id === userId && switched?.avatar && isSafeImageUrl(switched.avatar)
      ? switched.avatar
      : '');

  const isSameUser = activeUserId === userId;

  if (!isSameUser) {
    wipeUserStorage(userId);
    const persisted = loadPersistedState(userId);
    const fresh = createInitialState();
    state = persisted
      ? {
          ...persisted,
          profile: {
            ...persisted.profile,
            id: userId,
            ...(effectiveName ? { name: effectiveName } : {}),
            ...(effectiveAvatar ? { avatar: effectiveAvatar } : {}),
          },
        }
      : {
          ...fresh,
          profile: {
            ...fresh.profile,
            ...(seed ?? {}),
            id: userId,
            ...(effectiveName ? { name: effectiveName } : {}),
            avatar: effectiveAvatar || (isSafeImageUrl(seed?.avatar) ? String(seed?.avatar) : ''),
          },
        };
    activeUserId = userId;
  } else {
    state = {
      ...state,
      profile: {
        ...state.profile,
        ...(seed ?? {}),
        id: userId,
        ...(effectiveName ? { name: effectiveName } : {}),
        ...(effectiveAvatar ? { avatar: effectiveAvatar } : {}),
      },
    };
  }

  persistState();
  emit();
}

function attachAccountSwitchListener() {
  if (accountSwitchListenerAttached || typeof window === 'undefined') return;
  accountSwitchListenerAttached = true;

  window.addEventListener('wasl:account-switched', (event: Event) => {
    const customEvent = event as CustomEvent<{
      id?: string;
      name?: string;
      avatar?: string;
    }>;
    const detail = customEvent?.detail || readSwitchedAccountFromStorage();
    if (!detail?.id) return;

    const cleanHandle = detail.name
      ? `@${detail.name.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'user'}`
      : undefined;

    activateUser(detail.id, {
      ...(detail.name ? { name: detail.name } : {}),
      ...(cleanHandle ? { username: cleanHandle } : {}),
      ...(detail.avatar ? { avatar: detail.avatar } : {}),
    });
  });
}

export function deactivateUser() {
  wipeUserStorage();
  activeUserId = null;
  state = createInitialState();
  emit();
}

export function getActiveUserId(): string | null {
  return activeUserId;
}

/* =====================================================================
 *  الثيم (إعداد للجهاز، لا يُمسح عند تسجيل الخروج)
 * ===================================================================== */

const THEME_STORAGE_KEY = 'wasl_dark_mode';

function readInitialDarkMode(): boolean {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === null) return true;
    return saved === 'true';
  } catch {
    return true;
  }
}

let sharedDarkMode = readInitialDarkMode();
const themeListeners = new Set<(next: boolean) => void>();

function applyThemeToDocument(isDark: boolean) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, String(isDark));
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      root.classList.remove('light');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
      root.style.colorScheme = 'light';
    }
  } catch {
    // تجاهل أخطاء التخزين
  }
}

function setSharedDarkMode(next: boolean) {
  sharedDarkMode = next;
  applyThemeToDocument(next);
  themeListeners.forEach((fn) => fn(next));
}

/* =====================================================================
 *  الإجراءات
 * ===================================================================== */

function addFriend(user: User) {
  const safeUser: User = {
    ...user,
    avatar: isSafeImageUrl(user.avatar) ? user.avatar : '',
    isFriend: true,
  };
  updateState((s) => {
    const exists = s.users.some((u) => u.id === safeUser.id);
    return {
      users: exists
        ? s.users.map((u) => (u.id === safeUser.id ? { ...u, ...safeUser, isFriend: true } : u))
        : [safeUser, ...s.users],
      posts: s.posts.map((p) =>
        p.author.id === safeUser.id ? { ...p, author: { ...p.author, isFriend: true } } : p
      ),
    };
  });
}

function addContact(user: User) {
  const safeUser: User = {
    ...user,
    avatar: isSafeImageUrl(user.avatar) ? user.avatar : '',
    isContact: true,
    isFriend: true,
  };
  updateState((s) => {
    const exists = s.users.some((u) => u.id === safeUser.id);
    return {
      users: exists
        ? s.users.map((u) =>
            u.id === safeUser.id ? { ...u, ...safeUser, isContact: true, isFriend: true } : u
          )
        : [safeUser, ...s.users],
      posts: s.posts.map((p) =>
        p.author.id === safeUser.id
          ? { ...p, author: { ...p.author, isContact: true, isFriend: true } }
          : p
      ),
    };
  });
}

function addContactByHandle(handle: string): { ok: boolean; error?: string } {
  const clean = handle.trim().replace(/^@/, '').replace(/\s+/g, '');
  if (!clean) return { ok: false, error: 'الرجاء إدخال رقم هاتف أو اسم مستخدم' };
  const found = state.users.find(
    (u) =>
      (u.username || '').replace(/^@/, '') === clean ||
      (u.phone || '').replace(/\s+/g, '') === clean
  );
  if (!found) return { ok: false, error: 'لم نجد مستخدماً بهذا الاسم أو الرقم' };
  if (found.isContact) return { ok: false, error: 'هذا الشخص موجود مسبقاً في جهات اتصالك' };
  addContact(found);
  return { ok: true };
}

function toggleLike(postId: string) {
  updateState((s) => ({
    posts: s.posts.map((p) =>
      p.id === postId
        ? { ...p, likedByMe: !p.likedByMe, likes: p.likedByMe ? p.likes - 1 : p.likes + 1 }
        : p
    ),
  }));
}

function addComment(postId: string, text: string) {
  updateState((s) => ({
    posts: s.posts.map((p) =>
      p.id === postId
        ? {
            ...p,
            comments: [...p.comments, { id: nextId(), author: s.profile, text, createdAt: 'الآن' }],
          }
        : p
    ),
  }));
}

function createPost(text: string, imageUrl?: string) {
  const safeImg = isSafeImageUrl(imageUrl) ? imageUrl : undefined;
  updateState((s) => ({
    posts: [
      {
        id: nextId(),
        author: s.profile,
        text,
        imageUrl: safeImg,
        createdAt: 'الآن',
        likes: 0,
        likedByMe: false,
        comments: [],
      },
      ...s.posts,
    ],
  }));
}

function addPost(newPost: Post | Record<string, any>) {
  updateState((s) => {
    const rawImg = newPost.imageUrl || newPost.image;
    const normalized: Post = {
      id: String(newPost.id || nextId()),
      author: newPost.author || s.profile,
      text: String(newPost.text ?? newPost.content ?? ''),
      imageUrl: isSafeImageUrl(rawImg) ? String(rawImg) : undefined,
      createdAt: String(newPost.createdAt || 'الآن'),
      likes: Number(newPost.likes ?? 0),
      likedByMe: Boolean(newPost.likedByMe ?? false),
      comments: Array.isArray(newPost.comments) ? newPost.comments : [],
    };
    return {
      posts: s.posts.some((p) => p.id === normalized.id) ? s.posts : [normalized, ...s.posts],
    };
  });
}

function matchesConversationTarget(conv: any, targetId: string): boolean {
  if (!conv || !targetId) return false;
  const cleanTarget = targetId.replace(/^conv-/, '');
  return (
    conv.id === targetId ||
    conv.id === `conv-${cleanTarget}` ||
    conv.user?.id === targetId ||
    conv.user?.id === cleanTarget ||
    conv.peerId === targetId ||
    conv.peerId === cleanTarget
  );
}

function sendMessage(conversationId: string, text: string) {
  const cleanText = text.trim();
  if (!cleanText) return;

  updateState((s) => {
    const targetKey = conversationId || s.activeConversationId || '';
    const newMsg = {
      id: nextId(),
      senderId: 'me',
      text: cleanText,
      createdAt: 'الآن',
      isDelivered: true,
      isRead: false,
    };

    const exists = s.conversations.some((c) => matchesConversationTarget(c, targetKey));
    if (exists) {
      const updated = s.conversations.map((c) =>
        matchesConversationTarget(c, targetKey)
          ? {
              ...c,
              messages: [...(Array.isArray(c.messages) ? c.messages : []), newMsg],
            }
          : c
      );
      const matchedConv = updated.find((c) => matchesConversationTarget(c, targetKey));
      return {
        conversations: updated,
        activeConversationId: matchedConv?.id ?? s.activeConversationId,
      };
    }

    const cleanPeerId = targetKey.replace(/^conv-/, '') || `user-${Date.now()}`;
    const newConvId = `conv-${cleanPeerId}`;
    const fallbackUser: User = {
      id: cleanPeerId,
      name: 'مستخدم وِصل',
      username: '@user',
      avatar: '',
      phone: '',
      isOnline: true,
      isFriend: true,
    };

    return {
      conversations: [
        {
          id: newConvId,
          user: fallbackUser,
          messages: [newMsg],
          unread: 0,
        },
        ...s.conversations,
      ],
      activeConversationId: newConvId,
    };
  });
}

function openConversation(conversationId: string, meta?: { userName?: string; avatar?: string }) {
  if (!conversationId) return;
  const cleanId = conversationId.replace(/^conv-/, '');
  const safeMetaAvatar = isSafeImageUrl(meta?.avatar) ? meta?.avatar?.trim() : '';

  const existing = state.conversations.find((c) => matchesConversationTarget(c, conversationId));
  if (existing) {
    updateState((s) => ({
      activeConversationId: existing.id,
      conversations: s.conversations.map((c) =>
        c.id === existing.id
          ? {
              ...c,
              unread: 0,
              user: {
                ...c.user,
                name: meta?.userName?.trim() || c.user?.name || 'مستخدم وِصل',
                avatar: safeMetaAvatar || (isSafeImageUrl(c.user?.avatar) ? c.user.avatar : ''),
              },
            }
          : c
      ),
    }));
    return;
  }

  const knownUser = state.users.find((u) => u.id === cleanId || u.id === conversationId);
  const cleanName = (meta?.userName || knownUser?.name || 'مستخدم وِصل').trim();
  const cleanHandle =
    knownUser?.username ||
    `@${cleanName.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'user'}`;

  const targetUser: User = {
    ...(knownUser ?? ({} as User)),
    id: cleanId,
    name: cleanName,
    username: cleanHandle,
    avatar:
      safeMetaAvatar || (isSafeImageUrl(knownUser?.avatar) ? knownUser!.avatar : ''),
    phone: knownUser?.phone || '',
    isOnline: knownUser?.isOnline ?? true,
    isFriend: true,
  };

  const newConvId = `conv-${cleanId}`;
  updateState((s) => ({
    conversations: [{ id: newConvId, user: targetUser, messages: [], unread: 0 }, ...s.conversations],
    activeConversationId: newConvId,
  }));
}

function startConversationWith(user: User) {
  openConversation(user.id, { userName: user.name, avatar: user.avatar });
}

function markStorySeen(storyId: string) {
  updateState((s) => ({
    stories: s.stories.map((st) => (st.id === storyId ? { ...st, seen: true } : st)),
  }));
}

function updateProfile(updates: Partial<User>) {
  const { id: _ignored, ...safeUpdates } = updates as Partial<User> & { id?: string };
  const nextAvatar =
    safeUpdates.avatar !== undefined
      ? isSafeImageUrl(safeUpdates.avatar)
        ? safeUpdates.avatar
        : ''
      : undefined;

  updateState((s) => ({
    profile: {
      ...s.profile,
      ...safeUpdates,
      ...(nextAvatar !== undefined ? { avatar: nextAvatar } : {}),
    },
  }));
}

/* =====================================================================
 *  الـ Hook
 * ===================================================================== */

export function useAppStore() {
  const snapshot = useSyncExternalStore(subscribeState, getState, getState);
  const [darkMode, setDarkMode] = useState<boolean>(sharedDarkMode);

  useEffect(() => {
    attachAccountSwitchListener();
    applyThemeToDocument(sharedDarkMode);
    setDarkMode(sharedDarkMode);
    themeListeners.add(setDarkMode);
    return () => {
      themeListeners.delete(setDarkMode);
    };
  }, []);

  const toggleDarkMode = useCallback(() => {
    setSharedDarkMode(!sharedDarkMode);
  }, []);

  const { users, posts, conversations, stories, profile, activeConversationId } = snapshot;

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + c.unread, 0),
    [conversations]
  );

  const discoverPeople = useMemo(() => users.filter((u) => !u.isFriend), [users]);
  const contacts = useMemo(() => users.filter((u) => u.isContact), [users]);

  return {
    users,
    posts,
    conversations,
    stories,
    profile,
    activeConversationId,
    totalUnread,
    discoverPeople,
    contacts,
    darkMode,
    toggleDarkMode,
    addFriend,
    addContact,
    addContactByHandle,
    toggleLike,
    addComment,
    createPost,
    addPost,
    sendMessage,
    openConversation,
    startConversationWith,
    markStorySeen,
    updateProfile,
  };
}
