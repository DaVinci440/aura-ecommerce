import React from 'react';
import { ShieldCheck, Lock, Terminal, Heart, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { BrandLogo } from './common/BrandLogo';

export const Footer: React.FC = () => {
  const { setViewMode, setIsAuthModalOpen, setAuthStep, currentUser, viewMode } = useStore();
  // Developer Hub is admin tooling — only show it while the System
  // Administrator is actually on one of their own pages (dashboard or
  // specs hub), not on every page site-wide.
  const showDeveloperHub = currentUser?.role === 'admin' && (viewMode === 'admin' || viewMode === 'specs');

  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className={`grid grid-cols-1 ${showDeveloperHub ? 'md:grid-cols-4' : 'md:grid-cols-3'} gap-8`}>
          {/* Brand Col */}
          <div className="space-y-4">
            <BrandLogo variant="horizontal" size="md" theme="light" />
            <p className="text-xs text-slate-400 leading-relaxed">
              Curated modest and stylish women&apos;s apparel created by Ohemaaba with a secure authentication system and developer-first architecture.
            </p>
            <div className="flex items-center space-x-2 text-[11px] text-emerald-400 font-mono">
              <ShieldCheck className="w-4 h-4" />
              <span>Secure Auth: JWT + TOTP 2FA</span>
            </div>
          </div>

          {/* Boutique Navigation */}
          <div className="space-y-3 text-xs">
            <h4 className="font-serif font-semibold text-white tracking-wider uppercase text-[11px]">
              Women&apos;s Boutique
            </h4>
            <ul className="space-y-2 text-slate-400">
              <li>
                <button onClick={() => setViewMode('store')} className="hover:text-indigo-300 transition">
                  Silk &amp; Satin Evening Gowns
                </button>
              </li>
              <li>
                <button onClick={() => setViewMode('store')} className="hover:text-indigo-300 transition">
                  Cashmere Tops &amp; Knits
                </button>
              </li>
              <li>
                <button onClick={() => setViewMode('store')} className="hover:text-indigo-300 transition">
                  Virgin Wool Outerwear
                </button>
              </li>
              <li>
                <button onClick={() => setViewMode('store')} className="hover:text-indigo-300 transition">
                  Florentine Leather Accessories
                </button>
              </li>
            </ul>
          </div>

          {/* Developer Specs — admin (System Administrator) only */}
          {showDeveloperHub && (
          <div className="space-y-3 text-xs">
            <h4 className="font-serif font-semibold text-white tracking-wider uppercase text-[11px]">
              Developer Hub
            </h4>
            <ul className="space-y-2 text-slate-400 font-mono text-[11px]">
              <li>
                <button onClick={() => setViewMode('specs')} className="hover:text-indigo-400 transition flex items-center space-x-1">
                  <Terminal className="w-3 h-3" />
                  <span>Entity-Relationship (ERD)</span>
                </button>
              </li>
              <li>
                <button onClick={() => setViewMode('specs')} className="hover:text-indigo-400 transition">
                  Supabase PostgreSQL Schema
                </button>
              </li>
              <li>
                <button onClick={() => setViewMode('specs')} className="hover:text-indigo-400 transition">
                  REST API Route Playground
                </button>
              </li>
              <li>
                <button 
                  onClick={() => {
                    setAuthStep('jwt-inspector');
                    setIsAuthModalOpen(true);
                  }}
                  className="hover:text-indigo-300 transition flex items-center space-x-1"
                >
                  <Lock className="w-3 h-3 text-indigo-400" />
                  <span>JWT Token Inspector</span>
                </button>
              </li>
            </ul>
          </div>
          )}

          {/* Gateways & Compliance */}
          <div className="space-y-3 text-xs text-slate-400">
            <h4 className="font-serif font-semibold text-white tracking-wider uppercase text-[11px]">
              Supported Gateways
            </h4>
            <p className="text-[11px] leading-relaxed">
              Integrated with Stripe (Cards/Apple Pay), PayPal 1-Click, and Mobile Money (M-Pesa, MTN, Airtel).
            </p>
            <div className="pt-2 text-[10px] text-slate-500">
              © {new Date().getFullYear()} Modest and Stylish by Ohemaaba. All rights reserved.
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
