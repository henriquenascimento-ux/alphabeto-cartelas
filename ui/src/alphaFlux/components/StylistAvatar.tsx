import React, { useContext } from 'react';
import { Sparkles, Palette, Heart, Star, Smile } from 'lucide-react';
import { StaffContext } from '../StaffContext';
import { sameStaffName } from '../workflow';

interface StylistAvatarProps {
  name: string;
  avatarUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  showBadge?: boolean;
}

export const StylistAvatar: React.FC<StylistAvatarProps> = ({
  name,
  avatarUrl,
  size = 'md',
  onClick,
  showBadge = true,
}) => {
  const users = useContext(StaffContext);
  const avatar = users.find(user => sameStaffName(user.name, name))?.avatarConfig;
  const icons: Record<string, typeof Sparkles> = { heart: Heart, star: Star, smile: Smile, palette: Palette };
  const BadgeIcon = icons[avatar?.icon || ''] || Sparkles;
  // Derive deterministically cute pastel or brand colors based on the name
  const colors = [
    { bg: 'from-pink-500 to-rose-500', text: 'text-white', border: 'border-pink-300' },
    { bg: 'from-amber-400 to-orange-500', text: 'text-white', border: 'border-amber-300' },
    { bg: 'from-emerald-400 to-teal-500', text: 'text-white', border: 'border-emerald-300' },
    { bg: 'from-sky-400 to-indigo-500', text: 'text-white', border: 'border-sky-300' },
    { bg: 'from-purple-400 to-fuchsia-500', text: 'text-white', border: 'border-purple-300' },
  ];

  const charCode = name.charCodeAt(0) || 0;
  const colorScheme = colors[charCode % colors.length];

  const sizeClasses = {
    sm: 'w-6 h-6 text-[10px]',
    md: 'w-8 h-8 text-xs',
    lg: 'w-11 h-11 text-sm',
  }[size];

  const initials = name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div
      onClick={onClick}
      className={`group relative inline-flex items-center justify-center shrink-0 cursor-pointer transition-transform hover:scale-110 active:scale-95`}
      title={`Estilista: ${name} (Clique para personalizar)`}
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name}
          className={`${sizeClasses} rounded-full object-cover border border-slate-200 dark:border-slate-700 transition-colors shadow-xs`}
        />
      ) : (
        <div
          className={`${sizeClasses} rounded-full bg-gradient-to-br ${colorScheme.bg} ${colorScheme.text} font-bold flex items-center justify-center border border-white/80 dark:border-slate-800 shadow-xs transition-all`}
          style={avatar ? { background: avatar.bgColor, color: avatar.textColor } : undefined}
        >
          {initials}
        </div>
      )}

      {showBadge && (
        <span
          className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-orange-500 border border-white dark:border-slate-900 flex items-center justify-center shadow-2xs"
          title="Estilista Cadastrada"
        >
          <BadgeIcon className="w-2 h-2 text-white" />
        </span>
      )}
    </div>
  );
};
