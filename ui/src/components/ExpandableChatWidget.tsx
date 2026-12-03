import React, { useCallback, useState, useRef, useEffect } from 'react';
import {
  Send,
  Paperclip,
  Smile,
  X,
  Maximize2,
  Volume2,
  VolumeX,
  Download,
  FileText,
  User,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Bell,
  BellRing,
} from 'lucide-react';
import { ChatAttachment, ChatMessage, ChatUserProfile } from '../types';
import { playNotificationSound } from '../utils/audioUtils';

interface Props {
  isOpen: boolean;
  onToggle: () => void;
  onMinimize: () => void;
  onClose: () => void;
  onOpenFullScreen: () => void;
  messages: ChatMessage[];
  userProfile: ChatUserProfile;
  profileReady: boolean;
  onSendMessage: (text: string, attachments?: ChatAttachment[]) => Promise<void>;
  onUploadFile: (file: File) => Promise<ChatAttachment>;
  onUpdateProfile: (
    profile: Partial<ChatUserProfile>,
    avatarFile?: File | null
  ) => Promise<void>;
  onShowToast: (msg: string) => void;
  unreadCount: number;
}

const COMMON_EMOJIS = ['👍', '❤️', '🎨', '✨', '🔥', '🧵', '👕', '👌', '👏', '🚀', '✅', '👀', '📌', '💡'];

const SECTOR_CHOICES = [
  'Visitante',
  'Design & Estamparia',
  'Modelagem',
  'PCP / Produção',
  'Tinturaria / Cores',
  'Silk / Serigrafia',
  'Sublimação',
  'Gerência',
  'Geral',
];

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

