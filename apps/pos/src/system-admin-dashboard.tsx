import { useCallback, useEffect, useState } from 'react';
import './system-admin-dashboard.css';
import { apiFetch } from './api';
import type { PosFeatureSettings } from '../../../packages/contracts/src/index';

type Product = { id: string; name: string; category: string; barcode?: string; price: number; stock: number; imageUrl: string; sizes: string[]; colors: string[] };
type StoreCategory = { slug: string; name: string };
type Order = { id: string; customerName: string; customerEmail: string; channel: 'online' | 'pos'; total: number; status: string; createdAt: string; items: { productName: string; quantity: number }[] };
type Account = { id: string; name: string; email: string; role: string; createdAt: string };
type Activity = { id: string; user: string; role: string; action: string; timestamp: string };
type Health = { status: string; uptimeSeconds: number; nodeVersion: string; memoryUsedMb: number; memoryTotalMb: number; database: string; databaseLatencyMs: number; userCount: number; activityCount: number; pendingAccountCount: number; aiConfigured: boolean; checkedAt: string };
type Section = 'overview' | 'inventory' | 'orders' | 'approvals' | 'activity' | 'settings';
type DashboardRole = 'admin' | 'owner';

const sections: { id: Section; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'orders', label: 'Orders' },
  { id: 'approvals', label: 'Staff approvals' },
  { id: 'activity', label: 'Activity log' },
  { id: 'settings', label: 'POS settings' },
];

