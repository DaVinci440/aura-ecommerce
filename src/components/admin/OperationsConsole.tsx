import React, { useState, useRef, useEffect } from 'react';
import { 
  SlidersHorizontal, 
  Package, 
  DollarSign, 
  ShoppingBag, 
  TrendingUp, 
  Plus, 
  Edit3, 
  Trash2, 
  Check, 
  X, 
  Users, 
  Layers, 
  ShieldAlert,
  ArrowUpRight,
  RefreshCw,
  Search,
  Filter,
  Upload,
  Image as ImageIcon,
  AlertTriangle,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  FileText,
  Boxes,
  Minus
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  BarChart, 
  Bar 
} from 'recharts';
import { useStore } from '../../context/StoreContext';
import { Product, ProductCategory, ProductSize, ProductColor, OrderStatus } from '../../types';
import { SALES_ANALYTICS_DATA, CATEGORY_DISTRIBUTION } from '../../data/mockData';
import { formatPrice, CURRENCY_SYMBOL } from '../../utils/currency';
import { BrandEmblem } from '../common/BrandLogo';
import { PendingAccountsPanel } from './PendingAccountsPanel';
import { AccountProvisioningPanel } from './AccountProvisioningPanel';
import { ActivityMonitoring } from './ActivityMonitoring';
import { SystemAdminSpecsPanel } from './SystemAdminSpecsPanel';
import { SystemMonitoringPanel } from './SystemMonitoringPanel';

interface PendingAccount {
  id: string;
  name: string;
  email: string;
  role: 'pending';
  status?: 'awaiting_approval';
  createdAt: string;
}

