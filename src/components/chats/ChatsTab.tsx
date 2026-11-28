import React, { useEffect, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import ChatList from './ChatList';
import ChatWindow from './ChatWindow';
import { WaslChatsPresenceBar, type ChatThreadItem } from '../WaslChatsPresenceBar';

interface OpenChatEventDetail {
  userId?: string;
  userName?: string;
  avatar?: string;
}

export default function ChatsTab() {
  const store = useAppStore() as any;
  const { openConversation } = store;
  const [mobileView, setMobileView] = useState<'list' | 'chat'>('list');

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

  const rawConversations: any[] = Array.isArray(store?.conversations)
    ? store.conversations
    : Array.isArray(store?.chats)
      ? store.chats
      : [];

  const mappedChatsForBar: ChatThreadItem[] = rawConversations.map((conv: any, idx: number) => {
    const peerId = conv?.peerId ?? conv?.userId ?? conv?.peer_id ?? conv?.id;
    const peerName =
      conv?.peerName ?? conv?.userName ?? conv?.name ?? conv?.full_name ?? 'مستخدم وِصل';
    const peerAvatar = conv?.peerAvatar ?? conv?.avatar ?? conv?.avatar_url;
    const lastMessage =
      typeof conv?.lastMessage === 'string'
        ? conv.lastMessage
        : typeof conv?.last_message === 'string'
          ? conv.last_message
          : undefined;

    return {
      id: String(conv?.id ?? peerId ?? `conv-${idx}`),
      peerId: peerId ? String(peerId) : undefined,
      peerName: String(peerName),
      peerAvatar: typeof peerAvatar === 'string' ? peerAvatar : undefined,
      lastMessage,
      isLastMessageFromMe: Boolean(conv?.isLastMessageFromMe ?? conv?.is_from_me),
      isReadByPeer: Boolean(conv?.isReadByPeer ?? conv?.is_read),
      isDelivered: conv?.isDelivered !== false,
      lastSeen: conv?.lastSeen ?? conv?.last_seen ?? null,
    };
  });

  const handleSelectPresenceChat = (chat: ChatThreadItem) => {
    const targetId = chat.peerId || chat.id;
    if (!targetId) return;
    try {
      openConversation(targetId, {
        userName: chat.peerName,
        avatar: chat.peerAvatar,
      });
    } catch {
      openConversation(targetId);
    }
    setMobileView('chat');
  };

  const currentUserId: string | null =
    store?.currentUser?.id ?? store?.user?.id ?? null;
  const currentUserName: string =
    store?.currentUser?.name ??
    store?.currentUser?.full_name ??
    store?.user?.name ??
    'أنت';
  const currentUserAvatar: string | undefined =
    store?.currentUser?.avatar ??
    store?.currentUser?.avatar_url ??
    store?.user?.avatar;

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-6xl overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
      <div
        className={`w-full md:w-auto md:flex md:flex-col overflow-y-auto ${
          mobileView === 'list' ? 'flex flex-col' : 'hidden'
        }`}
      >
        <WaslChatsPresenceBar
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          currentUserAvatar={currentUserAvatar}
          chats={mappedChatsForBar}
          onSelectChat={handleSelectPresenceChat}
        />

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
