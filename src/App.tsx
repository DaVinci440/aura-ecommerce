import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { HeroBanner } from './components/storefront/HeroBanner';
import { ProductCatalog } from './components/storefront/ProductCatalog';
import { ProductDetailModal } from './components/storefront/ProductDetailModal';
import { CartDrawer } from './components/storefront/CartDrawer';
import { CheckoutModal } from './components/storefront/CheckoutModal';
import { CustomerProfile } from './components/profile/CustomerProfile';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { OwnerDashboard } from './components/owner/OwnerDashboard';
import { SalesDashboard } from './components/sales/SalesDashboard';
import { POSDashboard } from './components/sales/POSDashboard';
import { SpecsHub } from './components/specs/SpecsHub';
import { AuthModal } from './components/auth/AuthModal';
import { RoleAuthPage } from './components/auth/RoleAuthPage';
import { OhemaabaAssistant } from './components/ai/OhemaabaAssistant';
import { Footer } from './components/Footer';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react';

const MainContent: React.FC = () => {
  const { viewMode, notification, currentUser, setViewMode, showNotification } = useStore();

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    if (!payment) return;
    if (payment === 'success') showNotification(`Payment verified. Order ${params.get('order') || ''} is confirmed.`, 'success');
    else showNotification('Payment was not completed. Your order is still pending; contact the store if you were charged.', 'error');
    window.history.replaceState({}, '', window.location.pathname);
  }, [showNotification]);

  React.useEffect(() => {
    if (viewMode === 'admin' && currentUser?.role !== 'admin') {
      setViewMode('store');
    }
    if (viewMode === 'owner-dashboard' && currentUser?.role !== 'owner') {
      setViewMode('store');
    }
    if ((viewMode === 'sales-dashboard' || viewMode === 'pos') && !['sales','admin','owner'].includes(currentUser?.role || '')) {
      setViewMode('store');
    }
    if (viewMode === 'specs' && currentUser?.role !== 'admin') {
      setViewMode('store');
    }
  }, [viewMode, currentUser, setViewMode]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans selection:bg-indigo-600 selection:text-white">
      {/* Toast Notification Container */}
      {notification && (
        <div className="fixed bottom-5 right-5 z-50 animate-in slide-in-from-bottom-5 fade-in duration-200">
          <div className={`flex items-center space-x-2.5 px-4 py-3 rounded-xl shadow-2xl text-xs font-medium border ${
            notification.type === 'success' ? 'bg-slate-900 text-white border-emerald-500/60 ring-1 ring-emerald-500/20' :
            notification.type === 'error' ? 'bg-rose-950 text-white border-rose-600 ring-1 ring-rose-500/20' :
            'bg-slate-900 text-white border-slate-700 ring-1 ring-indigo-500/20'
          }`}>
            {notification.type === 'success' && <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />}
            {notification.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
            {notification.type === 'info' && <Info className="w-4 h-4 text-indigo-400 shrink-0" />}
            <span>{notification.message}</span>
          </div>
        </div>
      )}

      {/* Global Navigation Header */}
      <Header />

      {/* Dynamic View Controller */}
      <main className="flex-1">
        {viewMode === 'store' && (
          <div className="animate-in fade-in duration-150">
            <HeroBanner />
            <ProductCatalog />
          </div>
        )}

        {viewMode === 'profile' && (
          <div className="animate-in fade-in duration-150">
            <CustomerProfile />
          </div>
        )}

        {viewMode === 'owner-dashboard' && currentUser?.role === 'owner' && (
          <div className="animate-in fade-in duration-150">
            <OwnerDashboard />
          </div>
        )}

        {viewMode === 'admin' && currentUser?.role === 'admin' && (
          <div className="animate-in fade-in duration-150">
            <AdminDashboard />
          </div>
        )}

        {viewMode === 'sales-dashboard' && currentUser?.role === 'sales' && (
          <div className="animate-in fade-in duration-150">
            <SalesDashboard />
          </div>
        )}

        {viewMode === 'specs' && currentUser?.role === 'admin' && (
          <div className="animate-in fade-in duration-150">
            <SpecsHub />
          </div>
        )}

        {viewMode === 'pos' && ['sales','admin','owner'].includes(currentUser?.role || '') && (
          <div className="animate-in fade-in duration-150">
            <POSDashboard />
          </div>
        )}
      </main>

      {/* Overlays & Modals */}
      <ProductDetailModal />
      <CartDrawer />
      <CheckoutModal />
      <OhemaabaAssistant />

      {/* Global Footer */}
      <Footer />
    </div>
  );
};

const DashboardRoute: React.FC<{ path: string }> = ({ path }) => {
  const { currentUser, setViewMode } = useStore();
  const allowed = path === '/admin/dashboard'
    ? currentUser?.role === 'admin'
    : path === '/owner/dashboard'
      ? currentUser?.role === 'owner'
      : path === '/sales-dashboard' && currentUser?.role === 'sales';

  React.useEffect(() => {
    if (allowed) {
      setViewMode(
        path === '/admin/dashboard' ? 'admin' :
        path === '/owner/dashboard' ? 'owner-dashboard' : 'sales-dashboard'
      );
    }
  }, [allowed, path, setViewMode]);

  if (!allowed) return <RoleAuthPage mode={path === '/sales-dashboard' ? 'sales-login' : 'admin-login'} onNavigate={(nextPath) => { window.history.pushState({}, '', nextPath); window.dispatchEvent(new PopStateEvent('popstate')); }} />;
  return <MainContent />;
};

export default function App() {
  const [path, setPath] = React.useState(() => window.location.pathname);

  const navigate = (nextPath: string) => {
    window.history.pushState({}, '', nextPath);
    setPath(nextPath);
  };

  React.useEffect(() => {
    const handlePopState = () => setPath(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  return (
    <StoreProvider>
      {path === '/auth' && <RoleAuthPage mode="staff-auth" onNavigate={navigate} />}
      {path === '/login' && <RoleAuthPage mode="customer-login" onNavigate={navigate} />}
      {path === '/customer/auth' && <RoleAuthPage mode="customer-login" onNavigate={navigate} />}
      {path === '/admin/login' && <RoleAuthPage mode="admin-login" onNavigate={navigate} />}
      {path === '/sales/login' && <RoleAuthPage mode="sales-login" onNavigate={navigate} />}
      {path === '/sales/register' && <RoleAuthPage mode="sales-register" onNavigate={navigate} />}
      {path === '/owner/register' && <RoleAuthPage mode="owner-register" onNavigate={navigate} />}
      {['/admin/dashboard', '/owner/dashboard', '/sales-dashboard'].includes(path) && <DashboardRoute path={path} />}
      {!['/auth', '/login', '/customer/auth', '/admin/login', '/sales/login', '/sales/register', '/owner/register', '/admin/dashboard', '/owner/dashboard', '/sales-dashboard'].includes(path) && <MainContent />}
      <AuthModal />
    </StoreProvider>
  );
}
