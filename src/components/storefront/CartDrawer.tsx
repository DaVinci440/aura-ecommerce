import React, { useState } from 'react';
import { 
  X, 
  Trash2, 
  ShoppingBag, 
  ArrowRight, 
  ShieldCheck, 
  Truck, 
  Tag, 
  Sparkles 
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatPrice } from '../../utils/currency';

export const CartDrawer: React.FC = () => {
  const { 
    isCartOpen, 
    setIsCartOpen, 
    cart, 
    removeFromCart, 
    updateCartQuantity, 
    cartSubtotal, 
    setIsCheckoutOpen,
    currentUser,
    setIsAuthModalOpen,
    setAuthStep,
    showNotification
  } = useStore();

  const [promoCode, setPromoCode] = useState('');
  const [discountApplied, setDiscountApplied] = useState(0);

  if (!isCartOpen) return null;

  const freeShippingThreshold = 150;
  const progressToFreeShipping = Math.min(100, (cartSubtotal / freeShippingThreshold) * 100);
  const remainingForFreeShipping = Math.max(0, freeShippingThreshold - cartSubtotal);

  const shippingCost = cartSubtotal >= freeShippingThreshold || cart.length === 0 ? 0 : 15;
  const estimatedTax = Number((Math.max(0, cartSubtotal - discountApplied) * 0.20 / 1.20).toFixed(2));
  const grandTotal = Math.max(0, Number((cartSubtotal - discountApplied + shippingCost).toFixed(2)));

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCode.trim().toUpperCase();
    if (code === 'OHEMAABA20' || code === 'MODEST20' || code === 'AURA20') {
      setDiscountApplied(20);
      showNotification(`Promo code ${code} applied: ${formatPrice(20)} discount!`, 'success');
    } else {
      showNotification('Invalid code. Try code "OHEMAABA20" or "MODEST20" for demo.', 'error');
    }
  };

  const handleProceedCheckout = () => {
    if (!currentUser) {
      setAuthStep('login');
      setIsAuthModalOpen(true);
      showNotification('Please sign in before finalizing your order.', 'info');
      return;
    }
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col justify-between border-l border-slate-200 animate-in slide-in-from-right duration-200">
          {/* Cart Header */}
          <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
            <div className="flex items-center space-x-2">
              <ShoppingBag className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-serif font-bold text-slate-900">
                Your Shopping Bag ({cart.length})
              </h2>
            </div>
            <button
              onClick={() => setIsCartOpen(false)}
              className="p-1.5 rounded-full text-slate-400 hover:text-slate-800 hover:bg-slate-200 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Free Shipping Progress Bar */}
          <div className="bg-indigo-50/80 px-5 py-3 border-b border-indigo-100 text-xs">
            {remainingForFreeShipping > 0 ? (
              <div className="space-y-1.5">
                <p className="text-indigo-950">
                  Add <strong className="font-mono font-bold text-indigo-600">{formatPrice(remainingForFreeShipping)}</strong> more for <strong>Complimentary Shipping</strong>!
                </p>
                <div className="w-full h-1.5 bg-indigo-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-indigo-600 transition-all duration-300"
                    style={{ width: `${progressToFreeShipping}%` }}
                  ></div>
                </div>
              </div>
            ) : (
              <div className="flex items-center space-x-1.5 text-emerald-800 font-semibold">
                <Truck className="w-4 h-4 text-emerald-600" />
                <span>You unlocked Complimentary Express Delivery!</span>
              </div>
            )}
          </div>

          {/* Items List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 divide-y divide-slate-100">
            {cart.length === 0 ? (
              <div className="py-16 text-center space-y-3">
                <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm font-serif text-slate-800">Your shopping bag is empty</p>
                <p className="text-xs text-slate-500 max-w-xs mx-auto">
                  Explore our women’s silk slip gowns, cashmere knits, and handcrafted leather accessories.
                </p>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="mt-3 px-5 py-2 bg-slate-900 text-white rounded-full text-xs font-semibold hover:bg-slate-800 transition"
                >
                  Start Shopping
                </button>
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.id} className="pt-4 first:pt-0 flex space-x-3.5">
                  <img
                    src={item.product.imageUrl}
                    alt={item.product.name}
                    className="w-20 h-24 rounded-lg object-cover bg-slate-100 shrink-0 border border-slate-200"
                  />
                  <div className="flex-1 flex flex-col justify-between text-xs">
                    <div>
                      <div className="flex justify-between items-start">
                        <h3 className="font-semibold text-slate-900 leading-snug">{item.product.name}</h3>
                        <button
                          onClick={() => removeFromCart(item.id)}
                          className="text-slate-400 hover:text-rose-600 transition ml-2"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-slate-500 mt-0.5">
                        Size: <strong className="text-slate-700">{item.size}</strong> • Color: <strong className="text-slate-700">{item.color}</strong>
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <div className="flex items-center border border-slate-300 rounded p-0.5 bg-slate-50">
                        <button
                          onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                          className="w-5 h-5 flex items-center justify-center text-slate-600 hover:bg-slate-200 rounded"
                        >
                          -
                        </button>
                        <span className="w-6 text-center font-mono font-bold text-slate-900">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                          className="w-5 h-5 flex items-center justify-center text-slate-600 hover:bg-slate-200 rounded"
                        >
                          +
                        </button>
                      </div>

                      <span className="font-mono font-bold text-slate-900 text-sm">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer & Order Calculation */}
          {cart.length > 0 && (
            <div className="p-5 border-t border-slate-200 bg-slate-50 space-y-4">
              {/* Promo Code Input */}
              <form onSubmit={handleApplyPromo} className="flex space-x-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="Promo code (try OHEMAABA20)"
                    className="w-full pl-8 pr-2 py-1.5 text-xs uppercase font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-600 bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-lg text-xs font-semibold transition"
                >
                  Apply
                </button>
              </form>

              {/* Price Breakdown */}
              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Bag Subtotal</span>
                  <span className="font-mono text-slate-900">{formatPrice(cartSubtotal)}</span>
                </div>
                {discountApplied > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Discount Voucher</span>
                    <span className="font-mono">-{formatPrice(discountApplied)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>VAT + NHIL + GETFund included (20%)</span>
                  <span className="font-mono text-slate-900">{formatPrice(estimatedTax)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span className="font-mono text-slate-900">
                    {shippingCost === 0 ? <span className="text-emerald-700 font-bold">FREE</span> : formatPrice(shippingCost)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Estimated Total</span>
                  <span className="font-mono text-base font-bold text-indigo-600">{formatPrice(grandTotal)}</span>
                </div>
              </div>

              {/* Checkout Action */}
              <button
                id="proceed-to-checkout-btn"
                onClick={handleProceedCheckout}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold uppercase tracking-wider transition shadow-sm flex items-center justify-center space-x-2"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex items-center justify-center space-x-2 text-[11px] text-slate-400 text-center">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>256-Bit SSL • Stripe, PayPal &amp; Mobile Money</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
