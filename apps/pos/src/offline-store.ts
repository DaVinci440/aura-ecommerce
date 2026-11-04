import type { CatalogProduct, SessionProfile } from '../../../packages/contracts/src/index';

export type OfflineSale = {
  clientSaleId: string;
  payload: Record<string, unknown>;
  status: 'queued' | 'syncing' | 'needs_review';
  error: string | null;
  createdAt: string;
};

export type CachedRegister = {
  id: string;
  registerName: string;
  openedBy: string;
  openedAt: string;
  openingCash: number;
  expectedCash: number;
  offline: boolean;
  clientSessionId?: string;
  closedOffline?: boolean;
  closingCash?: number;
};

type OfflineIdentity = Pick<SessionProfile, 'id' | 'name' | 'email' | 'role'> & { salt: string; verifier: string };

const isDesktop = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
let database: Promise<any> | null = null;

async function getDatabase() {
  if (!isDesktop()) return null;
  if (!database) database = (async () => {
    const { default: Database } = await import('@tauri-apps/plugin-sql');
    const db = await Database.load('sqlite:aura-pos.db');
    await db.execute("UPDATE offline_sales SET status='queued' WHERE status='syncing'");
    return db;
  })();
  return database;
}

const localKey = (key: string) => `aura_pos_offline_${key}`;
const readLocal = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(localKey(key)) || 'null') ?? fallback; }
  catch { return fallback; }
};
const writeLocal = (key: string, value: unknown) => localStorage.setItem(localKey(key), JSON.stringify(value));

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function hashPin(salt: string, pin: string) {
  const saltBytes = new Uint8Array(salt.match(/.{2}/g)?.map(byte => Number.parseInt(byte, 16)) || []);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return toHex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: saltBytes, iterations: 310_000, hash: 'SHA-256' }, key, 256)));
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i += 1) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}

export async function cacheProducts(products: CatalogProduct[]) {
  const db = await getDatabase();
  if (!db) { writeLocal('catalog', products); return; }
  for (const product of products) await db.execute('INSERT INTO catalog_cache (id, payload) VALUES ($1, $2) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload', [product.id, JSON.stringify(product)]);
}

export async function getCachedProducts(): Promise<CatalogProduct[]> {
  const db = await getDatabase();
  if (!db) return readLocal<CatalogProduct[]>('catalog', []);
  const rows = await db.select('SELECT payload FROM catalog_cache ORDER BY id') as { payload: string }[];
  return rows.map(row => JSON.parse(row.payload) as CatalogProduct);
}

export async function setOfflinePin(profile: SessionProfile, pin: string) {
  if (!/^\d{6}$/.test(pin)) throw new Error('Use a six-digit offline PIN.');
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const identity: OfflineIdentity = { ...profile, salt, verifier: await hashPin(salt, pin) };
  const db = await getDatabase();
  if (!db) { writeLocal(`staff_${profile.email.toLowerCase()}`, identity); return; }
  await db.execute('INSERT INTO offline_staff (id,email,name,role,salt,verifier,updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(email) DO UPDATE SET id=excluded.id,name=excluded.name,role=excluded.role,salt=excluded.salt,verifier=excluded.verifier,updated_at=excluded.updated_at', [profile.id, profile.email.toLowerCase(), profile.name, profile.role, salt, identity.verifier, new Date().toISOString()]);
}

export async function hasOfflinePin(email: string) {
  const normalized = email.trim().toLowerCase();
  const db = await getDatabase();
  if (!db) return Boolean(readLocal<OfflineIdentity | null>(`staff_${normalized}`, null)?.verifier);
  const rows = await db.select('SELECT id FROM offline_staff WHERE email=$1 LIMIT 1', [normalized]) as { id: string }[];
  return rows.length > 0;
}

