import React, { useState } from 'react';
import { 
  User, 
  Package, 
  Heart, 
  Shield, 
  Key, 
  CheckCircle, 
  Clock, 
  Truck, 
  AlertCircle, 
  Trash2, 
  ShoppingBag, 
  ExternalLink,
  QrCode,
  Lock,
  ChevronRight
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { OrderStatus } from '../../types';
import { formatPrice } from '../../utils/currency';

export const CustomerProfile: React.FC = () => {
  const { 
    currentUser, 
    orders, 
    wishlist, 
    products, 
    toggleWishlist, 
    addToCart, 
    toggleUser2FA, 
    setAuthStep, 
    setIsAuthModalOpen,
    setSelectedProductId
  } = useStore();

  const [activeTab, setActiveTab] = useState<'orders' | 'wishlist' | 'security'>('orders');

  if (!currentUser) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <User className="w-12 h-12 text-slate-300 mx-auto" />
        <h2 className="text-xl font-serif text-slate-900">Please Sign In to Access Your Profile</h2>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          Sign in to view your orders, wishlist, and 2FA settings.
        </p>
        <button
          onClick={() => {
            setAuthStep('login');
            setIsAuthModalOpen(true);
          }}
          className="px-6 py-2.5 bg-indigo-600 text-white text-xs font-semibold rounded-full hover:bg-indigo-500 transition shadow-sm"
        >
          Sign In Now
        </button>
      </div>
    );
  }

  // Filter user's orders
  const userOrders = orders.filter(o => o.userId === currentUser.id || o.customerEmail === currentUser.email);
  const wishlistedProducts = products.filter(p => wishlist.includes(p.id));

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'paid':
        return <span className="bg-emerald-100 text-emerald-800 text-[11px] font-semibold px-2 py-0.5 rounded">Paid</span>;
      case 'shipped':
        return <span className="bg-sky-100 text-sky-800 text-[11px] font-semibold px-2 py-0.5 rounded">Shipped</span>;
      case 'delivered':
        return <span className="bg-slate-900 text-indigo-300 text-[11px] font-semibold px-2 py-0.5 rounded">Delivered</span>;
      case 'cancelled':
        return <span className="bg-rose-100 text-rose-800 text-[11px] font-semibold px-2 py-0.5 rounded">Cancelled</span>;
      default:
        return <span className="bg-amber-100 text-amber-800 text-[11px] font-semibold px-2 py-0.5 rounded">Pending</span>;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Profile Header Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 mb-8 border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center space-x-4">
          {currentUser.avatarUrl ? (
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.name}
              className="w-16 h-16 rounded-full object-cover ring-2 ring-indigo-500"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-slate-800 text-indigo-400 text-2xl font-bold flex items-center justify-center border border-slate-700">
              {currentUser.name.charAt(0)}
            </div>
          )}
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl sm:text-2xl font-serif font-bold text-white">{currentUser.name}</h1>
              <span className="text-[10px] uppercase font-mono tracking-wider px-2 py-0.5 rounded bg-slate-800 text-indigo-300 border border-slate-700">
                {currentUser.role}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">{currentUser.email}</p>
            <p className="text-[11px] text-slate-500 mt-1">
              Customer ID: <strong className="font-mono text-slate-300">{currentUser.id}</strong>
            </p>
          </div>
        </div>

        {/* Security Quick Status */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-slate-800/80 px-4 py-2 rounded-xl border border-slate-700 text-xs">
            <span className="text-slate-400 block text-[10px]">2FA Status:</span>
            <span className={currentUser.twoFactorEnabled ? 'text-emerald-400 font-semibold flex items-center space-x-1' : 'text-slate-400'}>
              <Shield className="w-3.5 h-3.5 mr-1 inline" />
              {currentUser.twoFactorEnabled ? 'TOTP Protected' : 'Disabled'}
            </span>
          </div>

          <button
            onClick={() => {
              setAuthStep('jwt-inspector');
              setIsAuthModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 text-xs font-semibold flex items-center space-x-1.5 transition"
          >
            <Key className="w-3.5 h-3.5" />
            <span>Inspect Active JWT</span>
          </button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 mb-8 space-x-8 text-sm">
        <button
          onClick={() => setActiveTab('orders')}
          className={`pb-3 font-medium flex items-center space-x-2 border-b-2 transition ${
            activeTab === 'orders'
              ? 'border-indigo-600 text-indigo-600 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>My Orders ({userOrders.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('wishlist')}
          className={`pb-3 font-medium flex items-center space-x-2 border-b-2 transition ${
            activeTab === 'wishlist'
              ? 'border-indigo-600 text-indigo-600 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Heart className="w-4 h-4" />
          <span>Saved Wishlist ({wishlistedProducts.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('security')}
          className={`pb-3 font-medium flex items-center space-x-2 border-b-2 transition ${
            activeTab === 'security'
              ? 'border-indigo-600 text-indigo-600 font-bold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>Security &amp; Two-Factor Authentication (2FA)</span>
        </button>
      </div>

      {/* 1. ORDERS TAB */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          {userOrders.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-12 text-center space-y-3">
              <Package className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-serif text-slate-900">No orders placed yet</h3>
              <p className="text-xs text-slate-500">
                Any orders you complete during checkout will appear here with live tracking.
              </p>
            </div>
          ) : (
            userOrders.map(order => (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden transition hover:shadow-md"
              >
                {/* Order Top Bar */}
                <div className="bg-slate-50/80 p-4 sm:px-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <div>
                      <span className="text-slate-500 block text-[10px]">ORDER ID</span>
                      <span className="font-mono font-bold text-slate-900">{order.id}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">PLACED ON</span>
                      <span className="text-slate-700">{new Date(order.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">TOTAL AMOUNT</span>
                      <span className="font-mono font-bold text-slate-900">{formatPrice(order.total)}</span>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    {getStatusBadge(order.status)}
                    <span className="text-slate-400">•</span>
                    <span className="text-slate-600 font-medium capitalize">
                      Paid via {order.paymentMethod.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                {/* Live Fulfillment Pipeline Progress Bar */}
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/30">
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 mb-2">
                    <span className={order.status !== 'cancelled' ? 'text-emerald-700 font-bold' : ''}>1. Order Placed</span>
                    <span className={['paid', 'shipped', 'delivered'].includes(order.status) ? 'text-emerald-700 font-bold' : ''}>2. Payment Cleared</span>
                    <span className={['shipped', 'delivered'].includes(order.status) ? 'text-sky-700 font-bold' : ''}>3. In Transit</span>
                    <span className={order.status === 'delivered' ? 'text-indigo-600 font-bold' : ''}>4. Delivered</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden flex">
                    <div
                      className="bg-indigo-600 h-full transition-all duration-500"
                      style={{
                        width: order.status === 'pending' ? '25%'
                          : order.status === 'paid' ? '50%'
                          : order.status === 'shipped' ? '75%'
                          : order.status === 'delivered' ? '100%'
                          : '0%'
                      }}
                    ></div>
                  </div>
                </div>

                {/* Order Items List */}
                <div className="p-6 divide-y divide-slate-100">
                  {order.items.map(item => (
                    <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between">
                      <div className="flex items-center space-x-3.5">
                        <img
                          src={item.productImage}
                          alt={item.productName}
                          className="w-12 h-14 object-cover rounded-lg bg-slate-100 border border-slate-200"
                        />
                        <div>
                          <h4 className="text-xs font-semibold text-slate-900">{item.productName}</h4>
                          <p className="text-[11px] text-slate-500">
                            Size: {item.size} • Color: {item.color} • Qty: {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-bold text-slate-900">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. WISHLIST TAB */}
      {activeTab === 'wishlist' && (
        <div>
          {wishlistedProducts.length === 0 ? (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-12 text-center space-y-3">
              <Heart className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-serif text-slate-900">Your wishlist is empty</h3>
              <p className="text-xs text-slate-500">
                Click the heart icon on any silk slip gown or coat in our boutique to save it here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {wishlistedProducts.map(product => (
                <div
                  key={product.id}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between"
                >
                  <div className="relative aspect-[3/4] bg-slate-100">
                    <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover" />
                    <button
                      onClick={() => toggleWishlist(product.id)}
                      className="absolute top-2.5 right-2.5 p-2 bg-white/90 rounded-full text-rose-600 shadow-sm"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="p-4 space-y-3">
                    <div>
                      <h4 className="text-xs font-serif font-bold text-slate-900 line-clamp-1">{product.name}</h4>
                      <p className="text-xs font-mono font-semibold text-slate-900 mt-1">{formatPrice(product.price)}</p>
                    </div>
                    <button
                      onClick={() => addToCart(product, product.sizes[0], product.colors[0], 1)}
                      className="w-full py-2 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-500 transition flex items-center justify-center space-x-1.5 shadow-xs"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Move to Bag</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. SECURITY & 2FA TAB */}
      {activeTab === 'security' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-6 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2.5">
                  <Shield className="w-5 h-5 text-emerald-600" />
                  <h3 className="text-sm font-bold text-slate-900">Two-Factor Authentication (2FA)</h3>
                </div>
                <button
                  onClick={toggleUser2FA}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    currentUser.twoFactorEnabled
                      ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                      : 'bg-indigo-600 text-white hover:bg-indigo-500'
                  }`}
                >
                  {currentUser.twoFactorEnabled ? 'Disable 2FA' : 'Enable 2FA'}
                </button>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Require a 6-digit Time-based One-Time Password (RFC 6238 TOTP) from Google Authenticator, Authy, or 1Password when signing in.
              </p>

              {currentUser.twoFactorEnabled && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex items-center space-x-2 text-xs text-slate-700">
                    <QrCode className="w-4 h-4 text-slate-500" />
                    <span>Configured Authenticator Secret Key:</span>
                  </div>
                  <p className="font-mono text-xs bg-slate-900 text-indigo-300 p-2 rounded tracking-widest text-center font-bold">
                    {currentUser.twoFactorSecret || 'JBSWY3DPEHPK3PXP'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Scan with any authenticator app or enter the Base32 secret directly.
                  </p>
                </div>
              )}
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                <Lock className="w-4 h-4 text-slate-600" />
                <span>Password &amp; Credentials</span>
              </h3>
              <p className="text-xs text-slate-500">
                Password hash stored using Bcrypt algorithm (salt rounds = 12).
              </p>
              <button
                onClick={() => {
                  setAuthStep('forgot');
                  setIsAuthModalOpen(true);
                }}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
              >
                Change Account Password
              </button>
            </div>
          </div>

          <div className="md:col-span-6 space-y-6">
            <div className="bg-slate-900 text-slate-100 p-6 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex items-center space-x-2 text-indigo-400 text-xs font-bold uppercase tracking-wider">
                <Key className="w-4 h-4" />
                <span>Active Session</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Authenticated Role:</span>
                  <span className="font-mono uppercase font-bold text-emerald-400">{currentUser.role}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">JWT Token Lifespan:</span>
                  <span className="font-mono text-slate-200">3600 seconds (1 hr)</span>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Token Issuer:</span>
                  <span className="font-mono text-slate-200">https://auth.auraboutique.com</span>
                </div>
              </div>

              <button
                onClick={() => {
                  setAuthStep('jwt-inspector');
                  setIsAuthModalOpen(true);
                }}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg text-xs transition shadow-sm"
              >
                Open Full JWT Inspector Modal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
