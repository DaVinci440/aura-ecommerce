import React, { Suspense, useEffect, useMemo, useState } from 'react';
import type { CatalogProduct, SessionProfile } from '../../../packages/contracts/src/index';

const SystemAdminDashboard = React.lazy(() => import('./system-admin-dashboard').then(module => ({ default: module.SystemAdminDashboard })));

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
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [workspace, setWorkspace] = useState<'pos' | 'admin'>('pos');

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

  const filtered = useMemo(() => products.filter(product => `${product.id} ${product.name} ${product.category}`.toLowerCase().includes(query.trim().toLowerCase())), [products, query]);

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

  return <main className="pos"><header><div><p>AURA · STAFF OPERATIONS</p><h1>{workspace === 'admin' ? 'System Admin' : 'Store POS'}</h1><span>Signed in as {profile.name}</span></div><div className="pos-header-actions">{profile.role === 'admin' && <button className="workspace-switch" onClick={() => setWorkspace(workspace === 'admin' ? 'pos' : 'admin')}>{workspace === 'admin' ? 'Open POS' : 'System Admin'}</button>}<button onClick={async () => { const supabase = await getSupabaseClient(); await supabase?.auth.signOut(); sessionStorage.removeItem('aura_staff_token'); setProfile(null); }}>Sign out</button></div></header>{workspace === 'admin' && profile.role === 'admin' ? <Suspense fallback={<p className="sysadmin-muted">Loading system administration…</p>}><SystemAdminDashboard token={sessionStorage.getItem('aura_staff_token') || ''} /></Suspense> : <section className="register"><div className="catalog"><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by name, SKU or scan code" aria-label="Find a product" /><div className="products">{filtered.map(product => <article key={product.id}><img src={product.imageUrl} alt="" /><h2>{product.name}</h2><p>GH₵{product.price.toFixed(2)} · {product.stock} in stock</p></article>)}</div></div><aside><h2>Current sale</h2><p>The catalog is connected to the shared API. Cart and checkout are the next POS milestone.</p></aside></section>}</main>;
}
