import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Download, ShieldAlert } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface ActivityLog {
  id: string;
  user: string;
  role: 'owner' | 'admin' | 'sales' | 'customer';
  action: string;
  timestamp: string;
}

function exportToCSV(logs: ActivityLog[]) {
  const header = ['User', 'Role', 'Action', 'Timestamp'];
  const rows = logs.map(log => [
    `"${log.user}"`,
    log.role,
    `"${log.action.replace(/"/g, '""')}"`,
    new Date(log.timestamp).toISOString(),
  ]);
  const csv = [header.join(','), ...rows.map(r => r.join(','))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `activity-log-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export const ActivityMonitoring: React.FC = () => {
  const { currentUser, token, showNotification } = useStore();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | ActivityLog['role']>('all');

  const isAdmin = currentUser?.role === 'admin';
  const isOwner = currentUser?.role === 'owner';
  const isPrivileged = isAdmin || isOwner;

  // Owners see sales activity only; Frank (admin) sees everything.
  const visibleRoles = isAdmin ? 'owner, admin, sales and customer' : 'sales only';

  const load = useCallback(async () => {
    if (!token || !isPrivileged) { setLoading(false); return; }
    setLoading(true);
    try {
      const response = await fetch('/api/activity', { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error('Unable to load activity logs');
      setLogs(await response.json() as ActivityLog[]);
    } catch (error: any) {
      showNotification(error.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [token, isPrivileged, showNotification]);

  useEffect(() => { void load(); }, [load]);

  const visibleLogs = filter === 'all' ? logs : logs.filter(log => log.role === filter);

  if (!isPrivileged) {
    return (
      <div className="p-5 rounded-xl border border-rose-200 bg-rose-50 text-sm text-rose-800 flex items-center gap-2">
        <ShieldAlert className="w-4 h-4" />Activity monitoring is restricted to system administrator and owner accounts.
      </div>
    );
  }

  return (
    <section className="mb-8 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h2 className="font-serif font-bold text-lg text-slate-900">Activity Monitoring</h2>
          <p className="text-xs text-slate-500 mt-1">Visible activity: {visibleRoles}.</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Role filter â€” admin only since owner always sees sales-only */}
          {isAdmin && (
            <select
              value={filter}
              onChange={e => setFilter(e.target.value as typeof filter)}
              className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
            >
              <option value="all">All roles</option>
              <option value="owner">Owner</option>
              <option value="admin">Admin</option>
              <option value="sales">Sales</option>
              <option value="customer">Customer</option>
            </select>
          )}
          {/* CSV export â€” Frank (admin) only */}
          {isAdmin && visibleLogs.length > 0 && (
            <button
              onClick={() => exportToCSV(visibleLogs)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition"
              title="Export visible logs as CSV"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
          <button onClick={() => void load()} className="p-2 rounded-lg hover:bg-slate-100" title="Refresh activity">
            <Activity className="w-5 h-5 text-indigo-600" />
          </button>
        </div>
      </div>
      {loading ? (
        <p className="p-5 text-sm text-slate-500">Loading activity logs...</p>
      ) : visibleLogs.length === 0 ? (
        <p className="p-5 text-sm text-slate-500">No activity recorded yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="p-4">User</th>
                <th className="p-4">Role</th>
                <th className="p-4">Action</th>
                <th className="p-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleLogs.map(log => (
                <tr key={log.id}>
                  <td className="p-4 font-medium text-slate-900">{log.user}</td>
                  <td className="p-4 uppercase text-indigo-700 font-semibold">{log.role}</td>
                  <td className="p-4 text-slate-700">{log.action}</td>
                  <td className="p-4 text-slate-500">{new Date(log.timestamp).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {isAdmin && visibleLogs.length > 0 && (
        <div className="px-5 py-3 border-t border-slate-100 text-xs text-slate-400">
          {visibleLogs.length} record{visibleLogs.length !== 1 ? 's' : ''} shown. Use Export CSV to download a local copy.
        </div>
      )}
    </section>
  );
};

