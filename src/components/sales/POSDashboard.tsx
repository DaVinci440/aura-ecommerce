import React, { useMemo, useRef, useState } from 'react';
import { Barcode, CheckCircle2, CreditCard, ExternalLink, Minus, Plus, Search, ShoppingCart, Smartphone, Trash2, Wallet, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { CartItem, PaymentMethod, Product, ProductColor, ProductSize } from '../../types';
import { formatPrice } from '../../utils/currency';

export const POSDashboard: React.FC = () => {
  const { currentUser, products, createPOSOrder, showNotification, refreshProducts } = useStore() as any;
  const [query, setQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountReceived, setAmountReceived] = useState('');
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerEmail, setCustomerEmail] = useState('walkin@aura.local');
  const [completedId, setCompletedId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const filtered = useMemo(() => products.filter((p: Product) => `${p.id} ${p.name} ${p.category} ${(p.tags||[]).join(' ')}`.toLowerCase().includes(query.trim().toLowerCase())), [products, query]);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = Number((subtotal * 0.20 / 1.20).toFixed(2));
  const vat = Number((tax * 0.75).toFixed(2));
  const nhil = Number((tax * 0.125).toFixed(2));
  const getfund = Number((tax - vat - nhil).toFixed(2));
  const total = subtotal;
  const received = Number(amountReceived || 0);
  const change = Math.max(0, received - total);

  if (!['sales','admin','owner'].includes(currentUser?.role || '')) return null;

  const addProduct = (product: Product) => {
    if (product.stock < 1) return showNotification('This product is out of stock.', 'error');
    setCart(prev => {
      const existing = prev.find(i => i.productId === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map(i => i.id === existing.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      const size = (product.sizes[0] || 'M') as ProductSize;
      const color = (product.colors[0] || 'Noir') as ProductColor;
      return [...prev, { id: `pos_${product.id}_${size}_${color}`, productId: product.id, product, size, color, quantity: 1, price: product.price }];
    });
  };

  const changeQty = (id: string, delta: number) => setCart(prev => prev.flatMap(i => {
    if (i.id !== id) return [i];
    const next = i.quantity + delta;
    return next <= 0 ? [] : next > i.product.stock ? [i] : [{ ...i, quantity: next }];
  }));

  const handleProductSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const scannedCode = query.trim().toLowerCase();
    if (!scannedCode) return;
    const match = products.find((product: Product) => product.id.toLowerCase() === scannedCode)
      || products.find((product: Product) => product.name.trim().toLowerCase() === scannedCode);
    if (!match) return showNotification('No product matches that scan. Search by name or scan the product ID.', 'error');
    addProduct(match);
    setQuery('');
    searchInputRef.current?.focus();
  };

  const completeSale = async () => {
    if (!cart.length) return showNotification('Add at least one product to the POS cart.', 'error');
    if (paymentMethod === 'cash' && received < total) return showNotification(`Cash received is ${formatPrice(received)}. The total is ${formatPrice(total)}.`, 'error');
    setProcessing(true);
    try {
      const order = await createPOSOrder({ customerName, customerEmail, paymentMethod, paymentDetails: { transactionId: `POS-${Date.now()}` }, items: cart });
      setCompletedId(order.id); setCart([]); setAmountReceived(''); await refreshProducts();
      showNotification(`${order.id} completed. Inventory updated across Aura.`, 'success');
    } catch (e) { showNotification(e instanceof Error ? e.message : 'Could not complete sale.', 'error'); }
    finally { setProcessing(false); }
  };

  return <div className="max-w-375 mx-auto px-4 sm:px-6 lg:px-8 py-6">
    <div className="bg-slate-950 text-white rounded-2xl p-5 mb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div><p className="text-xs uppercase tracking-[0.2em] text-indigo-300 font-semibold">Store front POS</p><h1 className="text-2xl sm:text-3xl font-serif font-bold mt-1">Point of Sale</h1><p className="text-xs text-slate-400 mt-1">Every completed sale updates the same inventory used by the online store.</p></div>
      <div className="flex flex-wrap items-center gap-3"><div className="flex items-center gap-2 text-xs"><span className="w-2 h-2 rounded-full bg-emerald-400"/>Live inventory sync</div><a href={import.meta.env.DEV ? 'http://localhost:5174/shop/' : '/shop/'} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs text-indigo-200 transition hover:bg-slate-800"><ExternalLink className="h-3.5 w-3.5"/>Open customer website</a></div>
    </div>
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_430px] gap-5">
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-200 flex gap-3"><div className="relative flex-1"><Search className="absolute left-3 top-3.5 w-4 h-4 text-slate-400"/><input ref={searchInputRef} value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={handleProductSearchKeyDown} placeholder="Search by name or scan product ID…" aria-label="Search or scan products" className="w-full pl-9 pr-3 py-2.5 border rounded-xl text-sm"/></div><button type="button" onClick={()=>searchInputRef.current?.focus()} aria-label="Focus barcode scanner input" title="Focus scanner input, then scan a product ID" className="px-3 border rounded-xl text-slate-600 hover:border-indigo-400 hover:text-indigo-700"><Barcode className="w-5 h-5"/></button></div>
        <div className="p-4 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[70vh] overflow-y-auto">
          {filtered.map((p:Product)=><button key={p.id} onClick={()=>addProduct(p)} className="text-left border border-slate-200 rounded-xl overflow-hidden hover:border-indigo-400 hover:shadow-md transition bg-white disabled:opacity-50" disabled={p.stock===0}>
            <img src={p.imageUrl} className="w-full h-36 object-cover"/><div className="p-3"><p className="text-xs font-semibold text-slate-900 line-clamp-2">{p.name}</p><p className="text-sm font-bold text-indigo-700 mt-1">{formatPrice(p.price)}</p><p className={`text-[10px] mt-1 ${p.stock<5?'text-rose-600':'text-slate-500'}`}>{p.stock} in stock</p></div>
          </button>)}
        </div>
      </section>
      <aside className="bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col min-h-150">
        <div className="p-4 border-b flex items-center justify-between"><div><h2 className="font-serif font-bold text-lg">Current Sale</h2><p className="text-[11px] text-slate-500">Cashier: {currentUser?.name}</p></div><ShoppingCart className="w-5 h-5 text-indigo-600"/></div>
        <div className="flex-1 p-4 space-y-3 overflow-y-auto">{cart.map(i=><div key={i.id} className="flex gap-3 border-b pb-3"><img src={i.product.imageUrl} className="w-12 h-14 rounded-lg object-cover"/><div className="flex-1 min-w-0"><p className="text-xs font-semibold truncate">{i.product.name}</p><p className="text-xs text-slate-500">{formatPrice(i.price)}</p><div className="flex items-center gap-2 mt-2"><button onClick={()=>changeQty(i.id,-1)} className="w-6 h-6 rounded bg-slate-100"><Minus className="w-3 h-3 mx-auto"/></button><span className="text-xs font-semibold">{i.quantity}</span><button onClick={()=>changeQty(i.id,1)} className="w-6 h-6 rounded bg-slate-100"><Plus className="w-3 h-3 mx-auto"/></button></div></div><button onClick={()=>setCart(prev=>prev.filter(x=>x.id!==i.id))} className="text-slate-400 hover:text-rose-600"><Trash2 className="w-4 h-4"/></button></div>)}{!cart.length&&<div className="h-48 flex flex-col items-center justify-center text-slate-400"><ShoppingCart className="w-10 h-10 mb-2"/><p className="text-sm">Cart is empty</p></div>}</div>
        <div className="p-4 border-t space-y-3"><div className="grid grid-cols-2 gap-2"><input value={customerName} onChange={e=>setCustomerName(e.target.value)} className="border rounded-lg px-3 py-2 text-xs" placeholder="Customer name"/><input value={customerEmail} onChange={e=>setCustomerEmail(e.target.value)} className="border rounded-lg px-3 py-2 text-xs" placeholder="Customer email"/></div>
          <div className="grid grid-cols-3 gap-2">{(['cash','mobile_money','card'] as PaymentMethod[]).map(m=><button key={m} onClick={()=>setPaymentMethod(m)} className={`py-2 rounded-lg border text-[11px] font-semibold ${paymentMethod===m?'bg-indigo-600 text-white border-indigo-600':'bg-white text-slate-600'}`}>{m==='cash'?<Wallet className="w-4 h-4 mx-auto mb-1"/>:m==='card'?<CreditCard className="w-4 h-4 mx-auto mb-1"/>:<Smartphone className="w-4 h-4 mx-auto mb-1"/>}{m.replace('_',' ')}</button>)}</div>
          {paymentMethod==='cash'&&<div><label className="text-[10px] text-slate-500">Cash received</label><input type="number" min="0" value={amountReceived} onChange={e=>setAmountReceived(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="0.00"/></div>}
          <div className="bg-slate-50 rounded-xl p-3 space-y-1 text-xs"><div className="flex justify-between"><span>Subtotal</span><b>{formatPrice(subtotal)}</b></div><div className="flex justify-between"><span>VAT included (15%)</span><b>{formatPrice(vat)}</b></div><div className="flex justify-between"><span>NHIL included (2.5%)</span><b>{formatPrice(nhil)}</b></div><div className="flex justify-between"><span>GETFund included (2.5%)</span><b>{formatPrice(getfund)}</b></div><div className="flex justify-between text-base pt-2 border-t mt-2"><span>Total</span><b>{formatPrice(total)}</b></div>{paymentMethod==='cash'&&<div className="flex justify-between text-emerald-700"><span>Change</span><b>{formatPrice(change)}</b></div>}</div>
          <button disabled={processing||!cart.length} onClick={completeSale} className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-bold">{processing?'Processing...':`Complete ${formatPrice(total)} Sale`}</button>
          {completedId&&<div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 rounded-lg p-3"><CheckCircle2 className="w-4 h-4"/> {completedId} completed and inventory synchronized.</div>}
        </div>
      </aside>
    </div>
  </div>;
};
