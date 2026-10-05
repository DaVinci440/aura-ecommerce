import React from 'react';
import { 
  Heart, 
  ShoppingBag, 
  Star, 
  Filter, 
  RotateCcw, 
  Check, 
  Eye, 
  Sparkles,
  Sliders
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ProductCategory, ProductSize, ProductColor, Product } from '../../types';
import { formatPrice, CURRENCY_SYMBOL } from '../../utils/currency';

const CATEGORIES: { id: ProductCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All Collections' },
  { id: 'dresses', label: 'Dresses & Gowns' },
  { id: 'tops', label: 'Tops & Knits' },
  { id: 'bottoms', label: 'Pants & Skirts' },
  { id: 'outerwear', label: 'Coats & Trench' },
  { id: 'accessories', label: 'Leather & Accessories' },
];

const SIZES: ProductSize[] = ['XS', 'S', 'M', 'L', 'XL'];

const COLOR_SWATCHES: { name: ProductColor; bg: string; border: string }[] = [
  { name: 'Champagne', bg: '#F7E7CE', border: '#D4AF37' },
  { name: 'Midnight Navy', bg: '#0F172A', border: '#334155' },
  { name: 'Terracotta', bg: '#C85A32', border: '#9E3C1B' },
  { name: 'Olive', bg: '#556B2F', border: '#3B4D20' },
  { name: 'Cream', bg: '#FDFBF7', border: '#D1C7B7' },
  { name: 'Noir', bg: '#171717', border: '#404040' },
  { name: 'Emerald', bg: '#064E3B', border: '#047857' },
  { name: 'Rose Quartz', bg: '#F4C2C2', border: '#E09F9F' }
];

