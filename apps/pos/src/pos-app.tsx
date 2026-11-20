import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { LayoutDashboard, LogOut, ReceiptText, ShieldCheck, Store } from 'lucide-react';
import type { CatalogProduct, PosFeatureSettings, SessionProfile } from '../../../packages/contracts/src/index';
import type { Update } from '@tauri-apps/plugin-updater';
import './offline.css';
import { apiBaseUrl, apiFetch } from './api';
import { cacheProducts, createClientSaleId, getCachedProducts, getCachedRegister, getOfflinePinLockoutSeconds, hasOfflinePin, isDesktopPos, listQueuedSales, queueSale, removeQueuedSale, setCachedRegister, setOfflinePin, updateQueuedSale, verifyOfflinePin, type OfflineSale } from './offline-store';

const SystemAdminDashboard = React.lazy(() => import('./system-admin-dashboard').then(module => ({ default: module.SystemAdminDashboard })));

type SaleLine = { product: CatalogProduct; quantity: number; size: string; color: string };
type SaleReceipt = { id: string; total: number; subtotal: number; tax: number; vat: number; nhil: number; getfund: number; discount: number; customerName: string; customerEmail?: string; paymentMethod: string; change: number; items: SaleLine[] };
type HeldSale = { id: string; createdAt: string; items: SaleLine[]; customerName: string; customerEmail: string; paymentMethod: 'cash' | 'card' | 'mobile_money'; discountRate: number };
type SaleHistoryOrder = { id: string; customerName: string; total: number; status: string; paymentMethod: string; createdAt: string; items: SaleLine[] };
type RegisterSession = { id: string; registerName: string; openedBy: string; openedAt: string; openingCash: number; expectedCash: number; offline?: boolean; clientSessionId?: string; closedOffline?: boolean; closingCash?: number };
type ClosedRegisterSummary = { expectedCash: number; closingCash: number; cashVariance: number };
const defaultPosFeatureSettings: PosFeatureSettings = { barcodeEnabled: false, cashRegisterEnabled: true };
function readPosFeatureSettings(): PosFeatureSettings {
  try {
    const saved = JSON.parse(localStorage.getItem('aura_pos_feature_settings') || '{}');
    return {
      barcodeEnabled: typeof saved.barcodeEnabled === 'boolean' ? saved.barcodeEnabled : defaultPosFeatureSettings.barcodeEnabled,
      cashRegisterEnabled: typeof saved.cashRegisterEnabled === 'boolean' ? saved.cashRegisterEnabled : defaultPosFeatureSettings.cashRegisterEnabled,
    };
  }
  catch { return defaultPosFeatureSettings; }
}
const saleLineKey = (line: Pick<SaleLine, 'product' | 'size' | 'color'>) => `${line.product.id}:${line.size}:${line.color}`;
const money = (value: number) => `GH₵${Number(value || 0).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
let supabaseClient: any = null;

async function getSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  if (!supabaseUrl || !supabaseKey) return null;
  const { createClient } = await import('@supabase/supabase-js');
  supabaseClient = createClient(supabaseUrl, supabaseKey);
  return supabaseClient;
}

async function fetchPosFeatureSettings(token: string): Promise<PosFeatureSettings> {
  let response: Response;
  try {
    response = await apiFetch('/api/store/pos-settings', { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    const target = apiBaseUrl || 'the configured POS API';
    throw new Error(`Could not reach ${target}. In local desktop mode, start the Aura API with npm run dev:api. For a deployed desktop app, build it with the public API URL.`);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || typeof data?.settings?.barcodeEnabled !== 'boolean' || typeof data?.settings?.cashRegisterEnabled !== 'boolean') {
    throw new Error(data?.error || 'Could not load the store POS settings. Restart or update the Aura API, then try again.');
  }
  return data.settings;
}

export function PosApp() {
  const [profile, setProfile] = useState<SessionProfile | null>(null);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [cart, setCart] = useState<SaleLine[]>([]);
  const [variants, setVariants] = useState<Record<string, { size: string; color: string }>>({});
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [checkoutStep, setCheckoutStep] = useState<'sale' | 'payment'>('sale');
  const [message, setMessage] = useState('');
  const [receipt, setReceipt] = useState<SaleReceipt | null>(null);
  const [customerName, setCustomerName] = useState('Walk-in customer');
  const [customerEmail, setCustomerEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'mobile_money'>('cash');
  const [discountRate, setDiscountRate] = useState(0);
  const [amountReceived, setAmountReceived] = useState('');
  const [heldSales, setHeldSales] = useState<HeldSale[]>([]);
  const [saleHistory, setSaleHistory] = useState<SaleHistoryOrder[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [posView, setPosView] = useState<'sale' | 'history'>('sale');
  const [historyVersion, setHistoryVersion] = useState(0);
  const [registerSession, setRegisterSession] = useState<RegisterSession | null>(null);
  const [registerLoading, setRegisterLoading] = useState(true);
  const [registerDialog, setRegisterDialog] = useState(false);
  const [registerCashInput, setRegisterCashInput] = useState('0');
  const [registerMessage, setRegisterMessage] = useState('');
  const [closedRegisterSummary, setClosedRegisterSummary] = useState<ClosedRegisterSummary | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [query, setQuery] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [workspace, setWorkspace] = useState<'pos' | 'admin' | 'owner'>('pos');
  const [offlineMode, setOfflineMode] = useState(false);
  const [offlineLogin, setOfflineLogin] = useState(false);
  const [pin, setPin] = useState('');
  const [pinSetup, setPinSetup] = useState(false);
  const [queuedCount, setQueuedCount] = useState(0);
  const [queuedSales, setQueuedSales] = useState<OfflineSale[]>([]);
  const [syncVersion, setSyncVersion] = useState(0);
  const [isOnline, setIsOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine);
  const [pendingRegisterId, setPendingRegisterId] = useState<string | null>(null);
  const [posSettings, setPosSettings] = useState<PosFeatureSettings>(readPosFeatureSettings);
  const [pendingUpdate, setPendingUpdate] = useState<Update | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState('');

  const checkForDesktopUpdate = async (showNoUpdate = true) => {
    if (!isDesktopPos()) return;
    if (!import.meta.env.PROD) {
      if (showNoUpdate) setUpdateStatus('Update checks are available in the installed Aura POS app.');
      return;
    }
    setCheckingUpdate(true);
    try {
      const { check } = await import('@tauri-apps/plugin-updater');
      const update = await check();
      setPendingUpdate(update);
      setUpdateStatus(update ? 'Aura POS ' + update.version + ' is ready to install.' : showNoUpdate ? 'Aura POS is up to date.' : '');
    } catch (reason) {
      if (showNoUpdate) setUpdateStatus(reason instanceof Error ? 'Could not check for updates: ' + reason.message : 'Could not check for updates.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const installDesktopUpdate = async () => {
    if (!pendingUpdate) return;
    setInstallingUpdate(true);
    setUpdateStatus('Downloading Aura POS ' + pendingUpdate.version + '…');
    try {
      await pendingUpdate.downloadAndInstall(event => {
        if (event.event === 'Finished') setUpdateStatus('Installing update and restarting Aura POS…');
      });
      const { relaunch } = await import('@tauri-apps/plugin-process');
      await relaunch();
    } catch (reason) {
      setInstallingUpdate(false);
      setUpdateStatus(reason instanceof Error ? 'Update failed: ' + reason.message : 'The update could not be installed.');
    }
  };

  useEffect(() => {
    if (isDesktopPos() && import.meta.env.PROD) void checkForDesktopUpdate(false);
  }, []);

  const updateControls = isDesktopPos() ? (
    <div className="update-controls">
      <button type="button" className="workspace-switch" disabled={checkingUpdate || installingUpdate} onClick={() => void checkForDesktopUpdate(true)}>{checkingUpdate ? 'Checking…' : 'Check for updates'}</button>
      {pendingUpdate && <button type="button" className="workspace-switch update-install" disabled={installingUpdate} onClick={() => void installDesktopUpdate()}>{installingUpdate ? 'Installing…' : 'Install update ' + pendingUpdate.version}</button>}
      {updateStatus && <small role="status">{updateStatus}</small>}
    </div>
  ) : null;

  const updatePosSettings = (settings: PosFeatureSettings) => {
    setPosSettings(settings);
    try { localStorage.setItem('aura_pos_feature_settings', JSON.stringify(settings)); } catch { /* The online settings remain available for this session. */ }
  };

  const refreshQueueCount = async () => { const pending = await listQueuedSales(); setQueuedSales(pending); setQueuedCount(pending.length); };

  useEffect(() => {
    const updateConnectivity = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', updateConnectivity);
    window.addEventListener('offline', updateConnectivity);
    return () => { window.removeEventListener('online', updateConnectivity); window.removeEventListener('offline', updateConnectivity); };
  }, []);

  useEffect(() => {
    const token = sessionStorage.getItem('aura_staff_token');
    if (!token) return;
    apiFetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(async response => { const data = await response.json().catch(() => null); if (!response.ok) throw new Error(data?.error || 'Your staff session could not be verified by the Aura API.'); return data; })
      .then(async data => {
        if (data.requiresMfa) throw new Error('Complete multi-factor authentication in the existing staff portal, then sign in here again.');
        if (!['admin', 'owner', 'sales'].includes(data.user?.role)) throw new Error('Staff access required');
        updatePosSettings(await fetchPosFeatureSettings(token));
        setProfile(data.user);
      })
      .catch(reason => {
        setMessage(reason instanceof Error ? reason.message : 'Online sign-in could not be restored. Use your saved offline PIN if the POS is disconnected.');
      });
  }, []);

  useEffect(() => {
    if (!profile) return;
    if (offlineMode || !isOnline) { void getCachedProducts().then(setProducts); return; }
    apiFetch('/api/store/pos-products', { headers: { Authorization: `Bearer ${sessionStorage.getItem('aura_staff_token') || ''}` } }).then(response => response.json()).then(async data => { const catalog = data.products || []; setProducts(catalog); await cacheProducts(catalog); })
      .catch(async () => { const cached = await getCachedProducts(); setProducts(cached); if (!cached.length) setMessage('No saved catalog is available. Connect to the internet to load products first.'); });
  }, [profile, offlineMode, isOnline]);

  useEffect(() => {
    if (!profile || offlineMode || !isOnline) return;
    fetchPosFeatureSettings(sessionStorage.getItem('aura_staff_token') || '')
      .then(updatePosSettings)
      .catch(reason => setMessage(reason instanceof Error ? reason.message : 'POS settings are unavailable.'));
  }, [profile, offlineMode, isOnline]);

  useEffect(() => {
    if (!profile) return;
    if (!posSettings.cashRegisterEnabled) { setRegisterSession(null); setRegisterLoading(false); return; }
    setRegisterLoading(true);
    apiFetch('/api/store/register-session', { headers: { Authorization: `Bearer ${sessionStorage.getItem('aura_staff_token') || ''}` } })
      .then(async response => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.error || 'Could not load the register status.');
        const cached=await getCachedRegister();
        if(cached?.offline){setRegisterSession(cached.closedOffline?null:cached);setRegisterCashInput(String(cached.expectedCash));return;}
        setRegisterSession(result.session || null);
        await setCachedRegister(result.session ? { ...result.session, offline: false } : null);
        setRegisterCashInput(String(result.session?.expectedCash ?? 0));
      })
      .catch(async reason => { const cached = await getCachedRegister(); setRegisterSession(cached?.closedOffline?null:cached); setRegisterCashInput(String(cached?.expectedCash ?? 0)); if (!cached) setRegisterMessage(reason instanceof Error ? reason.message : 'Could not load the register status.'); })
      .finally(() => setRegisterLoading(false));
  }, [profile, posSettings.cashRegisterEnabled]);

  useEffect(() => {
    if (!profile) return;
    const key = `aura_pos_held_sales_${profile.id}`;
    try { setHeldSales(JSON.parse(sessionStorage.getItem(key) || '[]') as HeldSale[]); }
    catch { setHeldSales([]); }
  }, [profile]);

  useEffect(() => {
    if (profile) sessionStorage.setItem(`aura_pos_held_sales_${profile.id}`, JSON.stringify(heldSales));
  }, [heldSales, profile]);

  useEffect(() => {
    if (!profile || posView !== 'history') return;
    setHistoryLoading(true);
    if (offlineMode) { setSaleHistory([]); setMessage('Sales history is available when the POS reconnects.'); setHistoryLoading(false); return; }
    apiFetch('/api/store/orders?channel=pos', { headers: { Authorization: `Bearer ${sessionStorage.getItem('aura_staff_token') || ''}` } })
      .then(async response => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.error || 'Sales history is unavailable.');
        setSaleHistory(result.orders || []);
      })
      .catch(reason => setMessage(reason instanceof Error ? reason.message : 'Sales history is unavailable.'))
      .finally(() => setHistoryLoading(false));
  }, [historyVersion, profile, posView]);

  useEffect(() => { void refreshQueueCount(); }, [profile]);
  useEffect(() => {
    if (!profile || offlineMode || !isOnline) return;
    const sync = async () => {
      const cachedRegister = await getCachedRegister();
      let registerForSync: RegisterSession | null = cachedRegister;
      if (cachedRegister?.offline && posSettings.cashRegisterEnabled) {
        const waitingSales=await listQueuedSales();
        if(cachedRegister.closedOffline&&waitingSales.length===0){await setCachedRegister(null);setPendingRegisterId(null);setRegisterSession(null);setMessage('Offline register close reconciled. There were no offline sales to upload.');await refreshQueueCount();return;}
        try {
          const headers = { Authorization: `Bearer ${sessionStorage.getItem('aura_staff_token') || ''}` };
          const clientSessionId=cachedRegister.clientSessionId||cachedRegister.id.replace(/^offline-/,'');
          if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clientSessionId)){setMessage('This offline register needs manual review before its sales can sync.');return;}
          const opened = await apiFetch('/api/store/register-session/open', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ openingCash: cachedRegister.openingCash, clientSessionId }) });
          const openedResult = await opened.json().catch(() => null);
          if (!opened.ok) { setMessage(openedResult?.error||'Could not reopen the offline register yet. Its sales remain safely queued.'); return; }
          registerForSync={...cachedRegister,...openedResult.session,clientSessionId,offline:false};
          await setCachedRegister({ ...registerForSync, offline: false });
          setRegisterSession(cachedRegister.closedOffline?null:registerForSync);
        } catch { setMessage('Could not reconnect the offline register. Its sales remain safely queued.');return; }
      }
      let syncedCount = 0;
      for (const sale of await listQueuedSales()) {
        if (sale.status === 'needs_review') continue;
        await updateQueuedSale(sale.clientSaleId, 'syncing');
        try {
          const response = await apiFetch('/api/store/orders', { method: 'POST', headers: { Authorization: `Bearer ${sessionStorage.getItem('aura_staff_token') || ''}`, 'Content-Type': 'application/json' }, body: JSON.stringify(sale.payload) });
          const result = await response.json().catch(() => null);
          if (!response.ok) {
            if (response.status === 401) { await updateQueuedSale(sale.clientSaleId, 'queued', result?.error || 'Sign in online to sync.'); break; }
            await updateQueuedSale(sale.clientSaleId, 'needs_review', result?.error || 'Sale could not be synced.');
          } else { await removeQueuedSale(sale.clientSaleId); syncedCount += 1; }
        } catch { await updateQueuedSale(sale.clientSaleId, 'queued', 'Waiting for the internet connection.'); break; }
      }
      const remainingSales=await listQueuedSales();
      if(!posSettings.cashRegisterEnabled&&cachedRegister?.offline&&remainingSales.length===0){await setCachedRegister(null);setPendingRegisterId(null);setRegisterSession(null);}
      if(cachedRegister?.closedOffline&&remainingSales.length===0&&registerForSync&&!registerForSync.offline){
        try{
          const response=await apiFetch(`/api/store/register-session/${encodeURIComponent(registerForSync.id)}/close`,{method:'POST',headers:{Authorization:`Bearer ${sessionStorage.getItem('aura_staff_token')||''}`,'Content-Type':'application/json'},body:JSON.stringify({closingCash:Number(cachedRegister.closingCash||0)})});
          const result=await response.json().catch(()=>null);
          if(!response.ok){setMessage(result?.error||'Sales synced, but the offline register close needs manager review.');await refreshQueueCount();return;}
          setClosedRegisterSummary(result.session);await setCachedRegister(null);setPendingRegisterId(null);setRegisterSession(null);setRegisterCashInput('0');setRegisterMessage('Offline register and cash count reconciled.');
        }catch{setMessage('Sales synced, but the offline register close is waiting for a connection.');return;}
      }
      if (syncedCount > 0) {
        const response = await apiFetch('/api/store/pos-products', { headers: { Authorization: `Bearer ${sessionStorage.getItem('aura_staff_token') || ''}` } });
        if (response.ok) { const data = await response.json(); const catalog = data.products || []; setProducts(catalog); await cacheProducts(catalog); }
        setHistoryVersion(version => version + 1);
        setMessage(`Synced ${syncedCount} offline sale${syncedCount === 1 ? '' : 's'} to the shared POS.`);
      }
      await refreshQueueCount();
    };
    void sync();
  }, [profile, offlineMode, syncVersion, isOnline, posSettings.cashRegisterEnabled]);

  const productCategories = useMemo(() => [...new Set(products.map(product => product.category))].sort(), [products]);
  const filtered = useMemo(() => products.filter(product => (selectedCategory === 'all' || product.category === selectedCategory) && `${product.id} ${product.name} ${product.category} ${posSettings.barcodeEnabled ? product.barcode || '' : ''}`.toLowerCase().includes(query.trim().toLowerCase())), [products, query, selectedCategory, posSettings.barcodeEnabled]);
  const subtotal = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  const discount = Number((subtotal * discountRate / 100).toFixed(2));
  const taxableSubtotal = Math.max(0, subtotal - discount);
  const tax = Number((taxableSubtotal * 0.20 / 1.20).toFixed(2));
  const vat = Number((tax * 0.75).toFixed(2));
  const nhil = Number((tax * 0.125).toFixed(2));
  const getfund = Number((tax - vat - nhil).toFixed(2));
  const total = taxableSubtotal;
  const changeDue = Math.max(0, Number(amountReceived || 0) - total);

  const addToSale = (product: CatalogProduct) => {
    if (product.stock < 1) return;
    const selection = variants[product.id] || { size: product.sizes?.[0] || '', color: product.colors?.[0] || '' };
    const line = { product, ...selection };
    const key = saleLineKey(line);
    setReceipt(null);
    setMessage('');
    setCheckoutStep('sale');
    setCart(current => {
      const existing = current.find(item => saleLineKey(item) === key);
      if (!existing) return [...current, { ...line, quantity: 1 }];
      if (existing.quantity >= Math.min(product.stock, 50)) return current;
      return current.map(item => saleLineKey(item) === key ? { ...item, quantity: item.quantity + 1 } : item);
    });
  };

  const changeQuantity = (line: SaleLine, change: number) => setCart(current => current.flatMap(item => {
    if (saleLineKey(item) !== saleLineKey(line)) return [item];
    const quantity = item.quantity + change;
    if (quantity < 1) return [];
    if (quantity > Math.min(item.product.stock, 50)) return [item];
    return [{ ...item, quantity }];
  }));

  const holdCurrentSale = () => {
    if (!cart.length) return;
    const held: HeldSale = { id: `HOLD-${Date.now()}`, createdAt: new Date().toISOString(), items: cart, customerName, customerEmail, paymentMethod, discountRate };
    setHeldSales(current => [held, ...current]);
    setCart([]); setCustomerName('Walk-in customer'); setCustomerEmail(''); setDiscountRate(0); setAmountReceived(''); setMessage('Sale held. You can resume it from Held sales.');
    setCheckoutStep('sale');
  };

  const resumeHeldSale = (held: HeldSale) => {
    setCart(held.items); setCustomerName(held.customerName); setCustomerEmail(held.customerEmail); setPaymentMethod(held.paymentMethod); setDiscountRate(held.discountRate); setHeldSales(current => current.filter(item => item.id !== held.id)); setMessage('Held sale resumed.'); setPosView('sale'); setCheckoutStep('sale');
  };

  const completeSale = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!cart.length) return setMessage('Add at least one product to the sale.');
    setSubmitting(true);
    setMessage('');
    try {
      const token = sessionStorage.getItem('aura_staff_token') || '';
      const clientSaleId = createClientSaleId();
      const payload = {
          clientSaleId,
          channel: 'pos',
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          paymentMethod,
          discountRate,
          amountReceived: paymentMethod === 'cash' ? Number(amountReceived || 0) : null,
          items: cart.map(line => ({ productId: line.product.id, quantity: line.quantity, size: line.size || null, color: line.color || null, unitPrice: line.product.price, offlinePriceProof: line.product.offlinePriceProof })),
        };
      const saveOfflineSale = async () => {
        if (paymentMethod !== 'cash') { setMessage('Offline sales can only be recorded as cash. Reconnect to process card or Mobile Money payments.'); return; }
        await queueSale({ clientSaleId, payload, status: 'queued', error: null, createdAt: new Date().toISOString() });
        const soldQuantities = new Map<string, number>();
        for (const line of cart) soldQuantities.set(line.product.id, (soldQuantities.get(line.product.id) || 0) + line.quantity);
        const locallyUpdatedCatalog = products.map(product => ({ ...product, stock: Math.max(0, product.stock - (soldQuantities.get(product.id) || 0)) }));
        setProducts(locallyUpdatedCatalog); await cacheProducts(locallyUpdatedCatalog);
        if (posSettings.cashRegisterEnabled && registerSession && paymentMethod === 'cash') {
          const updatedRegister = { ...registerSession, expectedCash: registerSession.expectedCash + total };
          setRegisterSession(updatedRegister); await setCachedRegister({ ...updatedRegister, offline: Boolean(updatedRegister.offline) });
        }
        setReceipt({ id: `OFFLINE-${clientSaleId.slice(0, 8).toUpperCase()}`, total, subtotal, tax, vat, nhil, getfund, discount, customerName, customerEmail, paymentMethod, change: paymentMethod === 'cash' ? changeDue : 0, items: cart });
        setCart([]); setCustomerName('Walk-in customer'); setCustomerEmail(''); setDiscountRate(0); setAmountReceived(''); setCheckoutStep('sale');
        setMessage('Sale saved on this device. It will sync when the POS reconnects.');
        await refreshQueueCount();
      };
      if (offlineMode || !isOnline) {
        if (paymentMethod !== 'cash') { setMessage('Offline sales can only be recorded as cash. Reconnect to process card or Mobile Money payments.'); return; }
        await saveOfflineSale();
        return;
      }
      let response: Response;
      try { response = await apiFetch('/api/store/orders', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }); } catch { await saveOfflineSale(); return; }
      if (response.status >= 500) { await saveOfflineSale(); return; }
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Could not complete this sale.');
      setReceipt({ id: result.order.id, total: Number(result.order.total), subtotal: Number(result.order.subtotal), tax: Number(result.order.tax), vat: Number((Number(result.order.tax) * 0.75).toFixed(2)), nhil: Number((Number(result.order.tax) * 0.125).toFixed(2)), getfund: Number((Number(result.order.tax) - Number((Number(result.order.tax) * 0.75).toFixed(2)) - Number((Number(result.order.tax) * 0.125).toFixed(2))).toFixed(2)), discount: Number(result.order.discount), customerName: result.order.customerName, customerEmail: result.order.customerEmail, paymentMethod: result.order.paymentMethod, change: Number(result.order.paymentDetails?.change_due || 0), items: cart });
      setCart([]);
      setCustomerName('Walk-in customer');
      setCustomerEmail('');
      setDiscountRate(0);
      setAmountReceived('');
      setCheckoutStep('sale');
      void apiFetch('/api/store/pos-products', { headers: { Authorization: `Bearer ${token}` } }).then(res => res.ok ? res.json() : null).then(async refreshed => {
        if (refreshed) { setProducts(refreshed.products || []); await cacheProducts(refreshed.products || []); }
      }).catch(() => undefined);
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Could not complete this sale.');
    } finally {
      setSubmitting(false);
    }
  };

  const signOut = async () => {
    const supabase = await getSupabaseClient();
    await supabase?.auth.signOut();
    sessionStorage.removeItem('aura_staff_token');
    sessionStorage.removeItem('aura_staff_email');
    setOfflineMode(false);
    setOfflineLogin(false);
    setProfile(null);
  };

  const openRegister = async (event: React.FormEvent) => {
    event.preventDefault(); setRegisterLoading(true); setRegisterMessage(''); setClosedRegisterSummary(null);
    try {
      if (!posSettings.cashRegisterEnabled) { setRegisterMessage('Cash register tracking is turned off for this store.'); return; }
      const pendingRegister=await getCachedRegister();
      if(pendingRegister?.closedOffline){setRegisterMessage('Reconnect and sync the previous offline register before opening another shift.');setRegisterLoading(false);return;}
      const clientSessionId=pendingRegisterId||crypto.randomUUID();setPendingRegisterId(clientSessionId);
      if (offlineMode || !isOnline) {
        const localSession = { id: `offline-${clientSessionId}`, clientSessionId, registerName: 'Main register', openedBy: profile?.id || '', openedAt: new Date().toISOString(), openingCash: Number(registerCashInput), expectedCash: Number(registerCashInput), offline: true };
        setRegisterSession(localSession); await setCachedRegister(localSession); setRegisterMessage('Register opened on this device. Sales will sync when online.'); setRegisterLoading(false); return;
      }
      const response = await apiFetch('/api/store/register-session/open', { method: 'POST', headers: { Authorization: `Bearer ${sessionStorage.getItem('aura_staff_token') || ''}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ openingCash: Number(registerCashInput), clientSessionId }) });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Could not open the register.');
      setRegisterSession(result.session); await setCachedRegister({ ...result.session, offline: false }); setRegisterCashInput(String(result.session.expectedCash)); setPendingRegisterId(null); setRegisterMessage('Register opened and ready for sales.');
    } catch (reason) { setRegisterMessage(reason instanceof Error ? reason.message : 'Could not open the register.'); }
    finally { setRegisterLoading(false); }
  };

  const closeRegister = async (event: React.FormEvent) => {
    event.preventDefault(); if (!registerSession) return;
    setRegisterLoading(true); setRegisterMessage('');
    try {
      if (offlineMode || registerSession.offline || !isOnline) {
        if (registerSession.offline) { const closingCash=Number(registerCashInput);setClosedRegisterSummary({ expectedCash: registerSession.expectedCash, closingCash, cashVariance: closingCash - registerSession.expectedCash }); setRegisterSession(null); await setCachedRegister({...registerSession,offline:true,closedOffline:true,closingCash}); setRegisterMessage('Offline register close saved. It will reconcile after all queued sales sync.'); }
        else setRegisterMessage('Connect to the internet to close the shared register.');
        setRegisterLoading(false); return;
      }
      const response = await apiFetch(`/api/store/register-session/${encodeURIComponent(registerSession.id)}/close`, { method: 'POST', headers: { Authorization: `Bearer ${sessionStorage.getItem('aura_staff_token') || ''}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ closingCash: Number(registerCashInput) }) });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Could not close the register.');
      setClosedRegisterSummary(result.session); setRegisterSession(null); await setCachedRegister(null); setPendingRegisterId(null); setRegisterCashInput('0'); setRegisterMessage('Register closed.');
    } catch (reason) { setRegisterMessage(reason instanceof Error ? reason.message : 'Could not close the register.'); }
    finally { setRegisterLoading(false); }
  };

  const handleProductSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || !posSettings.barcodeEnabled) return;
    const scanned = query.trim().toLocaleUpperCase();
    const match = products.find(product => product.barcode?.trim().toLocaleUpperCase() === scanned);
    if (!match) return;
    event.preventDefault();
    if (match.stock < 1) { setMessage(`${match.name} is out of stock.`); return; }
    if (match.sizes?.length || match.colors?.length) { setSelectedCategory('all'); setMessage(`${match.name} found. Confirm its size or color, then add it to the sale.`); return; }
    addToSale(match);
    setQuery('');
  };

  if (!profile) return <main className="signin"><form onSubmit={async event => {
    event.preventDefault();
    if (offlineLogin) {
      setMessage('Checking offline PIN…');
      const cached = await verifyOfflinePin(email.trim(), pin);
      if (!cached) {
        const lockoutSeconds=await getOfflinePinLockoutSeconds(email);
        return setMessage(lockoutSeconds?`Too many incorrect attempts. Try again in ${Math.ceil(lockoutSeconds/60)} minute(s).`:'That email and offline PIN do not match a saved staff profile on this device.');
      }
      setProfile(cached); setOfflineMode(true); setMessage(''); return;
    }
    const supabase = await getSupabaseClient();
    if (!supabase) return setMessage('Staff sign-in is not configured. Check the Supabase browser environment variables.');
    setMessage('Signing in…');
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error || !data.session) return setMessage(error?.message || 'Could not start a staff session.');
      const token = data.session.access_token;
      sessionStorage.setItem('aura_staff_token', token);
      let response: Response;
      try { response = await apiFetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } }); }
      catch { await supabase.auth.signOut(); sessionStorage.removeItem('aura_staff_token'); return setMessage(`Signed in with Supabase, but could not reach ${apiBaseUrl || 'the configured POS API'}. Start the Aura API with npm run dev:api or rebuild with its public URL.`); }
      const result = await response.json().catch(() => null);
      if (!response.ok || result?.requiresMfa || !['admin', 'owner', 'sales'].includes(result?.user?.role)) {
        await supabase.auth.signOut();
        sessionStorage.removeItem('aura_staff_token');
        return setMessage(result?.requiresMfa ? 'Complete multi-factor authentication in the existing staff portal, then sign in here again.' : result?.error || 'This account does not have active staff access.');
      }
      let remoteSettings: PosFeatureSettings;
      try { remoteSettings = await fetchPosFeatureSettings(token); }
      catch (reason) { await supabase.auth.signOut(); sessionStorage.removeItem('aura_staff_token'); return setMessage(reason instanceof Error ? reason.message : 'Could not load store POS settings.'); }
      updatePosSettings(remoteSettings);
      sessionStorage.setItem('aura_staff_email', result.user.email);
      setProfile(result.user);
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Could not complete staff sign-in. Check the connection and try again.');
    }
  }}>{offlineLogin ? <><p>AURA · OFFLINE REGISTER</p><h1>Offline sign in</h1><label>Staff email<input type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} /></label><label>Six-digit PIN<input type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={pin} onChange={event => setPin(event.target.value)} /></label><button>Sign in offline</button><button type="button" className="workspace-switch" onClick={() => { setOfflineLogin(false); setMessage(''); }}>Back to online sign in</button></> : <><p>AURA · STAFF OPERATIONS</p><h1>Staff sign in</h1><label>Email<input type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} /></label><label>Password<input type="password" required autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} /></label><button>Continue</button>{isDesktopPos() && <button type="button" className="workspace-switch" onClick={async () => { setOfflineLogin(true); setMessage(await hasOfflinePin(email) ? '' : 'Offline sign in requires this staff profile to be saved online first by setting an offline PIN.'); }}>Use offline PIN</button>}</>}{updateControls}{message && <small>{message}</small>}</form></main>;

  const adminWorkspace = workspace === 'admin' && profile.role === 'admin';
  const ownerWorkspace = workspace === 'owner' && profile.role === 'owner';
  const currentWorkspace = adminWorkspace ? 'System Admin' : ownerWorkspace ? 'Owner Operations' : 'Store POS';
  return <main className="pos">
    <header className="pos-topbar"><div className="pos-brand"><span className="pos-brand-mark">A</span><div><p>MODEST &amp; STYLISH BY OHEMAABA</p><h1>{currentWorkspace}</h1></div></div><div className="pos-header-actions">{posSettings.cashRegisterEnabled && <button type="button" className={`register-label ${registerSession ? 'open' : 'closed'}`} onClick={() => { setRegisterDialog(true); setRegisterMessage(''); }}><Store size={15} /> Main register <span>{registerLoading ? 'Checking…' : registerSession ? 'Open' : 'Closed'}</span></button>}{!offlineMode && ['admin', 'owner'].includes(profile.role) && <button className="workspace-switch" onClick={() => setWorkspace(adminWorkspace || ownerWorkspace ? 'pos' : profile.role === 'admin' ? 'admin' : 'owner')}>{adminWorkspace || ownerWorkspace ? 'Back to POS' : profile.role === 'admin' ? 'System Admin' : 'Owner Operations'}</button>}</div></header>
    {(adminWorkspace || ownerWorkspace) ? <Suspense fallback={<p className="sysadmin-muted">Loading operations…</p>}><SystemAdminDashboard token={sessionStorage.getItem('aura_staff_token') || ''} role={adminWorkspace ? 'admin' : 'owner'} onSettingsChange={updatePosSettings} /></Suspense> : <div className="pos-body">
      <aside className="pos-sidebar"><div className="sidebar-location"><Store size={17} /><div><strong>Ohemaaba</strong><small>Register 1</small></div></div><p className="sidebar-heading">REGISTER</p><nav className="sidebar-nav" aria-label="Register navigation"><button className={posView === 'sale' ? 'active' : ''} onClick={() => { setPosView('sale'); setMessage(''); }}><LayoutDashboard size={17} /> New sale</button><button className={posView === 'history' ? 'active' : ''} onClick={() => { setPosView('history'); setMessage(''); }}><ReceiptText size={17} /> Sales history</button>{!offlineMode && ['admin', 'owner'].includes(profile.role) && <button onClick={() => setWorkspace(profile.role === 'admin' ? 'admin' : 'owner')}><ShieldCheck size={17} /> {profile.role === 'admin' ? 'System admin' : 'Owner operations'}</button>}</nav><div className="sidebar-bottom">{isDesktopPos() && !offlineMode && <button className="signout-button" onClick={() => { setPin(''); setPinSetup(true); }}>Set offline PIN</button>}{queuedCount > 0 && <small>{queuedCount} offline sale{queuedCount === 1 ? '' : 's'} pending</small>}{updateControls}<div className="staff-identity"><span>{profile.name.slice(0,1).toUpperCase()}</span><div><strong>{profile.name}</strong><small>{offlineMode ? 'offline · sales only' : profile.role}</small></div></div><button className="signout-button" onClick={() => void signOut()}><LogOut size={16} /> Sign out</button></div></aside>
      <div className="pos-workspace">
      {offlineMode && <div className="register-closed-banner offline-status"><div><strong>{isOnline?'Connection restored':'POS is offline'}</strong><span>{queuedCount?`${queuedCount} offline sale${queuedCount===1?' is':'s are'} saved on this device.`:'Sales and register updates are stored on this device.'} {isOnline?'Sign in online to sync and reconcile the register.':''}</span></div>{isOnline&&<button onClick={()=>{setEmail(profile.email);void signOut();setMessage('Offline sales are saved. Sign in online to sync them.');}}>Sign in online to sync</button>}</div>}
      {!offlineMode&&!isOnline&&<div className="register-closed-banner offline-status"><div><strong>POS is offline</strong><span>Cash sales will queue on this device and sync after you reconnect.</span></div></div>}
      {!offlineMode&&isOnline&&queuedCount>0&&<div className="register-closed-banner offline-status"><div><strong>{queuedCount} offline sale{queuedCount===1?'':'s'} pending</strong><span>Queued sales are syncing to the shared POS.</span></div><button onClick={()=>setSyncVersion(version=>version+1)}>Sync now</button></div>}
      {posView === 'sale' && posSettings.cashRegisterEnabled && !registerSession && !registerLoading && <div className="register-closed-banner"><div><strong>Main register is closed</strong><span>Open the register before starting a sale.</span></div><button onClick={() => setRegisterDialog(true)}>Open register</button></div>}
      {posView === 'history' ? <section className="history-panel"><div className="history-heading"><div><p>AURA · REGISTER</p><h2>Sales history</h2><small>Recent in-store transactions</small></div><button className="history-refresh" onClick={() => setHistoryVersion(version => version + 1)}>Refresh</button></div>{message && <p className="sale-message" role="alert">{message}</p>}{historyLoading ? <p className="pos-empty">Loading sales…</p> : saleHistory.length ? <div className="history-list">{saleHistory.map(order => <article className="history-row" key={order.id}><div><strong>{order.id}</strong><small>{order.customerName} · {new Date(order.createdAt).toLocaleString()}</small></div><div><span className={`status status-${order.status}`}>{order.status}</span><small>{order.paymentMethod.replace('_', ' ')}</small></div><strong>{money(order.total)}</strong></article>)}</div> : <p className="pos-empty">No in-store sales have been completed yet.</p>}</section> : <section className="register">
      <div className="catalog"><div className="catalog-heading"><div><h2>Find products</h2><p>Search or choose a category, then add an item to the sale.</p></div><span>{filtered.length} products</span></div><input value={query} onChange={event => setQuery(event.target.value)} onKeyDown={handleProductSearchKeyDown} placeholder={posSettings.barcodeEnabled ? "Search products or scan barcode" : "Search products by name"} aria-label={posSettings.barcodeEnabled ? "Find a product or scan barcode" : "Find a product by name"} /><nav className="product-category-nav" aria-label="Product categories"><button className={selectedCategory === 'all' ? 'active' : ''} onClick={() => setSelectedCategory('all')}>All items</button>{productCategories.map(category => <button key={category} className={selectedCategory === category ? 'active' : ''} onClick={() => setSelectedCategory(category)}>{category.replace(/[-_]/g, ' ').replace(/\b\w/g, char => char.toUpperCase())}</button>)}</nav><div className="products">{filtered.map(product => {
        const selection = variants[product.id] || { size: product.sizes?.[0] || '', color: product.colors?.[0] || '' };
        return <article key={product.id} className="pos-product"><img src={product.imageUrl} alt={product.name} /><div className="pos-product-copy"><h2>{product.name}</h2><p>{money(product.price)} · {product.stock} in stock</p></div>{(product.sizes?.length > 0 || product.colors?.length > 0) && <div className="variant-pickers">{product.sizes?.length > 0 && <select value={selection.size} aria-label={`Size for ${product.name}`} onChange={event => setVariants(current => ({ ...current, [product.id]: { ...selection, size: event.target.value } }))}>{product.sizes.map(size => <option key={size}>{size}</option>)}</select>}{product.colors?.length > 0 && <select value={selection.color} aria-label={`Color for ${product.name}`} onChange={event => setVariants(current => ({ ...current, [product.id]: { ...selection, color: event.target.value } }))}>{product.colors.map(color => <option key={color}>{color}</option>)}</select>}</div>}<button className="add-to-sale" disabled={product.stock < 1 || submitting || (posSettings.cashRegisterEnabled && !registerSession)} onClick={() => addToSale(product)}>{product.stock < 1 ? 'Sold out' : posSettings.cashRegisterEnabled && !registerSession ? 'Open register to sell' : 'Add to sale'}</button></article>;
      })}</div>{filtered.length === 0 && <p className="pos-empty">No products match that search.</p>}</div>
      <aside className="sale-panel"><div className="sale-panel-heading"><div><p>IN-STORE CHECKOUT</p><h2>Current sale</h2></div><span>{cart.reduce((sum, line) => sum + line.quantity, 0)} items</span></div>
        {receipt && <div className="sale-receipt" role="status"><strong>Sale complete</strong><span>{receipt.id}</span><b>{money(receipt.total)}</b><button type="button" onClick={() => window.print()}>Print receipt</button></div>}
        {receipt && <div className="print-receipt"><h1>MODEST &amp; STYLISH BY OHEMAABA</h1><p>SALE RECEIPT</p><strong>{receipt.id}</strong><span>{new Date().toLocaleString()}</span><span>Customer: {receipt.customerName}</span><hr />{receipt.items.map(line => <div key={saleLineKey(line)}><span>{line.quantity} × {line.product.name} {[line.size, line.color].filter(Boolean).join(' · ')}</span><b>{money(line.product.price * line.quantity)}</b></div>)}<hr /><div><span>Subtotal</span><b>{money(receipt.subtotal)}</b></div>{receipt.discount > 0 && <div><span>Discount</span><b>−{money(receipt.discount)}</b></div>}<div><span>VAT included (15%)</span><b>{money(receipt.vat)}</b></div><div><span>NHIL included (2.5%)</span><b>{money(receipt.nhil)}</b></div><div><span>GETFund included (2.5%)</span><b>{money(receipt.getfund)}</b></div><p>Payment: {receipt.paymentMethod.replace('_', ' ')}</p>{receipt.change > 0 && <p>Change: {money(receipt.change)}</p>}<h2>Total: {money(receipt.total)}</h2><p>Thank you for shopping with us.</p></div>}
        {queuedSales.length > 0 && <div className="held-sales"><div className="held-heading"><strong>Offline sales</strong><span>{queuedSales.length}</span></div>{queuedSales.map(sale => <div className="held-row" key={sale.clientSaleId}><div><strong>{sale.status === 'needs_review' ? 'Needs review' : 'Waiting to sync'}</strong><small>{new Date(sale.createdAt).toLocaleString()}{sale.error ? ` · ${sale.error}` : ''}</small></div>{sale.status === 'needs_review' && !offlineMode && <button type="button" onClick={async () => { await updateQueuedSale(sale.clientSaleId, 'queued', null); setSyncVersion(version => version + 1); }}>Retry</button>}</div>)}</div>}
        {heldSales.length > 0 && <div className="held-sales"><div className="held-heading"><strong>Held sales</strong><span>{heldSales.length}</span></div>{heldSales.map(held => <div className="held-row" key={held.id}><div><strong>{held.customerName}</strong><small>{held.items.reduce((sum, line) => sum + line.quantity, 0)} items · {new Date(held.createdAt).toLocaleTimeString()}</small></div><div><button type="button" disabled={cart.length > 0} onClick={() => resumeHeldSale(held)}>Resume</button><button type="button" onClick={() => setHeldSales(current => current.filter(item => item.id !== held.id))} aria-label="Discard held sale">×</button></div></div>)}</div>}
        {message && <p className="sale-message" role="alert">{message}</p>}
        <div className="sale-lines">{cart.map(line => <div className="sale-line" key={saleLineKey(line)}><div className="sale-line-info"><strong>{line.product.name}</strong><small>{[line.size, line.color].filter(Boolean).join(' · ') || 'Standard'}</small><b>{money(line.product.price * line.quantity)}</b></div><div className="quantity-control"><button type="button" onClick={() => changeQuantity(line, -1)} aria-label={`Remove one ${line.product.name}`}>−</button><span>{line.quantity}</span><button type="button" disabled={line.quantity >= Math.min(line.product.stock, 50)} onClick={() => changeQuantity(line, 1)} aria-label={`Add one ${line.product.name}`}>+</button></div></div>)}{cart.length === 0 && <p className="pos-empty">No products in this sale yet.</p>}</div>
        <form className={`checkout-form checkout-${checkoutStep}`} onSubmit={completeSale}>{checkoutStep === 'sale' ? <><div className="sale-step-title"><strong>Customer</strong><span>Optional for a walk-in sale</span></div><label>Customer name<input required maxLength={120} value={customerName} onChange={event => setCustomerName(event.target.value)} /></label><label>Email<input type="email" value={customerEmail} onChange={event => setCustomerEmail(event.target.value)} placeholder="Email for receipt" /></label><div className="sale-step-title"><strong>Sale discount</strong><span>Optional</span></div><label>Discount (%)<input type="number" min="0" max="100" step="1" value={discountRate} onChange={event => setDiscountRate(Math.max(0, Math.min(100, Number(event.target.value))))} /></label><div className="sale-totals"><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>{discount > 0 && <div><span>Discount ({discountRate}%)</span><strong>−{money(discount)}</strong></div>}<div><span>VAT included (15%)</span><strong>{money(vat)}</strong></div><div><span>NHIL included (2.5%)</span><strong>{money(nhil)}</strong></div><div><span>GETFund included (2.5%)</span><strong>{money(getfund)}</strong></div><div className="sale-total"><span>Total due</span><strong>{money(total)}</strong></div></div><div className="checkout-actions"><button type="button" className="hold-sale" disabled={!cart.length || submitting} onClick={holdCurrentSale}>Hold sale</button><button type="button" className="complete-sale" disabled={!cart.length || (posSettings.cashRegisterEnabled && !registerSession)} onClick={() => setCheckoutStep('payment')}>Payment · {money(total)}</button></div></> : <><div className="payment-step-heading"><button type="button" onClick={() => setCheckoutStep('sale')}>← Back to sale</button><div><strong>Payment</strong><span>Amount due {money(total)}</span></div></div><label>Payment method<select value={paymentMethod} onChange={event => { const method = event.target.value as typeof paymentMethod; setPaymentMethod(method); if (method !== 'cash') setAmountReceived(''); }}>{/* Cash records the amount tendered and change. */}<option value="cash">Cash</option><option value="card">Card</option><option value="mobile_money">Mobile Money</option></select></label>{paymentMethod === 'cash' && <><div className="cash-quick-amounts"><button type="button" onClick={() => setAmountReceived(total.toFixed(2))}>Exact</button>{[50, 100, 200].filter(value => value >= total).map(value => <button type="button" key={value} onClick={() => setAmountReceived(String(value))}>GH₵{value}</button>)}</div><label>Cash received<input required type="number" min={total.toFixed(2)} step="0.01" value={amountReceived} onChange={event => setAmountReceived(event.target.value)} placeholder={total.toFixed(2)} /></label></>}<div className="sale-totals"><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>{discount > 0 && <div><span>Discount ({discountRate}%)</span><strong>−{money(discount)}</strong></div>}<div><span>VAT included (15%)</span><strong>{money(vat)}</strong></div><div><span>NHIL included (2.5%)</span><strong>{money(nhil)}</strong></div><div><span>GETFund included (2.5%)</span><strong>{money(getfund)}</strong></div><div className="sale-total"><span>Total due</span><strong>{money(total)}</strong></div>{paymentMethod === 'cash' && amountReceived && <div><span>Change due</span><strong>{money(changeDue)}</strong></div>}</div><button className="complete-sale" disabled={!cart.length || submitting || (posSettings.cashRegisterEnabled && !registerSession) || (paymentMethod === 'cash' && Number(amountReceived) < total)}>{submitting ? 'Processing sale…' : `Finish sale · ${money(total)}`}</button></>}</form>
      </aside>
    </section>}
      </div>
    </div>}
    {pinSetup && <div className="register-modal-backdrop" onClick={() => setPinSetup(false)}><section className="register-modal" role="dialog" aria-modal="true" aria-labelledby="offline-pin-title" onClick={event => event.stopPropagation()}><div className="register-modal-heading"><div><p>DEVICE SECURITY</p><h2 id="offline-pin-title">Set offline PIN</h2></div><button type="button" aria-label="Close PIN setup" onClick={() => setPinSetup(false)}>×</button></div><p className="register-close-note">Save a six-digit PIN on this computer for outages. The PIN is stored as a salted verifier on this device.</p><form className="register-modal-form" onSubmit={async event => { event.preventDefault(); try { await setOfflinePin(profile, pin); setPinSetup(false); setPin(''); setMessage('Offline PIN saved on this device.'); } catch (reason) { setMessage(reason instanceof Error ? reason.message : 'Could not save offline PIN.'); } }}><label>Six-digit PIN<input type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={pin} onChange={event => setPin(event.target.value)} /></label><button className="register-open-button">Save offline PIN</button></form></section></div>}
    {posSettings.cashRegisterEnabled && registerDialog && <div className="register-modal-backdrop" onClick={() => setRegisterDialog(false)}><section className="register-modal" role="dialog" aria-modal="true" aria-labelledby="register-dialog-title" onClick={event => event.stopPropagation()}><div className="register-modal-heading"><div><p>REGISTER CONTROL</p><h2 id="register-dialog-title">Main register</h2></div><button type="button" aria-label="Close register panel" onClick={() => setRegisterDialog(false)}>×</button></div>{registerMessage && <p className={`register-modal-message ${registerSession || closedRegisterSummary ? 'success' : 'error'}`} role="status">{registerMessage}</p>}{registerLoading ? <p className="pos-empty">Checking register status…</p> : registerSession ? <><div className="register-status-card open"><span className="register-status-dot"/><div><strong>Register is open {registerSession.offline ? 'on this device' : ''}</strong><small>Opened {new Date(registerSession.openedAt).toLocaleString()}</small></div></div><div className="register-cash-summary"><div><span>Opening float</span><strong>{money(registerSession.openingCash)}</strong></div><div><span>Expected cash in drawer</span><strong>{money(registerSession.expectedCash)}</strong></div></div>{offlineMode && !registerSession.offline ? <p className="register-close-note">This shared register can take queued offline sales. Close it after reconnecting.</p> : profile.role !== 'owner' && profile.role !== 'admin' && registerSession.openedBy !== profile.id ? <p className="register-close-note">Only the staff member who opened this register or a manager can close it.</p> : <form className="register-modal-form" onSubmit={closeRegister}><label>Cash counted in drawer<input type="number" min="0" step="0.01" required value={registerCashInput} onChange={event => setRegisterCashInput(event.target.value)} /></label>{cart.length > 0 && <p className="register-close-note">Complete or hold the current sale before closing the register.</p>}<button className="register-close-button" disabled={registerLoading || cart.length > 0}>Close register</button></form>}</> : <><div className="register-status-card closed"><span className="register-status-dot"/><div><strong>Register is closed</strong><small>Open it to begin accepting in-store sales.</small></div></div>{closedRegisterSummary && <div className="register-cash-summary"><div><span>Expected cash</span><strong>{money(closedRegisterSummary.expectedCash)}</strong></div><div><span>Cash counted</span><strong>{money(closedRegisterSummary.closingCash)}</strong></div><div><span>Difference</span><strong>{money(closedRegisterSummary.cashVariance)}</strong></div></div>}<form className="register-modal-form" onSubmit={openRegister}><label>Opening cash float<input type="number" min="0" step="0.01" required value={registerCashInput} onChange={event => setRegisterCashInput(event.target.value)} /></label><button className="register-open-button" disabled={registerLoading}>Open register</button></form></>}</section></div>}
  </main>;
}