export function SystemAdminDashboard({ token, role = 'admin', onSettingsChange }: { token: string; role?: DashboardRole; onSettingsChange?: (settings: PosFeatureSettings) => void }) {
  const isOwner = role === 'owner';
  const visibleSections = isOwner ? sections.map(item => item.id === 'activity' ? { ...item, label: 'Sales activity' } : item) : sections;
  const [section, setSection] = useState<Section>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showProductForm, setShowProductForm] = useState(false);
  const [posSettings, setPosSettings] = useState<PosFeatureSettings>({ barcodeEnabled: false, cashRegisterEnabled: true });

  const api = useCallback(async (path: string, init: RequestInit = {}) => {
    const response = await apiFetch(path, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
    });
    const payload = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.error || `Request failed (${response.status})`);
    return payload;
  }, [token]);

  const reload = useCallback(async () => {
    setLoading(true); setError('');
    try {
      if (section === 'overview') {
        const [orderData, productData] = await Promise.all([api('/api/store/orders'), api('/api/store/products')]);
        setOrders(orderData.orders || []); setProducts(productData.products || []);
        if (isOwner) {
          const [accountData, activityData] = await Promise.all([api('/api/auth/pending-accounts'), api('/api/activity')]);
          setAccounts(accountData.accounts || []); setActivities(Array.isArray(activityData) ? activityData : []); setHealth(null);
        } else {
          setHealth(await api('/api/admin/system/health'));
        }
      } else if (section === 'inventory') {
        const [productData, categoryData] = await Promise.all([api('/api/store/pos-products'), api('/api/store/categories')]);
        setProducts(productData.products || []); setCategories(categoryData.categories || []);
      } else if (section === 'orders') {
        const data = await api('/api/store/orders'); setOrders(data.orders || []);
      } else if (section === 'approvals') {
        const data = await api('/api/auth/pending-accounts'); setAccounts(data.accounts || []);
      } else if (section === 'settings') {
        const data = await api('/api/store/pos-settings'); setPosSettings(data.settings);
      } else {
        const data = await api('/api/activity'); setActivities(Array.isArray(data) ? data : []);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load this section.');
    } finally { setLoading(false); }
  }, [api, isOwner, section]);

  useEffect(() => { void reload(); }, [reload]);

  const mutate = async (operation: () => Promise<unknown>, success: string) => {
    setNotice(''); setError('');
    try { await operation(); setNotice(success); await reload(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'The action could not be completed.'); }
  };

  const approve = (account: Account, approvedRole: 'sales' | 'admin') => mutate(() => api(`/api/auth/pending-accounts/${encodeURIComponent(account.id)}/approve`, { method: 'PUT', body: JSON.stringify({ role: approvedRole }) }), `${account.email} approved as ${approvedRole}.`);
  const reject = (account: Account) => mutate(() => api(`/api/auth/pending-accounts/${encodeURIComponent(account.id)}`, { method: 'DELETE' }), `${account.email} request rejected.`);

  return <section className="sysadmin">
    <div className="sysadmin-title"><div><p className="sysadmin-eyebrow">AURA · {isOwner ? 'OWNER OPERATIONS' : 'SYSTEM ADMINISTRATION'}</p><h2>Operations overview</h2><p>{isOwner ? 'Manage store operations, staff access, and sales activity.' : 'Manage the shared catalog, order flow, and staff access.'}</p></div><button className="sysadmin-button secondary" onClick={() => void reload()} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button></div>
    <nav className="sysadmin-tabs" aria-label={isOwner ? 'Owner operations sections' : 'System administration sections'}>{visibleSections.map(item => <button key={item.id} className={section === item.id ? 'active' : ''} onClick={() => { setSection(item.id); setNotice(''); setError(''); }}>{item.label}{item.id === 'approvals' && (isOwner ? accounts.length : health?.pendingAccountCount || 0) ? <span className="tab-count">{isOwner ? accounts.length : health?.pendingAccountCount}</span> : null}</button>)}</nav>
    {error && <div className="sysadmin-alert error" role="alert">{error}</div>}
    {notice && <div className="sysadmin-alert success" role="status">{notice}</div>}
    {loading && <p className="sysadmin-muted">Loading {sections.find(item => item.id === section)?.label.toLowerCase()}…</p>}
    {!loading && section === 'overview' && <Overview role={role} health={health} products={products} orders={orders} accounts={accounts} activities={activities} />}
    {!loading && section === 'inventory' && <Inventory products={products} categories={categories} api={api} mutate={mutate} showForm={showProductForm} setShowForm={setShowProductForm} />}
    {!loading && section === 'orders' && <Orders orders={orders} api={api} mutate={mutate} />}
    {!loading && section === 'approvals' && <Approvals role={role} accounts={accounts} approve={approve} reject={reject} api={api} mutate={mutate} />}
    {!loading && section === 'activity' && <ActivityLog role={role} items={activities} />}
    {!loading && section === 'settings' && <PosSettingsPanel settings={posSettings} save={async next => {
      setNotice(''); setError('');
      try {
        const data = await api('/api/store/pos-settings', { method: 'PUT', body: JSON.stringify(next) });
        setPosSettings(data.settings); onSettingsChange?.(data.settings); setNotice('POS feature settings saved.'); await reload();
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'POS settings could not be saved.');
        throw reason;
      }
    }} />}
  </section>;
}

function PosSettingsPanel({ settings, save }: { settings: PosFeatureSettings; save: (settings: PosFeatureSettings) => Promise<void> }) {
  const [draft, setDraft] = useState(settings);
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(settings), [settings]);
  return <div className="sysadmin-panel pos-feature-settings"><div className="panel-heading"><div><h3>Optional POS features</h3><p>Choose which tools this store uses. Changes apply to staff registers after they refresh.</p></div></div>
    <label className="pos-feature-option"><span><strong>Cash register tracking</strong><small>Require staff to open a register before sales and track opening float, expected cash, and close count. Close the active register first to record its final cash count.</small></span><input type="checkbox" checked={draft.cashRegisterEnabled} onChange={event => setDraft(current => ({ ...current, cashRegisterEnabled: event.target.checked }))} /></label>
    <label className="pos-feature-option"><span><strong>Barcode lookup</strong><small>Allow a barcode scanner to type into product search. Product barcodes are optional in inventory.</small></span><input type="checkbox" checked={draft.barcodeEnabled} onChange={event => setDraft(current => ({ ...current, barcodeEnabled: event.target.checked }))} /></label>
    <button className="sysadmin-button" disabled={saving || (draft.barcodeEnabled === settings.barcodeEnabled && draft.cashRegisterEnabled === settings.cashRegisterEnabled)} onClick={async () => { setSaving(true); try { await save(draft); } catch { setDraft(settings); } finally { setSaving(false); } }}>{saving ? 'Saving…' : 'Save POS settings'}</button>
  </div>;
}

