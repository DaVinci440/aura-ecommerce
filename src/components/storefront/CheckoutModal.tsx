import React, { useState } from 'react';
import { 
  X, 
  CreditCard, 
  ShieldCheck, 
  Truck, 
  CheckCircle, 
  Lock, 
  Smartphone, 
  ArrowRight,
  Sparkles
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { PaymentMethod, Order } from '../../types';
import { BrandEmblem } from '../common/BrandLogo';
import { formatPrice } from '../../utils/currency';

export const CheckoutModal: React.FC = () => {
  const { 
    isCheckoutOpen, 
    setIsCheckoutOpen, 
    cart, 
    cartSubtotal, 
    createOrder, 
    currentUser,
    setViewMode,
    showNotification 
  } = useStore();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [isProcessing, setIsProcessing] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  // Form fields
  const [fullName, setFullName] = useState(currentUser?.name || 'Sophia Laurent');
  const [email, setEmail] = useState(currentUser?.email || 'sophia.laurent@example.com');
  const [street, setStreet] = useState('742 Evergreen Terrace, Suite 4B');
  const [city, setCity] = useState('Seattle');
  const [state, setState] = useState('WA');
  const [zipCode, setZipCode] = useState('98101');
  const [country, setCountry] = useState('United States');

  // Payment specific fields
  if (!isCheckoutOpen) return null;

  const shippingCost = cartSubtotal >= 150 ? 0 : 15;
  const tax = Number((cartSubtotal * 0.20 / 1.20).toFixed(2));
  const total = Number((cartSubtotal + shippingCost).toFixed(2));

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);

    try {
      await createOrder({
        paymentMethod,
        shippingAddress: {
          fullName,
          street,
          city,
          state,
          zipCode,
          country
        }
      });
    } catch (error) {
      setIsProcessing(false);
      showNotification(error instanceof Error ? error.message : 'Could not complete your order.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/75 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full overflow-hidden border border-slate-200 relative my-8">
        {/* Close Button */}
        <button
          onClick={() => {
            setIsCheckoutOpen(false);
            setCompletedOrder(null);
          }}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-800 rounded-full hover:bg-slate-100 transition z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {completedOrder ? (
          /* Order Confirmation Screen */
          <div className="p-8 sm:p-12 text-center space-y-6">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <span className="text-xs uppercase font-bold tracking-widest text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full">
                Payment Authorized &amp; Verified
              </span>
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-slate-900">
                Thank You for Your Order!
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                Your order <strong className="text-slate-900 font-mono">{completedOrder.id}</strong> has been logged into the database and forwarded to our atelier for packaging.
              </p>
            </div>

            {/* Receipt Summary Card */}
            <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 text-left max-w-lg mx-auto space-y-3 text-xs">
              <div className="flex justify-between border-b border-slate-200 pb-2 font-medium text-slate-700">
                <span>Payment Gateway:</span>
                <span className="uppercase font-semibold text-slate-900">{completedOrder.paymentMethod.replace('_', ' ')}</span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-2 text-slate-600">
                <span>Shipping Recipient:</span>
                <span className="font-medium text-slate-900">{completedOrder.shippingAddress.fullName}</span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-2 text-slate-600">
                <span>Delivery Address:</span>
                <span className="font-medium text-slate-900">{completedOrder.shippingAddress.street}, {completedOrder.shippingAddress.city}</span>
              </div>
              <div className="flex justify-between text-slate-900 font-bold pt-1 text-sm">
                <span>Total Charged:</span>
                <span className="font-mono text-indigo-600">{formatPrice(completedOrder.total)}</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
              <button
                onClick={() => {
                  setIsCheckoutOpen(false);
                  setCompletedOrder(null);
                  setViewMode('profile');
                }}
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition"
              >
                Track in Order History
              </button>
              <button
                onClick={() => {
                  setIsCheckoutOpen(false);
                  setCompletedOrder(null);
                  setViewMode('store');
                }}
                className="px-6 py-2.5 border border-slate-300 text-slate-700 rounded-lg text-xs font-medium hover:bg-slate-50 transition"
              >
                Continue Shopping
              </button>
            </div>
          </div>
        ) : (
          /* Main Checkout Form */
          <form onSubmit={handlePlaceOrder} className="p-6 sm:p-8 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center space-x-2 text-indigo-600 text-xs font-bold uppercase tracking-wider mb-1">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Encrypted PCI-DSS Level 1 Gateway</span>
                </div>
                <h2 className="text-2xl font-serif font-bold text-slate-900">
                  Secure Checkout
                </h2>
              </div>
              <div className="hidden sm:flex items-center space-x-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
                <BrandEmblem className="w-6 h-6 text-slate-900" color="#0F172A" />
                <div className="text-left leading-tight">
                  <span className="block text-[11px] font-serif font-bold text-slate-900">Modest &amp; Stylish</span>
                  <span className="block text-[8px] uppercase tracking-widest text-indigo-600 font-semibold">by Ohemaaba</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
              {/* Left Column: Shipping & Payment Method */}
              <div className="md:col-span-7 space-y-6">
                {/* 1. Shipping Address */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center space-x-1.5">
                    <Truck className="w-4 h-4 text-slate-600" />
                    <span>1. Shipping Coordinates</span>
                  </h3>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-600 focus:outline-none bg-white"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">Street Address</label>
                      <input
                        type="text"
                        required
                        value={street}
                        onChange={(e) => setStreet(e.target.value)}
                        className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-600 focus:outline-none bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">City</label>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-600 focus:outline-none bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">State / Postal Code</label>
                      <div className="flex space-x-2">
                        <input
                          type="text"
                          required
                          value={state}
                          onChange={(e) => setState(e.target.value)}
                          placeholder="State"
                          className="w-1/2 text-xs p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-600 focus:outline-none bg-white"
                        />
                        <input
                          type="text"
                          required
                          value={zipCode}
                          onChange={(e) => setZipCode(e.target.value)}
                          placeholder="Zip"
                          className="w-1/2 text-xs p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-600 focus:outline-none bg-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Payment Gateway Selector */}
                <div className="space-y-3 pt-4 border-t border-slate-200">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center space-x-1.5">
                    <CreditCard className="w-4 h-4 text-slate-600" />
                    <span>2. Select Payment Gateway</span>
                  </h3>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between transition ${
                        paymentMethod === 'card'
                          ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-600'
                          : 'border-slate-200 hover:border-slate-400 bg-white'
                      }`}
                    >
                      <CreditCard className="w-5 h-5 text-indigo-600 mb-2" />
                      <span className="text-xs font-bold text-slate-900">Card</span>
                      <span className="text-[10px] text-slate-500">Visa / Mastercard</span>
                    </button>

                    {/* Mobile Money */}
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('mobile_money')}
                      className={`p-3 rounded-xl border text-left flex flex-col justify-between transition ${
                        paymentMethod === 'mobile_money'
                          ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-600'
                          : 'border-slate-200 hover:border-slate-400 bg-white'
                      }`}
                    >
                      <Smartphone className="w-5 h-5 text-indigo-600 mb-2" />
                      <span className="text-xs font-bold text-slate-900">Mobile Money</span>
                      <span className="text-[10px] text-slate-500">MTN / Telecel / AT</span>
                    </button>
                  </div>
                  <p className="rounded-lg bg-slate-50 p-3 text-[11px] text-slate-600">Secure checkout is hosted by Paystack. Your card details or Mobile Money PIN are entered only on Paystack.</p>
                </div>
              </div>

              {/* Right Column: Order Items Summary & Finalize */}
              <div className="md:col-span-5 flex flex-col justify-between space-y-4 bg-slate-50 p-5 rounded-2xl border border-slate-200">
                <div className="space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                    Order Summary ({cart.length} items)
                  </h3>

                  <div className="space-y-2.5 max-h-44 overflow-y-auto pr-1 divide-y divide-slate-200 text-xs">
                    {cart.map((item) => (
                      <div key={item.id} className="pt-2 first:pt-0 flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <img src={item.product.imageUrl} alt="" className="w-8 h-10 object-cover rounded border border-slate-200" />
                          <div>
                            <p className="font-medium text-slate-900 line-clamp-1">{item.product.name}</p>
                            <p className="text-[10px] text-slate-500">{item.size} • {item.color} • x{item.quantity}</p>
                          </div>
                        </div>
                        <span className="font-mono font-semibold text-slate-900">{formatPrice(item.price * item.quantity)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-slate-200 pt-3 space-y-1.5 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="font-mono text-slate-900">{formatPrice(cartSubtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Express Shipping</span>
                      <span className="font-mono text-slate-900">
                        {shippingCost === 0 ? <span className="text-emerald-700 font-bold">FREE</span> : formatPrice(shippingCost)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>VAT + NHIL + GETFund included (20%)</span>
                      <span className="font-mono text-slate-900">{formatPrice(tax)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
                      <span>Total Amount</span>
                      <span className="font-mono text-base font-bold text-indigo-600">{formatPrice(total)}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-4">
                  <button
                    type="submit"
                    disabled={isProcessing}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold uppercase tracking-wider transition shadow-sm flex items-center justify-center space-x-2 disabled:bg-slate-400"
                  >
                    {isProcessing ? (
                      <span>Authorizing Payment via {paymentMethod.toUpperCase()}...</span>
                    ) : (
                      <>
                        <span>Pay {formatPrice(total)} &amp; Place Order</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-center space-x-1.5 text-[10px] text-slate-500 text-center">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Instant atomic inventory deduction &amp; order issuance</span>
                  </div>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
