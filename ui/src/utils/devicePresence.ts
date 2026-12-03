export type DeviceKind = 'phone' | 'tablet' | 'computer' | 'unknown';
export interface DeviceInfo { kind: DeviceKind; browser: string; os: string; model: string; mode: 'browser' | 'installed' }
export interface DeviceCredentials { id: string; token: string }
interface ClientHints { model?: string; mobile?: boolean; platform?: string; getHighEntropyValues?: (hints: string[]) => Promise<ClientHints> }
interface DeviceNavigator { userAgent?: string; maxTouchPoints?: number; onLine?: boolean; standalone?: boolean; userAgentData?: ClientHints; locks?: Pick<LockManager, 'request'> }
const STORAGE_KEY = 'alphabeto_device_identity_v1';
let memoryIdentity: DeviceCredentials | undefined;
export function parseDeviceInfo(userAgent = '', hints: ClientHints = {}, touchPoints = 0, installed = false): DeviceInfo {
  const ipad = /iPad/i.test(userAgent) || (/Macintosh/i.test(userAgent) && touchPoints > 1);
  const os = /Android/i.test(userAgent) ? 'Android' : ipad || /iPhone|iPod/i.test(userAgent) ? 'iOS'
    : /Windows/i.test(userAgent) ? 'Windows' : /Macintosh|Mac OS X/i.test(userAgent) ? 'macOS'
    : /Linux/i.test(userAgent) ? 'Linux' : ['Android','Windows','macOS','iOS','Linux'].includes(hints.platform || '') ? hints.platform! : 'Não informado';
  const families: [string, RegExp][] = [['Edge', /Edg(?:A|iOS)?\/([\d]+)/i], ['Opera', /(?:OPR|Opera)\/([\d]+)/i],
    ['Samsung Internet', /SamsungBrowser\/([\d]+)/i], ['Firefox', /(?:Firefox|FxiOS)\/([\d]+)/i],
    ['Chrome', /(?:Chrome|CriOS)\/([\d]+)/i], ['Safari', /Version\/([\d]+).*Safari/i]];
  const match = families.map(([name, pattern]) => ({ name, version: userAgent.match(pattern)?.[1] })).find(item => item.version);
  const kind: DeviceKind = ipad ? 'tablet' : /iPhone|iPod/i.test(userAgent) ? 'phone'
    : os === 'Android' ? /Mobile/i.test(userAgent) || hints.mobile ? 'phone' : 'tablet'
    : hints.mobile ? 'phone' : os !== 'Não informado' ? 'computer' : 'unknown';
  return { kind, os, browser: match ? `${match.name} ${match.version}` : 'Não informado',
    model: typeof hints.model === 'string' ? hints.model.trim().slice(0, 80) : '', mode: installed ? 'installed' : 'browser' };
}
function createIdentity(cryptography: Pick<Crypto, 'getRandomValues'>): DeviceCredentials {
  const bytes = cryptography.getRandomValues(new Uint8Array(48));
  bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return { id: `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20,32)}`, token: hex.slice(32) };
}
function validIdentity(value: unknown): DeviceCredentials | undefined {
  if (!value || typeof value !== 'object') return;
  const stored = value as DeviceCredentials;
  if (typeof stored.id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(stored.id)
    && typeof stored.token === 'string' && /^[a-f0-9]{64}$/i.test(stored.token)) return { id: stored.id, token: stored.token };
}
function storedIdentity(storage: Pick<Storage, 'getItem'> | undefined): DeviceCredentials | undefined {
  try { return validIdentity(JSON.parse(storage?.getItem(STORAGE_KEY) || 'null')); } catch { return; }
}
export function getDeviceCredentials(storage: Pick<Storage, 'getItem' | 'setItem'> | undefined, cryptography: Pick<Crypto, 'getRandomValues'>): DeviceCredentials {
  const stored = storedIdentity(storage);
  if (stored) return memoryIdentity = stored;
  const identity = memoryIdentity ??= createIdentity(cryptography);
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(identity)); } catch { /* In-memory fallback. */ }
  return identity;
}
// Serialize a browser's first identity across tabs. IndexedDB supplies the
// transaction fallback on browsers without Web Locks.
async function initializeCredentials(env: PresenceEnvironment): Promise<DeviceCredentials> {
  const create = () => getDeviceCredentials(env.storage, env.window.crypto);
  if (env.navigator.locks) {
    try { return await env.navigator.locks.request(STORAGE_KEY, create); } catch { /* Try transactional storage. */ }
  }
  if (env.indexedDB) {
    try {
      return await new Promise<DeviceCredentials>((resolve, reject) => {
        const opening = env.indexedDB!.open('alphabeto-device-identity', 1);
        opening.onupgradeneeded = () => opening.result.createObjectStore('identity');
        opening.onerror = () => reject(opening.error);
        opening.onblocked = () => reject(new Error('Device storage blocked'));
        opening.onsuccess = () => {
          const db = opening.result;
          const transaction = db.transaction('identity', 'readwrite');
          const store = transaction.objectStore('identity');
          const read = store.get(STORAGE_KEY);
          let identity: DeviceCredentials;
          read.onsuccess = () => {
            // Prefer a valid local identity, then the transactional copy.
            identity = storedIdentity(env.storage) ?? validIdentity(read.result) ?? createIdentity(env.window.crypto);
            store.put(identity, STORAGE_KEY);
          };
          transaction.oncomplete = () => {
            db.close();
            try { env.storage?.setItem(STORAGE_KEY, JSON.stringify(identity)); } catch { /* Transactional copy is durable. */ }
            resolve(identity);
          };
          transaction.onabort = transaction.onerror = () => { db.close(); reject(transaction.error); };
        };
      });
    } catch { /* Restricted storage uses the documented local/in-memory fallback. */ }
  }
  return create();
}
interface PresenceEnvironment {
  window: Pick<Window, 'setInterval' | 'clearInterval' | 'setTimeout' | 'clearTimeout' | 'matchMedia' | 'crypto' | 'addEventListener' | 'removeEventListener'>;
  document: Pick<Document, 'hidden' | 'addEventListener' | 'removeEventListener'>;
  navigator: DeviceNavigator; indexedDB?: IDBFactory; storage?: Pick<Storage, 'getItem' | 'setItem'>; fetch: typeof fetch;
}
export function startDevicePresence(environment?: PresenceEnvironment, onIdentity?: (id: string) => void): () => void {
  if (!environment) {
    if (typeof window === 'undefined') return () => {};
    let storage; try { storage = window.localStorage; } catch { /* Keep an in-memory identity. */ }
    let indexedDB; try { indexedDB = window.indexedDB; } catch { /* Restricted storage. */ }
    environment = { window, document, navigator: navigator as DeviceNavigator, storage, indexedDB, fetch: window.fetch.bind(window) };
  }
  const env = environment;
  let credentials: DeviceCredentials | undefined;
  let stopped = false, inFlight = false, info: DeviceInfo | undefined;
  let interval: number | undefined, hintTimeout: number | undefined, requestTimeout: number | undefined;
  let controller: AbortController | undefined;
  const send = async () => {
    if (stopped || env.document.hidden || env.navigator.onLine === false || !info || !credentials || inFlight) return;
    inFlight = true; controller = new AbortController(); requestTimeout = env.window.setTimeout(() => controller?.abort(), 8000);
    try { await env.fetch('/api/access-devices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...credentials, ...info }), cache: 'no-store', credentials: 'same-origin', signal: controller.signal }); }
    catch { /* Presence never interrupts navigation or offline use. */ }
    finally { inFlight = false; env.window.clearTimeout(requestTimeout); controller = undefined; }
  };
  const visibility = () => {
    if (stopped) return;
    if (env.document.hidden) { env.window.clearInterval(interval); interval = undefined; return; }
    if (!info || !credentials) return;
    void send(); interval ??= env.window.setInterval(() => void send(), 30_000);
  };
  env.document.addEventListener('visibilitychange', visibility); env.window.addEventListener('online', visibility);
  void initializeCredentials(env).then(identity => { if (stopped) return; credentials = identity; onIdentity?.(identity.id); visibility(); }).catch(() => {});
  const hints = env.navigator.userAgentData;
  const timeout = new Promise<ClientHints>(resolve => { hintTimeout = env.window.setTimeout(() => resolve({}), 1000); });
  const requested = Promise.resolve().then(() => hints?.getHighEntropyValues?.(['model']) || {}).catch(() => ({}));
  Promise.race([requested, timeout]).then(extra => {
    env.window.clearTimeout(hintTimeout); if (stopped) return;
    const installed = Boolean(env.navigator.standalone || env.window.matchMedia('(display-mode: standalone)').matches);
    info = parseDeviceInfo(env.navigator.userAgent, { ...hints, ...extra }, env.navigator.maxTouchPoints, installed); visibility();
  });
  return () => { stopped = true; env.window.clearInterval(interval); env.window.clearTimeout(hintTimeout); env.window.clearTimeout(requestTimeout); controller?.abort(); env.document.removeEventListener('visibilitychange', visibility); env.window.removeEventListener('online', visibility); };
}
