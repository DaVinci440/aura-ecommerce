import React from 'react';
import { CheckCircle2, Clock3, MapPin, Package, ShieldAlert, Truck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { Order, OrderStatus } from '../../types';
import { formatPrice } from '../../utils/currency';

const statusOptions: OrderStatus[] = ['pending', 'paid', 'shipped', 'delivered', 'cancelled'];

export const SalesDashboard: React.FC = () => {
  const { currentUser, orders, updateOrderStatus, showNotification } = useStore();

  if (currentUser?.role !== 'sales') {
    return (
      <div className="max-w-xl mx-auto my-20 p-8 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-3">
        <ShieldAlert className="w-12 h-12 text-rose-600 mx-auto" />
        <h2 className="text-xl font-serif font-bold text-rose-950">403 Forbidden</h2>
        <p className="text-sm text-rose-800">Sales staff credentials are required to view order operations.</p>
      </div>
    );
  }

  const handleStatusChange = (order: Order, status: OrderStatus) => {
    updateOrderStatus(order.id, status);
    showNotification(`Order ${order.id} marked ${status}.`, 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <header className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-indigo-300 font-semibold">Sales operations</p>
          <h1 className="text-3xl font-serif font-bold mt-2">Orders &amp; delivery desk</h1>
          <p className="text-sm text-slate-300 mt-2">Manage customer fulfillment status and delivery visibility.</p>
        </div>
        <div className="text-sm text-slate-300">{orders.length} orders in queue</div>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard icon={<Package />} label="Open orders" value={orders.filter(order => !['delivered', 'cancelled'].includes(order.status)).length} />
        <SummaryCard icon={<Truck />} label="In transit" value={orders.filter(order => order.status === 'shipped').length} />
        <SummaryCard icon={<CheckCircle2 />} label="Delivered" value={orders.filter(order => order.status === 'delivered').length} />
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-serif font-bold text-xl text-slate-900">Customer order queue</h2>
            <p className="text-xs text-slate-500 mt-1">Sales access excludes catalog, inventory, and analytics controls.</p>
          </div>
          <Clock3 className="w-5 h-5 text-indigo-600" />
        </div>
        <div className="divide-y divide-slate-100">
          {orders.map(order => <OrderRow key={order.id} order={order} onStatusChange={handleStatusChange} />)}
          {orders.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No customer orders yet.</p>}
        </div>
      </section>
    </div>
  );
};

const SummaryCard: React.FC<{ icon: React.ReactNode; label: string; value: number }> = ({ icon, label, value }) => (
  <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-4">
    <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">{icon}</div>
    <div><p className="text-xs text-slate-500">{label}</p><p className="text-2xl font-semibold text-slate-900">{value}</p></div>
  </div>
);

const OrderRow: React.FC<{ order: Order; onStatusChange: (order: Order, status: OrderStatus) => void }> = ({ order, onStatusChange }) => (
  <article className="p-5 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr_1fr_auto] gap-4 items-center">
    <div>
      <p className="font-semibold text-slate-900">{order.id}</p>
      <p className="text-xs text-slate-500 mt-1">{order.customerName} · {order.customerEmail}</p>
      <p className="text-xs text-slate-500 flex items-center gap-1 mt-2"><MapPin className="w-3.5 h-3.5" />{order.shippingAddress.city}, {order.shippingAddress.country}</p>
    </div>
    <div><p className="text-xs text-slate-500">Items</p><p className="text-sm text-slate-800">{order.items.reduce((total, item) => total + item.quantity, 0)} garments</p></div>
    <div><p className="text-xs text-slate-500">Order total</p><p className="text-sm font-semibold text-slate-900">{formatPrice(order.total)}</p></div>
    <select value={order.status} onChange={event => onStatusChange(order, event.target.value as OrderStatus)} className="border border-slate-300 rounded-lg px-3 py-2 text-xs bg-white text-slate-800">
      {statusOptions.map(status => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}
    </select>
  </article>
);