export const ExpandableChatWidget: React.FC<Props> = ({
  isOpen,
  onToggle,
  onMinimize,
  onClose,
  onOpenFullScreen,
  messages,
  userProfile,
  profileReady,
  onSendMessage,
  onUploadFile,
  onUpdateProfile,
  onShowToast,
  unreadCount,
}) => {
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  // Profile edit draft
  const [profileName, setProfileName] = useState(userProfile.name);
  const [profileSector, setProfileSector] = useState(userProfile.sector);
  const [profileAvatarFile, setProfileAvatarFile] = useState<File | null>(null);
  const [profileAvatarPreview, setProfileAvatarPreview] = useState(userProfile.avatar || '');
  const [pendingUploads, setPendingUploads] = useState<ChatAttachment[]>([]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Auto scroll to bottom when opened or messages change
  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  const openProfileModal = () => {
    setProfileName(userProfile.name);
    setProfileSector(userProfile.sector || 'Geral');
    setProfileAvatarFile(null);
    setProfileAvatarPreview(userProfile.avatar || '');
    setShowProfileModal(true);
  };

  const uploadFileToServer = useCallback(async (file: File) => {
    setIsUploading(true);
    try {
      const attachment = await onUploadFile(file);
      setPendingUploads(prev => [...prev, attachment]);
      return true;
    } catch (error: unknown) {
      onShowToast(getErrorMessage(error, 'Erro ao carregar anexo.'));
      return false;
    } finally {
      setIsUploading(false);
    }
  }, [onShowToast, onUploadFile]);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom('auto');
      inputRef.current?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      scrollToBottom('smooth');
    }
  }, [messages, isOpen]);

  // Handle Ctrl+V paste of images directly into chat
  useEffect(() => {
    if (!isOpen) return;

    const handlePaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            void uploadFileToServer(file).then(uploaded => {
              if (uploaded) onShowToast('Imagem colada para o chat!');
            });
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen, onShowToast, uploadFileToServer]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void uploadFileToServer(file);
      e.target.value = '';
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() && pendingUploads.length === 0) return;

    setIsSending(true);
    try {
      await onSendMessage(inputText.trim(), pendingUploads);
      setInputText('');
      setPendingUploads([]);
      setShowEmojiPicker(false);
      if (soundEnabled) {
        playNotificationSound();
      }
    } catch (error: unknown) {
      onShowToast(getErrorMessage(error, 'Erro ao enviar mensagem.'));
    } finally {
      setIsSending(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      await onUpdateProfile(
        {
          name: profileName.trim(),
          sector: profileSector,
          isGuest: false,
        },
        profileAvatarFile
      );
      setProfileAvatarFile(null);
      setShowProfileModal(false);
      onShowToast('Perfil atualizado com sucesso!');
    } catch (error: unknown) {
      onShowToast(getErrorMessage(error, 'Não foi possível atualizar o perfil.'));
    } finally {
      setIsSavingProfile(false);
    }
  };

  useEffect(() => {
    setProfileName(userProfile.name);
    setProfileSector(userProfile.sector);
  }, [userProfile.name, userProfile.sector]);

  const handleUseAsVisitor = async () => {
    setIsSavingProfile(true);
    try {
      await onUpdateProfile({
        name: 'Visitante',
        sector: 'Visitante',
        avatar: '',
        isGuest: true,
      });
      setProfileName('Visitante');
      setProfileSector('Visitante');
      setProfileAvatarFile(null);
      setProfileAvatarPreview('');
      setShowProfileModal(false);
      onShowToast('Conectado como Visitante!');
    } catch (error: unknown) {
      onShowToast(getErrorMessage(error, 'Não foi possível entrar como visitante.'));
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Minimized docked tab on the right edge.
  if (!isOpen) {
    return (
      <div className="team-chat-dock fixed right-0 bottom-4 sm:bottom-8 z-40 flex items-center select-none">
        <button
          type="button"
          onClick={onToggle}
          id="lateral-chat-trigger-btn"
          aria-label={`Abrir Chat da Equipe${unreadCount > 0 ? ` (${unreadCount} mensagens não lidas)` : ''}`}
          className="flex flex-col items-center justify-center gap-2 py-3 px-2 rounded-l-2xl rounded-r-none bg-[#0E151A] hover:bg-[#18232c] text-white border-y border-l border-white/20 shadow-2xl transition-all hover:pl-3 active:scale-95 cursor-pointer group"
          title="Expandir Chat da Equipe na lateral"
        >
          <div className="team-chat-status relative flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-full bg-black animate-pulse" />
            {unreadCount > 0 && (
              <span className="absolute -top-2.5 -left-3 min-w-[18px] h-[18px] flex items-center justify-center text-[9px] font-black bg-black text-white rounded-full px-1 shadow-xs animate-bounce">
                {unreadCount}
              </span>
            )}
          </div>

          {unreadCount > 0 ? (
            <BellRing className="w-4 h-4 text-zinc-900 animate-bell-ring" />
          ) : (
            <MessageSquare className="w-4 h-4 text-zinc-900 group-hover:scale-110 transition-transform" />
          )}

          <span className="team-chat-label relative h-28 w-5 shrink-0">
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap font-sans text-xs font-semibold leading-5 tracking-normal text-zinc-100 normal-case">
              Chat da Equipe
            </span>
          </span>

          {unreadCount > 0 && (
            <span className="team-chat-unread text-[9.5px] font-black text-zinc-900 bg-black/30 px-1 py-0.5 rounded">
              +{unreadCount}
            </span>
          )}

          <div className="team-chat-chevron w-5 h-5 rounded-md bg-white/10 flex items-center justify-center group-hover:bg-white/20 transition mt-0.5">
            <ChevronLeft className="w-3.5 h-3.5 text-zinc-300" />
          </div>
        </button>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={onToggle}
            className="team-chat-notification absolute right-full mr-2.5 cursor-pointer flex items-center gap-2 bg-gradient-to-r from-black to-black text-white px-3 py-2 rounded-2xl shadow-2xl border border-zinc-700/40 hover:scale-105 active:scale-95 transition-transform whitespace-nowrap animate-in fade-in slide-in-from-right-2 duration-300"
            title="Nova mensagem no chat"
          >
            <Bell className="w-3.5 h-3.5 text-zinc-900 animate-bell-ring" />
            <span className="text-left">
              <span className="block text-[10.5px] font-extrabold leading-tight">Nova mensagem!</span>
              <span className="block text-[9px] text-zinc-900/90 leading-tight">Clique para ler</span>
            </span>
            <span className="w-0 h-0 border-y-[5px] border-y-transparent border-l-[6px] border-l-amber-600 ml-1" />
          </button>
        )}
      </div>
    );
  }

  // Expanded lateral chat drawer.
  return (
    <>
      <div
        className="fixed inset-0 bg-black/40 z-40 sm:hidden animate-in fade-in duration-200"
        onClick={onClose}
      />
      <div
        id="expandable-chat-container"
        className="fixed top-16 right-0 bottom-0 z-50 w-full sm:w-[420px] md:w-[460px] bg-white dark:bg-zinc-900 border-l border-zinc-200/90 dark:border-zinc-800 shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-right duration-250 ease-out"
      >
        {/* Chat Window Header */}
        <div className="p-3 sm:p-3.5 bg-zinc-50 dark:bg-zinc-800/90 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 select-none">
          {/* User Profile & Status */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              onClick={openProfileModal}
              className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center font-black text-xs shadow-xs cursor-pointer hover:opacity-90 shrink-0 transition overflow-hidden"
              title="Clique para editar seu perfil"
            >
              {userProfile.avatar ? (
                <img src={userProfile.avatar} alt="Sua foto de perfil" className="h-full w-full object-cover" />
              ) : (
                (userProfile.name.charAt(0) || '?').toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                  Chat Interno
                </h3>
                <span className="w-2 h-2 rounded-full bg-black shrink-0" title="Online" />
              </div>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                {userProfile.name} · <span className="opacity-80">{userProfile.sector}</span>
              </p>
            </div>
          </div>

          {/* Controls: sound, visitor mode, fullscreen, collapse, close */}
          <div className="flex items-center gap-1 shrink-0">
            {userProfile.name !== 'Visitante' ? (
              <button
                type="button"
                onClick={() => void handleUseAsVisitor()}
                disabled={isSavingProfile}
                className="px-2 py-1 rounded-lg bg-zinc-100 hover:bg-zinc-50 dark:bg-zinc-800 dark:hover:bg-black/40 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-200 text-[10px] font-bold border border-zinc-200 dark:border-zinc-700/70 transition cursor-pointer flex items-center gap-1 disabled:opacity-50"
                title="Usar como Visitante"
              >
                <User className="w-3 h-3 text-zinc-900" />
                <span className="hidden sm:inline">Modo</span> Visitante
              </button>
            ) : (
              <span className="px-2 py-0.5 rounded-full bg-black/10 border border-zinc-700/30 text-zinc-900 dark:text-zinc-200 text-[9.5px] font-bold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-black" />
                Visitante
              </span>
            )}

            {/* Sound Toggle */}
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                soundEnabled
                  ? 'text-zinc-900 hover:bg-zinc-50 dark:hover:bg-black/40'
                  : 'text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
              }`}
              title={soundEnabled ? 'Silenciar avisos sonoros' : 'Ativar som de mensagens'} aria-pressed={(soundEnabled)}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Profile Config */}
            <button
              type="button"
              onClick={openProfileModal}
              className="p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition cursor-pointer"
              title="Configurar Perfil"
            >
              <User className="w-4 h-4" />
            </button>

            {/* Maximize to full page */}
            <button
              type="button"
              onClick={onOpenFullScreen}
              className="p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition cursor-pointer"
              title="Abrir em Aba Inteira"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>

            {/* Collapse back to the lateral tab */}
            <button
              type="button"
              onClick={onMinimize}
              className="p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition cursor-pointer flex items-center"
              title="Recolher para a lateral"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            {/* Close */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-50 dark:hover:bg-black/40 rounded-lg transition cursor-pointer"
              title="Fechar Chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 p-3.5 overflow-y-auto space-y-3 bg-zinc-50/70 dark:bg-zinc-950/40 text-xs custom-scrollbar">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-400">
              <span className="text-3xl mb-2">💬</span>
              <p className="font-bold text-xs text-zinc-600 dark:text-zinc-300">
                Nenhuma mensagem ainda
              </p>
              <p className="text-[11px] mt-1 text-zinc-400 max-w-[240px]">
                Inicie a conversa com a equipe de Estamparia, PCP e Modelagem!
              </p>
            </div>
          ) : (
            messages.map(msg => {
              const isMe = Boolean(
                (msg.senderId && userProfile.id && msg.senderId === userProfile.id) ||
                  msg.sender === userProfile.name
              );
              const timeStr = msg.timestamp
                ? new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '';

              return (
                <div
                  key={msg.id}
                  className={`flex gap-2 max-w-[85%] ${isMe ? 'ml-auto flex-row-reverse' : ''}`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-[10px] font-black shadow-2xs overflow-hidden ${
                      isMe
                        ? 'bg-black text-white'
                        : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    {msg.avatar ? (
                      <img src={msg.avatar} alt="" className="h-full w-full object-cover" />
                    ) : (
                      msg.sender.charAt(0).toUpperCase()
                    )}
                  </div>

                  <div
                    className={`space-y-1 rounded-2xl p-2.5 text-xs shadow-2xs ${
                      isMe
                        ? 'bg-black text-white rounded-tr-xs'
                        : 'bg-white dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700/70 text-zinc-900 dark:text-zinc-100 rounded-tl-xs'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2 text-[9px] opacity-80 mb-0.5">
                      <span className="font-bold truncate max-w-[120px]">{msg.sender}</span>
                      <span className="shrink-0">{msg.sector} · {timeStr}</span>
                    </div>

                    {msg.text && (
                      <p className="leading-relaxed whitespace-pre-wrap break-words">{msg.text}</p>
                    )}

                    {/* Attachments */}
                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="pt-1.5 space-y-1">
                        {msg.attachments.map(att => {
                          const isImg = att.type?.startsWith('image/');
                          return (
                            <div
                              key={att.id}
                              className={`rounded-xl overflow-hidden p-1.5 ${
                                isMe ? 'bg-black/10' : 'bg-zinc-100 dark:bg-zinc-900'
                              }`}
                            >
                              {isImg ? (
                                <div className="space-y-1">
                                  <img
                                    src={att.url}
                                    alt={att.name}
                                    className="max-h-48 rounded-lg object-contain w-full"
                                  />
                                  <a
                                    href={att.url}
                                    download={att.name}
                                    className="text-[9px] underline flex items-center gap-1 opacity-90"
                                  >
                                    <Download className="w-2.5 h-2.5" />
                                    <span className="truncate">{att.name}</span>
                                  </a>
                                </div>
                              ) : (
                                <a
                                  href={att.url}
                                  download={att.name}
                                  className="flex items-center gap-1.5 text-[10px] font-medium"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  <span className="truncate">{att.name}</span>
                                  <Download className="w-3 h-3 shrink-0 ml-auto" />
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Pending attachments preview */}
        {pendingUploads.length > 0 && (
          <div className="p-2 bg-zinc-50 dark:bg-black/40 border-t border-zinc-300 dark:border-zinc-400/60 flex items-center gap-2 overflow-x-auto">
            <span className="text-[10px] font-bold text-zinc-900 dark:text-zinc-200 shrink-0">
              Anexo pronto:
            </span>
            {pendingUploads.map((att, idx) => (
              <div
                key={idx}
                className="px-2 py-0.5 bg-white dark:bg-zinc-900 rounded-lg text-[10px] flex items-center gap-1 border border-zinc-200 dark:border-zinc-700 shrink-0"
              >
                <Paperclip className="w-2.5 h-2.5 text-zinc-400" />
                <span className="truncate max-w-[130px]">{att.name}</span>
                <button
                  type="button"
                  onClick={() => setPendingUploads(p => p.filter((_, i) => i !== idx))}
                  className="text-zinc-900 font-bold ml-1 hover:underline cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="px-3 py-1 bg-zinc-50 dark:bg-zinc-800/80 border-t border-zinc-200/70 dark:border-zinc-800/80 flex items-center justify-between text-[10px] text-zinc-500 select-none">
          <div className="flex items-center gap-1.5 truncate">
            <span>Enviando como:</span>
            <span className="font-bold text-zinc-800 dark:text-zinc-200 truncate">
              {userProfile.name}
            </span>
            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-zinc-200/80 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300">
              {userProfile.sector}
            </span>
          </div>
          {userProfile.name !== 'Visitante' ? (
            <button
              type="button"
              onClick={() => void handleUseAsVisitor()}
              disabled={isSavingProfile}
              className="text-zinc-900 dark:text-zinc-200 hover:underline font-bold text-[10px] shrink-0 cursor-pointer ml-2 disabled:opacity-50"
            >
              Usar como Visitante
            </button>
          ) : (
            <button
              type="button"
              onClick={openProfileModal}
              className="text-zinc-900 dark:text-zinc-200 hover:underline font-bold text-[10px] shrink-0 cursor-pointer ml-2"
            >
              Definir Meu Nome
            </button>
          )}
        </div>

        {/* Input Composer */}
        <form
          onSubmit={handleSend}
          className="p-2.5 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-1.5 relative"
        >
          {/* File upload hidden input */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition cursor-pointer shrink-0 disabled:opacity-40"
            title="Anexar arquivo ou imagem"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg transition cursor-pointer shrink-0"
            title="Inserir emoji"
          >
            <Smile className="w-4 h-4" />
          </button>

          {/* Emoji Popover */}
          {showEmojiPicker && (
            <div className="absolute bottom-14 left-2 p-2 bg-white dark:bg-zinc-900 rounded-xl shadow-xl border border-zinc-200 dark:border-zinc-700 flex flex-wrap gap-1 max-w-[260px] z-30 animate-in fade-in zoom-in-95">
              {COMMON_EMOJIS.map(em => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    setInputText(t => t + em);
                    setShowEmojiPicker(false);
                    inputRef.current?.focus();
                  }}
                  className="p-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded text-base cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          <input
            ref={inputRef}
            type="text"
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            placeholder="Mensagem... (Ctrl+V para imagens)"
            className="flex-1 px-3 py-2 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-zinc-700 text-zinc-900 dark:text-zinc-100"
          />

          <button
            type="submit"
            disabled={isSending || (!inputText.trim() && pendingUploads.length === 0)}
            className="p-2 bg-black hover:bg-black active:bg-black text-white rounded-xl text-xs font-bold transition disabled:opacity-40 cursor-pointer shrink-0 shadow-2xs"
            title="Enviar mensagem"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>

      {/* Profile Modal */}
      {(showProfileModal || (profileReady && isOpen && !userProfile.name.trim())) && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-zinc-900 rounded-2xl p-5 border border-zinc-200 dark:border-zinc-800 shadow-2xl animate-in zoom-in-95 duration-150">
            <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mb-1">
              Perfil no Chat
            </h4>
            <p className="text-[11px] text-zinc-500 mb-3">
              Defina seu nome e setor visível para a equipe ou use como visitante
            </p>

            <div className="mb-3.5">
              <button
                type="button"
                onClick={() => void handleUseAsVisitor()}
                disabled={isSavingProfile}
                className="w-full p-2.5 rounded-xl border border-dashed border-zinc-700/60 bg-zinc-50/70 dark:bg-black/30 hover:bg-zinc-100 dark:hover:bg-black/50 text-left transition flex items-center justify-between gap-2.5 cursor-pointer group disabled:opacity-50"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-black text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <User className="w-3.5 h-3.5" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-zinc-900 dark:group-hover:text-zinc-200 transition-colors">
                        Usar como Visitante
                      </span>
                      <span className="text-[8.5px] font-bold px-1.5 py-0.5 rounded bg-black/20 text-zinc-900 dark:text-zinc-200">
                        1 clique
                      </span>
                    </span>
                    <span className="block text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                      Sem preencher nenhum dado
                    </span>
                  </span>
                </span>
                <span className="text-[11px] font-bold text-zinc-900 dark:text-zinc-200 shrink-0">
                  Entrar →
                </span>
              </button>
            </div>

            <div className="relative my-3 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-zinc-200 dark:border-zinc-700/60" />
              </div>
              <span className="relative px-2 text-[9.5px] uppercase font-bold tracking-wider text-zinc-400 bg-white dark:bg-zinc-900">
                Ou preencha seus dados
              </span>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 dark:border-zinc-700 dark:bg-zinc-800/70">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-black text-white flex items-center justify-center text-sm font-black">
                  {profileAvatarPreview ? (
                    <img src={profileAvatarPreview} alt="Prévia da foto" className="h-full w-full object-cover" />
                  ) : (
                    (profileName.charAt(0) || '?').toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-zinc-700 dark:text-zinc-200">Foto do perfil</p>
                  <p className="truncate text-[10px] text-zinc-400">
                    {profileAvatarFile?.name || 'JPG, PNG ou WEBP'}
                  </p>
                </div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={event => {
                    const file = event.target.files?.[0] || null;
                    setProfileAvatarFile(file);
                    if (file) setProfileAvatarPreview(URL.createObjectURL(file));
                  }}
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[10px] font-bold text-zinc-700 hover:border-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 cursor-pointer"
                >
                  Escolher
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Seu Nome
                </label>
                <input
                  type="text"
                  value={profileName}
                  onChange={e => setProfileName(e.target.value)}
                  placeholder="Ex: Henrique"
                  required
                  minLength={2}
                  className="w-full px-3 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Setor
                </label>
                <select
                  value={profileSector}
                  onChange={e => setProfileSector(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl"
                >
                  {SECTOR_CHOICES.map(sec => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="px-4 py-1.5 text-xs font-bold text-white bg-black hover:bg-black rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSavingProfile ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
