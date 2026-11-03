import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Clock3, Eye, RefreshCw, ShieldCheck, ShoppingBag, UserCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { OperationsConsole } from '../admin/OperationsConsole';

interface ActivityLog {
  id: string;
  user: string;
  role: 'sales';
  action: string;
  timestamp: string;
}

export const OwnerDashboard: React.FC = () => {
  const { currentUser, token, showNotification } = useStore();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!token || currentUser?.role !== 'owner') return;
    setLoading(true);
    try {
      const response = await fetch('/api/activity?role=sales', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Unable to load sales activity');
      setLogs(await response.json());
    } catch (error: any) {
      showNotification(error.message || 'Unable to load sales activity', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [token, currentUser?.role]);

  const uniqueSales = useMemo(() => new Set(logs.map(log => log.user)).size, [logs]);
  const todayCount = useMemo(() => {
    const today = new Date().toDateString();
    return logs.filter(log => new Date(log.timestamp).toDateString() === today).length;
  }, [logs]);

  if (currentUser?.role !== 'owner') return null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <header className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 mb-8 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-indigo-300 font-semibold">Owner monitoring portal</p>
            <h1 className="text-3xl font-serif font-bold mt-2">Sales Activity Overview</h1>
            <p className="text-sm text-slate-300 mt-2 max-w-2xl">
              Monitor what sales staff are doing, and manage store inventory, uploads, analytics, and order fulfillment â€” without access to system specifications or developer tools.
            </p>
          </div>
          <button onClick={() => void load()} className="px-4 py-2.5 bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl text-xs font-semibold flex items-center gap-2">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <Metric icon={<Activity />} label="Sales activities" value={logs.length} />
        <Metric icon={<UserCheck />} label="Sales persons active" value={uniqueSales} />
        <Metric icon={<Clock3 />} label="Activities today" value={todayCount} />
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-serif font-bold text-lg text-slate-900">Sales activity feed</h2>
            <p className="text-xs text-slate-500 mt-1">Owner access is limited to sales-person activity.</p>
          </div>
          <Eye className="w-5 h-5 text-indigo-600" />
        </div>

        {loading ? (
          <p className="p-6 text-sm text-slate-500">Loading sales activity...</p>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center">
            <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-slate-700">No sales activity has been recorded yet.</p>
            <p className="text-xs text-slate-500 mt-1">Sales logins and order actions will appear here.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map(log => (
              <article key={log.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{log.user}</p>
                    <p className="text-xs text-slate-600 mt-1">{log.action}</p>
                  </div>
                </div>
                <time className="text-xs text-slate-400">{new Date(log.timestamp).toLocaleString()}</time>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="mt-6 p-4 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        Technical specifications, developer documentation, and system administration tools are intentionally unavailable to the owner role.
      </div>

      {/* Store operations: inventory, drag-and-drop uploader, analytics, and
          order fulfillment â€” same console the System Administrator uses,
          minus the system-admin-only tools (handled by the audience prop). */}
      <div className="mt-10">
        <OperationsConsole audience="owner" />
      </div>
    </div>
  );
};

const Metric: React.FC<{ icon: React.ReactNode; label: string; value: number }> = ({ icon, label, value }) => (
  <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
    <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">{icon}</div>
    <div><p className="text-xs text-slate-500">{label}</p><p className="text-2xl font-semibold text-slate-900">{value}</p></div>
  </div>
);

