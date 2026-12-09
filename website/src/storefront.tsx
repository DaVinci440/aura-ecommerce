import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Paystack from '@paystack/inline-js';
import { ArrowDown, ArrowRight, Check, ChevronDown, Heart, MapPin, Menu, MessageCircle, Minus, Phone, Plus, Search, Send, ShoppingBag, Truck, X } from 'lucide-react';
import heroImage from './assets/ohemaaba-profile.jpg';
import storyImage from './assets/our-story.jpg';

type Product = {
  id: string; name: string; description: string; category: string; sizes: string[]; colors: string[];
  price: number; stock: number; imageUrl: string; secondaryImages?: string[]; rating?: number; tags?: string[];
  isFeatured?: boolean; isNewArrival?: boolean;
};
type CartItem = { product: Product; size: string; color: string; quantity: number };
type StoreCategory = { slug: string; name: string };
type StorePage = 'home' | 'contact' | 'track-order' | 'preorder';
type TrackedOrder = {
  id: string;
  status: 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';
  paymentStatus: string;
  createdAt: string;
  updatedAt: string;
  subtotal: number;
  shipping: number;
  total: number;
  items: Array<{ productName: string; quantity: number; size: string | null; color: string | null }>;
};
const money = (value: number) => `GH₵${Number(value || 0).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const apiBaseUrl = String(import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
const apiUrl = (path: string) => `${apiBaseUrl}${path}`;
const whatsappUrl = (message: string) => `https://wa.me/233552867632?text=${encodeURIComponent(message)}`;
const storePageFromPath = (pathname: string): StorePage => {
  const path = pathname.replace(/\/+$/, '');
  if (path.endsWith('/contact')) return 'contact';
  if (path.endsWith('/track-order')) return 'track-order';
  if (path.endsWith('/preorder')) return 'preorder';
  return 'home';
};