function Overview({ role, health, products, orders, accounts, activities }: { role: DashboardRole; health: Health | null; products: Product[]; orders: Order[]; accounts: Account[]; activities: Activity[] }) {
  const isOwner = role === 'owner';
  const lowStock = products.filter(product => product.stock < 5).length;
  const unpaidOnline = orders.filter(order => order.channel === 'online' && order.status === 'pending').length;
  const money = (value: number) => `GH₵${Number(value || 0).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return <>
    <div className="sysadmin-metrics">
      <Metric label="Catalog items" value={products.length} detail={`${lowStock} with fewer than 5 in stock`} />
      <Metric label="Orders in view" value={orders.length} detail={`${unpaidOnline} online payments pending`} />
      <Metric label={isOwner ? 'Staff requests' : 'Active accounts'} value={isOwner ? accounts.length : health?.userCount ?? '—'} detail={isOwner ? 'awaiting owner review' : `${health?.pendingAccountCount ?? 0} awaiting approval`} />
      <Metric label={isOwner ? 'Sales activity' : 'Database latency'} value={isOwner ? activities.length : health ? `${health.databaseLatencyMs} ms` : '—'} detail={isOwner ? 'recent recorded actions' : health?.database || 'Status unavailable'} />
    </div>
    <div className="sysadmin-columns">
      <div className="sysadmin-panel"><div className="panel-heading"><div><h3>Recent orders</h3><p>Latest activity across online and POS channels</p></div></div>
        {orders.slice(0, 6).map(order => <div className="data-row" key={order.id}><div><strong>{order.customerName}</strong><small>{order.id} · {order.channel.toUpperCase()} · {new Date(order.createdAt).toLocaleString()}</small></div><div className="row-end"><strong>{money(order.total)}</strong><span className={`status status-${order.status}`}>{order.status}</span></div></div>)}
        {!orders.length && <p className="sysadmin-muted">No orders yet.</p>}
      </div>
      {isOwner ? <div className="sysadmin-panel"><div className="panel-heading"><div><h3>Recent sales activity</h3><p>Owner access is limited to sales team activity.</p></div></div>{activities.slice(0, 6).map(item => <div className="data-row" key={item.id}><div><strong>{item.user}</strong><small>{item.action}</small></div><small>{new Date(item.timestamp).toLocaleString()}</small></div>)}{!activities.length && <p className="sysadmin-muted">No sales activity recorded yet.</p>}</div>
        : <div className="sysadmin-panel"><div className="panel-heading"><div><h3>System health</h3><p>Runtime and service checks</p></div><span className={`status status-${health?.status || 'unknown'}`}>{health?.status || 'unknown'}</span></div>
          <HealthLine label="Database" value={health?.database || '—'} /><HealthLine label="API process uptime" value={health ? `${Math.floor(health.uptimeSeconds / 3600)}h ${Math.floor((health.uptimeSeconds % 3600) / 60)}m` : '—'} /><HealthLine label="Memory used" value={health ? `${health.memoryUsedMb} MB` : '—'} /><HealthLine label="AI assistant" value={health ? health.aiConfigured ? 'Configured' : 'Not configured' : '—'} />
        </div>}
    </div>
  </>;
}

function Metric({ label, value, detail }: { label: string; value: number | string; detail: string }) { return <article className="sysadmin-metric"><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>; }
function HealthLine({ label, value }: { label: string; value: string }) { return <div className="health-line"><span>{label}</span><strong>{value}</strong></div>; }

function Inventory({ products, categories, api, mutate, showForm, setShowForm }: { products: Product[]; categories: StoreCategory[]; api: (path: string, init?: RequestInit) => Promise<any>; mutate: (operation: () => Promise<unknown>, success: string) => Promise<void>; showForm: boolean; setShowForm: (show: boolean) => void }) {
  const [stocks, setStocks] = useState<Record<string, string>>({});
  const [barcodeUpdates, setBarcodeUpdates] = useState<Record<string, string>>({});
  const [categoryUpdates, setCategoryUpdates] = useState<Record<string, string>>({});
  const [form, setForm] = useState({ name: '', description: '', category: categories[0]?.slug || '', barcode: '', price: '', stock: '', sizes: '', colors: '' });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageInputKey, setImageInputKey] = useState(0);
  const [newCategory, setNewCategory] = useState('');
  useEffect(() => {
    if (categories.length && !categories.some(category => category.slug === form.category)) {
      setForm(current => ({ ...current, category: categories[0].slug }));
    }
  }, [categories, form.category]);
  const saveStock = (product: Product) => mutate(() => api(`/api/store/products/${encodeURIComponent(product.id)}`, { method: 'PUT', body: JSON.stringify({ stock: Number(stocks[product.id] ?? product.stock) }) }), `${product.name} stock updated.`);
  const saveBarcode = (product: Product) => mutate(() => api(`/api/store/products/${encodeURIComponent(product.id)}`, { method: 'PUT', body: JSON.stringify({ barcode: barcodeUpdates[product.id] ?? product.barcode ?? '' }) }), `${product.name} barcode updated.`);
  const saveCategory = (product: Product) => mutate(() => api(`/api/store/products/${encodeURIComponent(product.id)}`, { method: 'PUT', body: JSON.stringify({ category: categoryUpdates[product.id] ?? product.category }) }), `${product.name} moved to its new category.`);
  const encodeImage = async (file: File) => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    return btoa(binary);
  };
  const create = (event: React.FormEvent) => {
    event.preventDefault();
    if (!imageFile) return;
    void mutate(async () => {
      const image = await api('/api/store/uploads/product-image', { method: 'POST', body: JSON.stringify({ contentType: imageFile.type, base64: await encodeImage(imageFile) }) });
      return api('/api/store/products', { method: 'POST', body: JSON.stringify({ ...form, price: Number(form.price), stock: Number(form.stock), imageUrl: image.url, sizes: form.sizes.split(',').map(v => v.trim()).filter(Boolean), colors: form.colors.split(',').map(v => v.trim()).filter(Boolean), tags: [] }) });
    }, `${form.name} added to the catalog.`).then(() => { setForm({ name: '', description: '', category: categories[0]?.slug || '', barcode: '', price: '', stock: '', sizes: '', colors: '' }); setImageFile(null); setImageInputKey(key => key + 1); setShowForm(false); });
  };
  const addCategory = (event: React.FormEvent) => {
    event.preventDefault();
    const name = newCategory.trim();
    if (!name) return;
    void mutate(() => api('/api/store/categories', { method: 'POST', body: JSON.stringify({ name }) }), `${name} category added.`).then(() => setNewCategory(''));
  };
  const deleteCategory = (category: StoreCategory) => mutate(() => api(`/api/store/categories/${encodeURIComponent(category.slug)}`, { method: 'DELETE' }), `${category.name} category deleted.`);
  return <div className="sysadmin-panel"><div className="panel-heading"><div><h3>Product inventory</h3><p>Stock changes are shared with the customer website.</p></div><button className="sysadmin-button" onClick={() => setShowForm(!showForm)}>{showForm ? 'Close form' : 'Add product'}</button></div>
    <div className="category-manager"><div><h4>Categories</h4><p>Add categories for new products. A category can be removed after its products are moved elsewhere.</p></div><form className="category-add" onSubmit={addCategory}><input required maxLength={80} value={newCategory} onChange={e => setNewCategory(e.target.value)} placeholder="New category name" aria-label="New category name" /><button className="sysadmin-button">Add category</button></form><div className="category-list">{categories.map(category => <div className="category-chip" key={category.slug}><span>{category.name}</span><button type="button" className="sysadmin-button danger" onClick={() => void deleteCategory(category)} aria-label={`Delete ${category.name} category`}>Delete</button></div>)}{!categories.length && <p className="sysadmin-muted">No categories yet. Add one to start creating products.</p>}</div></div>
    {showForm && <form className="product-form" onSubmit={create}><label>Product name<input required maxLength={160} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label><label>Category<select required value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{categories.map(category => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></label><label>Barcode (optional)<input maxLength={80} value={form.barcode} onChange={e => setForm({ ...form, barcode: e.target.value })} placeholder="Scan or enter barcode" /></label><label>Price (GH₵)<input required type="number" min="0" step="0.01" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></label><label>Starting stock<input required type="number" min="0" step="1" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} /></label><label>Sizes, comma-separated<input value={form.sizes} onChange={e => setForm({ ...form, sizes: e.target.value })} placeholder="S, M, L" /></label><label>Colors, comma-separated<input value={form.colors} onChange={e => setForm({ ...form, colors: e.target.value })} placeholder="Olive, Cream" /></label><label className="wide">Product image<input key={imageInputKey} required type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { const file = e.target.files?.[0] || null; setImageFile(file && file.size <= 2 * 1024 * 1024 ? file : null); if (file && file.size > 2 * 1024 * 1024) e.currentTarget.setCustomValidity('Choose an image no larger than 2 MB.'); else e.currentTarget.setCustomValidity(''); }} />{imageFile && <small>{imageFile.name} · {(imageFile.size / 1024).toFixed(0)} KB</small>}<small>PNG, JPG, or WebP; maximum 2 MB. The image uploads to the shared product image library.</small></label><label className="wide">Description<textarea maxLength={4000} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label><button className="sysadmin-button" disabled={!categories.length}>Save product</button></form>}
    <div className="table-scroll"><table><thead><tr><th>Product</th><th>Barcode</th><th>Category</th><th>Price</th><th>Stock</th><th>Update stock</th><th>Move category</th></tr></thead><tbody>{products.map(product => <tr key={product.id}><td><strong>{product.name}</strong><small>{product.id}</small></td><td><div className="stock-editor"><input maxLength={80} value={barcodeUpdates[product.id] ?? product.barcode ?? ''} onChange={e => setBarcodeUpdates({ ...barcodeUpdates, [product.id]: e.target.value })} aria-label={`Barcode for ${product.name}`} placeholder="Optional" /><button className="sysadmin-button secondary" disabled={(barcodeUpdates[product.id] ?? product.barcode ?? '') === (product.barcode ?? '')} onClick={() => saveBarcode(product)}>Save</button></div></td><td>{categories.find(category => category.slug === product.category)?.name || product.category}</td><td>GH₵{product.price.toFixed(2)}</td><td><span className={product.stock < 5 ? 'stock-low' : ''}>{product.stock}</span></td><td><div className="stock-editor"><input type="number" min="0" step="1" value={stocks[product.id] ?? String(product.stock)} onChange={e => setStocks({ ...stocks, [product.id]: e.target.value })} aria-label={`New stock for ${product.name}`} /><button className="sysadmin-button secondary" onClick={() => saveStock(product)}>Save</button></div></td><td><div className="stock-editor"><select value={categoryUpdates[product.id] ?? product.category} onChange={e => setCategoryUpdates({ ...categoryUpdates, [product.id]: e.target.value })} aria-label={`New category for ${product.name}`}>{categories.map(category => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select><button className="sysadmin-button secondary" disabled={!categories.length || (categoryUpdates[product.id] ?? product.category) === product.category} onClick={() => saveCategory(product)}>Save</button></div></td></tr>)}</tbody></table></div>
  </div>;
}

function Orders({ orders, api, mutate }: { orders: Order[]; api: (path: string, init?: RequestInit) => Promise<any>; mutate: (operation: () => Promise<unknown>, success: string) => Promise<void> }) {
  const allowedNext = (order: Order) => order.channel === 'online' && order.status === 'pending' ? ['pending', 'cancelled'] : ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];
  return <div className="sysadmin-panel"><div className="panel-heading"><div><h3>All orders</h3><p>Online and in-store orders from the shared order book.</p></div></div><div className="table-scroll"><table><thead><tr><th>Order</th><th>Customer</th><th>Channel</th><th>Total</th><th>Status</th><th>Update</th></tr></thead><tbody>{orders.map(order => <tr key={order.id}><td><strong>{order.id}</strong><small>{new Date(order.createdAt).toLocaleString()}</small></td><td>{order.customerName}<small>{order.customerEmail}</small></td><td>{order.channel}</td><td>GH₵{order.total.toFixed(2)}</td><td><span className={`status status-${order.status}`}>{order.status}</span></td><td><select value={order.status} onChange={event => { const status = event.target.value; void mutate(() => api(`/api/store/orders/${encodeURIComponent(order.id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }), `Order ${order.id} updated.`); }}>{allowedNext(order).map(status => <option key={status}>{status}</option>)}</select></td></tr>)}</tbody></table></div>{!orders.length && <p className="sysadmin-muted">No orders to show.</p>}</div>;
}

