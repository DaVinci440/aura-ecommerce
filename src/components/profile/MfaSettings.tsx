import React, { useState } from 'react';
import { QrCode, Shield } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const MfaSettings: React.FC = () => {
  const {
    currentUser,
    mfaEnrollment,
    beginMfaEnrollment,
    verifyMfaEnrollment,
    disableMfa,
    cancelMfaEnrollment,
  } = useStore();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDisable, setConfirmDisable] = useState(false);

  if (!currentUser) return null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(code)) return;
    setBusy(true);
    const success = mfaEnrollment
      ? await verifyMfaEnrollment(code)
      : await disableMfa(code);
    if (success) {
      setCode('');
      setConfirmDisable(false);
    }
    setBusy(false);
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <Shield className="w-5 h-5 text-emerald-600" />
          <h3 className="text-sm font-bold text-slate-900">Two-Factor Authentication (2FA)</h3>
        </div>
        {!mfaEnrollment && !confirmDisable && (
          <button
            type="button"
            onClick={() => currentUser.twoFactorEnabled
              ? setConfirmDisable(true)
              : void beginMfaEnrollment()}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
              currentUser.twoFactorEnabled
                ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                : 'bg-indigo-600 text-white hover:bg-indigo-500'
            }`}
          >
            {currentUser.twoFactorEnabled ? 'Disable 2FA' : 'Enable 2FA'}
          </button>
        )}
      </div>

      <p className="text-xs text-slate-600 leading-relaxed">
        Protect sign-in with a time-based code from your authenticator app through Supabase Auth.
      </p>

      {mfaEnrollment && (
        <form onSubmit={submit} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
          <div className="flex items-center gap-2 text-xs text-slate-700">
            <QrCode className="w-4 h-4 text-slate-500" />
            <span>Scan this QR code with your authenticator app</span>
          </div>
          <img src={mfaEnrollment.qrCode} alt="TOTP enrollment QR code" className="w-44 h-44 mx-auto" />
          <p className="text-[11px] text-slate-500">If scanning is unavailable, enter this setup key manually:</p>
          <p className="font-mono text-xs bg-slate-900 text-indigo-300 p-2 rounded tracking-widest text-center font-bold break-all">
            {mfaEnrollment.secret}
          </p>
          <label className="block text-xs text-slate-700">
            Authenticator code
            <input
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={event => setCode(event.target.value.replace(/\D/g, ''))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-center font-mono tracking-[0.3em]"
            />
          </label>
          <div className="flex gap-2">
            <button disabled={busy} className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
              {busy ? 'Verifying…' : 'Verify and enable'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setCode('');
                void cancelMfaEnrollment();
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {confirmDisable && (
        <form onSubmit={submit} className="bg-rose-50 p-4 rounded-xl border border-rose-200 space-y-3">
          <label className="block text-xs text-slate-700">
            Enter a current authenticator code to disable MFA
            <input
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={event => setCode(event.target.value.replace(/\D/g, ''))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-center font-mono tracking-[0.3em]"
            />
          </label>
          <div className="flex gap-2">
            <button disabled={busy} className="flex-1 rounded-lg bg-rose-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
              {busy ? 'Disabling…' : 'Confirm disable'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setCode('');
                setConfirmDisable(false);
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
