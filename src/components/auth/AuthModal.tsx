import React, { useState } from 'react';
import { 
  X, 
  ShieldCheck, 
  Lock, 
  Mail, 
  User, 
  Key, 
  Fingerprint, 
  CheckCircle, 
  ArrowRight, 
  Shield, 
  RefreshCw, 
  Info,
  Copy,
  ExternalLink
  , Eye
  , EyeOff
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BrandEmblem } from '../common/BrandLogo';

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    authStep,
    setAuthStep,
    login,
    socialLogin,
    verify2FA,
    register,
    tempLoginUser,
    decodedToken,
    showNotification,
    currentUser
  } = useStore();

  // Form states
  const [email, setEmail] = useState('sophia.laurent@example.com');
  const [password, setPassword] = useState('SecurePass2026!');
  const [name, setName] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetStep, setResetStep] = useState<'request' | 'sent' | 'done'>('request');
  const [copiedKey, setCopiedKey] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  if (!isAuthModalOpen) return null;

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      showNotification('Please enter an email address', 'error');
      return;
    }
    login(email, password);
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email) {
      showNotification('Please fill in all registration fields', 'error');
      return;
    }
    register(name, email, password);
  };

  const handle2FASubmit = (e: React.FormEvent) => {
    e.preventDefault();
    verify2FA(totpCode);
  };

  const handlePasswordReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) {
      showNotification('Please enter your recovery email', 'error');
      return;
    }
    setResetStep('sent');
    showNotification('Password reset link and cryptographic token generated!', 'success');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 relative">
        {/* Close Button */}
        <button
          onClick={() => setIsAuthModalOpen(false)}
          className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-100 transition z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Top Header Badge */}
        <div className="bg-slate-900 text-slate-100 p-6 pb-5">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              <span>Secure Sign In</span>
            </div>
            <div className="p-1 rounded-lg bg-slate-800/80 border border-slate-700">
              <BrandEmblem className="w-6 h-6 text-indigo-300" color="#A5B4FC" />
            </div>
          </div>
          <h2 className="text-xl font-serif font-bold text-white">
            {authStep === 'login' && 'Sign In to Modest & Stylish'}
            {authStep === 'register' && 'Join Modest & Stylish by Ohemaaba'}
            {authStep === '2fa' && 'Two-Factor Authentication'}
            {authStep === 'forgot' && 'Reset Password'}
            {authStep === 'jwt-inspector' && 'JWT Token Inspector'}
          </h2>
          <p className="text-slate-400 text-xs mt-1">
            {authStep === 'login' && 'Enter your credentials or use social single sign-on.'}
            {authStep === 'register' && 'Join Modest & Stylish by Ohemaaba for exclusive pieces & fast checkout.'}
            {authStep === '2fa' && 'Enter the 6-digit TOTP code from your authenticator app.'}
            {authStep === 'forgot' && 'We will send a cryptographically signed reset token.'}
            {authStep === 'jwt-inspector' && 'Real-time JSON Web Token validation & payload inspection.'}
          </p>

        </div>

        {/* Modal Body */}
        <div className="p-6">
          {/* 1. LOGIN STEP */}
          {authStep === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => setAuthStep('forgot')}
                    className="text-xs text-slate-500 hover:text-indigo-600 underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full pl-9 pr-10 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white"
                  />
                  <button type="button" onClick={() => setShowPassword(value => !value)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-800" title={showPassword ? 'Hide password' : 'Show password'}>
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                id="auth-submit-login-btn"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition shadow-sm flex items-center justify-center space-x-2"
              >
                <span>Authorize &amp; Sign In</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Social Login Divider */}
              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200"></div>
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="px-2 bg-white text-slate-400">or continue with OAuth 2.0</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => socialLogin('google')}
                  className="flex items-center justify-center space-x-2 py-2 px-3 border border-slate-300 rounded-lg hover:bg-slate-50 transition text-xs font-medium text-slate-700"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Google SSO</span>
                </button>

                <button
                  type="button"
                  onClick={() => socialLogin('facebook')}
                  className="flex items-center justify-center space-x-2 py-2 px-3 border border-slate-300 rounded-lg hover:bg-slate-50 transition text-xs font-medium text-slate-700"
                >
                  <svg className="w-4 h-4 fill-[#1877F2]" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                  <span>Facebook</span>
                </button>
              </div>

              <div className="text-center pt-2 text-xs text-slate-500">
                Don&apos;t have an account?{' '}
                <button
                  type="button"
                  onClick={() => setAuthStep('register')}
                  className="text-indigo-600 font-semibold hover:underline"
                >
                  Register now
                </button>
              </div>
            </form>
          )}

          {/* 2. REGISTER STEP */}
          {authStep === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Elena Vance"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="elena@example.com"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min. 8 chars, 1 number & 1 special"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1">Bcrypt salt round = 12 applied on backend.</p>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition shadow-sm"
              >
                Create Account &amp; Issue JWT
              </button>

              <div className="text-center pt-1 text-xs text-slate-500">
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => setAuthStep('login')}
                  className="text-indigo-600 font-semibold hover:underline"
                >
                  Sign In
                </button>
              </div>
            </form>
          )}

          {/* 3. 2FA VERIFICATION STEP */}
          {authStep === '2fa' && (
            <form onSubmit={handle2FASubmit} className="space-y-4">
              <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3 text-xs text-indigo-950 flex items-start space-x-2">
                <Shield className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Two-Factor Authentication Enforced</p>
                  <p className="mt-0.5 text-indigo-800">
                    Account for <strong className="font-mono">{tempLoginUser?.email}</strong> is protected with TOTP RFC 6238.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  6-Digit Authenticator Code
                </label>
                <div className="relative">
                  <Fingerprint className="w-5 h-5 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full pl-10 pr-3 py-2.5 text-center font-mono text-xl tracking-[0.3em] font-semibold border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white"
                    autoFocus
                  />
                </div>
                <div className="flex justify-between items-center mt-1 text-[11px] text-slate-500">
                  <span>Demo Code: Any 6 digits (e.g. 123456)</span>
                  <button
                    type="button"
                    onClick={() => setTotpCode('849201')}
                    className="text-indigo-600 underline font-mono font-medium"
                  >
                    Auto-Fill (849201)
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition shadow-sm flex items-center justify-center space-x-2"
              >
                <span>Verify &amp; Enter Boutique</span>
                <CheckCircle className="w-4 h-4 text-white" />
              </button>

              <button
                type="button"
                onClick={() => setAuthStep('login')}
                className="w-full py-1.5 text-xs text-slate-500 hover:text-slate-800"
              >
                Cancel and return to login
              </button>
            </form>
          )}

          {/* 4. FORGOT PASSWORD STEP */}
          {authStep === 'forgot' && (
            <div className="space-y-4">
              {resetStep === 'request' && (
                <form onSubmit={handlePasswordReset} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Account Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <input
                        type="email"
                        required
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition shadow-sm"
                  >
                    Send Secure Reset Link
                  </button>
                </form>
              )}

              {resetStep === 'sent' && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center space-y-3">
                  <div className="w-10 h-10 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-emerald-950">Reset Token Dispatched</h3>
                    <p className="text-xs text-emerald-800 mt-1">
                      A single-use HMAC-SHA256 password reset token has been dispatched to <strong>{resetEmail}</strong> (valid for 15 minutes).
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setResetStep('request');
                      setAuthStep('login');
                    }}
                    className="px-4 py-1.5 bg-slate-900 text-white rounded text-xs font-medium hover:bg-slate-800"
                  >
                    Back to Login
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setAuthStep('login')}
                className="w-full text-center text-xs text-slate-500 hover:text-slate-800"
              >
                Return to Login
              </button>
            </div>
          )}

          {/* 5. JWT INSPECTOR STEP */}
          {authStep === 'jwt-inspector' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between bg-slate-100 p-2.5 rounded-lg text-xs">
                <span className="text-slate-600 font-medium">Session Status:</span>
                <span className="font-semibold text-emerald-700 flex items-center space-x-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>{currentUser ? 'JWT ACTIVE' : 'NO TOKEN (GUEST)'}</span>
                </span>
              </div>

              {decodedToken ? (
                <div className="space-y-2.5 text-left">
                  {/* Header */}
                  <div>
                    <span className="text-[11px] font-mono uppercase font-bold text-rose-600">
                      HEADER: Algorithm &amp; Token Type
                    </span>
                    <pre className="bg-slate-950 text-rose-400 p-2.5 rounded-lg text-[11px] font-mono overflow-x-auto mt-0.5 border border-slate-800">
                      {JSON.stringify(decodedToken.header, null, 2)}
                    </pre>
                  </div>

                  {/* Payload */}
                  <div>
                    <span className="text-[11px] font-mono uppercase font-bold text-purple-400">
                      PAYLOAD: Claims &amp; Identity Data
                    </span>
                    <pre className="bg-slate-950 text-purple-300 p-2.5 rounded-lg text-[11px] font-mono overflow-x-auto mt-0.5 border border-slate-800">
                      {JSON.stringify(decodedToken.payload, null, 2)}
                    </pre>
                  </div>

                  {/* Raw Signature */}
                  <div>
                    <div className="flex justify-between items-center">
                      <span className="text-[11px] font-mono uppercase font-bold text-sky-400">
                        SIGNATURE: HMAC-SHA256
                      </span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(decodedToken.raw);
                          setCopiedKey(true);
                          setTimeout(() => setCopiedKey(false), 2000);
                        }}
                        className="text-[10px] text-slate-500 hover:text-slate-800 flex items-center space-x-1"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedKey ? 'Copied!' : 'Copy Token'}</span>
                      </button>
                    </div>
                    <p className="bg-slate-950 text-sky-400 p-2 rounded-lg text-[10px] font-mono break-all mt-0.5 border border-slate-800">
                      {decodedToken.raw}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="text-center py-6 text-slate-400 text-xs">
                  Please log in to generate an active JWT token payload.
                </div>
              )}

              <button
                type="button"
                onClick={() => setAuthStep('login')}
                className="w-full py-2 bg-slate-900 text-white rounded-lg text-xs font-medium hover:bg-slate-800 transition"
              >
                Close Inspector
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
