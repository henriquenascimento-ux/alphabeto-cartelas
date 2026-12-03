export const COMPANY_FICHA_FOLDER_PATH = 'Q:\\Mostruario\\Desenho\\ALPHABET\\Combinação Silk';

interface FolderPermissionOptions { mode: 'readwrite'; }

// These permission methods extend the real browser handle; they are not yet
// included in every version of TypeScript's DOM declarations.
export type FichaDirectoryHandle = FileSystemDirectoryHandle & {
  queryPermission(options: FolderPermissionOptions): Promise<PermissionState>;
  requestPermission(options: FolderPermissionOptions): Promise<PermissionState>;
};

interface FolderPickerWindow extends Window {
  showDirectoryPicker?: (options: { id: string; mode: 'readwrite' }) => Promise<FichaDirectoryHandle>;
}

export interface FichaFolderSupport { supported: boolean; reason: string | null; }

const DATABASE_NAME = 'alphabeto-ficha-folder-v1';
const STORE_NAME = 'settings';
const DIRECTORY_KEY = 'directory';
const STORAGE_ERROR = 'Não foi possível lembrar a pasta neste navegador.';

export function getFichaFolderSupport(): FichaFolderSupport {
  if (typeof window === 'undefined') {
    return { supported: false, reason: 'Abra o site no navegador para conectar a pasta.' };
  }
  if (!window.isSecureContext) {
    return { supported: false, reason: 'Abra a versão HTTPS do site para gravar na pasta.' };
  }
  if (window.top !== window) {
    return { supported: false, reason: 'Abra o site em uma nova guia para conectar a pasta.' };
  }
  if (typeof (window as FolderPickerWindow).showDirectoryPicker !== 'function') {
    return { supported: false, reason: 'Use o Chrome ou Edge para gravar diretamente na pasta.' };
  }
  return { supported: true, reason: null };
}

function isDirectoryHandle(value: unknown): value is FichaDirectoryHandle {
  if (!value || typeof value !== 'object') return false;
  const handle = value as Partial<FichaDirectoryHandle>;
  return handle.kind === 'directory' && typeof handle.name === 'string'
    && typeof handle.getFileHandle === 'function'
    && typeof handle.queryPermission === 'function'
    && typeof handle.requestPermission === 'function';
}

function openFolderDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error(STORAGE_ERROR)); return; }
    const request = indexedDB.open(DATABASE_NAME, 1);
    let abandoned = false;
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => {
      const database = request.result;
      if (abandoned) { database.close(); return; }
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => reject(request.error ?? new Error(STORAGE_ERROR));
    request.onblocked = () => {
      abandoned = true;
      reject(new Error('Feche outra guia antiga do site para lembrar a pasta.'));
    };
  });
}

async function folderSetting(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest): Promise<unknown> {
  const database = await openFolderDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const request = operation(transaction.objectStore(STORE_NAME));
      let result: unknown;
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error ?? new Error(STORAGE_ERROR));
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error ?? new Error(STORAGE_ERROR));
      transaction.onabort = () => reject(transaction.error ?? new Error(STORAGE_ERROR));
    });
  } finally {
    database.close();
  }
}

export async function readFichaFolderHandle(): Promise<FichaDirectoryHandle | null> {
  const handle = await folderSetting('readonly', store => store.get(DIRECTORY_KEY));
  if (handle == null) return null;
  if (!isDirectoryHandle(handle)) throw new Error('A pasta lembrada não está disponível. Selecione a pasta novamente.');
  return handle;
}

export async function persistFichaFolderHandle(handle: FichaDirectoryHandle): Promise<void> {
  if (!isDirectoryHandle(handle)) throw new Error('Selecione uma pasta válida.');
  // IndexedDB structured-clones the handle itself, retaining its browser methods.
  await folderSetting('readwrite', store => store.put(handle, DIRECTORY_KEY));
}

export async function forgetFichaFolderHandle(): Promise<void> {
  await folderSetting('readwrite', store => store.delete(DIRECTORY_KEY));
}

/** Call directly from a click; no fetch, database read or export should precede it. */
export async function selectFichaFolder(): Promise<FichaDirectoryHandle | null> {
  const support = getFichaFolderSupport();
  if (!support.supported) throw new Error(support.reason ?? 'A gravação na pasta não está disponível.');
  const pickerWindow = window as FolderPickerWindow;
  try {
    return await pickerWindow.showDirectoryPicker!({ id: 'alphabet-silk-folder', mode: 'readwrite' });
  } catch (error) {
    if (error && typeof error === 'object' && 'name' in error && error.name === 'AbortError') return null;
    throw error;
  }
}

/** Request permission during the save click, before awaiting remote work. */
export async function ensureFolderWriteAccess(handle: FichaDirectoryHandle): Promise<boolean> {
  const options: FolderPermissionOptions = { mode: 'readwrite' };
  const permission = await handle.queryPermission(options);
  if (permission === 'granted') return true;
  if (permission === 'denied') return false;
  return await handle.requestPermission(options) === 'granted';
}

function validateFilename(filename: string): void {
  const forbiddenCharacter = /[<>:"/\\|?*]/.test(filename)
    || Array.from(filename).some(character => character.charCodeAt(0) < 32);
  const reservedDevice = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(filename);
  if (!filename || filename.length > 255 || forbiddenCharacter || reservedDevice || /[. ]$/.test(filename)) {
    throw new Error('Nome de arquivo inválido para a pasta do Windows. Use somente o nome do arquivo, sem caminho.');
  }
}

/** Writes only to the chosen directory. Completion means close() succeeded. */
export async function writeFichaToFolder(handle: FichaDirectoryHandle, filename: string, blob: Blob): Promise<void> {
  validateFilename(filename);
  const file = await handle.getFileHandle(filename, { create: true });
  const stream = await file.createWritable({ keepExistingData: false });
  try {
    await stream.write(blob);
    await stream.close();
  } catch (error) {
    try { await stream.abort(); } catch { /* Preserve the original write/close failure. */ }
    throw error;
  }
}
