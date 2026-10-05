import React, { useState } from 'react';
import { Eye,  
  ShoppingBag, 
  Heart, 
  User as UserIcon, 
  ShieldCheck, 
  SlidersHorizontal, 
  Terminal, 
  LogOut, 
  ChevronDown, 
  Layers, 
  Sparkles,
  Key,
  Lock,
  Search,
  X
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo } from './common/BrandLogo';

export const Header: React.FC = () => {
  const { 
    viewMode, 
    setViewMode, 
    currentUser, 
    logout, 
    cartCount, 
    setIsCartOpen, 
    wishlist, 
    setIsAuthModalOpen, 
    setAuthStep,
    switchUserPreset,
    searchQuery,
    setSearchQuery,
    isChatOpen,
    setIsChatOpen
  } = useStore();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);

  const openOwnerRegistration = () => {
    window.history.pushState({}, '', '/owner/register');
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 text-slate-900 transition-all duration-200">
      {/* Top Security & Specs Status Bar */}
      <div className="bg-slate-900 text-slate-300 text-xs px-4 py-1.5 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center space-x-3 overflow-x-auto py-0.5">
          <span className="flex items-center space-x-1.5 font-medium text-emerald-400 shrink-0">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Security: Active (JWT + 2FA)</span>
          </span>
          <span className="text-slate-600 hidden sm:inline">•</span>
          <span className="text-slate-400 hidden md:inline">
            Role: <strong className="text-slate-200 uppercase">{currentUser?.role || 'Guest'}</strong>
          </span>
          {currentUser?.role === 'admin' && <>
            <span className="text-slate-600 hidden md:inline">•</span>
            <span className="text-slate-400 hidden lg:inline">REST API v1.4 & Supabase Specs Loaded</span>
          </>}
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          {currentUser?.role === 'admin' && <button
            onClick={() => {
              setAuthStep('jwt-inspector');
              setIsAuthModalOpen(true);
            }}
            className="flex items-center space-x-1 px-2.5 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-indigo-300 hover:text-indigo-200 transition-colors text-[11px] border border-slate-700"
            title="Inspect current JWT token header, payload and signature"
          >
            <Key className="w-3 h-3 text-indigo-400" />
            <span>JWT Inspector</span>
          </button>}

          {currentUser?.role === 'admin' && (
            <div className="hidden sm:flex items-center bg-slate-800 rounded-md p-0.5 text-[11px] border border-slate-700">
              <span className="text-slate-400 px-1.5">Admin session</span>
              <button
                onClick={() => switchUserPreset('customer')}
                className="px-2 py-0.5 rounded transition text-slate-400 hover:text-slate-200"
              >
                Exit preview
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-18">
          {/* Logo & Brand Identity */}
          <div className="flex items-center space-x-6 lg:space-x-8">
            <button 
              onClick={() => setViewMode('store')}
              className="flex items-center text-left group focus:outline-none"
              aria-label="Modest &amp; Stylish by Ohemaaba - Home"
            >
              <BrandLogo variant="horizontal" size="md" theme="dark" />
            </button>

            {/* Navigation Tabs */}
            <nav className="hidden md:flex items-center space-x-1">
              <button
                id="nav-storefront-btn"
                onClick={() => setViewMode('store')}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition flex items-center space-x-1.5 ${
                  viewMode === 'store' 
                    ? 'text-indigo-950 bg-indigo-50 font-semibold border border-indigo-200/60' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span>Boutique Catalog</span>
              </button>

              {currentUser?.role === 'admin' && <button
                id="nav-specs-btn"
                onClick={() => setViewMode('specs')}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition flex items-center space-x-1.5 ${
                  viewMode === 'specs' 
                    ? 'text-indigo-900 bg-indigo-50 font-semibold border border-indigo-200/60' 
                    : 'text-indigo-700 hover:text-indigo-900 hover:bg-indigo-50/50'
                }`}
              >
                <Terminal className="w-4 h-4 text-indigo-600" />
                <span>Specs &amp; Wireframe Hub</span>
                <span className="bg-indigo-100 text-indigo-800 text-[10px] px-1.5 py-0.2 rounded-full font-mono font-semibold">
                  API + ERD
                </span>
              </button>}

              {/* Ohemaaba AI Stylist Button */}
              <button
                id="nav-ai-stylist-btn"
                onClick={() => setIsChatOpen(!isChatOpen)}
                className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition flex items-center space-x-1.5 ${
                  isChatOpen 
                    ? 'text-white bg-indigo-600 shadow-xs' 
                    : 'text-indigo-900 bg-indigo-50/80 hover:bg-indigo-100/80 border border-indigo-200/80'
                }`}
                title="Ohemaaba AI Personal Stylist & Trend Assistant"
              >
                <Sparkles className="w-4 h-4 text-indigo-500" />
                <span>Stylist AI &amp; Trends</span>
                <span className="bg-indigo-600 text-white text-[9px] px-1.5 py-0.2 rounded font-mono font-bold">
                  Gemini
                </span>
              </button>

              {(currentUser?.role === 'admin') && (
                <button
                  id="nav-admin-btn"
                  onClick={() => setViewMode('admin')}
                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition flex items-center space-x-1.5 ${
                    viewMode === 'admin'
                      ? 'text-white bg-slate-900 shadow-xs'
                      : 'text-slate-800 hover:text-slate-950 bg-slate-100/90 hover:bg-slate-200 border border-slate-300'
                  }`}
                  title="Store administration portal"
                >
                  <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
                  <span>Admin Dashboard</span>
                </button>
              )}

              {currentUser?.role === 'owner' && (
                <button
                  id="nav-owner-dashboard-btn"
                  onClick={() => setViewMode('owner-dashboard')}
                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition flex items-center space-x-1.5 ${
                    viewMode === 'owner-dashboard'
                      ? 'text-white bg-slate-900 shadow-xs'
                      : 'text-slate-800 hover:text-slate-950 bg-slate-100/90 hover:bg-slate-200 border border-slate-300'
                  }`}
                  title="Owner sales activity monitoring"
                >
                  <Eye className="w-4 h-4 text-indigo-600" />
                  <span>Sales Monitoring</span>
                </button>
              )}

              {['sales','admin','owner'].includes(currentUser?.role || '') && (
                <button
                  id="nav-pos-btn"
                  onClick={() => setViewMode('pos')}
                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition flex items-center space-x-1.5 ${viewMode === 'pos' ? 'text-white bg-indigo-600 shadow-xs' : 'text-indigo-900 hover:text-indigo-950 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200'}`}
                  title="Store point of sale"
                >
                  <ShoppingBag className="w-4 h-4 text-indigo-600" />
                  <span>Store POS</span>
                </button>
              )}

              {currentUser?.role === 'sales' && (
                <button
                  id="nav-sales-dashboard-btn"
                  onClick={() => setViewMode('sales-dashboard')}
                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition flex items-center space-x-1.5 ${
                    viewMode === 'sales-dashboard'
                      ? 'text-white bg-slate-900 shadow-xs'
                      : 'text-slate-800 hover:text-slate-950 bg-slate-100/90 hover:bg-slate-200 border border-slate-300'
                  }`}
                  title="Sales order and delivery dashboard"
                >
                  <ShoppingBag className="w-4 h-4 text-indigo-600" />
                  <span>Sales Dashboard</span>
                </button>
              )}
            </nav>
          </div>

          {/* Right Action Icons & Auth */}
          <div className="flex items-center space-x-3 sm:space-x-4">
            {/* Search Bar */}
            <div className="relative">
              {isSearchExpanded ? (
                <div className="flex items-center bg-slate-100 rounded-full px-3 py-1.5 w-48 sm:w-64 border border-slate-300">
                  <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search silk, dresses..."
                    className="w-full bg-transparent text-xs text-slate-800 focus:outline-none placeholder-slate-400"
                    autoFocus
                  />
                  <button 
                    onClick={() => {
                      setSearchQuery('');
                      setIsSearchExpanded(false);
                    }}
                    className="text-slate-400 hover:text-slate-600 ml-1"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsSearchExpanded(true)}
                  className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition"
                  title="Search products"
                >
                  <Search className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Wishlist */}
            <button
              onClick={() => {
                if (!currentUser) {
                  setAuthStep('login');
                  setIsAuthModalOpen(true);
                } else {
                  setViewMode('profile');
                }
              }}
              className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition"
              title="Saved Wishlist"
            >
              <Heart className="w-5 h-5" />
              {wishlist.length > 0 && (
                <span className="absolute top-0 right-0 w-4 h-4 bg-rose-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </button>

            {/* Cart Button */}
            <button
              id="cart-drawer-toggle-btn"
              onClick={() => setIsCartOpen(true)}
              className="relative p-2 text-slate-800 hover:text-slate-950 hover:bg-slate-100 rounded-full transition"
              title="Shopping Cart"
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-0 right-0 w-4 h-4 bg-indigo-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-xs">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Authentication / User Account */}
            {currentUser ? (
              <div className="relative">
                <button
                  id="user-profile-menu-btn"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center space-x-2 pl-2 pr-1.5 py-1 rounded-full border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition shadow-xs"
                >
                  {currentUser.avatarUrl ? (
                    <img 
                      src={currentUser.avatarUrl} 
                      alt={currentUser.name} 
                      className="w-7 h-7 rounded-full object-cover ring-1 ring-slate-300"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center">
                      {currentUser.name.charAt(0)}
                    </div>
                  )}
                  <span className="text-xs font-medium text-slate-800 hidden sm:inline max-w-[100px] truncate">
                    {currentUser.name.split(' ')[0]}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs text-slate-500">Signed in as</p>
                      <p className="text-sm font-semibold text-slate-900 truncate">{currentUser.name}</p>
                      <p className="text-xs text-slate-500 truncate">{currentUser.email}</p>
                      <div className="mt-1 flex items-center space-x-1.5">
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                          currentUser.role === 'admin' ? 'bg-indigo-100 text-indigo-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {currentUser.role}
                        </span>
                        {currentUser.twoFactorEnabled && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-800 font-medium">
                            2FA Protected
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="py-1">
                      {(currentUser.role === 'admin' || currentUser.role === 'owner') && <button
                        onClick={() => {
                          setViewMode('profile');
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center space-x-2"
                      >
                        <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                        <span>My Account &amp; Order History</span>
                      </button>}

                      {currentUser.role === 'admin' && (
                        <button
                          onClick={() => {
                            openOwnerRegistration();
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center space-x-2"
                        >
                          <UserIcon className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Create Staff / Customer Account</span>
                        </button>
                      )}

                      {currentUser.role === 'owner' && (
                        <button
                          onClick={() => {
                            setViewMode('owner-dashboard');
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center space-x-2"
                        >
                          <Eye className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Sales Activity Monitoring</span>
                        </button>
                      )}

                      {currentUser.role === 'admin' && (
                        <button
                          onClick={() => {
                            setViewMode('admin');
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center space-x-2"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Admin Inventory &amp; Analytics</span>
                        </button>
                      )}

                      {currentUser.role === 'sales' && (
                        <button
                          onClick={() => {
                            setViewMode('sales-dashboard');
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center space-x-2"
                        >
                          <ShoppingBag className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Sales Orders &amp; Delivery</span>
                        </button>
                      )}

                      {currentUser.role === 'admin' && (
                        <button
                          onClick={() => {
                            setViewMode('specs');
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center space-x-2"
                        >
                          <Terminal className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Developer Specifications &amp; ERD</span>
                        </button>
                      )}

                      {currentUser.role === 'admin' && (
                        <button
                          onClick={() => {
                            setAuthStep('jwt-inspector');
                            setIsAuthModalOpen(true);
                            setIsUserMenuOpen(false);
                          }}
                          className="w-full text-left px-4 py-2 text-xs text-indigo-700 hover:bg-indigo-50 flex items-center space-x-2 font-medium"
                        >
                          <Key className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Inspect Active JWT Token</span>
                        </button>
                      )}
                    </div>

                    <div className="border-t border-slate-100 pt-1">
                      <button
                        onClick={() => {
                          logout();
                          setIsUserMenuOpen(false);
                        }}
                        className="w-full text-left px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center space-x-2"
                      >
                        <LogOut className="w-3.5 h-3.5 text-rose-500" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                id="auth-login-trigger-btn"
                onClick={() => {
                  setAuthStep('login');
                  setIsAuthModalOpen(true);
                }}
                className="px-4 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-slate-50 text-xs font-medium tracking-wide transition flex items-center space-x-1.5 shadow-sm"
              >
                <Lock className="w-3.5 h-3.5 text-indigo-300" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile subnav bar */}
      <div className="flex md:hidden border-t border-slate-200 px-4 py-2 bg-slate-50 space-x-2 overflow-x-auto">
        <button
          onClick={() => setViewMode('store')}
          className={`px-3 py-1 text-xs rounded-md font-medium whitespace-nowrap ${
            viewMode === 'store' ? 'bg-slate-900 text-white' : 'text-slate-700 bg-white border border-slate-200'
          }`}
        >
          Boutique
        </button>
        {currentUser?.role === 'admin' && <button
          onClick={() => setViewMode('specs')}
          className={`px-3 py-1 text-xs rounded-md font-medium whitespace-nowrap flex items-center space-x-1 ${
            viewMode === 'specs' ? 'bg-indigo-600 text-white' : 'text-indigo-800 bg-indigo-50 border border-indigo-200'
          }`}
        >
          <Terminal className="w-3 h-3" />
          <span>Dev Specs &amp; ERD</span>
        </button>}
        {currentUser?.role === 'sales' && (
        <button
          onClick={() => setViewMode('sales-dashboard')}
          className={`px-3 py-1 text-xs rounded-md font-semibold whitespace-nowrap flex items-center space-x-1 ${
            viewMode === 'sales-dashboard' ? 'bg-slate-900 text-white' : 'text-slate-800 bg-slate-200 border border-slate-300'
          }`}
        >
          <ShoppingBag className="w-3 h-3 text-indigo-600" />
          <span>Sales Desk</span>
        </button>
        )}
          {(currentUser?.role === 'admin' || currentUser?.role === 'owner') && (
        <button
          onClick={() => {
            setViewMode('admin');
          }}
          className={`px-3 py-1 text-xs rounded-md font-semibold whitespace-nowrap flex items-center space-x-1 ${
            viewMode === 'admin' ? 'bg-slate-900 text-white' : 'text-slate-800 bg-slate-200 border border-slate-300'
          }`}
        >
          <SlidersHorizontal className="w-3 h-3 text-indigo-600" />
          <span>Admin Dashboard</span>
        </button>
        )}
        <button
          onClick={() => setViewMode('profile')}
          className={`px-3 py-1 text-xs rounded-md font-medium whitespace-nowrap ${
            viewMode === 'profile' ? 'bg-slate-900 text-white' : 'text-slate-700 bg-white border border-slate-200'
          }`}
        >
          My Profile
        </button>
      </div>
    </header>
  );
};