export function Storefront() {
  const [activePage, setActivePage] = useState<StorePage>(() => storePageFromPath(window.location.pathname));
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '', street: '', city: '', region: '', specialInstructions: '' });
  const [deliveryMethod, setDeliveryMethod] = useState<'delivery' | 'pickup'>('delivery');
  const [method, setMethod] = useState<'card' | 'mobile_money'>('mobile_money');
  const [trackingDetails, setTrackingDetails] = useState({ orderId: '', email: '' });
  const [trackingOrder, setTrackingOrder] = useState<TrackedOrder | null>(null);
  const [trackingBusy, setTrackingBusy] = useState(false);
  const [trackingError, setTrackingError] = useState('');
  const [contactDetails, setContactDetails] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [preOrderDetails, setPreOrderDetails] = useState({ name: '', phone: '', product: '', notes: '' });

  const navigateToPage = (page: StorePage) => {
    const path = page === 'home' ? '/shop/' : `/shop/${page}`;
    if (window.location.pathname !== path) window.history.pushState({}, '', path);
    setActivePage(page);
    setMobileMenu(false);
    setSelected(null);
    setCartOpen(false);
    setCheckoutOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToCollection = (nextCategory = category) => {
    setCategory(nextCategory);
    if (activePage === 'home') {
      document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    navigateToPage('home');
    window.setTimeout(() => document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' }), 0);
  };

  useEffect(() => {
    const onPopState = () => {
      setActivePage(storePageFromPath(window.location.pathname));
      setMobileMenu(false);
      setSelected(null);
      setCartOpen(false);
      setCheckoutOpen(false);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const response = await fetch(apiUrl('/api/store/products'));
      if (!response.ok) throw new Error('We could not load the collection. Please try again.');
      const data = await response.json();
      setProducts(Array.isArray(data.products) ? data.products : []);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'We could not load the collection.');
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (activePage !== 'home') return;
    void loadProducts();
    fetch(apiUrl('/api/store/categories')).then(async response => {
      if (!response.ok) throw new Error('Categories are unavailable');
      const data = await response.json();
      setCategories(Array.isArray(data.categories) ? data.categories : []);
    }).catch(error => {
      setCategories([]);
      setNotice(error instanceof Error ? error.message : 'Categories are unavailable.');
    });
    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') === 'success') setNotice(`Payment confirmed. Order ${params.get('order') || ''} is being prepared.`);
    if (params.get('payment') === 'failed') setNotice('Payment was not completed. If you were charged, please contact the store.');
    if (params.has('payment')) window.history.replaceState({}, '', window.location.pathname);
  }, [activePage]);

  const filtered = useMemo(() => products.filter(product => {
    const inCategory = category === 'all' || product.category === category;
    const term = search.trim().toLowerCase();
    const inSearch = !term || [product.name, product.description, ...(product.tags || [])].join(' ').toLowerCase().includes(term);
    return inCategory && inSearch;
  }), [products, category, search]);
  const categoryLabel = (slug: string) => categories.find(item => item.slug === slug)?.name
    || slug.replace(/[-_]/g, ' ').replace(/\b\w/g, character => character.toUpperCase());
  const productCategories = [...new Set(products.map(product => product.category))].sort();
  const categoryOptions = [
    { slug: 'all', name: 'All pieces' },
    ...productCategories.map(slug => ({ slug, name: categoryLabel(slug) })),
  ];
  const dressesCategory = categoryOptions.find(item => item.slug !== 'all'
    && (item.slug.toLowerCase().includes('dress') || item.name.toLowerCase().includes('dress')))?.slug
    || categories.find(item => item.slug.toLowerCase().includes('dress') || item.name.toLowerCase().includes('dress'))?.slug
    || 'dresses';
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const shipping = deliveryMethod === 'pickup' || subtotal >= 150 ? 0 : cart.length ? 15 : 0;
  const tax = Number((subtotal * 0.20 / 1.20).toFixed(2));
  const total = subtotal + shipping;
  const trackingStatusIndex = trackingOrder ? ['pending', 'paid', 'shipped', 'delivered'].indexOf(trackingOrder.status) : -1;

  const addToCart = (product: Product, selectedSize = product.sizes[0] || 'One size', selectedColor = product.colors[0] || 'Default') => {
    if (product.stock < 1) return;
    setCart(previous => {
      const existing = previous.find(item => item.product.id === product.id && item.size === selectedSize && item.color === selectedColor);
      if (existing) return previous.map(item => item === existing ? { ...item, quantity: Math.min(item.quantity + 1, product.stock) } : item);
      return [...previous, { product, size: selectedSize, color: selectedColor, quantity: 1 }];
    });
    setSelected(null);
    setNotice('Added to your bag');
  };
  const changeQuantity = (index: number, delta: number) => setCart(previous => previous.map((item, i) => i === index ? { ...item, quantity: Math.max(1, Math.min(item.quantity + delta, item.product.stock)) } : item));

  const trackOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (trackingBusy) return;
    setTrackingBusy(true);
    setTrackingError('');
    setTrackingOrder(null);
    try {
      const response = await fetch(apiUrl('/api/store/orders/track'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: trackingDetails.orderId.trim(), email: trackingDetails.email.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'We could not find an order matching those details.');
      setTrackingOrder(data.order as TrackedOrder);
    } catch (error) {
      setTrackingError(error instanceof Error ? error.message : 'Order tracking is temporarily unavailable.');
    } finally {
      setTrackingBusy(false);
    }
  };

  const sendContactMessage = (event: FormEvent) => {
    event.preventDefault();
    const message = [
      'Hello Ohemaaba,',
      `Name: ${contactDetails.name}`,
      `Email: ${contactDetails.email}`,
      `Phone: ${contactDetails.phone || 'Not provided'}`,
      `Topic: ${contactDetails.subject}`,
      `Message: ${contactDetails.message}`,
    ].join('\n');
    window.open(whatsappUrl(message), '_blank', 'noopener,noreferrer');
  };

  const sendPreOrderRequest = (event: FormEvent) => {
    event.preventDefault();
    const message = [
      'Hello Ohemaaba, I have a pre-order enquiry.',
      `Name: ${preOrderDetails.name}`,
      `Phone: ${preOrderDetails.phone}`,
      `Item: ${preOrderDetails.product}`,
      `Details: ${preOrderDetails.notes || 'No extra details'}`,
    ].join('\n');
    window.open(whatsappUrl(message), '_blank', 'noopener,noreferrer');
  };

  const placeOrder = async (event: FormEvent) => {
    event.preventDefault();
    if (!cart.length || busy) return;
    setBusy(true);
    try {
      const response = await fetch(apiUrl('/api/store/orders'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'online', customerName: customer.name, customerEmail: customer.email,
          paymentMethod: method, deliveryMethod, shipping, taxRate: 0.20, discount: 0,
          shippingAddress: {
            fullName: customer.name,
            phone: customer.phone,
            street: deliveryMethod === 'delivery' ? customer.street : '',
            city: deliveryMethod === 'delivery' ? customer.city : '',
            state: deliveryMethod === 'delivery' ? customer.region : '',
            country: 'Ghana',
            deliveryMethod,
            specialInstructions: customer.specialInstructions,
          },
          items: cart.map(item => ({ productId: item.product.id, size: item.size, color: item.color, quantity: item.quantity })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not start checkout.');
      if (data.accessCode) {
        setCheckoutOpen(false);
        const popup = new Paystack();
        popup.resumeTransaction(data.accessCode, {
          onSuccess: transaction => window.location.assign(apiUrl(`/api/store/payments/paystack/callback?reference=${encodeURIComponent(transaction.reference)}`)),
          onCancel: () => { setBusy(false); setNotice('Payment was cancelled. Your bag is still saved.'); },
          onError: error => { setBusy(false); setNotice(error.message || 'Paystack checkout could not be opened.'); },
        });
        return;
      }
      if (data.paymentUrl) { window.location.assign(data.paymentUrl); return; }
      throw new Error('Payment provider did not return a checkout link.');
    } catch (error) {
      setBusy(false);
      setNotice(error instanceof Error ? error.message : 'Checkout could not be started.');
    }
  };

  return <div className="min-h-screen">
    <div className="bg-[#28352d] px-4 py-2 text-center text-[11px] font-medium tracking-[.14em] text-white">MADE WITH CARE IN GHANA</div>
    <header className="sticky top-0 z-30 border-b border-[#e8e4dc] bg-[#f8f7f4]/95 backdrop-blur">
      <div className="mx-auto flex h-[76px] max-w-[1400px] items-center justify-between px-5 md:px-10">
        <button className="md:hidden" aria-label="Open menu" onClick={() => setMobileMenu(!mobileMenu)}>{mobileMenu ? <X /> : <Menu />}</button>
        <a href="/shop/" onClick={event => { event.preventDefault(); navigateToPage('home'); }} className="text-center leading-tight"><span className="block font-serif text-[21px] tracking-[.05em]">OHEMAABA</span><span className="mt-1 block text-[9px] tracking-[.31em] text-[#827c72]">MODEST &amp; STYLISH</span></a>
        <nav className="hidden items-center gap-6 text-[11px] tracking-[.08em] lg:flex">
          <button onClick={() => navigateToCollection('all')}>SHOP</button>
          <button onClick={() => navigateToCollection(dressesCategory)}>DRESSES</button>
          <a href="/shop/preorder" onClick={event => { event.preventDefault(); navigateToPage('preorder'); }}>PRE-ORDER</a>
          <a href="/shop/track-order" onClick={event => { event.preventDefault(); navigateToPage('track-order'); }}>TRACK ORDER</a>
          <a href="/shop/contact" onClick={event => { event.preventDefault(); navigateToPage('contact'); }}>CONTACT</a>
        </nav>
        <div className="flex items-center gap-4">{activePage === 'home' && <label className="hidden items-center gap-2 border-b border-[#d8d2c8] pb-1 md:flex"><Search className="h-4 w-4 text-[#7d776d]" /><input value={search} onChange={event => { setSearch(event.target.value); document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' }); }} placeholder="Search pieces" className="w-24 bg-transparent text-xs outline-none placeholder:text-[#999188]" /></label>}<button onClick={() => setCartOpen(true)} className="relative p-2" aria-label={`Shopping bag, ${count} items`}><ShoppingBag className="h-5 w-5" />{count > 0 && <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#28352d] px-1 text-[9px] text-white">{count}</span>}</button></div>
      </div>
      {mobileMenu && <div className="border-t border-[#e8e4dc] px-5 py-4 md:hidden">{categoryOptions.map(item => <button key={item.slug} className="block py-2 text-sm" onClick={() => navigateToCollection(item.slug)}>{item.name}</button>)}{([['Pre-order', 'preorder'], ['Track order', 'track-order'], ['Contact', 'contact']] as const).map(([label, page]) => <a key={page} href={`/shop/${page}`} className="block py-2 text-sm" onClick={event => { event.preventDefault(); navigateToPage(page); }}>{label}</a>)}</div>}
    </header>

    {notice && <div className="fixed right-4 top-24 z-50 max-w-sm rounded-xl bg-[#28352d] px-5 py-3 text-sm text-white shadow-xl" role="status">{notice}<button onClick={() => setNotice('')} className="ml-4 text-white/70" aria-label="Dismiss"><X className="inline h-4 w-4" /></button></div>}

    <main>
      {activePage === 'home' && <>
      <section className="relative isolate min-h-[590px] overflow-hidden bg-[#e9e4db] md:min-h-[690px]">
        <img src={heroImage} alt="Ohemaaba wearing a colourful modest fashion design" className="absolute inset-0 h-full w-full object-cover object-[center_20%]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#171b18]/75 via-[#171b18]/30 to-transparent" />
        <div className="relative mx-auto flex min-h-[590px] max-w-[1400px] items-center px-7 md:min-h-[690px] md:px-16">
          <div className="max-w-[570px] text-white"><div className="mb-6 text-[10px] tracking-[.32em] text-[#eee0c9]">THOUGHTFULLY MADE · BEAUTIFULLY WORN</div><h1 className="font-serif text-[48px] font-medium leading-[1.06] sm:text-[64px] lg:text-[76px]">Elegance in<br /><i className="font-normal">every detail.</i></h1><p className="mt-6 max-w-[420px] text-[14px] leading-7 text-white/85 md:text-base">Considered pieces for the way you move through the world. Designed for confidence, comfort, and your own quiet kind of statement.</p><button onClick={() => document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' })} className="mt-9 inline-flex items-center gap-3 bg-[#f8f7f4] px-7 py-4 text-[11px] font-semibold tracking-[.14em] text-[#28241f] transition hover:bg-[#e6ded0]">DISCOVER THE COLLECTION <ArrowRight className="h-4 w-4" /></button></div>
        </div>
        <div className="absolute bottom-8 right-8 hidden items-center gap-2 text-[10px] tracking-[.2em] text-white md:flex">SCROLL TO EXPLORE <ArrowDown className="h-4 w-4" /></div>
      </section>

      <section className="mx-auto grid max-w-[1400px] grid-cols-2 border-b border-[#e5e0d7] px-5 py-7 text-center md:grid-cols-4 md:px-10">
        {[['01', 'Made to move with you'], ['02', 'Thoughtful fabrics'], ['03', 'Made in Ghana'], ['04', 'Easy, considered style']].map(([number, text]) => <div key={number} className="border-r border-[#e5e0d7] py-2 last:border-0"><span className="block text-[9px] tracking-[.2em] text-[#958c80]">{number}</span><span className="mt-1 block font-serif text-[13px] sm:text-sm">{text}</span></div>)}
      </section>

      <section id="collection" className="mx-auto max-w-[1400px] scroll-mt-24 px-5 py-16 md:px-10 md:py-24">
        <div className="mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end"><div><span className="text-[10px] tracking-[.3em] text-[#8d674d]">THE OHEMAABA EDIT</span><h2 className="mt-3 font-serif text-4xl md:text-[48px]">Pieces to live in.</h2><p className="mt-3 text-sm text-[#777168]">A thoughtful wardrobe, one favourite at a time.</p></div><div className="flex gap-2 overflow-x-auto pb-1">{categoryOptions.map(item => <button key={item.slug} onClick={() => setCategory(item.slug)} className={`shrink-0 border px-4 py-2.5 text-[10px] tracking-[.12em] transition ${category === item.slug ? 'border-[#28352d] bg-[#28352d] text-white' : 'border-[#dfd9cf] text-[#615d55] hover:border-[#28352d]'}`}>{item.name.toUpperCase()}</button>)}</div></div>
        {loading ? <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-[3/4] animate-pulse bg-[#eae6de]" />)}</div> : filtered.length === 0 ? <div className="py-24 text-center"><p className="font-serif text-2xl">No pieces found</p><p className="mt-2 text-sm text-[#777168]">Try another category or search.</p></div> : <div className="grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 md:gap-x-6 md:gap-y-12 lg:grid-cols-4">{filtered.map(product => <article key={product.id} className="group cursor-pointer" onClick={() => { setSelected(product); setSize(product.sizes[0] || 'One size'); setColor(product.colors[0] || 'Default'); }}>
          <div className="relative aspect-[3/4] overflow-hidden bg-[#ebe7df]"><img src={product.imageUrl || 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=900&q=80'} alt={product.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]" />{(product.isNewArrival || product.isFeatured) && <span className="absolute left-3 top-3 bg-[#f8f7f4] px-2.5 py-1.5 text-[8px] tracking-[.17em]">{product.isNewArrival ? 'NEW ARRIVAL' : 'OHEMAABA EDIT'}</span>}<button className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#f8f7f4]/90 transition hover:bg-white" aria-label="Add to favourites" onClick={e => { e.stopPropagation(); setNotice('Sign in to save your favourites.'); }}><Heart className="h-4 w-4" /></button>{product.stock < 1 && <span className="absolute inset-x-0 bottom-0 bg-[#28241f]/75 py-2 text-center text-[10px] tracking-[.14em] text-white">SOLD OUT</span>}</div>
          <div className="flex items-start justify-between gap-2 pt-3"><div><h3 className="font-serif text-[15px] sm:text-base">{product.name}</h3><p className="mt-1 text-[10px] capitalize tracking-[.1em] text-[#898277]">{categoryLabel(product.category)}</p></div><span className="shrink-0 pt-0.5 text-xs">{money(product.price)}</span></div>
        </article>)}</div>}
        <div className="mt-12 text-center"><button onClick={loadProducts} className="border-b border-[#83735f] pb-1 text-[10px] tracking-[.2em] text-[#5f574d]">REFRESH THE COLLECTION</button></div>
      </section>

      <section id="story" className="bg-[#eae6de]"><div className="mx-auto grid max-w-[1400px] md:grid-cols-2"><div className="flex aspect-[4/5] min-h-[370px] items-center justify-center bg-[#eae6de]"><img src={storyImage} alt="Ohemaaba in a modest black outfit" className="h-full w-full object-contain object-center" loading="lazy" /></div><div className="flex items-center px-8 py-16 md:px-16 lg:px-24"><div className="max-w-[460px]"><span className="text-[10px] tracking-[.3em] text-[#8d674d]">A NOTE FROM OHEMAABA</span><h2 className="mt-4 font-serif text-4xl leading-tight md:text-[52px]">Style that feels<br /><i>like yourself.</i></h2><p className="mt-6 text-sm leading-7 text-[#68635b]">We believe what you wear should meet you where you are. Our collections bring together graceful silhouettes, a little bit of colour, and pieces you reach for again and again.</p><button onClick={() => document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' })} className="mt-8 inline-flex items-center gap-3 text-[10px] tracking-[.18em]">FIND YOUR NEXT FAVOURITE <ArrowRight className="h-4 w-4" /></button></div></div></div></section>
      </>}

      {activePage === 'preorder' && <section id="preorder" className="scroll-mt-24 bg-[#28352d] px-5 py-16 text-[#f8f7f4] md:px-10 md:py-24">
        <div className="mx-auto grid max-w-[1200px] gap-10 md:grid-cols-[.9fr_1.1fr] md:items-center md:gap-16">
          <div>
            <span className="text-[10px] tracking-[.3em] text-[#d9c4a5]">PRE-ORDER ENQUIRIES</span>
            <h2 className="mt-4 font-serif text-4xl leading-tight md:text-5xl">Something special<br /><i>on the way?</i></h2>
            <p className="mt-5 max-w-lg text-sm leading-7 text-white/75">Tell us which piece you are looking for and we’ll confirm availability, timing, and price with you directly.</p>
            <p className="mt-4 text-xs leading-6 text-white/60">This sends an enquiry through WhatsApp only. It does not reserve an item or take payment; we’ll confirm the details with you first.</p>
          </div>
          <form onSubmit={sendPreOrderRequest} className="rounded-2xl bg-[#f8f7f4] p-6 text-[#28241f] md:p-8">
            <h3 className="font-serif text-2xl">Request a pre-order</h3>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm">Your name
                <input required value={preOrderDetails.name} onChange={event => setPreOrderDetails(value => ({ ...value, name: event.target.value }))} autoComplete="name" className="mt-2 block h-12 w-full rounded-lg border border-[#ded7cd] bg-white px-4 text-sm outline-none focus:border-[#8d674d]" />
              </label>
              <label className="text-sm">Phone number
                <input required type="tel" value={preOrderDetails.phone} onChange={event => setPreOrderDetails(value => ({ ...value, phone: event.target.value }))} autoComplete="tel" placeholder="+233 XX XXX XXXX" className="mt-2 block h-12 w-full rounded-lg border border-[#ded7cd] bg-white px-4 text-sm outline-none focus:border-[#8d674d]" />
              </label>
              <label className="text-sm sm:col-span-2">Item or style you’re interested in
                <input required value={preOrderDetails.product} onChange={event => setPreOrderDetails(value => ({ ...value, product: event.target.value }))} className="mt-2 block h-12 w-full rounded-lg border border-[#ded7cd] bg-white px-4 text-sm outline-none focus:border-[#8d674d]" />
              </label>
              <label className="text-sm sm:col-span-2">Extra details <span className="text-[#827c72]">(optional)</span>
                <textarea value={preOrderDetails.notes} onChange={event => setPreOrderDetails(value => ({ ...value, notes: event.target.value }))} maxLength={500} className="mt-2 block min-h-24 w-full rounded-lg border border-[#ded7cd] bg-white px-4 py-3 text-sm outline-none focus:border-[#8d674d]" />
              </label>
            </div>
            <button className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#28352d] px-5 py-3.5 text-sm font-medium text-white transition hover:bg-[#3d5144]"><MessageCircle className="h-4 w-4" /> Send enquiry on WhatsApp</button>
          </form>
        </div>
      </section>}

      {activePage === 'track-order' && <section id="track-order" className="scroll-mt-24 bg-[#f8f7f4] px-5 py-16 md:px-10 md:py-24">
        <div className="mx-auto max-w-[1200px]">
          <div className="mb-9 max-w-2xl">
            <span className="text-[10px] tracking-[.3em] text-[#8d674d]">ORDER UPDATES</span>
            <h2 className="mt-3 font-serif text-4xl md:text-5xl">Track your order</h2>
            <p className="mt-4 text-sm leading-6 text-[#777168]">Enter your order number and the email address used at checkout to see the latest status.</p>
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <form onSubmit={trackOrder} className="rounded-2xl border border-[#e6ded5] bg-white p-6 md:p-8">
              <label className="block text-sm">Order number
                <input required maxLength={100} value={trackingDetails.orderId} onChange={event => setTrackingDetails(value => ({ ...value, orderId: event.target.value }))} placeholder="e.g. ORD-20261209123456-abcde" className="mt-2 block h-14 w-full rounded-xl border border-[#e2d9cf] bg-white px-5 text-sm outline-none focus:border-[#8d674d]" />
              </label>
              <label className="mt-5 block text-sm">Email used at checkout
                <input required type="email" maxLength={254} autoComplete="email" value={trackingDetails.email} onChange={event => setTrackingDetails(value => ({ ...value, email: event.target.value }))} placeholder="you@example.com" className="mt-2 block h-14 w-full rounded-xl border border-[#e2d9cf] bg-white px-5 text-sm outline-none focus:border-[#8d674d]" />
              </label>
              {trackingError && <p className="mt-4 text-sm text-red-700" role="alert">{trackingError}</p>}
              <button disabled={trackingBusy} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#28352d] px-5 py-4 text-sm font-medium text-white transition hover:bg-[#3d5144] disabled:opacity-60">
                {trackingBusy ? 'Looking up order…' : 'Track order'}<ArrowRight className="h-4 w-4" />
              </button>
              <p className="mt-4 text-xs leading-5 text-[#827c72]">Your order number is shown in the payment confirmation message. We only show order details when both fields match.</p>
            </form>
            <div className="rounded-2xl border border-[#e6ded5] bg-white p-6 md:p-8" aria-live="polite">
              {!trackingOrder && <div className="flex min-h-48 flex-col justify-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f5eee7] text-[#8d674d]"><ShoppingBag className="h-5 w-5" /></span>
                <h3 className="mt-4 font-serif text-2xl">Order progress</h3>
                <p className="mt-2 text-sm leading-6 text-[#777168]">Your current order status and items will appear here after you look up an order.</p>
              </div>}
              {trackingOrder && <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="text-xs text-[#827c72]">Order number</p><h3 className="mt-1 font-serif text-xl">{trackingOrder.id}</h3></div>
                  <span className={`rounded-full px-3 py-1.5 text-xs font-medium ${trackingOrder.status === 'cancelled' ? 'bg-red-50 text-red-700' : 'bg-[#f5eee7] text-[#754a3b]'}`}>{trackingOrder.status === 'pending' && trackingOrder.paymentStatus === 'pending' ? 'Awaiting payment' : trackingOrder.status[0].toUpperCase() + trackingOrder.status.slice(1)}</span>
                </div>
                <p className="mt-2 text-xs text-[#827c72]">Placed {new Date(trackingOrder.createdAt).toLocaleDateString('en-GH', { dateStyle: 'medium' })}</p>
                {trackingOrder.status === 'cancelled' ? <p className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">This order was cancelled. Contact us if you need help.</p> : <div className="mt-6 space-y-4">
                  {['Order placed', 'Payment confirmed', 'Shipped', 'Delivered'].map((step, index) => <div key={step} className="flex items-center gap-3">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${index <= trackingStatusIndex ? 'bg-[#28352d] text-white' : 'border border-[#ddd5cb] text-[#aaa196]'}`}>{index <= trackingStatusIndex ? <Check className="h-4 w-4" /> : <span className="text-xs">{index + 1}</span>}</span>
                    <span className={`text-sm ${index <= trackingStatusIndex ? 'font-medium text-[#28241f]' : 'text-[#898277]'}`}>{step}</span>
                  </div>)}
                </div>}
                <div className="mt-6 border-t border-[#e8e4dc] pt-5">
                  <p className="text-sm font-medium">Items</p>
                  <ul className="mt-3 space-y-2 text-sm text-[#615d55]">{trackingOrder.items.map((item, index) => <li key={`${item.productName}-${index}`}>{item.productName}{item.size ? ` · ${item.size}` : ''}{item.color ? ` · ${item.color}` : ''} × {item.quantity}</li>)}</ul>
                  <div className="mt-4 flex justify-between border-t border-[#e8e4dc] pt-4 font-semibold"><span>Total</span><span>{money(trackingOrder.total)}</span></div>
                </div>
              </>}
            </div>
          </div>
        </div>
      </section>}

      {activePage === 'contact' && <section id="contact" className="contact-page scroll-mt-24 bg-[#eae6de] px-5 py-16 md:px-10 md:py-24">
        <div className="mx-auto max-w-[1200px]">
          <div className="contact-intro mb-9 max-w-2xl">
            <span className="text-[10px] tracking-[.3em] text-[#8d674d]">GET IN TOUCH</span>
            <h2 className="mt-3 font-serif text-4xl md:text-5xl">We’d love to hear from you</h2>
            <p className="mt-4 text-sm leading-6 text-[#68635b]">Questions about an order, a product, or visiting our shop? Send us a message and we’ll be happy to help.</p>
          </div>
          <div className="grid gap-6 lg:grid-cols-[.8fr_1.2fr]">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <a href="tel:+233552867632" className="contact-card rounded-2xl border border-[#ded7cd] bg-white p-6 transition hover:border-[#8d674d]">
                <Phone className="h-5 w-5 text-[#8d674d]" /><h3 className="mt-4 font-serif text-xl">Call us</h3><p className="mt-2 text-sm text-[#777168]">+233 55 286 7632</p><span className="mt-4 inline-block text-xs font-medium text-[#754a3b]">Call now →</span>
              </a>
              <a href={whatsappUrl('Hello Ohemaaba, I have a question about your store.')} target="_blank" rel="noreferrer" className="contact-card rounded-2xl border border-[#ded7cd] bg-white p-6 transition hover:border-[#8d674d]">
                <MessageCircle className="h-5 w-5 text-[#8d674d]" /><h3 className="mt-4 font-serif text-xl">WhatsApp</h3><p className="mt-2 text-sm text-[#777168]">Message us directly for help with products or orders.</p><span className="mt-4 inline-block text-xs font-medium text-[#754a3b]">Chat with us →</span>
              </a>
              <a href="https://www.google.com/maps/dir/?api=1&destination=PCVQ%2B4J5%2C%20Kumasi%2C%20Ghana" target="_blank" rel="noreferrer" className="contact-card rounded-2xl border border-[#ded7cd] bg-white p-6 transition hover:border-[#8d674d] sm:col-span-2 lg:col-span-1">
                <MapPin className="h-5 w-5 text-[#8d674d]" /><h3 className="mt-4 font-serif text-xl">Visit our shop</h3><p className="mt-2 text-sm leading-6 text-[#777168]">Same building as the MTN building, Kenyase-Kumasi, Ghana.</p><span className="mt-4 inline-block text-xs font-medium text-[#754a3b]">Get directions →</span>
              </a>
            </div>
            <form onSubmit={sendContactMessage} className="contact-form rounded-2xl border border-[#ded7cd] bg-white p-6 md:p-8">
              <h3 className="font-serif text-2xl">Send a message</h3>
              <p className="mt-2 text-sm text-[#777168]">Your message will open in WhatsApp so you can review it before sending.</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="text-sm">Full name
                  <input required value={contactDetails.name} onChange={event => setContactDetails(value => ({ ...value, name: event.target.value }))} autoComplete="name" className="mt-2 block h-12 w-full rounded-lg border border-[#ded7cd] px-4 text-sm outline-none focus:border-[#8d674d]" />
                </label>
                <label className="text-sm">Email address
                  <input required type="email" value={contactDetails.email} onChange={event => setContactDetails(value => ({ ...value, email: event.target.value }))} autoComplete="email" className="mt-2 block h-12 w-full rounded-lg border border-[#ded7cd] px-4 text-sm outline-none focus:border-[#8d674d]" />
                </label>
                <label className="text-sm">Phone <span className="text-[#827c72]">(optional)</span>
                  <input type="tel" value={contactDetails.phone} onChange={event => setContactDetails(value => ({ ...value, phone: event.target.value }))} autoComplete="tel" className="mt-2 block h-12 w-full rounded-lg border border-[#ded7cd] px-4 text-sm outline-none focus:border-[#8d674d]" />
                </label>
                <label className="text-sm">Subject
                  <select required value={contactDetails.subject} onChange={event => setContactDetails(value => ({ ...value, subject: event.target.value }))} className="mt-2 block h-12 w-full rounded-lg border border-[#ded7cd] bg-white px-4 text-sm outline-none focus:border-[#8d674d]">
                    <option value="">Select a topic</option><option>Order enquiry</option><option>Product question</option><option>Returns and refunds</option><option>Other</option>
                  </select>
                </label>
                <label className="text-sm sm:col-span-2">Message
                  <textarea required maxLength={2000} value={contactDetails.message} onChange={event => setContactDetails(value => ({ ...value, message: event.target.value }))} placeholder="Tell us how we can help…" className="mt-2 block min-h-32 w-full rounded-lg border border-[#ded7cd] px-4 py-3 text-sm outline-none focus:border-[#8d674d]" />
                </label>
              </div>
              <button className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#28352d] px-5 py-3.5 text-sm font-medium text-white transition hover:bg-[#3d5144]"><Send className="h-4 w-4" /> Send message</button>
            </form>
          </div>
        </div>
      </section>}
    </main>
    <footer className="bg-[#28352d] px-5 py-14 text-[#f8f7f4] md:px-10">
      <div className="mx-auto grid max-w-[1400px] gap-10 md:grid-cols-3">
        <div><span className="font-serif text-2xl tracking-wider">OHEMAABA</span><p className="mt-3 max-w-xs text-xs leading-6 text-white/60">Modest &amp; Stylish. Thoughtful wardrobe staples, proudly made in Ghana.</p></div>
        <div className="text-[10px] tracking-[.17em]">
          <p className="mb-4 text-white/40">CUSTOMER CARE</p>
          <a className="block py-1" href="/shop/preorder" onClick={event => { event.preventDefault(); navigateToPage('preorder'); }}>PRE-ORDER ENQUIRIES</a>
          <a className="block py-1" href="/shop/track-order" onClick={event => { event.preventDefault(); navigateToPage('track-order'); }}>TRACK YOUR ORDER</a>
          <a className="block py-1" href="/shop/contact" onClick={event => { event.preventDefault(); navigateToPage('contact'); }}>CONTACT US</a>
        </div>
        <div className="text-[10px] tracking-[.17em]">
          <p className="mb-4 text-white/40">CONTACT &amp; LOCATION</p>
          <a className="block" href="tel:+233552867632">+233 55 286 7632</a>
          <a className="mt-3 block max-w-[260px] leading-5" href="https://www.google.com/maps/dir/?api=1&destination=PCVQ%2B4J5%2C%20Kumasi%2C%20Ghana" target="_blank" rel="noreferrer">Same building as the MTN building, Kenyase-Kumasi</a>
        </div>
      </div>
      <div className="mx-auto mt-12 max-w-[1400px] border-t border-white/15 pt-5 text-[9px] tracking-[.16em] text-white/45">© {new Date().getFullYear()} MODEST &amp; STYLISH BY OHEMAABA · GHANA</div>
    </footer>

    {selected && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#171a17]/55 p-4" onClick={() => setSelected(null)}><section className="relative grid max-h-[90vh] w-full max-w-4xl overflow-y-auto bg-[#f8f7f4] md:grid-cols-2" onClick={event => event.stopPropagation()}><button onClick={() => setSelected(null)} className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#f8f7f4]" aria-label="Close details"><X className="h-4 w-4" /></button><img src={selected.imageUrl} alt={selected.name} className="h-full min-h-[320px] max-h-[75vh] w-full object-cover" /><div className="flex flex-col justify-center p-7 md:p-10"><span className="text-[9px] uppercase tracking-[.25em] text-[#8d674d]">{selected.category}</span><h2 className="mt-2 font-serif text-3xl">{selected.name}</h2><p className="mt-3 text-base">{money(selected.price)}</p><p className="mt-5 text-sm leading-6 text-[#777168]">{selected.description}</p>{selected.sizes.length > 0 && <div className="mt-7"><p className="mb-2 text-[9px] tracking-[.18em]">SELECT SIZE</p><div className="flex flex-wrap gap-2">{selected.sizes.map(item => <button key={item} onClick={() => setSize(item)} className={`min-w-10 border px-3 py-2 text-xs ${size === item ? 'border-[#28352d] bg-[#28352d] text-white' : 'border-[#d9d3c9]'}`}>{item}</button>)}</div></div>}{selected.colors.length > 0 && <div className="mt-5"><p className="mb-2 text-[9px] tracking-[.18em]">COLOUR</p><select value={color} onChange={event => setColor(event.target.value)} className="w-full border border-[#d9d3c9] bg-transparent px-3 py-2.5 text-xs">{selected.colors.map(item => <option key={item}>{item}</option>)}</select></div>}<p className="mt-4 text-[10px] text-[#817b71]">{selected.stock > 0 ? `${selected.stock} available` : 'Currently sold out'}</p><button disabled={selected.stock < 1} onClick={() => addToCart(selected, size, color)} className="mt-7 flex w-full items-center justify-center gap-3 bg-[#28352d] py-4 text-[10px] tracking-[.17em] text-white transition hover:bg-[#3d5144] disabled:cursor-not-allowed disabled:opacity-40">ADD TO BAG <ShoppingBag className="h-4 w-4" /></button></div></section></div>}

    {cartOpen && <div className="fixed inset-0 z-50 bg-black/35" onClick={() => setCartOpen(false)}><aside className="ml-auto flex h-full w-full max-w-md flex-col bg-[#f8f7f4]" onClick={event => event.stopPropagation()}><div className="flex items-center justify-between border-b border-[#e5e0d7] p-5"><div><span className="font-serif text-2xl">Your bag</span><span className="ml-2 text-xs text-[#898277]">({count})</span></div><button onClick={() => setCartOpen(false)} aria-label="Close bag"><X /></button></div>{cart.length === 0 ? <div className="flex flex-1 flex-col items-center justify-center text-center"><ShoppingBag className="h-7 w-7 text-[#898277]" /><p className="mt-4 font-serif text-xl">Your bag is waiting.</p><button onClick={() => setCartOpen(false)} className="mt-5 border-b border-[#83735f] pb-1 text-[10px] tracking-widest">EXPLORE THE COLLECTION</button></div> : <><div className="flex-1 space-y-5 overflow-y-auto p-5">{cart.map((item, index) => <div key={`${item.product.id}-${item.size}-${item.color}`} className="flex gap-4 border-b border-[#e5e0d7] pb-5"><img src={item.product.imageUrl} alt="" className="h-28 w-20 object-cover" /><div className="flex flex-1 flex-col"><p className="font-serif text-base">{item.product.name}</p><p className="mt-1 text-[10px] text-[#827c72]">{item.size} · {item.color}</p><p className="mt-2 text-xs">{money(item.product.price)}</p><div className="mt-auto flex items-center gap-3"><button onClick={() => changeQuantity(index, -1)} aria-label="Decrease quantity"><Minus className="h-3 w-3" /></button><span className="text-xs">{item.quantity}</span><button onClick={() => changeQuantity(index, 1)} aria-label="Increase quantity"><Plus className="h-3 w-3" /></button><button onClick={() => setCart(items => items.filter((_, i) => i !== index))} className="ml-auto text-[10px] underline">Remove</button></div></div></div>)}</div>    <div className="space-y-3 border-t border-[#e5e0d7] p-5"><div className="flex justify-between text-sm"><span>Subtotal</span><span>{money(subtotal)}</span></div><div className="flex justify-between text-xs text-[#777168]"><span>{deliveryMethod === 'pickup' ? 'Store pickup' : 'Delivery'}</span><span>{shipping ? money(shipping) : deliveryMethod === 'pickup' ? 'Pickup' : 'Complimentary'}</span></div><p className="text-[10px] text-[#777168]">Prices include 20% VAT, NHIL, and GETFund.</p><button onClick={() => { setCartOpen(false); setCheckoutOpen(true); }} className="w-full bg-[#28352d] py-4 text-[10px] tracking-[.18em] text-white">CONTINUE TO CHECKOUT · {money(total)}</button></div></>}</aside></div>}

    {checkoutOpen && <div className="fixed inset-0 z-[60] overflow-y-auto bg-[#faf7f2]">
      <header className="sticky top-0 z-10 border-b border-[#e8e4dc] bg-[#faf7f2]/95 backdrop-blur">
        <div className="mx-auto flex h-[76px] max-w-[1400px] items-center justify-between px-5 md:px-10">
          <a href="/shop/" onClick={event => { event.preventDefault(); navigateToPage('home'); }} className="font-serif text-[21px] tracking-[.05em]">OHEMAABA</a>
          <nav className="hidden items-center gap-6 text-[11px] tracking-[.08em] lg:flex">
            <a href="/shop/#collection" onClick={event => { event.preventDefault(); navigateToCollection('all'); }}>SHOP</a>
            <a href="/shop/preorder" onClick={event => { event.preventDefault(); navigateToPage('preorder'); }}>PRE-ORDER</a>
            <a href="/shop/track-order" onClick={event => { event.preventDefault(); navigateToPage('track-order'); }}>TRACK ORDER</a>
            <a href="/shop/contact" onClick={event => { event.preventDefault(); navigateToPage('contact'); }}>CONTACT</a>
          </nav>
          <button type="button" onClick={() => { setCheckoutOpen(false); setCartOpen(true); }} className="relative p-2" aria-label={`Back to bag, ${count} items`}>
            <ShoppingBag className="h-5 w-5" />
            {count > 0 && <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#28352d] px-1 text-[9px] text-white">{count}</span>}
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] px-5 py-10 md:px-10 md:py-12">
        <h1 className="mb-8 font-serif text-4xl md:text-[40px]">Checkout</h1>
        <form onSubmit={placeOrder} className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(360px,.85fr)] lg:gap-12">
          <div className="space-y-6">
            <section className="rounded-2xl border border-[#e6ded5] bg-white p-6 md:p-8">
              <h2 className="font-serif text-2xl">Contact Information</h2>
              <p className="mt-5 text-sm text-[#777168]">Checking out as a guest.</p>
              <label className="mt-5 block text-sm">Full name
                <input required autoComplete="name" value={customer.name} onChange={event => setCustomer(value => ({ ...value, name: event.target.value }))} placeholder="Ama Asante" className="mt-2 block h-14 w-full rounded-xl border border-[#e2d9cf] bg-white px-5 text-sm outline-none transition focus:border-[#8d674d]" />
              </label>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="text-sm">Email
                  <input required type="email" autoComplete="email" value={customer.email} onChange={event => setCustomer(value => ({ ...value, email: event.target.value }))} placeholder="you@example.com" className="mt-2 block h-14 w-full rounded-xl border border-[#e2d9cf] bg-white px-5 text-sm outline-none transition focus:border-[#8d674d]" />
                </label>
                <label className="text-sm">Phone
                  <input required type="tel" autoComplete="tel" value={customer.phone} onChange={event => setCustomer(value => ({ ...value, phone: event.target.value }))} placeholder="+233 XX XXX XXXX" className="mt-2 block h-14 w-full rounded-xl border border-[#e2d9cf] bg-white px-5 text-sm outline-none transition focus:border-[#8d674d]" />
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-[#e6ded5] bg-white p-6 md:p-8">
              <h2 className="font-serif text-2xl">Delivery Options</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {([
                  ['delivery', 'Delivery', 'We deliver to your address', Truck],
                  ['pickup', 'Self Pickup', 'Pick up from our shop', MapPin],
                ] as const).map(([value, label, description, Icon]) =>
                  <button key={value} type="button" onClick={() => setDeliveryMethod(value)} className={`flex min-h-[136px] flex-col items-center justify-center rounded-xl border-2 px-4 py-5 text-center transition ${deliveryMethod === value ? 'border-[#8d674d] bg-[#fbf6f0] text-[#754a3b]' : 'border-[#e6ded5] bg-white hover:border-[#c5ab9b]'}`}>
                    <Icon className="mb-3 h-6 w-6" />
                    <span className="font-semibold">{label}</span>
                    <span className="mt-2 text-sm text-[#827c72]">{description}</span>
                  </button>
                )}
              </div>
            </section>

            {deliveryMethod === 'delivery' && <section className="rounded-2xl border border-[#e6ded5] bg-white p-6 md:p-8">
              <h2 className="font-serif text-2xl">Delivery Address</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="text-sm sm:col-span-2">Location
                  <input required autoComplete="street-address" value={customer.street} onChange={event => setCustomer(value => ({ ...value, street: event.target.value }))} placeholder="e.g. Osu, near the Shell station" className="mt-2 block h-14 w-full rounded-xl border border-[#e2d9cf] bg-white px-5 text-sm outline-none transition focus:border-[#8d674d]" />
                </label>
                <label className="text-sm">City or town
                  <input required autoComplete="address-level2" value={customer.city} onChange={event => setCustomer(value => ({ ...value, city: event.target.value }))} className="mt-2 block h-14 w-full rounded-xl border border-[#e2d9cf] bg-white px-5 text-sm outline-none transition focus:border-[#8d674d]" />
                </label>
                <label className="text-sm">Region
                  <select required value={customer.region} onChange={event => setCustomer(value => ({ ...value, region: event.target.value }))} className="mt-2 block h-14 w-full rounded-xl border border-[#e2d9cf] bg-white px-5 text-sm outline-none transition focus:border-[#8d674d]">
                    <option value="">Select region</option>
                    {['Ahafo', 'Ashanti', 'Bono', 'Bono East', 'Central', 'Eastern', 'Greater Accra', 'North East', 'Northern', 'Oti', 'Savannah', 'Upper East', 'Upper West', 'Volta', 'Western', 'Western North'].map(region => <option key={region}>{region}</option>)}
                  </select>
                </label>
                <label className="text-sm sm:col-span-2">Special Request <span className="text-[#827c72]">(optional)</span>
                  <textarea maxLength={300} value={customer.specialInstructions} onChange={event => setCustomer(value => ({ ...value, specialInstructions: event.target.value }))} placeholder="Any special instructions…" className="mt-2 block min-h-24 w-full rounded-xl border border-[#e2d9cf] bg-white px-5 py-4 text-sm outline-none transition focus:border-[#8d674d]" />
                </label>
              </div>
            </section>}

            <section className="rounded-2xl border border-[#e6ded5] bg-white p-6 md:p-8">
              <p className="font-medium">Secure Payment via Paystack</p>
              <p className="mt-2 text-sm leading-6 text-[#777168]">Card or Mobile Money payment is completed on Paystack’s secure checkout.</p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                {([['mobile_money', 'Mobile Money'], ['card', 'Card']] as const).map(([value, label]) =>
                  <button key={value} type="button" onClick={() => setMethod(value)} className={`rounded-xl border px-4 py-3 text-sm transition ${method === value ? 'border-[#8d674d] bg-[#fbf6f0] text-[#754a3b]' : 'border-[#e6ded5] hover:border-[#c5ab9b]'}`}>
                    {method === value && <Check className="mr-2 inline h-4 w-4" />}{label}
                  </button>
                )}
              </div>
            </section>
          </div>

          <aside className="h-fit rounded-2xl border border-[#e6ded5] bg-white p-6 md:p-8 lg:sticky lg:top-24">
            <h2 className="font-serif text-2xl">Order Summary</h2>
            <div className="mt-6 max-h-72 space-y-5 overflow-y-auto">
              {cart.map(item => <div key={`${item.product.id}-${item.size}-${item.color}`} className="flex items-center gap-4">
                <div className="relative">
                  <img src={item.product.imageUrl} alt="" className="h-[70px] w-[70px] rounded-xl object-cover" />
                  <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#8d674d] px-1 text-[10px] text-white">{item.quantity}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{item.product.name}</p>
                  <p className="mt-1 text-sm text-[#827c72]">{item.size}{item.color ? ` · ${item.color}` : ''}</p>
                </div>
                <span className="shrink-0 text-sm font-medium">{money(item.product.price * item.quantity)}</span>
              </div>)}
            </div>
            <div className="mt-6 space-y-4 border-t border-[#e8e4dc] pt-5 text-sm">
              <div className="flex justify-between"><span className="text-[#777168]">Subtotal</span><span>{money(subtotal)}</span></div>
              <div className="flex justify-between"><span className="text-[#777168]">Shipping</span><span className={shipping === 0 ? 'text-emerald-700' : ''}>{deliveryMethod === 'pickup' ? 'Self pickup' : shipping ? money(shipping) : 'Complimentary'}</span></div>
              <div className="flex justify-between border-t border-[#e8e4dc] pt-4 text-lg font-semibold"><span>Total</span><span className="text-[#754a3b]">{money(total)}</span></div>
            </div>
            <p className="mt-4 text-xs text-[#827c72]">VAT + NHIL + GETFund are included in product prices.</p>
            <button disabled={busy || !cart.length} className="mt-6 flex w-full items-center justify-center gap-3 rounded-full bg-[#8d3f40] py-4 text-sm font-semibold text-white transition hover:bg-[#753536] disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Connecting to Paystack…' : `Pay ${money(total)}`}<ArrowRight className="h-4 w-4" /></button>
          </aside>
        </form>
      </main>
    </div>}
  </div>;
}
