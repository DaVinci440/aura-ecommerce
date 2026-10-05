import React, { useState } from 'react';
import { KeyRound, UserPlus } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const AccountProvisioningPanel: React.FC = () => {
  const { token, showNotification } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'sales' | 'customer'>('sales');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) {
      showNotification('An authenticated admin or owner session is required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch('/api/admin/create-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name, email, password, role })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Account creation failed');
      setName('');
      setEmail('');
      setPassword('');
      setRole('sales');
      showNotification('Account created successfully by system admin/owner.', 'success');
    } catch (error: any) {
      showNotification(error.message || 'Unable to create account.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mb-8 bg-white border border-indigo-200 rounded-2xl shadow-sm overflow-hidden">
      <div className="p-5 bg-indigo-50 border-b border-indigo-100 flex items-center gap-3">
        <UserPlus className="w-5 h-5 text-indigo-700" />
        <div><h2 className="font-serif font-bold text-lg text-indigo-950">Create Active Account</h2><p className="text-xs text-indigo-800 mt-1">For trusted owner and system-admin use. No approval is required.</p></div>
      </div>
      <form onSubmit={handleSubmit} className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <label className="text-xs font-semibold text-slate-700">Name<input required value={name} onChange={event => setName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" /></label>
        <label className="text-xs font-semibold text-slate-700">Email<input required type="text" inputMode="email" value={email} onChange={event => setEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" /></label>
        <label className="text-xs font-semibold text-slate-700">Temporary password<input required minLength={8} type="password" value={password} onChange={event => setPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal" /></label>
        <label className="text-xs font-semibold text-slate-700">Role<select value={role} onChange={event => setRole(event.target.value as 'sales' | 'customer')} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"><option value="sales">Sales</option><option value="customer">Customer</option></select></label>
        <button disabled={submitting} className="rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-4 py-2.5 text-xs font-semibold flex items-center justify-center gap-2"><KeyRound className="w-4 h-4" />{submitting ? 'Creating...' : 'Create Account'}</button>
      </form>
    </section>
  );
};
