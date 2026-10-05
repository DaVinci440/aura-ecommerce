import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff, KeyRound, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Role } from '../../types';
import { useStore } from '../../context/StoreContext';

type AuthPageMode =
  | 'staff-auth'
  | 'customer-login'
  | 'admin-login'
  | 'sales-login'
  | 'sales-register'
  | 'owner-register';

interface RoleAuthPageProps {
  mode: AuthPageMode;
  onNavigate: (path: string) => void;
}

const pageConfig: Record<
  AuthPageMode,
  { title: string; eyebrow: string; submit: string; role?: Exclude<Role, 'customer' | 'pending'> }
> = {
  'staff-auth': { title: 'Staff sign in', eyebrow: 'Secure staff portal', submit: 'Continue' },
  'customer-login': { title: 'Customer sign in', eyebrow: 'Boutique access', submit: 'Enter storefront' },
  'admin-login': { title: 'Administrator sign in', eyebrow: 'Owner access', submit: 'Enter admin dashboard', role: 'admin' },
  'sales-login': { title: 'Sales staff sign in', eyebrow: 'Sales operations', submit: 'Enter sales dashboard', role: 'sales' },
  'sales-register': { title: 'Request sales access', eyebrow: 'Internal account request', submit: 'Submit approval request' },
  'owner-register': { title: 'Create staff account', eyebrow: 'Owner account management', submit: 'Create active account' }
};

const salesEmailForName = (name: string) => {
  const parts = name.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const emailBase = parts.map(part => part.replace(/[^a-z0-9]/g, '')).filter(Boolean).join('.');
  return `${emailBase || 'staff.member'}@m&s.sales`;
};

