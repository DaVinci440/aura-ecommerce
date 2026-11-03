import React, { Suspense } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { AuthModal } from './components/auth/AuthModal';
import { RoleAuthPage } from './components/auth/RoleAuthPage';
import { CheckCircle, AlertCircle, Info } from 'lucide-react';

const AdminDashboard = React.lazy(() => import('./components/admin/AdminDashboard').then(module => ({ default: module.AdminDashboard })));
const OwnerDashboard = React.lazy(() => import('./components/owner/OwnerDashboard').then(module => ({ default: module.OwnerDashboard })));
const SalesDashboard = React.lazy(() => import('./components/sales/SalesDashboard').then(module => ({ default: module.SalesDashboard })));
const POSDashboard = React.lazy(() => import('./components/sales/POSDashboard').then(module => ({ default: module.POSDashboard })));
const SpecsHub = React.lazy(() => import('./components/specs/SpecsHub').then(module => ({ default: module.SpecsHub })));

const MainContent: React.FC = () => {
  const { viewMode, notification, currentUser, setViewMode } = useStore();

  React.useEffect(() => {
    const allowed = viewMode === 'admin' || viewMode === 'specs'
      ? currentUser?.role === 'admin'
      : viewMode === 'owner-dashboard'
        ? currentUser?.role === 'owner'
        : ['sales','admin','owner'].includes(currentUser?.role || '');
    if (!allowed) setViewMode('pos');
  }, [viewMode, currentUser, setViewMode]);

  React.useEffect(() => {
    if (['sales','admin','owner'].includes(currentUser?.role || '') && (viewMode === 'store' || viewMode === 'profile')) {
      setViewMode('pos');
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
        <Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">Loading staff workspace…</div>}>
          {viewMode === 'owner-dashboard' && currentUser?.role === 'owner' && (
            <div className="animate-in fade-in duration-150"><OwnerDashboard /></div>
          )}
          {viewMode === 'admin' && currentUser?.role === 'admin' && (
            <div className="animate-in fade-in duration-150"><AdminDashboard /></div>
          )}
          {viewMode === 'sales-dashboard' && currentUser?.role === 'sales' && (
            <div className="animate-in fade-in duration-150"><SalesDashboard /></div>
          )}
          {viewMode === 'specs' && currentUser?.role === 'admin' && (
            <div className="animate-in fade-in duration-150"><SpecsHub /></div>
          )}
          {viewMode === 'pos' && ['sales','admin','owner'].includes(currentUser?.role || '') && (
            <div className="animate-in fade-in duration-150"><POSDashboard /></div>
          )}
        </Suspense>
      </main>

      <footer className="border-t border-slate-800 bg-slate-950 px-4 py-5 text-center text-xs text-slate-400">
        Modest &amp; Stylish by Ohemaaba · Staff operations portal
      </footer>
      <AuthModal />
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
    if (nextPath.startsWith('/shop')) {
      window.location.assign(nextPath);
      return;
    }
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
      {path === '/admin/login' && <RoleAuthPage mode="admin-login" onNavigate={navigate} />}
      {path === '/sales/login' && <RoleAuthPage mode="sales-login" onNavigate={navigate} />}
      {path === '/sales/register' && <RoleAuthPage mode="sales-register" onNavigate={navigate} />}
      {path === '/owner/register' && <RoleAuthPage mode="owner-register" onNavigate={navigate} />}
      {['/admin/dashboard', '/owner/dashboard', '/sales-dashboard'].includes(path) && <DashboardRoute path={path} />}
      {!['/auth', '/admin/login', '/sales/login', '/sales/register', '/owner/register', '/admin/dashboard', '/owner/dashboard', '/sales-dashboard'].includes(path) && (
        <StaffEntry onNavigate={navigate} />
      )}
    </StoreProvider>
  );
}

const StaffEntry: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { currentUser, setViewMode } = useStore();
  const isStaff = ['sales','admin','owner'].includes(currentUser?.role || '');

  React.useEffect(() => {
    if (isStaff) setViewMode('pos');
  }, [isStaff, setViewMode]);

  if (!isStaff) return <RoleAuthPage mode="staff-auth" onNavigate={onNavigate} />;
  return <MainContent />;
};