// Preset sample images for quick no-code upload testing
const PRESET_SAMPLE_IMAGES = [
  { name: 'Casual Cotton Blouse', url: 'https://images.unsplash.com/photo-1551163943-3f6a855d1153?auto=format&fit=crop&w=800&q=80', tag: 'Tops' },
  { name: 'Satin Slip Gown', url: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80', tag: 'Dresses' },
  { name: 'Pleated Midi Skirt', url: 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?auto=format&fit=crop&w=800&q=80', tag: 'Bottoms' },
  { name: 'Cashmere Trench', url: 'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=800&q=80', tag: 'Outerwear' },
  { name: 'Silk Scarf & Bag', url: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80', tag: 'Accessories' },
];

export const OperationsConsole: React.FC<{ audience: 'admin' | 'owner' }> = ({ audience }) => {
  const { 
    currentUser, 
    products, 
    orders, 
    addProduct, 
    updateProduct, 
    deleteProduct, 
    updateOrderStatus,
    showNotification,
    token
  } = useStore();

  const [activeTab, setActiveTab] = useState<'inventory' | 'analytics' | 'orders' | 'nocode-uploader'>('inventory');
  const [pendingAccounts, setPendingAccounts] = useState<PendingAccount[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  // Quick Restock Drawer / Modal State
  const [restockModalProduct, setRestockModalProduct] = useState<Product | null>(null);
  const [restockAmount, setRestockAmount] = useState<number>(20);
  const [restockReason, setRestockReason] = useState<string>('Workshop batch restock');

  // Search & Filter in Inventory
  const [inventorySearch, setInventorySearch] = useState('');
  const [inventoryCategoryFilter, setInventoryCategoryFilter] = useState<'all' | ProductCategory>('all');

  // Form State for Add / Edit Garment
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formCategory, setFormCategory] = useState<ProductCategory>('tops');
  const [formPrice, setFormPrice] = useState<number>(75);
  const [formStock, setFormStock] = useState<number>(30);
  const [formImage, setFormImage] = useState('https://images.unsplash.com/photo-1551163943-3f6a855d1153?auto=format&fit=crop&w=800&q=80');
  const [formSizes, setFormSizes] = useState<ProductSize[]>(['M', 'L']);
  const [formColors, setFormColors] = useState<ProductColor[]>(['Champagne']);

  // Drag & Drop State
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedFileSize, setUploadedFileSize] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadPendingAccounts = async () => {
    if (!token) return;
    const response = await fetch('/api/auth/pending-accounts', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) return;
    const data = await response.json();
    setPendingAccounts(data.accounts || []);
  };

  useEffect(() => {
    if (currentUser?.role === 'admin') void loadPendingAccounts();
  }, [currentUser?.role, token]);

  const approveAccount = async (accountId: string, role: 'admin' | 'sales') => {
    if (!token) return;
    const response = await fetch(`/api/auth/pending-accounts/${accountId}/approve`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ role })
    });
    if (!response.ok) {
      showNotification('Unable to approve this account.', 'error');
      return;
    }
    setPendingAccounts(prev => prev.filter(account => account.id !== accountId));
    showNotification(`Account approved as ${role}.`, 'success');
  };

  const rejectAccount = async (accountId: string) => {
    if (!token) return;
    const response = await fetch(`/api/auth/pending-accounts/${accountId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) {
      showNotification('Unable to reject this account.', 'error');
      return;
    }
    setPendingAccounts(prev => prev.filter(account => account.id !== accountId));
    showNotification('Account request rejected.', 'info');
  };

  // Defense-in-depth RBAC check: this console renders for either an admin
  // viewing the full system-admin experience or an owner viewing the
  // store-operations experience â€” block anyone whose actual role doesn't
  // match what this instance was rendered for (and block non-staff outright).
  const isAuthorizedForAudience =
    (audience === 'admin' && currentUser?.role === 'admin') ||
    (audience === 'owner' && currentUser?.role === 'owner');
  if (!isAuthorizedForAudience) {
    return (
      <div className="max-w-xl mx-auto my-20 p-8 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-3 shadow-sm">
        <ShieldAlert className="w-12 h-12 text-rose-600 mx-auto" />
        <h2 className="text-xl font-serif font-bold text-rose-950">403 Forbidden</h2>
        <p className="text-xs text-rose-800">
          Access denied. Your current account role is <strong>{currentUser?.role || 'guest'}</strong>.
        </p>
      </div>
    );
  }

  // Analytics Calculations
  const totalRevenue = orders.reduce((sum, o) => sum + o.total, 0) + 145000;
  const totalOrdersCount = orders.length + 382;
  const averageOrderValue = totalRevenue / totalOrdersCount;
  const totalGarmentsInStock = products.reduce((sum, p) => sum + p.stock, 0);
  const lowStockProducts = products.filter(p => p.stock > 0 && p.stock < 10);
  const outOfStockProducts = products.filter(p => p.stock === 0);

  // Top-selling products ranking
  const topSellingProducts = [
    { rank: 1, name: 'Satin Bias-Cut Slip Gown', category: 'dresses', sold: 142, revenue: 34790, stock: 14, growth: '+24%' },
    { rank: 2, name: 'Mulberry Silk Button-Down', category: 'tops', sold: 118, revenue: 21830, stock: 22, growth: '+18%' },
    { rank: 3, name: 'Pleated High-Waist Palazzos', category: 'bottoms', sold: 94, revenue: 16920, stock: 18, growth: '+12%' },
    { rank: 4, name: 'Cashmere Cocoon Trench', category: 'outerwear', sold: 68, revenue: 28560, stock: 9, growth: '+31%' },
    { rank: 5, name: 'Florentine Leather Crossbody', category: 'accessories', sold: 85, revenue: 14025, stock: 12, growth: '+9%' },
  ];

  // Drag & Drop File Handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processImageFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processImageFile(e.target.files[0]);
    }
  };

  const processImageFile = (file: File) => {
    if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      showNotification('Choose a PNG, JPEG, or WebP image up to 2 MB.', 'error');
      return;
    }
    if (!token) return showNotification('Sign in again before uploading images.', 'error');

    const sizeInKb = (file.size / 1024).toFixed(1);
    setUploadedFileName(file.name);
    setUploadedFileSize(`${sizeInKb} KB`);

    const reader = new FileReader();
    reader.onload = async (uploadEvent) => {
      const dataUrl = uploadEvent.target?.result as string;
      if (!dataUrl) return showNotification('Could not read the selected image.', 'error');
      setIsUploadingImage(true);
      try {
        const response = await fetch('/api/store/uploads/product-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ contentType: file.type, base64: dataUrl.slice(dataUrl.indexOf(',') + 1) }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Image upload failed.');
        setFormImage(result.url);
        showNotification(`Image "${file.name}" uploaded securely.`, 'success');
      } catch (error) {
        showNotification(error instanceof Error ? error.message : 'Image upload failed.', 'error');
      } finally { setIsUploadingImage(false); }
    };
    reader.onerror = () => showNotification('Could not read the selected image.', 'error');
    reader.readAsDataURL(file);
  };

  const handleOpenAdd = () => {
    setEditingProductId(null);
    setFormName('');
    setFormDesc('');
    setFormCategory('tops');
    setFormPrice(75);
    setFormStock(30);
    setFormImage('https://images.unsplash.com/photo-1551163943-3f6a855d1153?auto=format&fit=crop&w=800&q=80');
    setFormSizes(['M', 'L']);
    setFormColors(['Champagne']);
    setUploadedFileName(null);
    setUploadedFileSize(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (p: Product) => {
    setEditingProductId(p.id);
    setFormName(p.name);
    setFormDesc(p.description);
    setFormCategory(p.category);
    setFormPrice(p.price);
    setFormStock(p.stock);
    setFormImage(p.imageUrl);
    setFormSizes(p.sizes);
    setFormColors(p.colors);
    setUploadedFileName(null);
    setUploadedFileSize(null);
    setIsAddModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploadingImage) {
      showNotification('Wait for the image upload to finish before publishing.', 'error');
      return;
    }
    if (!formName.trim() || !formDesc.trim()) {
      showNotification('Please fill in product name and description', 'error');
      return;
    }

    if (editingProductId) {
      updateProduct(editingProductId, {
        name: formName,
        description: formDesc,
        category: formCategory,
        price: formPrice,
        stock: formStock,
        imageUrl: formImage,
        sizes: formSizes,
        colors: formColors
      });
      showNotification(`Garment "${formName}" updated successfully.`, 'success');
    } else {
      addProduct({
        name: formName,
        description: formDesc,
        category: formCategory,
        sizes: formSizes,
        colors: formColors,
        price: formPrice,
        stock: formStock,
        imageUrl: formImage
      });
      showNotification(`Garment "${formName}" published to catalog with ${formStock} units.`, 'success');
    }
    setIsAddModalOpen(false);
  };

  // Real-time stock quick delta adjustment without writing code
  const handleQuickStockAdjust = (productId: string, delta: number) => {
    const target = products.find(p => p.id === productId);
    if (!target) return;
    const newStock = Math.max(0, target.stock + delta);
    updateProduct(productId, { stock: newStock });
    showNotification(`Stock updated: ${target.name} is now ${newStock} units (${delta > 0 ? `+${delta}` : delta})`, 'success');
  };

  // Apply batch restock modal
  const handleApplyBatchRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockModalProduct) return;
    const newStock = restockModalProduct.stock + Number(restockAmount);
    updateProduct(restockModalProduct.id, { stock: newStock });
    showNotification(`Restocked ${restockModalProduct.name}: +${restockAmount} units added (${restockReason}). New Total: ${newStock}`, 'success');
    setRestockModalProduct(null);
  };

  // Filtered inventory list
  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(inventorySearch.toLowerCase()) ||
                          product.category.toLowerCase().includes(inventorySearch.toLowerCase());
    const matchesCategory = inventoryCategoryFilter === 'all' || product.category === inventoryCategoryFilter;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Operations Header (wording adapts to admin vs. owner audience) */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 mb-8 border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10">
          <div className="flex items-center space-x-2.5 text-indigo-400 text-xs font-bold uppercase tracking-wider mb-2">
            <BrandEmblem className="w-4 h-4 text-indigo-400" color="#818CF8" />
            <span>Modest &amp; Stylish by Ohemaaba â€¢ {audience === 'admin' ? 'System Admin Portal' : 'Owner Operations Portal'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-white tracking-tight">
            {audience === 'admin' ? 'System Administration & Real-Time Operations' : 'Store Operations & Real-Time Inventory'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            {audience === 'admin'
              ? 'Effortlessly upload new garments with drag-and-drop imagery, perform instant 1-click restocking, and monitor store analytics without touching code.'
              : 'Upload garments, manage stock, and review sales performance. Technical specifications and system administration tools are reserved for the System Administrator.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 relative z-10">
          <button
            onClick={handleOpenAdd}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center space-x-2 shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Upload New Garment</span>
          </button>
        </div>
      </div>

      <PendingAccountsPanel />

      {audience === 'admin' && (
        <>
          <SystemMonitoringPanel />
          <AccountProvisioningPanel />
          <ActivityMonitoring />
          <SystemAdminSpecsPanel />
        </>
      )}

      {/* Low Stock Warning Alert Banner (if applicable) */}
      {lowStockProducts.length > 0 && (
        <div className="mb-6 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900">
          <div className="flex items-center space-x-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <p className="text-xs sm:text-sm font-medium">
              <strong>Low Inventory Notice:</strong> {lowStockProducts.length} product(s) have fewer than 10 units left in stock.
            </p>
          </div>
          <button
            onClick={() => {
              setActiveTab('inventory');
              setRestockModalProduct(lowStockProducts[0]);
            }}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shrink-0 transition"
          >
            Quick Restock ({lowStockProducts[0].name})
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 mb-8 space-x-4 sm:space-x-8 text-xs sm:text-sm overflow-x-auto">
        <button
          onClick={() => setActiveTab('inventory')}
          className={`pb-3 font-semibold flex items-center space-x-2 border-b-2 transition whitespace-nowrap ${
            activeTab === 'inventory' 
              ? 'border-indigo-600 text-indigo-600' 
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>Real-Time Inventory &amp; Restock ({products.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('nocode-uploader')}
          className={`pb-3 font-semibold flex items-center space-x-2 border-b-2 transition whitespace-nowrap ${
            activeTab === 'nocode-uploader' 
              ? 'border-indigo-600 text-indigo-600' 
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Upload className="w-4 h-4" />
          <span>Drag-and-Drop Uploader (No-Code)</span>
        </button>

        <button
          onClick={() => setActiveTab('analytics')}
          className={`pb-3 font-semibold flex items-center space-x-2 border-b-2 transition whitespace-nowrap ${
            activeTab === 'analytics' 
              ? 'border-indigo-600 text-indigo-600' 
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Analytics &amp; Top-Selling Products</span>
        </button>

        <button
          onClick={() => setActiveTab('orders')}
          className={`pb-3 font-semibold flex items-center space-x-2 border-b-2 transition whitespace-nowrap ${
            activeTab === 'orders' 
              ? 'border-indigo-600 text-indigo-600' 
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Fulfillment Orders ({orders.length})</span>
        </button>
      </div>

      {/* 1. REAL-TIME INVENTORY & RESTOCK TAB */}
      {activeTab === 'inventory' && (
        <div className="space-y-6">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 block mb-1">Total Garment SKUs</span>
              <p className="text-xl font-bold font-mono text-slate-900">{products.length} Products</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 block mb-1">Units in Stock</span>
              <p className="text-xl font-bold font-mono text-indigo-600">{totalGarmentsInStock} Units</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 block mb-1">Low Stock Alerts</span>
              <p className="text-xl font-bold font-mono text-amber-600">{lowStockProducts.length} Items</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 block mb-1">Out of Stock</span>
              <p className="text-xl font-bold font-mono text-rose-600">{outOfStockProducts.length} Items</p>
            </div>
          </div>

          {/* Search, Category Filter & Add Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter garments or category..."
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 w-52 sm:w-64"
                />
              </div>

              {/* Category Dropdown */}
              <select
                value={inventoryCategoryFilter}
                onChange={(e) => setInventoryCategoryFilter(e.target.value as any)}
                className="py-1.5 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none text-slate-700 font-medium"
              >
                <option value="all">All Categories</option>
                <option value="dresses">Dresses</option>
                <option value="tops">Tops</option>
                <option value="bottoms">Bottoms</option>
                <option value="outerwear">Outerwear</option>
                <option value="accessories">Accessories</option>
              </select>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={handleOpenAdd}
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </div>
          </div>

          {/* Interactive Inventory Table with No-Code Restock Controls */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider">
                  <tr>
                    <th className="p-4">Garment</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Price</th>
                    <th className="p-4">Stock Health</th>
                    <th className="p-4">Real-Time Restock (+ / -)</th>
                    <th className="p-4">Sizes &amp; Colors</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.map(product => (
                    <tr key={product.id} className="hover:bg-slate-50/80 transition">
                      {/* Product Visual & Name */}
                      <td className="p-4 flex items-center space-x-3 min-w-[220px]">
                        <img 
                          src={product.imageUrl} 
                          alt={product.name} 
                          className="w-12 h-14 object-cover rounded-lg bg-slate-100 border border-slate-200 shrink-0" 
                        />
                        <div>
                          <p className="font-semibold text-slate-900 line-clamp-1">{product.name}</p>
                          <p className="text-[11px] text-slate-400 font-mono">SKU: {product.id}</p>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="p-4">
                        <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 uppercase text-[10px] font-bold tracking-wide">
                          {product.category}
                        </span>
                      </td>

                      {/* Price in GHâ‚µ */}
                      <td className="p-4 font-mono font-bold text-slate-900">
                        {formatPrice(product.price)}
                      </td>

                      {/* Stock Level Badge */}
                      <td className="p-4">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-mono font-bold ${
                          product.stock > 10 ? 'bg-emerald-100 text-emerald-800' :
                          product.stock > 0 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                        }`}>
                          {product.stock} in stock
                        </span>
                      </td>

                      {/* Real-time No-Code Restock Controls */}
                      <td className="p-4">
                        <div className="flex items-center space-x-1">
                          <button
                            onClick={() => handleQuickStockAdjust(product.id, -5)}
                            disabled={product.stock < 5}
                            title="Decrement stock by 5"
                            className="px-1.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[10px] font-mono font-bold disabled:opacity-40 transition"
                          >
                            -5
                          </button>
                          <button
                            onClick={() => handleQuickStockAdjust(product.id, -1)}
                            disabled={product.stock <= 0}
                            title="Decrement stock by 1"
                            className="p-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[10px] font-bold disabled:opacity-40 transition"
                          >
                            <Minus className="w-3 h-3" />
                          </button>

                          {/* Inline direct number input */}
                          <input
                            type="number"
                            min={0}
                            value={product.stock}
                            onChange={(e) => {
                              const val = Math.max(0, parseInt(e.target.value) || 0);
                              updateProduct(product.id, { stock: val });
                            }}
                            className="w-14 text-center font-mono font-bold py-1 px-1 bg-white border border-slate-200 rounded text-xs focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                          />

                          <button
                            onClick={() => handleQuickStockAdjust(product.id, 1)}
                            title="Increment stock by 1"
                            className="p-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded text-[10px] font-bold transition"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => handleQuickStockAdjust(product.id, 10)}
                            title="Restock +10 units"
                            className="px-1.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded text-[10px] font-mono font-bold transition"
                          >
                            +10
                          </button>
                          <button
                            onClick={() => setRestockModalProduct(product)}
                            title="Open Restock Dialog"
                            className="px-2 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded text-[10px] font-semibold transition flex items-center space-x-1"
                          >
                            <Boxes className="w-3 h-3" />
                            <span>Restock</span>
                          </button>
                        </div>
                      </td>

                      {/* Sizes & Colors */}
                      <td className="p-4 text-slate-600">
                        <p className="font-medium text-slate-800">{product.sizes.join(', ')}</p>
                        <p className="text-[11px] text-slate-400">{product.colors.join(', ')}</p>
                      </td>

                      {/* Edit / Delete Buttons */}
                      <td className="p-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => handleOpenEdit(product)}
                          className="p-1.5 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded transition"
                          title="Edit product"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to delete "${product.name}" from catalog?`)) {
                              deleteProduct(product.id);
                            }
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                          title="Delete product"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. NO-CODE DRAG & DROP PRODUCT UPLOADER TAB */}
      {activeTab === 'nocode-uploader' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Uploader Form */}
          <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
            <div>
              <div className="flex items-center space-x-2 text-indigo-600 text-xs font-bold uppercase tracking-wider mb-1">
                <Upload className="w-4 h-4" />
                <span>Secure Product Image Upload</span>
              </div>
              <h2 className="text-xl font-serif font-bold text-slate-900">
                Upload Garment with Drag-and-Drop Image
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Upload a product image to the restricted product-media bucket, then publish its HTTPS URL with the product details.
              </p>
            </div>

            {/* Drag & Drop Zone */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Garment Photography (Drag &amp; Drop or Select)
              </label>
              
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleFileDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition flex flex-col items-center justify-center space-y-3 ${
                  isDragging
                    ? 'border-indigo-600 bg-indigo-50/80 scale-[1.01]'
                    : 'border-slate-300 hover:border-indigo-400 bg-slate-50/50 hover:bg-indigo-50/20'
                }`}
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileInputChange} 
                  accept="image/*" 
                  className="hidden" 
                />

                <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center shadow-xs">
                  <Upload className="w-6 h-6" />
                </div>

                <div>
                  <p className="text-xs sm:text-sm font-semibold text-slate-900">
                    Drag &amp; drop garment photo here, or <span className="text-indigo-600 underline">browse files</span>
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    PNG, JPEG, WebP up to 2 MB â€¢ Uploaded images are served from Supabase Storage
                  </p>
                </div>

                {isUploadingImage && <p className="text-xs font-semibold text-indigo-700">Uploading securelyâ€¦</p>}
                {uploadedFileName && (
                  <div className="inline-flex items-center space-x-2 bg-white px-3 py-1.5 rounded-full border border-slate-200 text-xs text-slate-700 shadow-xs">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="font-medium">{uploadedFileName}</span>
                    <span className="text-slate-400 font-mono">({uploadedFileSize})</span>
                  </div>
                )}
              </div>
            </div>

            {/* Preset Photo Selector (for quick testing) */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">
                Or select from high-res boutique presets:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {PRESET_SAMPLE_IMAGES.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setFormImage(preset.url);
                      setUploadedFileName(preset.name);
                      setUploadedFileSize('High-Res CDN');
                    }}
                    className={`p-2 rounded-xl border text-left flex flex-col space-y-1.5 transition ${
                      formImage === preset.url ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-500/20' : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <img src={preset.url} alt={preset.name} className="w-full h-16 object-cover rounded-lg" />
                    <span className="text-[10px] font-bold text-slate-800 truncate">{preset.name}</span>
                    <span className="text-[9px] text-indigo-600 font-medium">{preset.tag}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Product Meta Form */}
            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs pt-2 border-t border-slate-100">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Garment Name</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Casual Blouse"
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ProductCategory)}
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none capitalize"
                  >
                    <option value="dresses">Dresses</option>
                    <option value="tops">Tops</option>
                    <option value="bottoms">Bottoms</option>
                    <option value="outerwear">Outerwear</option>
                    <option value="accessories">Accessories</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Description &amp; Styling Details</label>
                <textarea
                  rows={3}
                  required
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="e.g. Lightweight cotton blouse for everyday wear..."
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                ></textarea>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Price ({CURRENCY_SYMBOL})</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={formPrice}
                    onChange={(e) => setFormPrice(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-semibold focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Initial Stock Count</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formStock}
                    onChange={(e) => setFormStock(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-semibold focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                  />
                </div>
              </div>

              {/* Sizes Selection */}
              <div>
                <label className="block font-medium text-slate-700 mb-1.5">Available Sizing Matrix</label>
                <div className="flex flex-wrap gap-2">
                  {(['XS', 'S', 'M', 'L', 'XL'] as ProductSize[]).map((size) => {
                    const isSelected = formSizes.includes(size);
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setFormSizes(formSizes.filter(s => s !== size));
                          } else {
                            setFormSizes([...formSizes, size]);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg font-mono font-bold transition text-xs ${
                          isSelected ? 'bg-indigo-600 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={isUploadingImage}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold transition shadow-md flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                <span>{isUploadingImage ? 'Wait for image uploadâ€¦' : 'Publish Garment to Catalog'}</span>
              </button>
            </form>
          </div>

          {/* Live Preview Card */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center space-x-1.5">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>Real-Time Storefront Preview</span>
                </h3>
                <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">
                  LIVE SIMULATION
                </span>
              </div>

              {/* Product Card Preview */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
                <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-slate-200">
                  <img 
                    src={formImage || 'https://images.unsplash.com/photo-1551163943-3f6a855d1153?auto=format&fit=crop&w=800&q=80'} 
                    alt={formName || 'Preview'} 
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 bg-slate-900/90 backdrop-blur-xs text-white text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full shadow-sm">
                    {formCategory}
                  </span>
                  <span className="absolute bottom-3 right-3 bg-white/95 backdrop-blur-xs text-slate-900 text-xs font-mono font-bold px-2.5 py-1 rounded-lg shadow-sm">
                    {formatPrice(formPrice)}
                  </span>
                </div>

                <div>
                  <h4 className="font-serif font-bold text-slate-900 text-base">
                    {formName || 'Casual Blouse'}
                  </h4>
                  <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                    {formDesc || 'Lightweight cotton blouse for everyday wear'}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
                  <span className="text-slate-500">Sizes: {formSizes.join(', ')}</span>
                  <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                    {formStock} in stock
                  </span>
                </div>
              </div>

              {/* JSON Payload Preview (Matches Specification) â€” technical/
                  developer detail, hidden from the owner audience */}
              {audience === 'admin' && (
                <div className="bg-slate-900 text-slate-200 p-4 rounded-xl font-mono text-[11px] space-y-2">
                  <div className="flex items-center justify-between text-indigo-400 border-b border-slate-800 pb-1">
                    <span>API Upload Payload Spec</span>
                    <span className="text-[10px] bg-slate-800 px-1.5 py-0.5 rounded text-white font-bold">POST /api/store/uploads/product-image</span>
                  </div>
                  <pre className="text-slate-300 overflow-x-auto text-[10px]">
{JSON.stringify({
  name: formName || "Casual Blouse",
  description: formDesc || "Lightweight cotton blouse for everyday wear",
  category: formCategory,
  size: formSizes[0] || "L",
  color: formColors[0] || "Blue",
  price: Number(formPrice),
  stock: Number(formStock),
  image_url: formImage.startsWith('data:') ? 'https://cdn.ohemaaba.com/products/blouse-blue.jpg' : formImage
}, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. ANALYTICS & TOP-SELLING PRODUCTS TAB */}
      {activeTab === 'analytics' && (
        <div className="space-y-8">
          {/* Top KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Gross Revenue</span>
                <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                </div>
              </div>
              <p className="text-2xl font-serif font-bold text-slate-900 font-mono">
                {formatPrice(totalRevenue)}
              </p>
              <div className="flex items-center space-x-1 text-emerald-600 text-xs font-semibold mt-2">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>+18.4% vs last month</span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Orders</span>
                <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4 text-indigo-600" />
                </div>
              </div>
              <p className="text-2xl font-serif font-bold text-slate-900 font-mono">
                {totalOrdersCount}
              </p>
              <span className="text-slate-400 text-xs mt-2 block">100% securely processed</span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Average Order Value (AOV)</span>
                <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-indigo-600" />
                </div>
              </div>
              <p className="text-2xl font-serif font-bold text-slate-900 font-mono">
                {formatPrice(averageOrderValue)}
              </p>
              <span className="text-slate-400 text-xs mt-2 block">High-basket silk &amp; cashmere</span>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Inventory Health</span>
                <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                  <Package className="w-4 h-4 text-emerald-600" />
                </div>
              </div>
              <p className="text-2xl font-serif font-bold text-slate-900 font-mono">
                {totalGarmentsInStock} Units
              </p>
              <span className="text-emerald-600 font-medium text-xs mt-2 block">
                {lowStockProducts.length === 0 ? 'All SKUs optimal' : `${lowStockProducts.length} low stock warnings`}
              </span>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Sales Trends Chart */}
            <div className="lg:col-span-8 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-serif font-bold text-slate-900">Sales &amp; Revenue Trends</h3>
                  <p className="text-xs text-slate-400">Monthly revenue trajectory (Ghana Cedis)</p>
                </div>
                <span className="text-xs bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full font-semibold">
                  Fiscal Year 2026
                </span>
              </div>

              <div className="h-64 sm:h-72 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={SALES_ANALYTICS_DATA}>
                    <defs>
                      <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.4}/>
                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `${CURRENCY_SYMBOL}${v / 1000}k`} />
                    <Tooltip 
                      formatter={(val: any) => [`${formatPrice(Number(val))}`, 'Revenue']}
                      contentStyle={{ backgroundColor: '#0f172a', color: '#fff', borderRadius: '8px', fontSize: '12px' }}
                    />
                    <Area type="monotone" dataKey="revenue" stroke="#4F46E5" strokeWidth={2} fillOpacity={1} fill="url(#colorRev)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Category Distribution */}
            <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-serif font-bold text-slate-900">Category Share</h3>
                <p className="text-xs text-slate-400">Revenue split across apparel categories</p>
              </div>

              <div className="h-44 w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={CATEGORY_DISTRIBUTION}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={65}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {CATEGORY_DISTRIBUTION.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: any) => [`${v}%`, 'Share']} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs">
                {CATEGORY_DISTRIBUTION.map((c, i) => (
                  <div key={i} className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center space-x-1.5">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }}></span>
                      <span className="text-slate-700 font-medium">{c.name}</span>
                    </span>
                    <span className="font-mono text-slate-500 font-semibold">{c.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Top-Selling Products Ranking Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="p-4 sm:px-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Top-Selling Products Leaderboard</h3>
                <p className="text-xs text-slate-400">Ranked by volume and total gross revenue</p>
              </div>
              <span className="text-xs text-indigo-700 font-semibold bg-indigo-50 px-2.5 py-1 rounded-full">
                Updated in real time
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider">
                  <tr>
                    <th className="p-4">Rank</th>
                    <th className="p-4">Product Name</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Units Sold</th>
                    <th className="p-4">Gross Revenue</th>
                    <th className="p-4">Stock Health</th>
                    <th className="p-4">Trend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topSellingProducts.map((item) => (
                    <tr key={item.rank} className="hover:bg-slate-50/80 transition">
                      <td className="p-4 font-bold text-slate-900 font-mono">
                        <span className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs ${
                          item.rank === 1 ? 'bg-amber-100 text-amber-800' :
                          item.rank === 2 ? 'bg-slate-200 text-slate-800' :
                          item.rank === 3 ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'
                        }`}>
                          #{item.rank}
                        </span>
                      </td>
                      <td className="p-4 font-semibold text-slate-900">
                        {item.name}
                      </td>
                      <td className="p-4 capitalize text-slate-600">
                        {item.category}
                      </td>
                      <td className="p-4 font-mono font-bold text-slate-900">
                        {item.sold} units
                      </td>
                      <td className="p-4 font-mono font-bold text-indigo-600">
                        {formatPrice(item.revenue)}
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold ${
                          item.stock > 10 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {item.stock} left
                        </span>
                      </td>
                      <td className="p-4 text-emerald-600 font-bold font-mono">
                        {item.growth}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. FULFILLMENT ORDERS TAB */}
      {activeTab === 'orders' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 sm:px-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Customer Fulfillment Pipeline</h3>
              <p className="text-xs text-slate-400">Advance order status through fulfillment stages</p>
            </div>
            <span className="text-xs text-slate-500 font-mono">
              Total Orders: {orders.length}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider">
                <tr>
                  <th className="p-4">Order ID</th>
                  <th className="p-4">Customer</th>
                  <th className="p-4">Items</th>
                  <th className="p-4">Total</th>
                  <th className="p-4">Payment</th>
                  <th className="p-4">Status &amp; Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map(order => (
                  <tr key={order.id} className="hover:bg-slate-50/80 transition">
                    <td className="p-4 font-mono font-bold text-slate-900">
                      {order.id}
                    </td>
                    <td className="p-4">
                      <p className="font-semibold text-slate-900">{order.customerName}</p>
                      <p className="text-[11px] text-slate-400">{order.customerEmail}</p>
                    </td>
                    <td className="p-4 text-slate-600">
                      {order.items.length} items
                    </td>
                    <td className="p-4 font-mono font-bold text-slate-900">
                      {formatPrice(order.total)}
                    </td>
                    <td className="p-4 capitalize text-slate-700 font-medium">
                      {order.paymentMethod.replace('_', ' ')}
                    </td>
                    <td className="p-4">
                      <select
                        value={order.status}
                        onChange={(e) => updateOrderStatus(order.id, e.target.value as OrderStatus)}
                        className={`text-xs font-semibold rounded-lg px-2.5 py-1 border focus:outline-none ${
                          order.status === 'paid' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' :
                          order.status === 'shipped' ? 'bg-sky-50 text-sky-800 border-sky-300' :
                          order.status === 'delivered' ? 'bg-slate-900 text-indigo-300 border-slate-900' :
                          order.status === 'cancelled' ? 'bg-rose-50 text-rose-800 border-rose-300' :
                          'bg-amber-50 text-amber-800 border-amber-300'
                        }`}
                      >
                        <option value="pending">Pending</option>
                        <option value="paid">Paid</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* QUICK BATCH RESTOCK MODAL */}
      {restockModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-200 relative">
            <button
              onClick={() => setRestockModalProduct(null)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-800 rounded-full"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center space-x-3 border-b border-slate-100 pb-3">
              <img 
                src={restockModalProduct.imageUrl} 
                alt={restockModalProduct.name} 
                className="w-12 h-14 object-cover rounded-lg bg-slate-100 border border-slate-200"
              />
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-600">Quick Restock SKU</span>
                <h3 className="font-serif font-bold text-slate-900 text-base">{restockModalProduct.name}</h3>
                <p className="text-xs text-slate-500 font-mono">Current Stock: <strong>{restockModalProduct.stock} units</strong></p>
              </div>
            </div>

            <form onSubmit={handleApplyBatchRestock} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Units to Add (+ Restock)
                </label>
                <div className="flex items-center space-x-2">
                  {[10, 20, 50, 100].map(val => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setRestockAmount(val)}
                      className={`px-3 py-1.5 rounded-lg font-mono font-bold transition ${
                        restockAmount === val ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      +{val}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  required
                  min={1}
                  value={restockAmount}
                  onChange={(e) => setRestockAmount(Math.max(1, Number(e.target.value)))}
                  className="w-full mt-2 p-2.5 border border-slate-300 rounded-lg font-mono font-bold text-sm focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Restock Reason / Shipment Note
                </label>
                <input
                  type="text"
                  required
                  value={restockReason}
                  onChange={(e) => setRestockReason(e.target.value)}
                  placeholder="e.g. Accra workshop shipment batch #884"
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none"
                />
              </div>

              <div className="p-3 bg-indigo-50 rounded-xl text-indigo-900 space-y-1">
                <div className="flex justify-between font-medium">
                  <span>New Projected Stock:</span>
                  <span className="font-mono font-bold text-sm">{restockModalProduct.stock + Number(restockAmount)} units</span>
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRestockModalProduct(null)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg font-medium hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold transition shadow-sm"
                >
                  Confirm Restock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD / EDIT PRODUCT MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-6 sm:p-8 space-y-4 max-h-[90vh] overflow-y-auto border border-slate-200 relative">
            <button
              onClick={() => setIsAddModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-800 rounded-full"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-xl font-serif font-bold text-slate-900">
              {editingProductId ? 'Edit Garment Details' : 'Add New Garment to Catalog'}
            </h2>

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Garment Name</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Casual Blouse"
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Description &amp; Fabric Specs</label>
                <textarea
                  rows={2}
                  required
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Describe material, drape, and care instructions..."
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white"
                ></textarea>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ProductCategory)}
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white capitalize"
                  >
                    <option value="dresses">Dresses</option>
                    <option value="tops">Tops</option>
                    <option value="bottoms">Bottoms</option>
                    <option value="outerwear">Outerwear</option>
                    <option value="accessories">Accessories</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Price ({CURRENCY_SYMBOL})</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={formPrice}
                    onChange={(e) => setFormPrice(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-bold focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Inventory Stock</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formStock}
                    onChange={(e) => setFormStock(Number(e.target.value))}
                    className="w-full p-2.5 border border-slate-300 rounded-lg font-mono font-bold focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white"
                  />
                </div>
              </div>

              {/* Sizes Selection */}
              <div>
                <label className="block font-medium text-slate-700 mb-1">Sizes Matrix</label>
                <div className="flex flex-wrap gap-2">
                  {(['XS', 'S', 'M', 'L', 'XL'] as ProductSize[]).map((size) => {
                    const isSelected = formSizes.includes(size);
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setFormSizes(formSizes.filter(s => s !== size));
                          } else {
                            setFormSizes([...formSizes, size]);
                          }
                        }}
                        className={`px-3 py-1 rounded-md font-mono font-bold transition text-xs ${
                          isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Image URL / CDN Path</label>
                <input
                  type="text"
                  required
                  value={formImage}
                  onChange={(e) => setFormImage(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg font-mono text-[11px] focus:ring-2 focus:ring-indigo-600 focus:outline-none bg-white"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-500 transition shadow-sm"
                >
                  {editingProductId ? 'Update Garment' : 'Save to Catalog'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};



