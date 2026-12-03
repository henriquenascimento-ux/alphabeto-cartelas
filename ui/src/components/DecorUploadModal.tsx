import React, { useState, useEffect } from 'react';
import { X, Upload, CheckCircle2, Image as ImageIcon, AlertCircle, RefreshCw } from 'lucide-react';
import { OFFICIAL_CATALOG } from '../data/decorCatalog';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const DecorUploadModal: React.FC<Props> = ({ isOpen, onClose, onSuccess }) => {
  const [existingFiles, setExistingFiles] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<Record<string, 'pending' | 'success' | 'error'>>({});
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/decor/status');
      if (res.ok) {
        const data = await res.json();
        if (data.ok && Array.isArray(data.files)) {
          setExistingFiles(data.files);
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
      setMessage(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setMessage(null);
    const newStatus: Record<string, 'pending' | 'success' | 'error'> = {};

    let successCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const filename = file.name;
      newStatus[filename] = 'pending';
      setUploadStatus({ ...newStatus });

      try {
        const fileData = await readFileAsBase64(file);
        const res = await fetch('/api/decor/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            fileData,
          }),
        });

        if (res.ok) {
          newStatus[filename] = 'success';
          successCount++;
        } else {
          newStatus[filename] = 'error';
        }
      } catch {
        newStatus[filename] = 'error';
      }
      setUploadStatus({ ...newStatus });
    }

    setIsUploading(false);
    await fetchStatus();

    if (successCount > 0) {
      setMessage({
        text: `${successCount} arquivo(s) PNG carregado(s) com sucesso com suas artes originais preservadas!`,
        type: 'success',
      });
      if (onSuccess) onSuccess();
    } else {
      setMessage({
        text: 'Não foi possível salvar os arquivos selecionados.',
        type: 'error',
      });
    }
  };

  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  return (
    <div
      id="decor-upload-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={e => {
        if (e.target === e.currentTarget && !isUploading) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 p-6 text-zinc-900 dark:text-zinc-100 max-h-[90vh] flex flex-col"
        role="dialog"
      >
        <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-black/40 text-zinc-900 dark:text-zinc-200">
              <ImageIcon className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold">Elementos Decorativos Originais</h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Arquivos PNG do background (Sem filtros, traços ou proporções alteradas)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isUploading}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {message && (
          <div
            className={`p-3 rounded-xl mb-4 text-xs font-medium flex items-center gap-2 ${
              message.type === 'success'
                ? 'bg-zinc-50 text-zinc-900 dark:bg-black/40 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-400'
                : 'bg-zinc-50 text-zinc-900 dark:bg-black/40 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-400'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* Drop / Select Zone */}
        <div className="mb-6">
          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-zinc-300 dark:border-zinc-400 hover:border-zinc-700 rounded-2xl cursor-pointer bg-zinc-50/50 dark:bg-black/20 hover:bg-zinc-50 dark:hover:bg-black/40 transition-all p-4 text-center">
            <Upload className="w-8 h-8 text-zinc-900 mb-2" />
            <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              Clique para selecionar ou arraste os arquivos PNG originais
            </span>
            <span className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              (ARCO IRIS, CANTO, CANTO 2, CASA, CEREJA, CORAÇÃO, CURVAS, ESTRELA VERMELHA, FLOR, FLOR 2, MATINHO, NUVEM, RAIO, VESTO, ZIG, ZIG 2)
            </span>
            <input
              type="file"
              multiple
              accept="image/png"
              className="hidden"
              disabled={isUploading}
              onChange={e => handleFilesSelected(e.target.files)}
            />
          </label>
        </div>

        {/* Status of elements */}
        <div className="flex-1 overflow-y-auto pr-1">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">
              Status dos PNGs ({existingFiles.length} de {OFFICIAL_CATALOG.length} ativos)
            </span>
            <button
              onClick={fetchStatus}
              className="text-xs text-zinc-900 hover:text-zinc-900 flex items-center gap-1 font-medium"
            >
              <RefreshCw className="w-3 h-3" /> Atualizar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {OFFICIAL_CATALOG.map(elem => {
              const isPresent = existingFiles.includes(elem.filename);
              const status = uploadStatus[elem.filename];

              return (
                <div
                  key={elem.name}
                  className={`flex items-center justify-between p-2.5 rounded-xl border ${
                    isPresent
                      ? 'bg-zinc-50/60 dark:bg-black/20 border-zinc-300/80 dark:border-zinc-400/60 text-zinc-900 dark:text-zinc-200'
                      : 'bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-700/60 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    {isPresent ? (
                      <CheckCircle2 className="w-4 h-4 text-zinc-900 shrink-0" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border-2 border-zinc-300 dark:border-zinc-600 shrink-0" />
                    )}
                    <span className="font-semibold truncate">{elem.name}</span>
                    <span className="text-[10px] text-zinc-400 truncate">({elem.filename})</span>
                  </div>
                  {status === 'pending' && <span className="text-zinc-900 animate-pulse">Enviando...</span>}
                  {status === 'error' && <span className="text-zinc-900">Falhou</span>}
                  {isPresent && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-black/60 text-zinc-900 dark:text-zinc-200">
                      Ativo
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-zinc-100 dark:border-zinc-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-sm font-semibold text-zinc-700 dark:text-zinc-300 transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