function Approvals({ role, accounts, approve, reject, api, mutate }: { role: DashboardRole; accounts: Account[]; approve: (account: Account, role: 'sales' | 'admin') => void; reject: (account: Account) => void; api: (path: string, init?: RequestInit) => Promise<any>; mutate: (operation: () => Promise<unknown>, success: string) => Promise<void> }) {
  const isOwner = role === 'owner';
  const [invite, setInvite] = useState({ name: '', email: '', role: 'sales' as 'sales' | 'customer' });
  const [showInvite, setShowInvite] = useState(false);
  const sendInvite = (event: React.FormEvent) => {
    event.preventDefault();
    void mutate(() => api('/api/admin/create-account', { method: 'POST', body: JSON.stringify(invite) }), `Invite sent to ${invite.email}.`).then(() => { setInvite({ name: '', email: '', role: 'sales' }); setShowInvite(false); });
  };
  return <div className="sysadmin-panel"><div className="panel-heading"><div><h3>{isOwner ? 'Staff approvals and invitations' : 'Staff access'}</h3><p>{isOwner ? 'Invite and approve sales staff. They will set their own password from the email link.' : 'Review requests or send an invite. New users set their own password from the email link.'}</p></div><button className="sysadmin-button" onClick={() => setShowInvite(!showInvite)}>{showInvite ? 'Close invite' : 'Invite staff'}</button></div>
    {showInvite && <form className="product-form" onSubmit={sendInvite}><label>Full name<input required value={invite.name} onChange={event => setInvite({ ...invite, name: event.target.value })} /></label><label>Email<input required type="email" value={invite.email} onChange={event => setInvite({ ...invite, email: event.target.value })} /></label>{!isOwner && <label>Role<select value={invite.role} onChange={event => setInvite({ ...invite, role: event.target.value as 'sales' | 'customer' })}><option value="sales">Sales staff</option><option value="customer">Customer</option></select></label>}{isOwner && <p className="sysadmin-muted">Invited role: Sales staff</p>}<button className="sysadmin-button">Send invite</button></form>}
    <h4 className="subsection-title">Pending staff requests</h4>{accounts.map(account => <div className="data-row" key={account.id}><div><strong>{account.name}</strong><small>{account.email} · Requested {new Date(account.createdAt).toLocaleDateString()}</small></div><div className="row-actions"><button className="sysadmin-button" onClick={() => approve(account, 'sales')}>Approve sales</button>{!isOwner && <button className="sysadmin-button secondary" onClick={() => approve(account, 'admin')}>Approve admin</button>}<button className="sysadmin-button danger" onClick={() => reject(account)}>Reject</button></div></div>)}{!accounts.length && <p className="sysadmin-muted">No staff requests waiting for review.</p>}
  </div>;
}

function ActivityLog({ role, items }: { role: DashboardRole; items: Activity[] }) { const isOwner = role === 'owner'; return <div className="sysadmin-panel"><div className="panel-heading"><div><h3>{isOwner ? 'Sales activity' : 'Recent activity'}</h3><p>{isOwner ? 'Activity from sales staff.' : 'Latest 200 recorded actions.'}</p></div></div>{items.map(item => <div className="data-row" key={item.id}><div><strong>{item.user} <span className="role-chip">{item.role}</span></strong><small>{item.action}</small></div><small>{new Date(item.timestamp).toLocaleString()}</small></div>)}{!items.length && <p className="sysadmin-muted">No activity recorded.</p>}</div>; }
