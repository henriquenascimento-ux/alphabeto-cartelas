import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Paperclip,
  Smile,
  Image as ImageIcon,
  Download,
  FileText,
  Volume2,
  VolumeX,
  User,
} from 'lucide-react';
import { ChatAttachment, ChatMessage, ChatUserProfile } from '../types';
import { playNotificationSound } from '../utils/audioUtils';

interface Props {
  messages: ChatMessage[];
  userProfile: ChatUserProfile;
  profileReady: boolean;
  onSendMessage: (text: string, attachments?: any[]) => Promise<void>;
  onUploadFile: (file: File) => Promise<ChatAttachment>;
  onUpdateProfile: (profile: Partial<ChatUserProfile>, avatarFile?: File | null) => Promise<void>;
  onShowToast: (msg: string) => void;
}

const COMMON_EMOJIS = ['👍', '❤️', '🎨', '✨', '🔥', '🧵', '👕', '👌', '👏', '🚀', '✅', '👀'];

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

export const ChatView: React.FC<Props> = ({
  messages,
  userProfile,
  profileReady,
  onSendMessage,
  onUploadFile,
  onUpdateProfile,
  onShowToast,
}) => {
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Profile edit draft
  const [profileName, setProfileName] = useState(userProfile.name);
  const [profileSector, setProfileSector] = useState(userProfile.sector);
  const [profileAvatarFile, setProfileAvatarFile] = useState<File | null>(null);
  const [profileAvatarPreview, setProfileAvatarPreview] = useState(userProfile.avatar || '');
  const [pendingUploads, setPendingUploads] = useState<ChatAttachment[]>([]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Auto scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    setProfileName(userProfile.name);
    setProfileSector(userProfile.sector || 'Geral');
    if (!profileAvatarFile) setProfileAvatarPreview(userProfile.avatar || '');
    if (profileReady && !userProfile.name.trim()) setShowProfileModal(true);
  }, [profileReady, userProfile.name, userProfile.sector, userProfile.avatar, profileAvatarFile]);

  // Handle Ctrl+V paste of images in chat input
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            uploadFileToServer(file);
            onShowToast('Imagem colada para o chat!');
            break;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [onShowToast]);

  const uploadFileToServer = async (file: File) => {
    try {
      const attachment = await onUploadFile(file);
      setPendingUploads(prev => [...prev, attachment]);
    } catch (error: any) {
      onShowToast(error?.message || 'Erro ao carregar anexo.');
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadFileToServer(file);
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
    } catch (error: any) {
      onShowToast(error?.message || 'Erro ao enviar mensagem.');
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
      onShowToast('Perfil atualizado!');
    } catch (error: any) {
      onShowToast(error?.message || 'Não foi possível atualizar o perfil.');
    } finally {
      setIsSavingProfile(false);
    }
  };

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
    } catch (error: any) {
      onShowToast(error?.message || 'Não foi possível entrar como visitante.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <div className="w-full max-w-5xl xl:max-w-6xl mx-auto my-auto flex flex-col justify-center animate-in fade-in duration-200">
      <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-md flex flex-col h-[calc(100vh-7.5rem)] min-h-[520px] max-h-[820px] overflow-hidden">
        {/* Chat Top Header */}
        <div className="p-4 bg-zinc-50 dark:bg-zinc-800/80 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              onClick={() => setShowProfileModal(true)}
              className="w-10 h-10 rounded-2xl bg-black text-white flex items-center justify-center font-bold text-sm shadow-sm cursor-pointer hover:opacity-90 transition overflow-hidden"
              title="Configurar seu perfil"
            >
              {userProfile.avatar ? (
                <img src={userProfile.avatar} alt="Sua foto de perfil" className="w-full h-full object-cover" />
              ) : (
                (userProfile.name.charAt(0) || '?').toUpperCase()
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  Chat Interno da Equipe
                </h2>
                <span className="w-2 h-2 rounded-full bg-black animate-pulse" />
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Você: <strong className="text-zinc-800 dark:text-zinc-200">{userProfile.name || 'identifique-se'}</strong> ({userProfile.sector})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {userProfile.name !== 'Visitante' ? (
              <button
                type="button"
                onClick={() => void handleUseAsVisitor()}
                disabled={isSavingProfile}
                className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-50 dark:bg-zinc-800 dark:hover:bg-black/40 text-zinc-700 dark:text-zinc-200 hover:text-zinc-900 dark:hover:text-zinc-200 text-xs font-bold border border-zinc-200 dark:border-zinc-700 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                title="Usar o chat como visitante"
              >
                <User className="w-3.5 h-3.5 text-zinc-900" />
                <span>Usar como Visitante</span>
              </button>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-black/10 border border-zinc-700/30 text-zinc-900 dark:text-zinc-200 text-xs font-bold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-black" />
                Modo Visitante
              </span>
            )}

            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-2 rounded-xl text-xs font-semibold border transition ${
                soundEnabled
                  ? 'bg-zinc-50 dark:bg-black/50 text-zinc-900 dark:text-zinc-200 border-zinc-300 dark:border-zinc-400'
                  : 'text-zinc-400 border-zinc-200 dark:border-zinc-700'
              }`}
              title={soundEnabled ? 'Silenciar avisos sonoros' : 'Ativar avisos sonoros'} aria-pressed={(soundEnabled)}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition"
            >
              Meu Perfil
            </button>
          </div>
        </div>

        {/* Messages List Area */}
        <div className="flex-1 p-5 overflow-y-auto space-y-4 custom-scrollbar bg-zinc-100/40 dark:bg-zinc-950/40">
          {messages.map(msg => {
            const isMe = msg.senderId
              ? msg.senderId === userProfile.id
              : msg.sender === userProfile.name;
            const timeStr = msg.timestamp
              ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : '';

            return (
              <div
                key={msg.id}
                className={`flex gap-3 max-w-[80%] ${isMe ? 'ml-auto flex-row-reverse' : ''}`}
              >
                <div
                  className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center text-xs font-bold shadow-xs overflow-hidden ${
                    isMe
                      ? 'bg-black text-white'
                      : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-800 dark:text-zinc-200'
                  }`}
                >
                  {msg.avatar ? (
                    <img src={msg.avatar} alt={`Foto de ${msg.sender}`} className="w-full h-full object-cover" />
                  ) : (
                    msg.sender.charAt(0).toUpperCase()
                  )}
                </div>

                <div
                  className={`space-y-1 rounded-2xl p-3.5 text-xs shadow-xs ${
                    isMe
                      ? 'bg-black text-white rounded-tr-xs'
                      : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700/80 text-zinc-900 dark:text-zinc-100 rounded-tl-xs'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3 text-[10px] opacity-80 mb-0.5">
                    <span className="font-bold">{msg.sender}</span>
                    <span className="text-[9px]">{msg.sector} · {timeStr}</span>
                  </div>

                  {msg.text && <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>}

                  {/* Attachments */}
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="pt-2 space-y-1.5">
                      {msg.attachments.map(att => {
                        const isImg = att.type?.startsWith('image/');
                        return (
                          <div
                            key={att.id}
                            className={`rounded-xl overflow-hidden p-2 ${
                              isMe ? 'bg-black/10' : 'bg-zinc-100 dark:bg-zinc-900'
                            }`}
                          >
                            {isImg ? (
                              <div className="space-y-1">
                                <img
                                  src={att.url}
                                  alt={att.name}
                                  className="max-h-60 rounded-lg object-contain shadow-xs"
                                />
                                <a
                                  href={att.url}
                                  download={att.name}
                                  className="text-[10px] underline flex items-center gap-1 opacity-90"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>{att.name}</span>
                                </a>
                              </div>
                            ) : (
                              <a
                                href={att.url}
                                download={att.name}
                                className="flex items-center gap-2 text-[11px] font-medium"
                              >
                                <FileText className="w-4 h-4" />
                                <span className="truncate">{att.name}</span>
                                <Download className="w-3.5 h-3.5 shrink-0 ml-auto" />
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
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Pending attachments preview */}
        {pendingUploads.length > 0 && (
          <div className="p-2.5 bg-zinc-50 dark:bg-black/40 border-t border-zinc-300 dark:border-zinc-400/60 flex items-center gap-2 overflow-x-auto">
            <span className="text-xs font-bold text-zinc-900 dark:text-zinc-200">
              Anexo pronto:
            </span>
            {pendingUploads.map((att, idx) => (
              <div
                key={idx}
                className="px-2 py-1 bg-white dark:bg-zinc-900 rounded-lg text-xs flex items-center gap-1.5 border border-zinc-200 dark:border-zinc-700"
              >
                <Paperclip className="w-3 h-3 text-zinc-400" />
                <span className="truncate max-w-[150px]">{att.name}</span>
                <button
                  type="button"
                  onClick={() => setPendingUploads(p => p.filter((_, i) => i !== idx))}
                  className="text-zinc-900 font-bold ml-1 hover:underline"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="px-4 py-1.5 bg-zinc-50 dark:bg-zinc-800/80 border-t border-zinc-200/70 dark:border-zinc-800/80 flex items-center justify-between text-xs text-zinc-500 select-none">
          <div className="flex items-center gap-2 truncate">
            <span>Enviando como:</span>
            <span className="font-bold text-zinc-800 dark:text-zinc-200 truncate">
              {userProfile.name}
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-200/80 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300">
              {userProfile.sector}
            </span>
          </div>
          {userProfile.name !== 'Visitante' ? (
            <button
              type="button"
              onClick={() => void handleUseAsVisitor()}
              disabled={isSavingProfile}
              className="text-zinc-900 dark:text-zinc-200 hover:underline font-bold text-xs shrink-0 cursor-pointer ml-2 disabled:opacity-50"
            >
              Usar como Visitante
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="text-zinc-900 dark:text-zinc-200 hover:underline font-bold text-xs shrink-0 cursor-pointer ml-2"
            >
              Definir Meu Nome
            </button>
          )}
        </div>

        {/* Input Composer */}
        <form
          onSubmit={handleSend}
          className="p-3.5 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2 relative"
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
            className="p-2 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl transition"
            title="Anexar arquivo ou estampa"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            className="p-2 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl transition"
            title="Inserir emoji"
          >
            <Smile className="w-4 h-4" />
          </button>

          {/* Emoji floating popover */}
          {showEmojiPicker && (
            <div className="absolute bottom-16 left-4 p-2 bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-700 flex flex-wrap gap-1 max-w-xs z-20">
              {COMMON_EMOJIS.map(em => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    setInputText(t => t + em);
                    setShowEmojiPicker(false);
                  }}
                  className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-lg"
                >
                  {em}
                </button>
              ))}
            </div>
          )}

          <input
            type="text"
            id="chat-message-input"
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            placeholder="Digite uma mensagem... (cole imagens da estampa com Ctrl+V)"
            className="flex-1 px-4 py-2.5 text-xs bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-2xl focus:outline-hidden focus:ring-2 focus:ring-zinc-700 text-zinc-900 dark:text-zinc-100"
          />

          <button
            type="submit"
            id="send-chat-message-btn"
            disabled={isSending || (!inputText.trim() && pendingUploads.length === 0)}
            className="px-4 py-2.5 bg-black hover:bg-black active:bg-black text-white rounded-2xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Enviar</span>
          </button>
        </form>
      </div>

      {/* Profile Config Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl p-6 border border-zinc-200 dark:border-zinc-800 shadow-2xl">
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 mb-1">
              Configurar Perfil no Chat
            </h3>
            <p className="text-xs text-zinc-500 mb-4">
              Identifique-se para seus colegas de equipe ou entre direto como visitante
            </p>

            <div className="mb-4">
              <button
                type="button"
                onClick={() => void handleUseAsVisitor()}
                disabled={isSavingProfile}
                className="w-full p-3 rounded-2xl border border-dashed border-zinc-700/60 bg-zinc-50/70 dark:bg-black/30 hover:bg-zinc-100 dark:hover:bg-black/50 text-left transition flex items-center justify-between gap-3 cursor-pointer group disabled:opacity-50"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center shrink-0 shadow-xs">
                    <User className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100 group-hover:text-zinc-900 dark:group-hover:text-zinc-200 transition-colors">
                        Usar como Visitante
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/20 text-zinc-900 dark:text-zinc-200">
                        1 clique
                      </span>
                    </span>
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      Entrar no chat sem precisar preencher nenhum dado
                    </span>
                  </span>
                </span>
                <span className="text-xs font-bold text-zinc-900 dark:text-zinc-200 shrink-0">
                  Entrar →
                </span>
              </button>
            </div>

            <div className="relative my-4 text-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-zinc-200 dark:border-zinc-700/60" />
              </div>
              <span className="relative px-2.5 text-[10px] uppercase font-bold tracking-wider text-zinc-400 bg-white dark:bg-zinc-900">
                Ou personalize seu nome e setor
              </span>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-zinc-100 dark:bg-black/50 text-zinc-900 dark:text-zinc-200 flex items-center justify-center font-black text-xl border border-zinc-300 dark:border-zinc-400">
                  {profileAvatarPreview ? (
                    <img src={profileAvatarPreview} alt="Prévia da foto de perfil" className="w-full h-full object-cover" />
                  ) : (
                    (profileName.charAt(0) || '?').toUpperCase()
                  )}
                </div>
                <label className="flex-1 px-3 py-2.5 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-zinc-700 cursor-pointer text-xs font-semibold text-zinc-600 dark:text-zinc-300 flex items-center justify-center gap-2 transition">
                  <ImageIcon className="w-4 h-4 text-zinc-900" />
                  <span>Escolher foto do perfil</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={event => {
                      const file = event.target.files?.[0] || null;
                      setProfileAvatarFile(file);
                      if (file) setProfileAvatarPreview(URL.createObjectURL(file));
                    }}
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Seu Nome
                </label>
                <input
                  type="text"
                  value={profileName}
                  onChange={e => setProfileName(e.target.value)}
                  placeholder="Ex: Henrique"
                  required
                  className="w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Setor / Departamento
                </label>
                <select
                  value={profileSector}
                  onChange={e => setProfileSector(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl"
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
                  disabled={!userProfile.name || isSavingProfile}
                  className="px-4 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile || profileName.trim().length < 2}
                  className="px-5 py-2 text-xs font-semibold text-white bg-black hover:bg-black rounded-xl shadow-sm disabled:opacity-50"
                >
                  {isSavingProfile ? 'Salvando...' : 'Salvar Perfil'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