export async function verifyOfflinePin(email: string, pin: string): Promise<SessionProfile | null> {
  const normalized = email.trim().toLowerCase();
  const db = await getDatabase();
  const now = Date.now();
  let attempts = db ? (await db.select('SELECT failed_attempts,locked_until FROM offline_pin_attempts WHERE email=$1 LIMIT 1', [normalized]) as { failed_attempts:number; locked_until:number|null }[])[0] : readLocal<{ failed_attempts:number; locked_until:number|null }|null>(`pin_attempts_${normalized}`, null);
  if (attempts?.locked_until && attempts.locked_until > now) return null;
  if (attempts?.locked_until && attempts.locked_until <= now) attempts = null;
  let identity: OfflineIdentity | null;
  if (!db) identity = readLocal<OfflineIdentity | null>(`staff_${normalized}`, null);
  else {
    const rows = await db.select('SELECT id,email,name,role,salt,verifier FROM offline_staff WHERE email=$1 LIMIT 1', [normalized]) as OfflineIdentity[];
    identity = rows[0] || null;
  }
  if (!identity || !constantTimeEqual(await hashPin(identity.salt, pin), identity.verifier)) {
    const failedAttempts=(attempts?.failed_attempts||0)+1;
    const lockedUntil=failedAttempts>=5?now+5*60*1000:null;
    if(db) await db.execute('INSERT INTO offline_pin_attempts(email,failed_attempts,locked_until) VALUES($1,$2,$3) ON CONFLICT(email) DO UPDATE SET failed_attempts=excluded.failed_attempts,locked_until=excluded.locked_until',[normalized,lockedUntil?0:failedAttempts,lockedUntil]);
    else writeLocal(`pin_attempts_${normalized}`,{failed_attempts:lockedUntil?0:failedAttempts,locked_until:lockedUntil});
    return null;
  }
  if(db) await db.execute('DELETE FROM offline_pin_attempts WHERE email=$1',[normalized]);
  else localStorage.removeItem(localKey(`pin_attempts_${normalized}`));
  return { id: identity.id, email: identity.email, name: identity.name, role: identity.role };
}

export async function getOfflinePinLockoutSeconds(email: string) {
  const normalized=email.trim().toLowerCase();
  const db=await getDatabase();
  const state=db?(await db.select('SELECT locked_until FROM offline_pin_attempts WHERE email=$1 LIMIT 1',[normalized]) as {locked_until:number|null}[])[0]:readLocal<{locked_until:number|null}|null>(`pin_attempts_${normalized}`,null);
  return state?.locked_until&&state.locked_until>Date.now()?Math.ceil((state.locked_until-Date.now())/1000):0;
}

export async function queueSale(sale: OfflineSale) {
  const db = await getDatabase();
  if (!db) {
    const queue = readLocal<OfflineSale[]>('sales', []);
    writeLocal('sales', [sale, ...queue.filter(item => item.clientSaleId !== sale.clientSaleId)]);
    return;
  }
  await db.execute('INSERT INTO offline_sales (client_sale_id,payload,status,error,created_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT(client_sale_id) DO UPDATE SET payload=excluded.payload,status=excluded.status,error=excluded.error', [sale.clientSaleId, JSON.stringify(sale.payload), sale.status, sale.error, sale.createdAt]);
}

export async function listQueuedSales(): Promise<OfflineSale[]> {
  const db = await getDatabase();
  if (!db) return readLocal<OfflineSale[]>('sales', []);
  const rows = await db.select("SELECT client_sale_id,payload,status,error,created_at FROM offline_sales WHERE status IN ('queued','needs_review') ORDER BY created_at") as { client_sale_id: string; payload: string; status: OfflineSale['status']; error: string | null; created_at: string }[];
  return rows.map(row => ({ clientSaleId: row.client_sale_id, payload: JSON.parse(row.payload), status: row.status, error: row.error, createdAt: row.created_at }));
}

export async function updateQueuedSale(id: string, status: OfflineSale['status'], error: string | null = null) {
  const db = await getDatabase();
  if (!db) {
    writeLocal('sales', readLocal<OfflineSale[]>('sales', []).map(sale => sale.clientSaleId === id ? { ...sale, status, error } : sale));
    return;
  }
  await db.execute('UPDATE offline_sales SET status=$1,error=$2 WHERE client_sale_id=$3', [status, error, id]);
}

export async function removeQueuedSale(id: string) {
  const db = await getDatabase();
  if (!db) { writeLocal('sales', readLocal<OfflineSale[]>('sales', []).filter(sale => sale.clientSaleId !== id)); return; }
  await db.execute('DELETE FROM offline_sales WHERE client_sale_id=$1', [id]);
}

export async function countQueuedSales() {
  return (await listQueuedSales()).length;
}

export async function setCachedRegister(session: CachedRegister | null) {
  const db = await getDatabase();
  if (!db) { writeLocal('register', session); return; }
  if (!session) { await db.execute("DELETE FROM device_state WHERE key='register'"); return; }
  await db.execute('INSERT INTO device_state (key,value) VALUES ($1,$2) ON CONFLICT(key) DO UPDATE SET value=excluded.value', ['register', JSON.stringify(session)]);
}

export async function getCachedRegister(): Promise<CachedRegister | null> {
  const db = await getDatabase();
  if (!db) return readLocal<CachedRegister | null>('register', null);
  const rows = await db.select("SELECT value FROM device_state WHERE key='register' LIMIT 1") as { value: string }[];
  if (!rows[0]) return null;
  const value = JSON.parse(rows[0].value) as Partial<CachedRegister>;
  return { ...value, registerName: value.registerName || 'Main register', offline: Boolean(value.offline) } as CachedRegister;
}

export function createClientSaleId() {
  return crypto.randomUUID();
}

export function isDesktopPos() {
  return isDesktop();
}
