import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { LayoutDashboard, LogOut, ReceiptText, ShieldCheck, Store } from 'lucide-react';
import type { CatalogProduct, SessionProfile } from '../../../packages/contracts/src/index';

const SystemAdminDashboard = React.lazy(() => import('./system-admin-dashboard').then(module => ({ default: module.SystemAdminDashboard })));

type SaleLine = { product: CatalogProduct; quantity: number; size: string; color: string };
type SaleReceipt = { id: string; total: number; subtotal: number; tax: number; discount: number; customerName: string; customerEmail?: string; paymentMethod: string; change: number; items: SaleLine[] };
type HeldSale = { id: string; createdAt: string; items: SaleLine[]; customerName: string; customerEmail: string; paymentMethod: 'cash' | 'card' | 'mobile_money'; discountRate: number };
type SaleHistoryOrder = { id: string; customerName: string; total: number; status: string; paymentMethod: string; createdAt: string; items: SaleLine[] };
type RegisterSession = { id: string; registerName: string; openedBy: string; openedAt: string; openingCash: number; expectedCash: number };
type ClosedRegisterSummary = { expectedCash: number; closingCash: number; cashVariance: number };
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

  useEffect(() => {
    const token = sessionStorage.getItem('aura_staff_token');
    if (!token) return;
    fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(response => response.ok ? response.json() : Promise.reject())
      .then(data => {
        if (data.requiresMfa) throw new Error('Complete multi-factor authentication in the existing staff portal, then sign in here again.');
        if (!['admin', 'owner', 'sales'].includes(data.user?.role)) throw new Error('Staff access required');
        setProfile(data.user);
      })
      .catch(() => { sessionStorage.removeItem('aura_staff_token'); setMessage('Please sign in with an active staff account.'); });
  }, []);

  useEffect(() => {
    if (!profile) return;
    fetch('/api/store/products').then(response => response.json()).then(data => setProducts(data.products || []))
      .catch(() => setMessage('Could not load the shared catalog.'));
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    setRegisterLoading(true);
    fetch('/api/store/register-session', { headers: { Authorization: `Bearer ${sessionStorage.getItem('aura_staff_token') || ''}` } })
      .then(async response => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.error || 'Could not load the register status.');
        setRegisterSession(result.session || null);
        setRegisterCashInput(String(result.session?.expectedCash ?? 0));
      })
      .catch(reason => setRegisterMessage(reason instanceof Error ? reason.message : 'Could not load the register status.'))
      .finally(() => setRegisterLoading(false));
  }, [profile]);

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
    fetch('/api/store/orders?channel=pos', { headers: { Authorization: `Bearer ${sessionStorage.getItem('aura_staff_token') || ''}` } })
      .then(async response => {
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(result?.error || 'Sales history is unavailable.');
        setSaleHistory(result.orders || []);
      })
      .catch(reason => setMessage(reason instanceof Error ? reason.message : 'Sales history is unavailable.'))
      .finally(() => setHistoryLoading(false));
  }, [historyVersion, profile, posView]);

  const productCategories = useMemo(() => [...new Set(products.map(product => product.category))].sort(), [products]);
  const filtered = useMemo(() => products.filter(product => (selectedCategory === 'all' || product.category === selectedCategory) && `${product.id} ${product.name} ${product.category}`.toLowerCase().includes(query.trim().toLowerCase())), [products, query, selectedCategory]);
  const subtotal = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  const discount = Number((subtotal * discountRate / 100).toFixed(2));
  const taxableSubtotal = Math.max(0, subtotal - discount);
  const tax = Number((taxableSubtotal * 0.08).toFixed(2));
  const total = taxableSubtotal + tax;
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
      const response = await fetch('/api/store/orders', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'pos',
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          paymentMethod,
          discountRate,
          amountReceived: paymentMethod === 'cash' ? Number(amountReceived || 0) : null,
          items: cart.map(line => ({ productId: line.product.id, quantity: line.quantity, size: line.size || null, color: line.color || null })),
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Could not complete this sale.');
      setReceipt({ id: result.order.id, total: Number(result.order.total), subtotal: Number(result.order.subtotal), tax: Number(result.order.tax), discount: Number(result.order.discount), customerName: result.order.customerName, customerEmail: result.order.customerEmail, paymentMethod: result.order.paymentMethod, change: Number(result.order.paymentDetails?.change_due || 0), items: cart });
      setCart([]);
      setCustomerName('Walk-in customer');
      setCustomerEmail('');
      setDiscountRate(0);
      setAmountReceived('');
      setCheckoutStep('sale');
      void fetch('/api/store/products').then(res => res.ok ? res.json() : null).then(refreshed => {
        if (refreshed) setProducts(refreshed.products || []);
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
    setProfile(null);
  };

  const openRegister = async (event: React.FormEvent) => {
    event.preventDefault(); setRegisterLoading(true); setRegisterMessage(''); setClosedRegisterSummary(null);
    try {
      const response = await fetch('/api/store/register-session/open', { method: 'POST', headers: { Authorization: `Bearer ${sessionStorage.getItem('aura_staff_token') || ''}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ openingCash: Number(registerCashInput) }) });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Could not open the register.');
      setRegisterSession(result.session); setRegisterCashInput(String(result.session.expectedCash)); setRegisterMessage('Register opened and ready for sales.');
    } catch (reason) { setRegisterMessage(reason instanceof Error ? reason.message : 'Could not open the register.'); }
    finally { setRegisterLoading(false); }
  };

  const closeRegister = async (event: React.FormEvent) => {
    event.preventDefault(); if (!registerSession) return;
    setRegisterLoading(true); setRegisterMessage('');
    try {
      const response = await fetch(`/api/store/register-session/${encodeURIComponent(registerSession.id)}/close`, { method: 'POST', headers: { Authorization: `Bearer ${sessionStorage.getItem('aura_staff_token') || ''}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ closingCash: Number(registerCashInput) }) });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error || 'Could not close the register.');
      setClosedRegisterSummary(result.session); setRegisterSession(null); setRegisterCashInput('0'); setRegisterMessage('Register closed.');
    } catch (reason) { setRegisterMessage(reason instanceof Error ? reason.message : 'Could not close the register.'); }
    finally { setRegisterLoading(false); }
  };

  if (!profile) return <main className="signin"><form onSubmit={async event => {
    event.preventDefault();
    const supabase = await getSupabaseClient();
    if (!supabase) return setMessage('Staff sign-in is not configured. Check the Supabase browser environment variables.');
    setMessage('Signing in…');
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error || !data.session) return setMessage(error?.message || 'Could not start a staff session.');
    sessionStorage.setItem('aura_staff_token', data.session.access_token);
    const response = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${data.session.access_token}` } });
    const result = await response.json();
    if (!response.ok || result.requiresMfa || !['admin', 'owner', 'sales'].includes(result.user?.role)) {
      await supabase.auth.signOut();
      sessionStorage.removeItem('aura_staff_token');
      return setMessage(result.requiresMfa ? 'Complete multi-factor authentication in the existing staff portal, then sign in here again.' : 'This account does not have active staff access.');
    }
    setProfile(result.user);
  }}><p>AURA · STAFF OPERATIONS</p><h1>Staff sign in</h1><label>Email<input type="email" required autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} /></label><label>Password<input type="password" required autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} /></label><button>Continue</button><small>{message || 'Use your existing staff account.'}</small></form></main>;

  const adminWorkspace = workspace === 'admin' && profile.role === 'admin';
  const ownerWorkspace = workspace === 'owner' && profile.role === 'owner';
  const currentWorkspace = adminWorkspace ? 'System Admin' : ownerWorkspace ? 'Owner Operations' : 'Store POS';
  return <main className="pos">
    <header className="pos-topbar"><div className="pos-brand"><span className="pos-brand-mark">A</span><div><p>MODEST &amp; STYLISH BY OHEMAABA</p><h1>{currentWorkspace}</h1></div></div><div className="pos-header-actions"><button type="button" className={`register-label ${registerSession ? 'open' : 'closed'}`} onClick={() => { setRegisterDialog(true); setRegisterMessage(''); }}><Store size={15} /> Main register <span>{registerLoading ? 'Checking…' : registerSession ? 'Open' : 'Closed'}</span></button>{['admin', 'owner'].includes(profile.role) && <button className="workspace-switch" onClick={() => setWorkspace(adminWorkspace || ownerWorkspace ? 'pos' : profile.role === 'admin' ? 'admin' : 'owner')}>{adminWorkspace || ownerWorkspace ? 'Back to POS' : profile.role === 'admin' ? 'System Admin' : 'Owner Operations'}</button>}</div></header>
    {(adminWorkspace || ownerWorkspace) ? <Suspense fallback={<p className="sysadmin-muted">Loading operations…</p>}><SystemAdminDashboard token={sessionStorage.getItem('aura_staff_token') || ''} role={adminWorkspace ? 'admin' : 'owner'} /></Suspense> : <div className="pos-body">
      <aside className="pos-sidebar"><div className="sidebar-location"><Store size={17} /><div><strong>Ohemaaba</strong><small>Register 1</small></div></div><p className="sidebar-heading">REGISTER</p><nav className="sidebar-nav" aria-label="Register navigation"><button className={posView === 'sale' ? 'active' : ''} onClick={() => { setPosView('sale'); setMessage(''); }}><LayoutDashboard size={17} /> New sale</button><button className={posView === 'history' ? 'active' : ''} onClick={() => { setPosView('history'); setMessage(''); }}><ReceiptText size={17} /> Sales history</button>{['admin', 'owner'].includes(profile.role) && <button onClick={() => setWorkspace(profile.role === 'admin' ? 'admin' : 'owner')}><ShieldCheck size={17} /> {profile.role === 'admin' ? 'System admin' : 'Owner operations'}</button>}</nav><div className="sidebar-bottom"><div className="staff-identity"><span>{profile.name.slice(0,1).toUpperCase()}</span><div><strong>{profile.name}</strong><small>{profile.role}</small></div></div><button className="signout-button" onClick={() => void signOut()}><LogOut size={16} /> Sign out</button></div></aside>
      <div className="pos-workspace">
      {posView === 'sale' && !registerSession && !registerLoading && <div className="register-closed-banner"><div><strong>Main register is closed</strong><span>Open the register before starting a sale.</span></div><button onClick={() => setRegisterDialog(true)}>Open register</button></div>}
      {posView === 'history' ? <section className="history-panel"><div className="history-heading"><div><p>AURA · REGISTER</p><h2>Sales history</h2><small>Recent in-store transactions</small></div><button className="history-refresh" onClick={() => setHistoryVersion(version => version + 1)}>Refresh</button></div>{message && <p className="sale-message" role="alert">{message}</p>}{historyLoading ? <p className="pos-empty">Loading sales…</p> : saleHistory.length ? <div className="history-list">{saleHistory.map(order => <article className="history-row" key={order.id}><div><strong>{order.id}</strong><small>{order.customerName} · {new Date(order.createdAt).toLocaleString()}</small></div><div><span className={`status status-${order.status}`}>{order.status}</span><small>{order.paymentMethod.replace('_', ' ')}</small></div><strong>{money(order.total)}</strong></article>)}</div> : <p className="pos-empty">No in-store sales have been completed yet.</p>}</section> : <section className="register">
      <div className="catalog"><div className="catalog-heading"><div><h2>Find products</h2><p>Search or choose a category, then add an item to the sale.</p></div><span>{filtered.length} products</span></div><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search or scan barcode" aria-label="Find a product or scan barcode" /><nav className="product-category-nav" aria-label="Product categories"><button className={selectedCategory === 'all' ? 'active' : ''} onClick={() => setSelectedCategory('all')}>All items</button>{productCategories.map(category => <button key={category} className={selectedCategory === category ? 'active' : ''} onClick={() => setSelectedCategory(category)}>{category.replace(/[-_]/g, ' ').replace(/\b\w/g, char => char.toUpperCase())}</button>)}</nav><div className="products">{filtered.map(product => {
        const selection = variants[product.id] || { size: product.sizes?.[0] || '', color: product.colors?.[0] || '' };
        return <article key={product.id} className="pos-product"><img src={product.imageUrl} alt={product.name} /><div className="pos-product-copy"><h2>{product.name}</h2><p>{money(product.price)} · {product.stock} in stock</p></div>{(product.sizes?.length > 0 || product.colors?.length > 0) && <div className="variant-pickers">{product.sizes?.length > 0 && <select value={selection.size} aria-label={`Size for ${product.name}`} onChange={event => setVariants(current => ({ ...current, [product.id]: { ...selection, size: event.target.value } }))}>{product.sizes.map(size => <option key={size}>{size}</option>)}</select>}{product.colors?.length > 0 && <select value={selection.color} aria-label={`Color for ${product.name}`} onChange={event => setVariants(current => ({ ...current, [product.id]: { ...selection, color: event.target.value } }))}>{product.colors.map(color => <option key={color}>{color}</option>)}</select>}</div>}<button className="add-to-sale" disabled={product.stock < 1 || submitting || !registerSession} onClick={() => addToSale(product)}>{product.stock < 1 ? 'Sold out' : !registerSession ? 'Open register to sell' : 'Add to sale'}</button></article>;
      })}</div>{filtered.length === 0 && <p className="pos-empty">No products match that search.</p>}</div>
      <aside className="sale-panel"><div className="sale-panel-heading"><div><p>IN-STORE CHECKOUT</p><h2>Current sale</h2></div><span>{cart.reduce((sum, line) => sum + line.quantity, 0)} items</span></div>
        {receipt && <div className="sale-receipt" role="status"><strong>Sale complete</strong><span>{receipt.id}</span><b>{money(receipt.total)}</b><button type="button" onClick={() => window.print()}>Print receipt</button></div>}
        {receipt && <div className="print-receipt"><h1>MODEST &amp; STYLISH BY OHEMAABA</h1><p>SALE RECEIPT</p><strong>{receipt.id}</strong><span>{new Date().toLocaleString()}</span><span>Customer: {receipt.customerName}</span><hr />{receipt.items.map(line => <div key={saleLineKey(line)}><span>{line.quantity} × {line.product.name} {[line.size, line.color].filter(Boolean).join(' · ')}</span><b>{money(line.product.price * line.quantity)}</b></div>)}<hr /><div><span>Subtotal</span><b>{money(receipt.subtotal)}</b></div>{receipt.discount > 0 && <div><span>Discount</span><b>−{money(receipt.discount)}</b></div>}<div><span>Tax</span><b>{money(receipt.tax)}</b></div><p>Payment: {receipt.paymentMethod.replace('_', ' ')}</p>{receipt.change > 0 && <p>Change: {money(receipt.change)}</p>}<h2>Total: {money(receipt.total)}</h2><p>Thank you for shopping with us.</p></div>}
        {heldSales.length > 0 && <div className="held-sales"><div className="held-heading"><strong>Held sales</strong><span>{heldSales.length}</span></div>{heldSales.map(held => <div className="held-row" key={held.id}><div><strong>{held.customerName}</strong><small>{held.items.reduce((sum, line) => sum + line.quantity, 0)} items · {new Date(held.createdAt).toLocaleTimeString()}</small></div><div><button type="button" disabled={cart.length > 0} onClick={() => resumeHeldSale(held)}>Resume</button><button type="button" onClick={() => setHeldSales(current => current.filter(item => item.id !== held.id))} aria-label="Discard held sale">×</button></div></div>)}</div>}
        {message && <p className="sale-message" role="alert">{message}</p>}
        <div className="sale-lines">{cart.map(line => <div className="sale-line" key={saleLineKey(line)}><div className="sale-line-info"><strong>{line.product.name}</strong><small>{[line.size, line.color].filter(Boolean).join(' · ') || 'Standard'}</small><b>{money(line.product.price * line.quantity)}</b></div><div className="quantity-control"><button type="button" onClick={() => changeQuantity(line, -1)} aria-label={`Remove one ${line.product.name}`}>−</button><span>{line.quantity}</span><button type="button" disabled={line.quantity >= Math.min(line.product.stock, 50)} onClick={() => changeQuantity(line, 1)} aria-label={`Add one ${line.product.name}`}>+</button></div></div>)}{cart.length === 0 && <p className="pos-empty">No products in this sale yet.</p>}</div>
        <form className={`checkout-form checkout-${checkoutStep}`} onSubmit={completeSale}>{checkoutStep === 'sale' ? <><div className="sale-step-title"><strong>Customer</strong><span>Optional for a walk-in sale</span></div><label>Customer name<input required maxLength={120} value={customerName} onChange={event => setCustomerName(event.target.value)} /></label><label>Email<input type="email" value={customerEmail} onChange={event => setCustomerEmail(event.target.value)} placeholder="Email for receipt" /></label><div className="sale-step-title"><strong>Sale discount</strong><span>Optional</span></div><label>Discount (%)<input type="number" min="0" max="100" step="1" value={discountRate} onChange={event => setDiscountRate(Math.max(0, Math.min(100, Number(event.target.value))))} /></label><div className="sale-totals"><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>{discount > 0 && <div><span>Discount ({discountRate}%)</span><strong>−{money(discount)}</strong></div>}<div><span>Tax</span><strong>{money(tax)}</strong></div><div className="sale-total"><span>Total due</span><strong>{money(total)}</strong></div></div><div className="checkout-actions"><button type="button" className="hold-sale" disabled={!cart.length || submitting} onClick={holdCurrentSale}>Hold sale</button><button type="button" className="complete-sale" disabled={!cart.length || !registerSession} onClick={() => setCheckoutStep('payment')}>Payment · {money(total)}</button></div></> : <><div className="payment-step-heading"><button type="button" onClick={() => setCheckoutStep('sale')}>← Back to sale</button><div><strong>Payment</strong><span>Amount due {money(total)}</span></div></div><label>Payment method<select value={paymentMethod} onChange={event => { const method = event.target.value as typeof paymentMethod; setPaymentMethod(method); if (method !== 'cash') setAmountReceived(''); }}>{/* Cash records the amount tendered and change. */}<option value="cash">Cash</option><option value="card">Card</option><option value="mobile_money">Mobile Money</option></select></label>{paymentMethod === 'cash' && <><div className="cash-quick-amounts"><button type="button" onClick={() => setAmountReceived(total.toFixed(2))}>Exact</button>{[50, 100, 200].filter(value => value >= total).map(value => <button type="button" key={value} onClick={() => setAmountReceived(String(value))}>GH₵{value}</button>)}</div><label>Cash received<input required type="number" min={total.toFixed(2)} step="0.01" value={amountReceived} onChange={event => setAmountReceived(event.target.value)} placeholder={total.toFixed(2)} /></label></>}<div className="sale-totals"><div><span>Subtotal</span><strong>{money(subtotal)}</strong></div>{discount > 0 && <div><span>Discount ({discountRate}%)</span><strong>−{money(discount)}</strong></div>}<div><span>Tax</span><strong>{money(tax)}</strong></div><div className="sale-total"><span>Total due</span><strong>{money(total)}</strong></div>{paymentMethod === 'cash' && amountReceived && <div><span>Change due</span><strong>{money(changeDue)}</strong></div>}</div><button className="complete-sale" disabled={!cart.length || submitting || !registerSession || (paymentMethod === 'cash' && Number(amountReceived) < total)}>{submitting ? 'Processing sale…' : `Finish sale · ${money(total)}`}</button></>}</form>
      </aside>
    </section>}
      </div>
    </div>}
    {registerDialog && <div className="register-modal-backdrop" onClick={() => setRegisterDialog(false)}><section className="register-modal" role="dialog" aria-modal="true" aria-labelledby="register-dialog-title" onClick={event => event.stopPropagation()}><div className="register-modal-heading"><div><p>REGISTER CONTROL</p><h2 id="register-dialog-title">Main register</h2></div><button type="button" aria-label="Close register panel" onClick={() => setRegisterDialog(false)}>×</button></div>{registerMessage && <p className={`register-modal-message ${registerSession || closedRegisterSummary ? 'success' : 'error'}`} role="status">{registerMessage}</p>}{registerLoading ? <p className="pos-empty">Checking register status…</p> : registerSession ? <><div className="register-status-card open"><span className="register-status-dot"/><div><strong>Register is open</strong><small>Opened {new Date(registerSession.openedAt).toLocaleString()}</small></div></div><div className="register-cash-summary"><div><span>Opening float</span><strong>{money(registerSession.openingCash)}</strong></div><div><span>Expected cash in drawer</span><strong>{money(registerSession.expectedCash)}</strong></div></div>{profile.role !== 'owner' && profile.role !== 'admin' && registerSession.openedBy !== profile.id ? <p className="register-close-note">Only the staff member who opened this register or a manager can close it.</p> : <form className="register-modal-form" onSubmit={closeRegister}><label>Cash counted in drawer<input type="number" min="0" step="0.01" required value={registerCashInput} onChange={event => setRegisterCashInput(event.target.value)} /></label>{cart.length > 0 && <p className="register-close-note">Complete or hold the current sale before closing the register.</p>}<button className="register-close-button" disabled={registerLoading || cart.length > 0}>Close register</button></form>}</> : <><div className="register-status-card closed"><span className="register-status-dot"/><div><strong>Register is closed</strong><small>Open it to begin accepting in-store sales.</small></div></div>{closedRegisterSummary && <div className="register-cash-summary"><div><span>Expected cash</span><strong>{money(closedRegisterSummary.expectedCash)}</strong></div><div><span>Cash counted</span><strong>{money(closedRegisterSummary.closingCash)}</strong></div><div><span>Difference</span><strong>{money(closedRegisterSummary.cashVariance)}</strong></div></div>}<form className="register-modal-form" onSubmit={openRegister}><label>Opening cash float<input type="number" min="0" step="0.01" required value={registerCashInput} onChange={event => setRegisterCashInput(event.target.value)} /></label><button className="register-open-button" disabled={registerLoading}>Open register</button></form></>}</section></div>}
  </main>;
}
