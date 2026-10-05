import React from 'react';
import { ArrowRight, Sparkles, Shield, Compass, Star } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ProductCategory } from '../../types';
import { BrandEmblem } from '../common/BrandLogo';

export const HeroBanner: React.FC = () => {
  const { setSelectedCategory, setViewMode, setIsChatOpen } = useStore();

  const collections: { title: string; category: ProductCategory; image: string; tag: string }[] = [
    {
      title: 'Silk & Satin Evening',
      category: 'dresses',
      image: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=600&q=80',
      tag: 'New Season'
    },
    {
      title: 'Mongolian Cashmere',
      category: 'tops',
      image: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=600&q=80',
      tag: '100% Organic'
    },
    {
      title: 'Virgin Wool Outerwear',
      category: 'outerwear',
      image: 'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=600&q=80',
      tag: 'Couture Cut'
    },
    {
      title: 'Florentine Leather',
      category: 'accessories',
      image: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=600&q=80',
      tag: 'Handcrafted'
    }
  ];

  return (
    <div className="relative bg-slate-950 text-white overflow-hidden">
      {/* Background Subtle Gradient & Glow */}
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-900/95 to-slate-950 opacity-95 z-0"></div>
      <div className="absolute -top-40 -right-40 w-96 h-96 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Main Headline & Lead */}
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center space-x-2.5 px-3.5 py-1.5 rounded-full bg-slate-900/90 border border-slate-700 text-indigo-300 text-xs font-medium tracking-wide shadow-md">
              <BrandEmblem className="w-4 h-4 text-indigo-400" color="#818CF8" />
              <span>Modest &amp; Stylish by Ohemaaba • 2026 Collection</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif tracking-tight leading-[1.1] text-white font-light">
              Modest &amp; Stylish, <br />
              <span className="italic font-normal text-indigo-300">Graceful</span> Silhouettes.
            </h1>

            <p className="text-slate-300 text-base sm:text-lg max-w-xl font-light leading-relaxed">
              Curated women&apos;s apparel by Ohemaaba celebrating modesty, elegance, and modern flair — crafted from organic mulberry silks, fine cashmeres, and tailored cuts.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => {
                  setSelectedCategory('dresses');
                  const catalogElement = document.getElementById('product-catalog-section');
                  catalogElement?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-full transition shadow-lg shadow-indigo-600/30 flex items-center space-x-2 group"
              >
                <span>Explore Dresses &amp; Gowns</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
              </button>

              <button
                onClick={() => setIsChatOpen(true)}
                className="px-5 py-3 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 hover:from-slate-800 hover:to-indigo-900 text-white text-sm font-medium rounded-full transition border border-indigo-500/50 flex items-center space-x-2 shadow-md shadow-indigo-950/50"
              >
                <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse" />
                <span>Ask Ohemaaba AI Stylist</span>
                <span className="text-[10px] bg-indigo-500/30 text-indigo-200 px-1.5 py-0.2 rounded font-mono">
                  Search Grounded
                </span>
              </button>

              <button
                onClick={() => setViewMode('specs')}
                className="px-4 py-3 bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-full transition border border-slate-700 flex items-center space-x-2"
              >
                <Compass className="w-4 h-4 text-slate-400" />
                <span>Specs</span>
              </button>
            </div>

            {/* Feature Micro-Badges */}
            <div className="pt-6 border-t border-slate-800 grid grid-cols-3 gap-4 max-w-lg text-xs text-slate-400">
              <div className="flex items-center space-x-2">
                <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Secured with JWT &amp; 2FA</span>
              </div>
              <div className="flex items-center space-x-2">
                <Star className="w-4 h-4 text-indigo-400 shrink-0 fill-indigo-400/20" />
                <span>4.9/5 Rating (500+ Reviews)</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 animate-pulse"></span>
                <span>Real-Time Inventory</span>
              </div>
            </div>
          </div>

          {/* Featured Curated Tiles */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            {collections.map((col, index) => (
              <button
                key={index}
                onClick={() => {
                  setSelectedCategory(col.category);
                  const catalogElement = document.getElementById('product-catalog-section');
                  catalogElement?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="group relative h-48 sm:h-56 rounded-xl overflow-hidden text-left focus:outline-none border border-slate-800 shadow-md"
              >
                <img
                  src={col.image}
                  alt={col.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500 brightness-90 group-hover:brightness-100"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent"></div>
                <div className="absolute bottom-3 left-3 right-3">
                  <span className="inline-block px-2 py-0.5 bg-indigo-600 text-white text-[10px] font-bold rounded uppercase tracking-wider mb-1 shadow-xs">
                    {col.tag}
                  </span>
                  <p className="text-white text-xs sm:text-sm font-serif font-medium leading-snug group-hover:text-indigo-200 transition">
                    {col.title}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
