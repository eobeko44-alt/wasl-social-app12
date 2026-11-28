import React, { useEffect, useState } from 'react';
import type { User } from '@/types';

function isSafeAvatarUrl(url?: string | null): boolean {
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

export function Avatar({
  src,
  name = 'مستخدم وِصل',
  size = 'md',
  online = false,
  className = '',
}: {
  src?: string | null;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  online?: boolean;
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const sizeClasses =
    size === 'sm'
      ? 'h-9 w-9 text-xs'
      : size === 'lg'
        ? 'h-14 w-14 text-base'
        : 'h-11 w-11 text-sm';

  const dotClasses =
    size === 'sm'
      ? 'h-2.5 w-2.5 bottom-0 left-0'
      : size === 'lg'
        ? 'h-3.5 w-3.5 bottom-0.5 left-0.5'
        : 'h-3 w-3 bottom-0 left-0';

  const initial = (name || 'و').trim().slice(0, 1) || 'و';
  const canShowImage = isSafeAvatarUrl(src) && !imgError;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {canShowImage ? (
        <img
          src={String(src).trim()}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setImgError(true)}
          className={`${sizeClasses} rounded-full object-cover border border-white/15 bg-slate-800`}
        />
      ) : (
        <div
          className={`${sizeClasses} flex items-center justify-center rounded-full bg-gradient-to-br from-cyan-600/30 to-purple-600/30 border border-white/15 font-black text-cyan-200 select-none`}
        >
          {initial}
        </div>
      )}

      {online && (
        <span
          title="نشط الآن"
          className={`absolute ${dotClasses} rounded-full bg-emerald-500 ring-2 ring-[#0A0F1C]`}
        />
      )}
    </div>
  );
}

export default function UserCard({
  user,
  onSelect,
  actionLabel,
  onAction,
}: {
  user: User;
  onSelect?: (user: User) => void;
  actionLabel?: string;
  onAction?: (user: User) => void;
}) {
  const displayName = user?.name || 'مستخدم وِصل';
  const displayHandle = user?.username || '@user';

  return (
    <div
      onClick={() => onSelect?.(user)}
      className={`flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-900/60 p-3 transition ${
        onSelect ? 'cursor-pointer hover:bg-slate-800/70' : ''
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <Avatar
          src={user?.avatar}
          name={displayName}
          online={Boolean(user?.isOnline)}
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-white">{displayName}</p>
          <p className="truncate text-xs text-slate-400" dir="ltr">
            {displayHandle}
          </p>
        </div>
      </div>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAction(user);
          }}
          className="shrink-0 rounded-full bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 transition"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
