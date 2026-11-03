import React, { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Database, Gauge, HardDrive, RefreshCw, Server, Users } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface Health {
  status: 'ok' | 'degraded';
  uptimeSeconds: number;
  nodeVersion: string;
  memoryUsedMb: number;
  memoryTotalMb: number;
  database: 'connected' | 'disconnected';
  userCount: number;
  activityCount: number;
  pendingAccountCount: number;
  databaseLatencyMs: number;
  aiConfigured: boolean;
  lastActivity: { user: string; role: string; action: string; timestamp: string } | null;
  checkedAt: string;
  responseMs?: number;
}

export const SystemMonitoringPanel: React.FC = () => {
  const { currentUser, token, showNotification } = useStore();
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (silent = false) => {
    if (currentUser?.role !== 'admin' || !token) return;
    if (!silent) setLoading(true);
    try {
      const started = performance.now();
      const response = await fetch('/api/admin/system/health', { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load system health');
      setHealth({ ...data, responseMs: Math.round(performance.now() - started) });
    } catch (error: any) {
      if (!silent) showNotification(error.message || 'System health check failed', 'error');
    } finally {
      setLoading(false);
    }
  }, [currentUser?.role, token, showNotification]);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(true), 30000);
    return () => window.clearInterval(interval);
  }, [load]);

  if (currentUser?.role !== 'admin') return null;

  return (
    <section className="mb-8 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
      <div className="p-5 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h2 className="font-serif font-bold text-lg text-slate-900">System Monitoring</h2>
          <p className="text-xs text-slate-500 mt-1">Health, database, resource, and usage telemetry for the system administrator.</p>
        </div>
        <button onClick={() => void load()} className="p-2 rounded-lg hover:bg-slate-100 text-slate-600" title="Refresh system health">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {!health ? (
        <p className="p-6 text-sm text-slate-500">Checking system health...</p>
      ) : (
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <HealthCard icon={<Server />} label="API status" value={health.status === 'ok' ? 'Healthy' : 'Degraded'} good={health.status === 'ok'} />
          <HealthCard icon={<Database />} label="Database" value={health.database} good={health.database === 'connected'} />
          <HealthCard icon={<Gauge />} label="Memory used" value={`${health.memoryUsedMb} MB / ${health.memoryTotalMb} MB`} good />
          <HealthCard icon={<HardDrive />} label="Uptime" value={formatUptime(health.uptimeSeconds)} good />
          <HealthCard icon={<Users />} label="Registered users" value={String(health.userCount)} good />
          <HealthCard icon={<Activity />} label="Audit events" value={String(health.activityCount)} good />
          <HealthCard icon={<CheckCircle2 />} label="Node runtime" value={health.nodeVersion.replace('v', 'Node ')} good />
          <HealthCard icon={<AlertTriangle />} label="Pending approvals" value={String(health.pendingAccountCount)} good={health.pendingAccountCount === 0} />
          <HealthCard icon={<Gauge />} label="DB latency" value={`${health.databaseLatencyMs} ms`} good={health.databaseLatencyMs < 500} />
          <HealthCard icon={<Activity />} label="AI assistant" value={health.aiConfigured ? 'Configured' : 'Not configured'} good={health.aiConfigured} />
          <HealthCard icon={<AlertTriangle />} label="Last checked" value={new Date(health.checkedAt).toLocaleTimeString()} good />
        </div>
      )}

      {health?.lastActivity && (
        <div className="mx-5 mb-5 p-4 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-[10px] uppercase tracking-wider font-bold text-slate-500">Latest audited activity</p>
          <p className="text-xs font-semibold text-slate-900 mt-1">{health.lastActivity.user} Â· {health.lastActivity.role}</p>
          <p className="text-xs text-slate-600 mt-1">{health.lastActivity.action}</p>
          <p className="text-[10px] text-slate-400 mt-1">{new Date(health.lastActivity.timestamp).toLocaleString()}</p>
        </div>
      )}
    </section>
  );
};

const HealthCard: React.FC<{ icon: React.ReactNode; label: string; value: string; good: boolean }> = ({ icon, label, value, good }) => (
  <div className="border border-slate-200 rounded-xl p-4">
    <div className="flex items-center gap-2 text-slate-500 mb-2"><span className="text-indigo-600">{icon}</span><span className="text-xs">{label}</span></div>
    <div className={`text-sm font-semibold ${good ? 'text-slate-900' : 'text-rose-700'}`}>{value}</div>
  </div>
);

function formatUptime(seconds: number) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${days}d ${hours}h ${minutes}m`;
}

