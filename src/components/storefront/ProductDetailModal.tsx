import React, { useState } from 'react';
import { 
  X, 
  Star, 
  Heart, 
  ShoppingBag, 
  ShieldCheck, 
  Truck, 
  RotateCcw, 
  Check, 
  MessageSquarePlus, 
  Sparkles,
  User
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ProductSize, ProductColor } from '../../types';
import { formatPrice } from '../../utils/currency';

export const ProductDetailModal: React.FC = () => {
  const { 
    selectedProductId, 
    setSelectedProductId, 
    products, 
    reviews, 
    addToCart, 
    wishlist, 
    toggleWishlist,
    addReview,
    currentUser,
    setIsAuthModalOpen,
    setAuthStep,
    askStylistAboutProduct
  } = useStore();

  const product = products.find(p => p.id === selectedProductId);

  const [selectedSize, setSelectedSize] = useState<ProductSize>('S');
  const [selectedColor, setSelectedColor] = useState<ProductColor>('Champagne');
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [isAddingReview, setIsAddingReview] = useState(false);
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');

  if (!product) return null;

  const productReviews = reviews.filter(r => r.productId === product.id);
  const isWishlisted = wishlist.includes(product.id);
  const allImages = [product.imageUrl, ...(product.secondaryImages || [])];

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setAuthStep('login');
      setIsAuthModalOpen(true);
      return;
    }
    if (!newComment.trim()) return;
    addReview(product.id, newRating, newComment);
    setNewComment('');
    setIsAddingReview(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/75 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 relative my-8">
        {/* Close Button */}
        <button
          onClick={() => setSelectedProductId(null)}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-800 rounded-full hover:bg-slate-100 transition z-20"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 p-6 sm:p-8">
          {/* Left Column: Image Gallery */}
          <div className="md:col-span-6 space-y-3">
            <div className="relative aspect-[3/4] bg-slate-100 rounded-xl overflow-hidden border border-slate-200">
              <img
                src={allImages[activeImageIndex] || product.imageUrl}
                alt={product.name}
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => toggleWishlist(product.id)}
                className="absolute top-3 right-3 p-2.5 rounded-full bg-white/90 backdrop-blur-xs text-slate-700 hover:text-rose-600 hover:bg-white shadow transition border border-slate-200/50"
              >
                <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
              </button>
            </div>

            {/* Thumbnail Carousel */}
            {allImages.length > 1 && (
              <div className="flex space-x-2 overflow-x-auto pb-1">
                {allImages.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImageIndex(idx)}
                    className={`w-16 h-20 rounded-lg overflow-hidden border-2 transition shrink-0 ${
                      activeImageIndex === idx ? 'border-indigo-600 ring-2 ring-indigo-600/30' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt="thumbnail" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Garment Specs, Sizing, Add to Cart */}
          <div className="md:col-span-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              {/* Category & Badge */}
              <div className="flex items-center space-x-2">
                <span className="text-xs uppercase font-bold tracking-widest text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md">
                  {product.category}
                </span>
                {product.stock > 0 && product.stock <= 10 && (
                  <span className="text-xs font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md">
                    Only {product.stock} left in stock
                  </span>
                )}
                {product.stock === 0 && (
                  <span className="text-xs font-semibold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-md">
                    Sold Out
                  </span>
                )}
              </div>

              {/* Title */}
              <h1 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900 leading-snug">
                {product.name}
              </h1>

              {/* Price & Rating */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <div className="flex items-baseline space-x-2">
                  <span className="text-2xl font-semibold font-mono text-slate-900">
                    {formatPrice(product.price)}
                  </span>
                  {product.originalPrice && (
                    <span className="text-sm text-slate-400 line-through font-mono">
                      {formatPrice(product.originalPrice)}
                    </span>
                  )}
                </div>

                <div className="flex items-center space-x-1.5 text-xs text-slate-700">
                  <div className="flex text-amber-500">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          i < Math.floor(product.rating) ? 'fill-amber-500' : 'text-slate-300'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="font-semibold">{product.rating}</span>
                  <span className="text-slate-400">({product.reviewsCount} reviews)</span>
                </div>
              </div>

              {/* Description */}
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {product.description}
              </p>

              {/* Color Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-2">
                  Selected Color: <span className="font-normal text-slate-600">{selectedColor}</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map(color => (
                    <button
                      key={color}
                      onClick={() => setSelectedColor(color)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                        selectedColor === color
                          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>

              {/* Size Selector */}
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-xs font-semibold text-slate-800">
                    Select Size
                  </label>
                  <span className="text-[11px] text-indigo-600 cursor-pointer hover:underline">
                    Size Guide (US / EU standard)
                  </span>
                </div>
                <div className="flex space-x-2">
                  {product.sizes.map(size => (
                    <button
                      key={size}
                      onClick={() => setSelectedSize(size)}
                      className={`w-11 h-11 rounded-lg text-xs font-bold border transition flex items-center justify-center ${
                        selectedSize === size
                          ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quantity & Add to Bag */}
              <div className="flex items-center space-x-3 pt-2">
                <div className="flex items-center border border-slate-300 rounded-lg p-1 bg-slate-50">
                  <button
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-200 rounded text-sm"
                  >
                    -
                  </button>
                  <span className="w-8 text-center text-xs font-mono font-bold text-slate-900">
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity(Math.min(product.stock, quantity + 1))}
                    className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-200 rounded text-sm"
                  >
                    +
                  </button>
                </div>

                <button
                  onClick={() => {
                    addToCart(product, selectedSize, selectedColor, quantity);
                    setSelectedProductId(null);
                  }}
                  disabled={product.stock === 0}
                  className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold tracking-wide transition shadow-sm flex items-center justify-center space-x-2 disabled:bg-slate-200 disabled:text-slate-400"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{product.stock === 0 ? 'Out of Stock' : `Add to Bag • ${formatPrice(product.price * quantity)}`}</span>
                </button>
              </div>

              {/* AI Styling Concierge Prompt */}
              <button
                onClick={() => {
                  askStylistAboutProduct(product);
                  setSelectedProductId(null);
                }}
                className="w-full py-2.5 px-3.5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 hover:from-slate-800 hover:to-indigo-900 text-white rounded-xl text-xs font-medium transition flex items-center justify-between border border-indigo-500/30 shadow-xs group"
              >
                <div className="flex items-center space-x-2">
                  <div className="w-5 h-5 rounded-full bg-indigo-600/60 flex items-center justify-center text-indigo-200">
                    <Sparkles className="w-3 h-3 text-indigo-200 group-hover:rotate-12 transition-transform" />
                  </div>
                  <span>Ask Ohemaaba AI how to style this garment</span>
                </div>
                <span className="text-[10px] text-indigo-300 font-mono bg-indigo-900/50 px-2 py-0.5 rounded border border-indigo-400/20">
                  Google Search Grounded &rarr;
                </span>
              </button>

              {/* Assurance Badges */}
              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-200 text-[11px] text-slate-500">
                <div className="flex items-center space-x-1.5">
                  <Truck className="w-3.5 h-3.5 text-slate-700" />
                  <span>Complimentary Express Shipping &gt;$150</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <RotateCcw className="w-3.5 h-3.5 text-slate-700" />
                  <span>30-Day Hassle-Free Returns</span>
                </div>
              </div>
            </div>

            {/* Customer Reviews Section */}
            <div className="border-t border-slate-200 pt-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-serif font-bold text-slate-900">
                  Customer Reviews ({productReviews.length})
                </h3>
                <button
                  onClick={() => setIsAddingReview(!isAddingReview)}
                  className="text-xs text-indigo-600 font-semibold hover:underline flex items-center space-x-1"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>Write a Review</span>
                </button>
              </div>

              {/* Review Form */}
              {isAddingReview && (
                <form onSubmit={handleReviewSubmit} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 animate-in fade-in duration-150">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Your Rating</label>
                    <div className="flex space-x-1 text-amber-500">
                      {[1, 2, 3, 4, 5].map(star => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setNewRating(star)}
                          className="focus:outline-none"
                        >
                          <Star
                            className={`w-5 h-5 ${star <= newRating ? 'fill-amber-500' : 'text-slate-300'}`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Your Feedback &amp; Fit Review</label>
                    <textarea
                      required
                      rows={2}
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Describe the fabric weight, drape, and sizing fidelity..."
                      className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-600 focus:outline-none bg-white"
                    ></textarea>
                  </div>

                  <div className="flex justify-end space-x-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingReview(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-200 rounded"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 bg-slate-900 text-white rounded text-xs font-medium hover:bg-slate-800"
                    >
                      Submit Review
                    </button>
                  </div>
                </form>
              )}

              {/* Reviews List */}
              <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
                {productReviews.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No reviews written yet for this piece. Be the first!</p>
                ) : (
                  productReviews.map(rev => (
                    <div key={rev.id} className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-1.5">
                          <span className="font-semibold text-slate-800">{rev.userName}</span>
                          {rev.verifiedPurchase && (
                            <span className="text-[10px] text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded font-medium flex items-center space-x-0.5">
                              <Check className="w-2.5 h-2.5" />
                              <span>Verified</span>
                            </span>
                          )}
                        </div>
                        <div className="flex text-amber-500">
                          {[...Array(rev.rating)].map((_, i) => (
                            <Star key={i} className="w-3 h-3 fill-amber-500" />
                          ))}
                        </div>
                      </div>
                      <p className="text-slate-600 leading-normal">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
