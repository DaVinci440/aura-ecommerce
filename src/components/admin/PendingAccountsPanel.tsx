import React, { useEffect, useState } from 'react';
import { CheckCircle2, Trash2, UserCheck, UserX } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface PendingUser {
  id: string;
  name: string;
  email: string;
  role: 'pending';
  status?: 'awaiting_approval';
  createdAt: string;
}

interface ActiveUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'sales' | 'customer';
  status: 'active';
  createdAt: string;
}

export const PendingAccountsPanel: React.FC = () => {
  const { token, currentUser, showNotification } = useStore();
  const [pendingUsers, setPendingUsers] = useState<PendingUser[]>([]);
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Frank (admin) can approve both sales and admin accounts.
  // Esther (owner) can approve sales accounts only.
  const isAdmin = currentUser?.role === 'admin';
  const isOwner = currentUser?.role === 'owner';
  const canApproveSales = isAdmin || isOwner;
  const canApproveAdmin = isAdmin;
  const canDeleteAccounts = isAdmin;

  const loadPendingUsers = async () => {
    if (!token) return;
    try {
      const response = await fetch('/api/users/pending', { headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) throw new Error('Unable to load pending accounts');
      setPendingUsers(await response.json());
    } catch (error: any) {
      showNotification(error.message || 'Unable to load pending accounts.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadActiveUsers = async () => {
    if (!token || !isAdmin) return;
    try {
      const response = await fetch('/api/auth/users', { headers: { Authorization: `Bearer ${token}` } });
      if (response.ok) setActiveUsers(await response.json());
    } catch { /* non-critical */ }
  };

  useEffect(() => {
    void loadPendingUsers();
    void loadActiveUsers();
  }, [token]);

  const approveUser = async (id: string, role: 'sales' | 'admin') => {
    const response = await fetch(`/api/users/${id}/approve`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ role })
    });
    if (!response.ok) {
      const data = await response.json();
      showNotification(data.error || 'Account approval failed.', 'error');
      return;
    }
    setPendingUsers(users => users.filter(user => user.id !== id));
    showNotification(`Account approved as ${role}.`, 'success');
  };

  const rejectPending = async (id: string) => {
    const response = await fetch(`/api/users/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) {
      showNotification('Account rejection failed.', 'error');
      return;
    }
    setPendingUsers(users => users.filter(user => user.id !== id));
    showNotification('Account request rejected.', 'info');
  };

  // Frank (admin) only — permanently deletes an active account.
  const deleteAccount = async (id: string) => {
    const response = await fetch(`/api/auth/users/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await response.json();
    if (!response.ok) {
      showNotification(data.error || 'Account deletion failed.', 'error');
      return;
    }
    setActiveUsers(users => users.filter(u => u.id !== id));
    setDeleteConfirm(null);
    showNotification(data.message || 'Account deleted.', 'success');
  };

  return (
    <>
      {/* Pending approvals — visible to both Frank (admin) and Esther (owner) */}
      <section className="mb-8 bg-white border border-amber-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-amber-100 bg-amber-50 flex items-center justify-between">
          <div>
            <h2 className="font-serif font-bold text-lg text-amber-950">Pending Accounts ({pendingUsers.length})</h2>
            <p className="text-xs text-amber-800 mt-1">
              {canApproveAdmin
                ? 'Approve sales or admin access only after review.'
                : 'Approve sales-person access only after review.'}
            </p>
          </div>
          <UserCheck className="w-5 h-5 text-amber-700" />
        </div>
        {loading ? (
          <p className="p-5 text-sm text-slate-500">Loading account requests...</p>
        ) : pendingUsers.length === 0 ? (
          <div className="p-5 flex items-center gap-2 text-sm text-slate-500">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />No pending account requests.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr><th className="p-4">Name</th><th className="p-4">Email</th><th className="p-4">Requested</th><th className="p-4 text-right">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pendingUsers.map(user => (
                  <tr key={user.id}>
                    <td className="p-4 font-semibold text-slate-900">{user.name}</td>
                    <td className="p-4 text-slate-600">{user.email}</td>
                    <td className="p-4 text-slate-500">{new Date(user.createdAt).toLocaleDateString()}</td>
                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        {canApproveSales && (
                          <button
                            onClick={() => approveUser(user.id, 'sales')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-500 text-xs"
                          >
                            Approve Sales
                          </button>
                        )}
                        {canApproveAdmin && (
                          <button
                            onClick={() => approveUser(user.id, 'admin')}
                            className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-500 text-xs"
                          >
                            Approve Admin
                          </button>
                        )}
                        <button
                          onClick={() => rejectPending(user.id)}
                          className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50"
                          title="Reject account"
                        >
                          <UserX className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Active account management — Frank (admin) only */}
      {canDeleteAccounts && activeUsers.length > 0 && (
        <section className="mb-8 bg-white border border-rose-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-rose-100 bg-rose-50 flex items-center justify-between">
            <div>
              <h2 className="font-serif font-bold text-lg text-rose-950">Manage Active Accounts</h2>
              <p className="text-xs text-rose-800 mt-1">Permanently delete accounts. Owner accounts are protected and cannot be removed here.</p>
            </div>
            <Trash2 className="w-5 h-5 text-rose-700" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr><th className="p-4">Name</th><th className="p-4">Email</th><th className="p-4">Role</th><th className="p-4 text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeUsers.map(user => (
                  <tr key={user.id}>
                    <td className="p-4 font-semibold text-slate-900">{user.name}</td>
                    <td className="p-4 text-slate-600">{user.email}</td>
                    <td className="p-4 uppercase text-indigo-700 font-semibold">{user.role}</td>
                    <td className="p-4 text-right">
                      {deleteConfirm === user.id ? (
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => deleteAccount(user.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-500 text-xs"
                          >
                            Confirm Delete
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300 text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setDeleteConfirm(user.id)}
                          className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-50"
                          title={`Delete ${user.name}'s account`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
};
