import React, { useState } from 'react';
import { X, Sparkles, Check, Palette, User, Heart, Star, Smile } from 'lucide-react';

interface AvatarCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  stylistName: string;
  onSaveAvatar: (stylistName: string, avatarConfig: { bgColor: string; icon: string; hair: string; style: string }) => Promise<boolean>;
}

export const AvatarCustomizerModal: React.FC<AvatarCustomizerModalProps> = ({
  isOpen,
  onClose,
  stylistName,
  onSaveAvatar,
}) => {
  const [saving, setSaving] = useState(false);
  const [selectedBg, setSelectedBg] = useState('#E87716');
  const [selectedIcon, setSelectedIcon] = useState('sparkles');
  const [selectedHair, setSelectedHair] = useState('castanho');
  const [avatarStyle, setAvatarStyle] = useState<'minimal' | 'playful' | 'chic'>('playful');

  const bgColors = [
    '#E87716', // Alphabeto Orange Oficial
    '#F43F5E', // Rose
    '#EC4899', // Pink
    '#8B5CF6', // Purple
    '#3B82F6', // Blue
    '#10B981', // Emerald
    '#EAB308', // Amber
    '#0EA5E9', // Sky
  ];

  const icons = [
    { id: 'sparkles', label: 'Brilho', icon: Sparkles },
    { id: 'heart', label: 'Coração', icon: Heart },
    { id: 'star', label: 'Estrela', icon: Star },
    { id: 'smile', label: 'Sorriso', icon: Smile },
    { id: 'palette', label: 'Design', icon: Palette },
  ];

  const initials = stylistName
    ? stylistName
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'AL';

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    const saved = await onSaveAvatar(stylistName, {
      bgColor: selectedBg,
      icon: selectedIcon,
      hair: selectedHair,
      style: avatarStyle,
    });
    setSaving(false);
    if (saved) onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md">
      <div
        className="relative w-full max-w-md liquid-glass-modal border border-white/80 dark:border-slate-700/60 rounded-3xl shadow-xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200/60 dark:border-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200/50 flex items-center justify-center text-orange-600 dark:text-orange-400">
              <Sparkles className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                Personalizar Avatar
              </h2>
              <p className="text-[11px] text-slate-400 font-medium">{stylistName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white bg-slate-100/70 hover:bg-slate-200/80 dark:bg-slate-800/70 rounded-full transition-colors cursor-pointer apple-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 text-xs">
          {/* Avatar Live Preview */}
          <div className="flex flex-col items-center justify-center p-5 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800/60 shadow-2xs">
            <div
              className="relative w-20 h-20 rounded-full flex items-center justify-center text-white font-extrabold text-2xl shadow-md border-4 border-white/90 dark:border-slate-800 transition-all duration-300"
              style={{ backgroundColor: selectedBg }}
            >
              <span>{initials}</span>

              {/* Icon badge */}
              <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-700 flex items-center justify-center text-orange-600 dark:text-orange-400 shadow-xs">
                {selectedIcon === 'sparkles' && <Sparkles className="w-3.5 h-3.5" />}
                {selectedIcon === 'heart' && <Heart className="w-3.5 h-3.5 text-rose-500" />}
                {selectedIcon === 'star' && <Star className="w-3.5 h-3.5 text-amber-500" />}
                {selectedIcon === 'smile' && <Smile className="w-3.5 h-3.5 text-emerald-500" />}
                {selectedIcon === 'palette' && <Palette className="w-3.5 h-3.5 text-purple-500" />}
              </div>
            </div>

            <div className="mt-3 text-center">
              <span className="font-bold text-slate-900 dark:text-white text-sm block">
                {stylistName}
              </span>
              <span className="text-slate-400 text-[11px] font-medium">
                Estilista Alphabeto • Moda Infantil
              </span>
            </div>
          </div>

          {/* Color Chooser */}
          <div className="space-y-2">
            <label className="block text-slate-700 dark:text-slate-300 font-medium">
              Cor de Fundo da Estilista:
            </label>
            <div className="flex items-center gap-2.5 flex-wrap">
              {bgColors.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedBg(color)}
                  className={`w-8 h-8 rounded-full transition-all flex items-center justify-center border-2 cursor-pointer apple-press ${
                    selectedBg === color
                      ? 'scale-110 border-white ring-2 ring-orange-500 shadow-xs'
                      : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: color }}
                >
                  {selectedBg === color && <Check className="w-4 h-4 text-white" />}
                </button>
              ))}
            </div>
          </div>

          {/* Icon Badge Chooser */}
          <div className="space-y-2">
            <label className="block text-slate-700 dark:text-slate-300 font-medium">
              Símbolo de Identificação:
            </label>
            <div className="grid grid-cols-5 gap-2">
              {icons.map((item) => {
                const IconComponent = item.icon;
                const isSelected = selectedIcon === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedIcon(item.id)}
                    className={`p-2.5 rounded-2xl border flex flex-col items-center gap-1 transition-all cursor-pointer apple-press ${
                      isSelected
                        ? 'bg-orange-50/90 dark:bg-orange-950/40 border-orange-500/50 text-orange-600 dark:text-orange-400 font-semibold shadow-2xs'
                        : 'bg-white/60 dark:bg-slate-900/60 border-slate-200/60 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <IconComponent className="w-4 h-4" />
                    <span className="text-[10px] font-medium">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Style Mood */}
          <div className="space-y-2">
            <label className="block text-slate-700 dark:text-slate-300 font-medium">
              Tom Visual:
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['playful', 'chic', 'minimal'] as const).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setAvatarStyle(style)}
                  className={`py-2 px-3 rounded-xl border text-center uppercase tracking-wider text-[10px] font-semibold transition-all cursor-pointer apple-press ${
                    avatarStyle === style
                      ? 'bg-orange-50/90 dark:bg-orange-950/40 border-orange-500/50 text-orange-600 dark:text-orange-400 shadow-2xs'
                      : 'bg-white/60 dark:bg-slate-900/60 border-slate-200/60 dark:border-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-end gap-2.5 text-xs">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium transition-colors cursor-pointer apple-press"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave} disabled={saving}
            className="px-5 py-2 rounded-full soft-ui-btn-primary text-slate-800 dark:text-[#F5F7FA] font-bold shadow-2xs cursor-pointer apple-press flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5 text-orange-500" />
            <span>Salvar Avatar</span>
          </button>
        </div>
      </div>
    </div>
  );
};
