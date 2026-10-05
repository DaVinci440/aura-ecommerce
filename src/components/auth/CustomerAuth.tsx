import React, { useState } from 'react';
import { Eye, EyeOff, LockKeyhole, ShoppingBag } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const CustomerAuth: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { login, register, showNotification } = useStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    const result = mode === 'login' ? await login(email, password, 'customer') : await register(name, email, password);
    if (result && result !== 'mfa_required') {
      showNotification(mode === 'login' ? 'Welcome back to the boutique.' : 'Account created. Check your email if confirmation is required.', 'success');
      onNavigate('/store');
    } else if (result !== 'mfa_required') {
      setError(mode === 'login' ? 'Email or password is incorrect.' : 'Unable to create your account. Check the details and try again.');
    }
    setSubmitting(false);
  };

  return <main className="min-h-[calc(100vh-10rem)] bg-slate-950 px-4 py-12 flex items-center justify-center"><section className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden"><div className="bg-slate-900 text-white p-7"><div className="flex items-center gap-2 text-indigo-300 text-xs uppercase tracking-[0.18em] font-semibold"><ShoppingBag className="w-4 h-4" />Customer access</div><h1 className="mt-3 text-3xl font-serif font-bold">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1><p className="mt-2 text-sm text-slate-300">Shop modest, expressive pieces from Modest &amp; Stylish by Ohemaaba.</p></div><div className="p-7"><div className="flex gap-2 mb-6"><button type="button" onClick={() => setMode('login')} className={`flex-1 rounded-lg py-2 text-sm font-semibold ${mode === 'login' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>Sign in</button><button type="button" onClick={() => setMode('register')} className={`flex-1 rounded-lg py-2 text-sm font-semibold ${mode === 'register' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>Create account</button></div><form onSubmit={submit} className="space-y-4">{mode === 'register' && <label className="block text-sm text-slate-700">Full name<input required value={name} onChange={event => setName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label>}<label className="block text-sm text-slate-700">Email<input required type="email" value={email} onChange={event => setEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label><label className="block text-sm text-slate-700">Password<div className="relative mt-1"><input required minLength={8} type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2.5 pr-11" /><button type="button" onClick={() => setShowPassword(value => !value)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500" title={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div></label>{error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{error}</p>}<button disabled={submitting} className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white py-3 font-semibold flex items-center justify-center gap-2"><LockKeyhole className="w-4 h-4" />{submitting ? 'Checking...' : mode === 'login' ? 'Sign in' : 'Create account'}</button></form><button type="button" onClick={() => onNavigate('/auth')} className="mt-5 text-xs text-slate-500 hover:text-indigo-600">Staff sign in</button></div></section></main>;
};