export const RoleAuthPage: React.FC<RoleAuthPageProps> = ({ mode, onNavigate }) => {
  const { login, requestSalesAccount, createOwnerAccount, registerOwner, requestPasswordReset, confirmPasswordReset, showNotification, currentUser } = useStore();
  const config = pageConfig[mode];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupSecret, setSetupSecret] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [credentialError, setCredentialError] = useState('');
  const [role, setRole] = useState<'sales' | 'customer'>('sales');
  const [staffPortal, setStaffPortal] = useState<'admin' | 'sales'>('admin');

  const canManageAccounts = currentUser?.role === 'owner' || currentUser?.role === 'admin';
  const isOwnerBootstrap = mode === 'owner-register' && !canManageAccounts;
  const isLoginMode = mode === 'staff-auth' || mode === 'customer-login' || mode === 'admin-login' || mode === 'sales-login';

  // Password reset is a self-contained sub-flow shown in place of the normal
  // login form. 'request' asks for the email; 'complete' asks for the new
  // password. The dev-mode token from requestPasswordReset is stored and
  // sent straight to confirmPasswordReset — there is no email service wired
  // up in this project, so this is the only way the flow can complete
  // locally. Wire up a real mailer before relying on this in production.
  const [resetView, setResetView] = useState<'hidden' | 'request' | 'complete'>('hidden');
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);

  const handleRequestReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setResetSubmitting(true);
    const token = await requestPasswordReset(resetEmail);
    if (token) {
      setResetToken(token);
      setResetView('complete');
    } else {
      setResetView('hidden');
    }
    setResetSubmitting(false);
  };

  const handleConfirmReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setResetSubmitting(true);
    const success = await confirmPasswordReset(resetToken, newPassword);
    if (success) {
      setResetView('hidden');
      setResetEmail('');
      setResetToken('');
      setNewPassword('');
    }
    setResetSubmitting(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setCredentialError('');
    setSubmitting(true);

    if (mode === 'sales-register') {
      const submitted = await requestSalesAccount(name, password);
      if (submitted) {
        showNotification('Your account request has been submitted and awaits admin approval.', 'success');
        onNavigate('/sales/login');
      }
    } else if (isOwnerBootstrap) {
      const created = await registerOwner(name, email, password, setupSecret);
      if (created) onNavigate('/admin/dashboard');
    } else if (mode === 'owner-register') {
      const created = await createOwnerAccount(name, email, password, role);
      if (created) onNavigate(role === 'sales' ? '/sales/login' : '/store');
    } else {
      // The backend authenticates every portal (customer/admin/sales) with
      // { email, password } — there is no separate "username" concept. The
      // portal itself is determined by which URL the request hits, not by
      // the body shape, so the identifier is always the email field here.
      const loginRole: Exclude<Role, 'pending'> =
        mode === 'staff-auth' ? staffPortal
        : mode === 'customer-login' ? 'customer'
        : (config.role as Exclude<Role, 'customer' | 'pending'>);

      const authenticated = await login(email, password, loginRole);
      if (authenticated) {
        onNavigate(
          localStorage.getItem('role') === 'owner'
            ? '/owner/dashboard'
            : loginRole === 'admin'
            ? '/admin/dashboard'
            : loginRole === 'sales'
            ? '/sales-dashboard'
            : '/store'
        );
      } else {
        setCredentialError('Email or password is incorrect, or this account is not authorized for this portal.');
      }
    }

    setSubmitting(false);
  };

  return (
    <main className="min-h-[calc(100vh-10rem)] bg-slate-950 px-4 py-12 flex items-center justify-center">
      <section className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-slate-900 text-white p-7">
          <div className="flex items-center gap-2 text-indigo-300 text-xs uppercase tracking-[0.18em] font-semibold">
            <ShieldCheck className="w-4 h-4" />{config.eyebrow}
          </div>
          <h1 className="mt-3 text-3xl font-serif font-bold">{config.title}</h1>
          <p className="mt-2 text-sm text-slate-300">Role access is granted only by the server-issued JWT.</p>
        </div>
        {isLoginMode && resetView !== 'hidden' ? (
          resetView === 'request' ? (
            <form onSubmit={handleRequestReset} className="p-7 space-y-5">
              <label className="block text-sm text-slate-700">
                Account email
                <input
                  required
                  type="text"
                  inputMode="email"
                  value={resetEmail}
                  onChange={event => setResetEmail(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                />
              </label>
              <button
                type="submit"
                disabled={resetSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                <KeyRound className="w-4 h-4" />
                {resetSubmitting ? 'Please wait…' : 'Send reset link'}
              </button>
              <button
                type="button"
                onClick={() => setResetView('hidden')}
                className="w-full text-center text-xs text-slate-500 hover:text-slate-800"
              >
                Back to sign in
              </button>
            </form>
          ) : (
            <form onSubmit={handleConfirmReset} className="p-7 space-y-5">
              <p className="text-xs text-slate-500">
                This project has no email service configured, so the reset token is shown here directly instead of
                being emailed. It expires in 15 minutes.
              </p>
              <label className="block text-sm text-slate-700">
                Reset token
                <input
                  required
                  value={resetToken}
                  onChange={event => setResetToken(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-mono text-xs"
                />
              </label>
              <label className="block text-sm text-slate-700">
                New password
                <input
                  required
                  minLength={8}
                  type="password"
                  value={newPassword}
                  onChange={event => setNewPassword(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                />
              </label>
              <button
                type="submit"
                disabled={resetSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                <KeyRound className="w-4 h-4" />
                {resetSubmitting ? 'Please wait…' : 'Set new password'}
              </button>
              <button
                type="button"
                onClick={() => setResetView('hidden')}
                className="w-full text-center text-xs text-slate-500 hover:text-slate-800"
              >
                Back to sign in
              </button>
            </form>
          )
        ) : (
        <form onSubmit={handleSubmit} className="p-7 space-y-5">
          {mode === 'staff-auth' && (
            <label className="block text-sm text-slate-700">
              Portal
              <select
                value={staffPortal}
                onChange={event => setStaffPortal(event.target.value as 'admin' | 'sales')}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              >
                <option value="admin">Admin / Owner</option>
                <option value="sales">Sales Staff</option>
              </select>
            </label>
          )}

          {(mode === 'sales-register' || mode === 'owner-register') && (
            <label className="block text-sm text-slate-700">
              Full name
              <input
                required
                value={name}
                onChange={event => setName(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              />
            </label>
          )}

          {mode === 'owner-register' && canManageAccounts && (
            <>
              <label className="block text-sm text-slate-700">
                Account role
                <select
                  value={role}
                  onChange={event => setRole(event.target.value as 'sales' | 'customer')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                >
                  <option value="sales">Sales</option>
                  <option value="customer">Customer</option>
                </select>
              </label>
              <p className="text-xs text-emerald-700">
                Owner-created accounts are active immediately and do not require system-admin approval.
              </p>
            </>
          )}

          {isOwnerBootstrap && (
            <label className="block text-sm text-slate-700">
              Setup secret
              <input
                required
                type="password"
                value={setupSecret}
                onChange={event => setSetupSecret(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                placeholder="Provided by whoever deployed this server"
              />
              <span className="mt-1 block text-xs text-slate-500">
                One-time secret set as OWNER_SETUP_SECRET on the server. Only needed to create the very first owner account.
              </span>
            </label>
          )}

          {mode === 'sales-register' ? (
            <label className="block text-sm text-slate-700">
              Assigned sales email
              <input
                readOnly
                value={salesEmailForName(name)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono"
              />
            </label>
          ) : (
            <label className="block text-sm text-slate-700">
              Email address
              <input
                required
                type="text"
                inputMode="email"
                value={email}
                onChange={event => setEmail(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
              />
            </label>
          )}

          <label className="block text-sm text-slate-700">
            Password
            <div className="relative mt-1">
              <input
                required
                minLength={8}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={event => setPassword(event.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword(value => !value)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-900"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          {credentialError && (
            <p className="text-sm text-rose-600" role="alert">{credentialError}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <LockKeyhole className="w-4 h-4" />
            {submitting ? 'Please wait…' : config.submit}
            <ArrowRight className="w-4 h-4" />
          </button>

          {isLoginMode && (
            <button
              type="button"
              onClick={() => { setResetEmail(email); setResetView('request'); }}
              className="w-full text-center text-xs text-slate-500 hover:text-slate-800"
            >
              Forgot password?
            </button>
          )}
        </form>
        )}
      </section>
    </main>
  );
};