export const ProductCatalog: React.FC = () => {
  const {
    products,
    selectedCategory,
    setSelectedCategory,
    selectedSizes,
    toggleSizeFilter,
    selectedColors,
    toggleColorFilter,
    priceRange,
    setPriceRange,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    setSelectedProductId,
    addToCart,
    wishlist,
    toggleWishlist
  } = useStore();

  // Filter products logic
  const filteredProducts = products.filter(product => {
    // Category
    if (selectedCategory !== 'all' && product.category !== selectedCategory) {
      return false;
    }
    // Search
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      const matchName = product.name.toLowerCase().includes(q);
      const matchDesc = product.description.toLowerCase().includes(q);
      const matchTag = product.tags?.some(t => t.toLowerCase().includes(q));
      if (!matchName && !matchDesc && !matchTag) return false;
    }
    // Size
    if (selectedSizes.length > 0) {
      const hasSize = selectedSizes.some(s => product.sizes.includes(s));
      if (!hasSize) return false;
    }
    // Color
    if (selectedColors.length > 0) {
      const hasColor = selectedColors.some(c => product.colors.includes(c));
      if (!hasColor) return false;
    }
    // Price
    if (product.price < priceRange[0] || product.price > priceRange[1]) {
      return false;
    }
    return true;
  });

  // Sorting
  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (sortBy === 'price-asc') return a.price - b.price;
    if (sortBy === 'price-desc') return b.price - a.price;
    if (sortBy === 'rating') return b.rating - a.rating;
    if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
  });

  const resetFilters = () => {
    setSelectedCategory('all');
    selectedSizes.forEach(s => toggleSizeFilter(s));
    selectedColors.forEach(c => toggleColorFilter(c));
    setPriceRange([50, 500]);
    setSearchQuery('');
    setSortBy('featured');
  };

  const hasActiveFilters = 
    selectedCategory !== 'all' || 
    selectedSizes.length > 0 || 
    selectedColors.length > 0 || 
    priceRange[0] !== 50 || 
    priceRange[1] !== 500 || 
    searchQuery !== '';

  return (
    <section id="product-catalog-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Catalog Title & Category Pills */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 pb-4 border-b border-slate-200 gap-4">
        <div>
          <span className="text-xs uppercase tracking-[0.2em] font-semibold text-indigo-600">
            Curated Apparel
          </span>
          <h2 className="text-2xl sm:text-3xl font-serif text-slate-900 mt-0.5">
            The Women&apos;s Wardrobe
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Showing {sortedProducts.length} of {products.length} garments • Live database synchronizer
          </p>
        </div>

        {/* Category Filter Pills (Desktop & Tablet) */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-2 md:pb-0">
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                selectedCategory === cat.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Filter Sidebar */}
        <aside className="lg:col-span-3 space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-800 flex items-center space-x-1.5">
                <Sliders className="w-4 h-4 text-indigo-600" />
                <span>Filters &amp; Refinements</span>
              </span>
              {hasActiveFilters && (
                <button
                  onClick={resetFilters}
                  className="text-xs text-slate-500 hover:text-rose-600 flex items-center space-x-1 transition"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            {/* Price Filter Slider */}
            <div>
              <div className="flex justify-between items-center text-xs font-medium text-slate-700 mb-2">
                <span>Price Range</span>
                <span className="font-mono text-indigo-600 font-semibold">
                  {formatPrice(priceRange[0], { showDecimals: false })} — {formatPrice(priceRange[1], { showDecimals: false })}
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={500}
                step={10}
                value={priceRange[1]}
                onChange={(e) => setPriceRange([priceRange[0], Number(e.target.value)])}
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                <span>{CURRENCY_SYMBOL}50</span>
                <span>{CURRENCY_SYMBOL}500+</span>
              </div>
            </div>

            {/* Size Filter */}
            <div className="border-t border-slate-100 pt-4">
              <span className="block text-xs font-semibold text-slate-800 mb-2.5">
                Available Sizes
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SIZES.map(size => {
                  const isSelected = selectedSizes.includes(size);
                  return (
                    <button
                      key={size}
                      onClick={() => toggleSizeFilter(size)}
                      className={`w-9 h-9 rounded-lg text-xs font-medium border transition flex items-center justify-center ${
                        isSelected
                          ? 'bg-slate-900 border-slate-900 text-white font-bold shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Palette Filter */}
            <div className="border-t border-slate-100 pt-4">
              <span className="block text-xs font-semibold text-slate-800 mb-2.5">
                Color Palette
              </span>
              <div className="grid grid-cols-4 gap-2">
                {COLOR_SWATCHES.map(color => {
                  const isSelected = selectedColors.includes(color.name);
                  return (
                    <button
                      key={color.name}
                      onClick={() => toggleColorFilter(color.name)}
                      className="group flex flex-col items-center text-center p-1 rounded-lg hover:bg-slate-50 transition"
                      title={color.name}
                    >
                      <div 
                        className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition shadow-xs ${
                          isSelected ? 'ring-2 ring-indigo-600 ring-offset-1 scale-110' : 'group-hover:scale-105'
                        }`}
                        style={{ backgroundColor: color.bg, borderColor: color.border }}
                      >
                        {isSelected && (
                          <Check className={`w-3.5 h-3.5 ${color.name === 'Cream' || color.name === 'Champagne' ? 'text-slate-900' : 'text-white'}`} />
                        )}
                      </div>
                      <span className="text-[10px] text-slate-600 mt-1 truncate max-w-full leading-tight">
                        {color.name.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sort Dropdown */}
            <div className="border-t border-slate-100 pt-4">
              <label className="block text-xs font-semibold text-slate-800 mb-1.5">
                Sort Garments
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="w-full bg-slate-50 text-xs border border-slate-300 rounded-lg py-2 px-3 focus:outline-none focus:ring-1 focus:ring-indigo-600 text-slate-800"
              >
                <option value="featured">Featured &amp; Best Sellers</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Customer Rating (Highest)</option>
                <option value="newest">Newest Arrivals</option>
              </select>
            </div>
          </div>
        </aside>

        {/* Product Cards Grid */}
        <main className="lg:col-span-9">
          {sortedProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3 shadow-xs">
              <Sparkles className="w-8 h-8 text-slate-400 mx-auto" />
              <h3 className="text-base font-serif font-medium text-slate-900">No garments match your filters</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Try widening your price range or clearing color and size constraints to view available pieces.
              </p>
              <button
                onClick={resetFilters}
                className="mt-2 px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {sortedProducts.map(product => {
                const isWishlisted = wishlist.includes(product.id);
                const isLowStock = product.stock > 0 && product.stock <= 10;
                const isOutOfStock = product.stock === 0;

                return (
                  <div
                    key={product.id}
                    className="group bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col hover:shadow-lg transition-all duration-300 relative hover:border-slate-300"
                  >
                    {/* Image Thumbnail & Action Overlays */}
                    <div className="relative aspect-[3/4] bg-slate-100 overflow-hidden">
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />

                      {/* Top Badges */}
                      <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 z-10">
                        {product.isNewArrival && (
                          <span className="bg-indigo-600 text-white text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md shadow-xs">
                            New Arrival
                          </span>
                        )}
                        {isLowStock && (
                          <span className="bg-amber-600 text-white text-[10px] font-medium px-2 py-0.5 rounded-md shadow-xs">
                            Low Stock ({product.stock} left)
                          </span>
                        )}
                        {isOutOfStock && (
                          <span className="bg-rose-700 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs">
                            Sold Out
                          </span>
                        )}
                      </div>

                      {/* Wishlist Button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWishlist(product.id);
                        }}
                        className="absolute top-2.5 right-2.5 p-2 rounded-full bg-white/90 backdrop-blur-xs text-slate-700 hover:text-rose-600 hover:bg-white shadow-xs transition z-10 border border-slate-200/50"
                        title="Add to Wishlist"
                      >
                        <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
                      </button>

                      {/* Hover Quick View Trigger */}
                      <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-4">
                        <button
                          onClick={() => setSelectedProductId(product.id)}
                          className="px-4 py-2 bg-white/95 text-slate-900 text-xs font-semibold rounded-full shadow-lg hover:bg-white flex items-center space-x-1.5 transform translate-y-2 group-hover:translate-y-0 transition duration-200"
                        >
                          <Eye className="w-3.5 h-3.5 text-indigo-600" />
                          <span>View Details &amp; Reviews</span>
                        </button>
                      </div>
                    </div>

                    {/* Card Content */}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        {/* Category & Rating */}
                        <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                          <span className="uppercase tracking-wider font-medium text-indigo-600">
                            {product.category}
                          </span>
                          <div className="flex items-center space-x-1 text-slate-700 font-medium">
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                            <span>{product.rating}</span>
                            <span className="text-slate-400">({product.reviewsCount})</span>
                          </div>
                        </div>

                        {/* Title */}
                        <h3 
                          onClick={() => setSelectedProductId(product.id)}
                          className="text-sm font-serif font-semibold text-slate-900 group-hover:text-indigo-600 cursor-pointer line-clamp-1 transition"
                        >
                          {product.name}
                        </h3>

                        {/* Sizes & Colors Snippet */}
                        <div className="flex items-center space-x-2 mt-1.5 text-[11px] text-slate-500">
                          <span>Sizes: {product.sizes.join(', ')}</span>
                        </div>
                      </div>

                      {/* Price & Quick Add */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                        <div className="flex items-baseline space-x-1.5">
                          <span className="text-base font-semibold text-slate-900 font-mono">
                            {formatPrice(product.price)}
                          </span>
                          {product.originalPrice && (
                            <span className="text-xs text-slate-400 line-through font-mono">
                              {formatPrice(product.originalPrice)}
                            </span>
                          )}
                        </div>

                        <button
                          onClick={() => {
                            addToCart(product, product.sizes[0], product.colors[0], 1);
                          }}
                          disabled={isOutOfStock}
                          className={`p-2 rounded-lg transition flex items-center space-x-1 text-xs font-medium ${
                            isOutOfStock 
                              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                              : 'bg-slate-900 hover:bg-indigo-600 text-white shadow-xs'
                          }`}
                          title="Quick Add to Cart (Default Size/Color)"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Add</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </section>
  );
};
