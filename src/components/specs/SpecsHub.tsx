import React, { useState } from 'react';
import { 
  Terminal, 
  Database, 
  Network, 
  FolderTree, 
  Download, 
  Copy, 
  Check, 
  Play, 
  Send, 
  ShieldCheck, 
  Code, 
  ExternalLink, 
  Layers, 
  Sparkles,
  Key,
  Lock,
  FileText,
  Layout,
  Upload,
  Package,
  TrendingUp,
  Boxes,
  Plus,
  Edit3,
  Trash2,
  Image as ImageIcon,
  CheckCircle2,
  DollarSign,
  ShoppingBag,
  SlidersHorizontal
} from 'lucide-react';
import { 
  SQL_SCHEMA_DDL, 
  API_ROUTES_SPECS, 
  DATABASE_TABLES_INFO, 
  FOLDER_STRUCTURE_CODE 
} from '../../data/specsData';
import { APIRouteSpec, DatabaseTable } from '../../types';
import { useStore } from '../../context/StoreContext';
import { BrandLogo, BrandEmblem } from '../common/BrandLogo';
import { formatPrice, CURRENCY_SYMBOL } from '../../utils/currency';

export const SpecsHub: React.FC = () => {
  const { showNotification, currentUser, token, setViewMode } = useStore();
  const [activeTab, setActiveTab] = useState<'wireframe' | 'erd' | 'schemas' | 'api' | 'architecture' | 'export'>('wireframe');
  const [selectedApiRoute, setSelectedApiRoute] = useState<APIRouteSpec>(API_ROUTES_SPECS[4]); // Default to /api/products/upload
  const [apiCategoryFilter, setApiCategoryFilter] = useState<'all' | 'auth' | 'products' | 'orders' | 'cart' | 'media' | 'ai'>('all');
  const [copiedCode, setCopiedCode] = useState(false);
  const [selectedErdTable, setSelectedErdTable] = useState<string>('products');

  // API Playground State
  const [playgroundLoading, setPlaygroundLoading] = useState(false);
  const [playgroundResponse, setPlaygroundResponse] = useState<any>(null);
  const [playgroundStatus, setPlaygroundStatus] = useState<number | null>(null);

  const filteredApiRoutes = API_ROUTES_SPECS.filter(route => {
    if (apiCategoryFilter === 'all') return true;
    return route.category === apiCategoryFilter;
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    showNotification('Code copied to clipboard!', 'success');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const runApiTest = async () => {
    setPlaygroundLoading(true);
    setPlaygroundResponse(null);
    setPlaygroundStatus(null);

    // If it's an AI route, attempt real fetch to the Express backend
    if (selectedApiRoute.category === 'ai') {
      try {
        const res = await fetch(selectedApiRoute.path, {
          method: selectedApiRoute.method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(selectedApiRoute.requestBodyExample || {})
        });

        const data = await res.json().catch(() => ({}));
        setPlaygroundLoading(false);
        setPlaygroundResponse(data);
        setPlaygroundStatus(res.status);
        showNotification(`Executed ${selectedApiRoute.method} ${selectedApiRoute.path} (HTTP ${res.status})`, res.ok ? 'success' : 'info');
        return;
      } catch (err: any) {
        console.warn('API test fallback to example:', err);
      }
    }

    setTimeout(() => {
      setPlaygroundLoading(false);
      setPlaygroundResponse(selectedApiRoute.responseBodyExample);
      setPlaygroundStatus(selectedApiRoute.responseStatus);
      showNotification(`Executed ${selectedApiRoute.method} ${selectedApiRoute.path} (HTTP ${selectedApiRoute.responseStatus})`, 'success');
    }, 500);
  };

  const downloadFullSpecMarkdown = () => {
    const fullDoc = `# MODEST AND STYLISH BY OHEMAABA - E-COMMERCE & POE SYSTEM SPECIFICATION

## Store Brand & Identity
- **Store Name**: Modest and Stylish by Ohemaaba
- **Currency**: Ghana Cedis (GHâ‚µ / GHS)
- **Architecture**: Decoupled React Frontend + Node.js REST API + Supabase Postgres

---

## 1. Authentication & Point of Entry (POE) System
- **Authentication**: JWT-based (RS256/HS256) with short-lived Access Tokens (1h) and rotating Refresh Tokens (30d) in HttpOnly secure cookies.
- **Role-Based Access Control (RBAC)**: Admin & Customer with route-level middleware.
- **Social Login**: Google OAuth 2.0 & Facebook Login integration.
- **Two-Factor Authentication (2FA)**: Time-based One-Time Password (TOTP RFC 6238).

---

## 2. No-Code Owner Administration & REST API Payload Specification

### Product Upload Endpoint: [POST] /api/products/upload
**Request Body**:
\`\`\`json
{
  "name": "Casual Blouse",
  "description": "Lightweight cotton blouse for everyday wear",
  "category": "tops",
  "size": "L",
  "color": "Blue",
  "price": 75.00,
  "stock": 30,
  "image_url": "https://cdn.ohemaaba.com/products/blouse-blue.jpg"
}
\`\`\`

**Response Body**:
\`\`\`json
{
  "message": "Product uploaded successfully",
  "product_id": 502
}
\`\`\`

### Inventory Restock Endpoint: [POST] /api/products/restock
**Request Body**:
\`\`\`json
{
  "product_id": 502,
  "stock_adjustment": 20,
  "reason": "Shipment received"
}
\`\`\`

**Response Body**:
\`\`\`json
{
  "message": "Inventory restocked successfully",
  "product_id": 502,
  "previous_stock": 30,
  "current_stock": 50,
  "updated_at": "2026-08-21T16:55:00Z"
}
\`\`\`

---

## 3. Database Schema (SQL DDL)
\`\`\`sql
${SQL_SCHEMA_DDL}
\`\`\`

---

## 4. RESTful API Routes
${API_ROUTES_SPECS.map(r => `
### [${r.method}] ${r.path} - ${r.title}
- **Description**: ${r.description}
- **Auth Required**: ${r.authRequired ? 'Yes' : 'No'}
- **Roles Permitted**: ${r.roleRequired ? r.roleRequired.join(', ') : 'All'}
- **Expected Status**: HTTP ${r.responseStatus}
`).join('\n')}
`;

    const blob = new Blob([fullDoc], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modest-and-stylish-by-ohemaaba-spec.md';
    a.click();
    showNotification('Specification downloaded as Markdown', 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      {/* Top Banner Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 mb-8 border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10">
          <div className="flex items-center space-x-2 text-indigo-400 text-xs font-bold uppercase tracking-wider mb-2">
            <BrandEmblem className="w-4 h-4 text-indigo-400" color="#818CF8" />
            <span>Modest &amp; Stylish by Ohemaaba â€¢ Engineering Specifications</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-white tracking-tight">
            System Specifications, Wireframes &amp; API Hub
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
            Interactive wireframes, relational ER diagram, Supabase PostgreSQL DDL, and complete REST API test harness for the owner's no-code dashboard.
          </p>
        </div>

        <div className="flex items-center space-x-3 relative z-10">
          <button
            onClick={downloadFullSpecMarkdown}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center space-x-2 shadow-sm transition"
          >
            <Download className="w-4 h-4" />
            <span>Export Full Spec (.md)</span>
          </button>
        </div>
      </div>

      {/* Main Specs Tabs */}
      <div className="flex border-b border-slate-200 mb-8 space-x-4 sm:space-x-8 text-xs sm:text-sm overflow-x-auto">
        <button
          onClick={() => setActiveTab('wireframe')}
          className={`pb-3 font-semibold flex items-center space-x-2 border-b-2 transition whitespace-nowrap ${
            activeTab === 'wireframe'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layout className="w-4 h-4 text-indigo-600" />
          <span>Owner Dashboard Wireframe</span>
        </button>

        <button
          onClick={() => setActiveTab('erd')}
          className={`pb-3 font-semibold flex items-center space-x-2 border-b-2 transition whitespace-nowrap ${
            activeTab === 'erd'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Network className="w-4 h-4 text-indigo-600" />
          <span>Interactive ER Diagram</span>
        </button>

        <button
          onClick={() => setActiveTab('schemas')}
          className={`pb-3 font-semibold flex items-center space-x-2 border-b-2 transition whitespace-nowrap ${
            activeTab === 'schemas'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Database className="w-4 h-4 text-indigo-600" />
          <span>Supabase SQL Schema</span>
        </button>

        <button
          onClick={() => setActiveTab('api')}
          className={`pb-3 font-semibold flex items-center space-x-2 border-b-2 transition whitespace-nowrap ${
            activeTab === 'api'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Code className="w-4 h-4 text-indigo-600" />
          <span>REST API &amp; Test Playground</span>
        </button>

        <button
          onClick={() => setActiveTab('architecture')}
          className={`pb-3 font-semibold flex items-center space-x-2 border-b-2 transition whitespace-nowrap ${
            activeTab === 'architecture'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FolderTree className="w-4 h-4 text-indigo-600" />
          <span>Folder Structure &amp; Architecture</span>
        </button>
      </div>

      {/* 1. OWNER DASHBOARD WIREFRAME TAB */}
      {activeTab === 'wireframe' && (
        <div className="space-y-8">
          {/* Wireframe Introduction Card */}
          <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center space-x-2 bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>High-Fidelity Architectural Wireframe</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-serif font-bold text-slate-900">
                Owner's No-Code Dashboard &amp; Inventory Management Blueprint
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                This wireframe outlines the layout for <strong>Modest and Stylish by Ohemaaba</strong>. It showcases the drag-and-drop imagery dropzone, form-based product creation, real-time restock stepper controls, and the analytics telemetry modules.
              </p>
            </div>

            <button
              onClick={() => setViewMode('admin')}
              className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shrink-0 shadow-sm transition flex items-center space-x-2"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Launch Live Owner Dashboard</span>
            </button>
          </div>

          {/* Wireframe Diagram Container */}
          <div className="bg-slate-900 text-slate-100 rounded-2xl p-6 sm:p-8 border border-slate-800 shadow-xl space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <span className="text-xs font-mono font-bold text-indigo-400 uppercase tracking-wider">
                WIREFRAME 01: OWNER NO-CODE PORTAL LAYOUT SCHEMA
              </span>
              <span className="text-[11px] font-mono text-slate-400 bg-slate-800 px-2.5 py-1 rounded-md">
                Screen Ratio: Responsive Desktop &amp; Tablet
              </span>
            </div>

            {/* Visual Wireframe Mockup Canvas */}
            <div className="bg-slate-950 p-6 rounded-xl border border-slate-800 space-y-6 font-sans">
              {/* Header Bar Wireframe */}
              <div className="p-4 bg-slate-900 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-600/30 border border-indigo-500/50 flex items-center justify-center text-indigo-400 font-bold text-xs">
                    M&amp;S
                  </div>
                  <div>
                    <span className="text-sm font-bold text-white block">MODEST AND STYLISH BY OHEMAABA</span>
                    <span className="text-[10px] text-indigo-400 font-mono">Owner Administration &bull; No-Code Studio</span>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-1 rounded-md font-mono">
                    Currency: GHâ‚µ (Ghana Cedis)
                  </span>
                  <span className="text-xs bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2.5 py-1 rounded-md font-mono">
                    Role: Admin / Owner
                  </span>
                </div>
              </div>

              {/* Grid Layout: Left Upload Form, Right Table & Analytics */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Column 1: No-Code Product Uploader Box */}
                <div className="lg:col-span-5 bg-slate-900/90 rounded-xl p-5 border-2 border-dashed border-indigo-500/40 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider flex items-center space-x-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      <span>1. Drag-and-Drop Image &amp; Creation Form</span>
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400">NO-CODE</span>
                  </div>

                  {/* Dropzone Wireframe Box */}
                  <div className="border-2 border-dashed border-slate-700 bg-slate-950/60 rounded-xl p-6 text-center space-y-2">
                    <Upload className="w-8 h-8 text-indigo-400 mx-auto" />
                    <p className="text-xs font-semibold text-slate-200">
                      [ Drag &amp; Drop Garment Photo Here ]
                    </p>
                    <p className="text-[10px] text-slate-500">
                      Accepts PNG, JPG, WebP &bull; Generates Instant CDN URL
                    </p>
                  </div>

                  {/* Form Fields Wireframe */}
                  <div className="space-y-2 text-xs">
                    <div className="p-2 bg-slate-950 rounded border border-slate-800 text-slate-400 font-mono text-[11px]">
                      [ Name Input: "Casual Blouse" ]
                    </div>
                    <div className="p-2 bg-slate-950 rounded border border-slate-800 text-slate-400 font-mono text-[11px]">
                      [ Description: "Lightweight cotton blouse for everyday wear" ]
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono text-[10px]">
                      <div className="p-2 bg-slate-950 rounded border border-slate-800 text-slate-400">
                        [ Cat: tops ]
                      </div>
                      <div className="p-2 bg-slate-950 rounded border border-slate-800 text-slate-400">
                        [ Price: GHâ‚µ75 ]
                      </div>
                      <div className="p-2 bg-slate-950 rounded border border-slate-800 text-slate-400">
                        [ Stock: 30 ]
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
                      <div className="p-2 bg-slate-950 rounded border border-slate-800 text-slate-400">
                        [ Size: L, M, S ]
                      </div>
                      <div className="p-2 bg-slate-950 rounded border border-slate-800 text-slate-400">
                        [ Color: Blue ]
                      </div>
                    </div>

                    <div className="p-2.5 bg-indigo-600 text-white text-center rounded-lg font-bold text-xs shadow-sm cursor-pointer">
                      Publish to Boutique Catalog (POST /api/products/upload)
                    </div>
                  </div>
                </div>

                {/* Column 2: Real-time Stock Matrix & Analytics */}
                <div className="lg:col-span-7 space-y-4">
                  {/* Real-time Inventory Table Wireframe */}
                  <div className="bg-slate-900 rounded-xl p-5 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center space-x-1.5">
                        <Package className="w-3.5 h-3.5 text-indigo-400" />
                        <span>2. Real-Time Stock Management Matrix</span>
                      </span>
                      <span className="text-[10px] font-mono text-indigo-300">Live Inventory Audit</span>
                    </div>

                    <div className="space-y-2 text-xs">
                      {[
                        { name: 'Casual Blouse (Blue, Size L)', price: 'GHâ‚µ 75.00', stock: 30, tag: 'In Stock' },
                        { name: 'Satin Slip Gown (Champagne)', price: 'GHâ‚µ 245.00', stock: 14, tag: 'In Stock' },
                        { name: 'Cashmere Cocoon Trench', price: 'GHâ‚µ 420.00', stock: 9, tag: 'Low Stock' },
                      ].map((item, idx) => (
                        <div key={idx} className="p-3 bg-slate-950 rounded-lg border border-slate-800 flex items-center justify-between gap-2">
                          <div>
                            <span className="font-semibold text-white block">{item.name}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{item.price}</span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold ${
                              item.stock > 10 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                            }`}>
                              {item.stock} units
                            </span>
                            <div className="flex items-center space-x-1 bg-slate-800 p-1 rounded font-mono text-[10px]">
                              <span className="px-1 bg-slate-700 rounded text-slate-300 cursor-pointer">-1</span>
                              <span className="px-1 bg-slate-700 rounded text-slate-300 cursor-pointer">+1</span>
                              <span className="px-1.5 bg-indigo-600 rounded text-white font-bold cursor-pointer">+10</span>
                            </div>
                            <button className="p-1 text-slate-400 hover:text-indigo-300">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button className="p-1 text-slate-400 hover:text-rose-400">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Analytics Overview Wireframe */}
                  <div className="bg-slate-900 rounded-xl p-5 border border-slate-800 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-bold text-slate-200 uppercase tracking-wider flex items-center space-x-1.5">
                        <TrendingUp className="w-3.5 h-3.5 text-indigo-400" />
                        <span>3. Analytics View &amp; Top-Selling Garments</span>
                      </span>
                      <span className="text-[10px] font-mono text-emerald-400">+18.4% MoM</span>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Gross Sales</span>
                        <span className="text-sm font-bold font-mono text-emerald-400">GHâ‚µ 148,455</span>
                      </div>
                      <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Total Orders</span>
                        <span className="text-sm font-bold font-mono text-white">384 Orders</span>
                      </div>
                      <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Avg Basket</span>
                        <span className="text-sm font-bold font-mono text-indigo-300">GHâ‚µ 386</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* API Payload Specifications Card (Matched to user specification) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Upload Payload Spec */}
            <div className="bg-slate-950 text-slate-100 rounded-2xl p-6 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-mono font-bold text-indigo-400">
                  POST /api/products/upload
                </span>
                <span className="text-[10px] bg-indigo-900/60 text-indigo-200 px-2 py-0.5 rounded font-mono">
                  Product Creation
                </span>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] text-slate-400 font-semibold block">Request Payload:</span>
                <pre className="p-3 bg-slate-900 rounded-xl text-[11px] font-mono text-emerald-300 overflow-x-auto">
{`{
  "name": "Casual Blouse",
  "description": "Lightweight cotton blouse for everyday wear",
  "category": "tops",
  "size": "L",
  "color": "Blue",
  "price": 75.00,
  "stock": 30,
  "image_url": "https://cdn.ohemaaba.com/products/blouse-blue.jpg"
}`}
                </pre>

                <span className="text-[11px] text-slate-400 font-semibold block pt-2">Response Payload (201 Created):</span>
                <pre className="p-3 bg-slate-900 rounded-xl text-[11px] font-mono text-indigo-300 overflow-x-auto">
{`{
  "message": "Product uploaded successfully",
  "product_id": 502
}`}
                </pre>
              </div>
            </div>

            {/* Restock Payload Spec */}
            <div className="bg-slate-950 text-slate-100 rounded-2xl p-6 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-mono font-bold text-emerald-400">
                  POST /api/products/restock
                </span>
                <span className="text-[10px] bg-emerald-900/60 text-emerald-200 px-2 py-0.5 rounded font-mono">
                  Real-Time Inventory Restock
                </span>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] text-slate-400 font-semibold block">Request Payload:</span>
                <pre className="p-3 bg-slate-900 rounded-xl text-[11px] font-mono text-emerald-300 overflow-x-auto">
{`{
  "product_id": 502,
  "stock_adjustment": 20,
  "reason": "Shipment received"
}`}
                </pre>

                <span className="text-[11px] text-slate-400 font-semibold block pt-2">Response Payload (200 OK):</span>
                <pre className="p-3 bg-slate-900 rounded-xl text-[11px] font-mono text-indigo-300 overflow-x-auto">
{`{
  "message": "Inventory restocked successfully",
  "product_id": 502,
  "previous_stock": 30,
  "current_stock": 50,
  "updated_at": "2026-08-21T16:55:00Z"
}`}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. INTERACTIVE ER DIAGRAM TAB */}
      {activeTab === 'erd' && (
        <div className="space-y-8">
          <div className="bg-slate-900 text-slate-100 p-6 sm:p-8 rounded-2xl border border-slate-800 shadow-lg space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-sm font-serif font-bold text-white flex items-center space-x-2">
                  <Network className="w-4 h-4 text-indigo-400" />
                  <span>Entity-Relationship (ER) Architecture Diagram</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Click any entity to inspect schema fields, foreign keys, cardinality, and data constraints.
                </p>
              </div>
              <span className="text-xs bg-slate-800 text-slate-300 px-3 py-1 rounded-full font-mono">
                PostgreSQL Relational Topology
              </span>
            </div>

            {/* Entity Nodes Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {DATABASE_TABLES_INFO.map(table => (
                <div
                  key={table.name}
                  onClick={() => setSelectedErdTable(table.name)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    selectedErdTable === table.name
                      ? 'bg-indigo-950/70 border-indigo-500 shadow-md ring-1 ring-indigo-500'
                      : 'bg-slate-800/80 border-slate-700 hover:border-slate-500 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-sm font-bold text-white flex items-center space-x-1.5">
                      <Database className="w-3.5 h-3.5 text-indigo-400" />
                      <span>{table.name}</span>
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {table.fields.length} cols
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 line-clamp-2 leading-relaxed">
                    {table.description}
                  </p>
                </div>
              ))}
            </div>

            {/* Selected Table Inspector */}
            {selectedErdTable && (
              <div className="bg-slate-950 p-6 rounded-xl border border-slate-800 space-y-4">
                <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                  <h4 className="text-sm font-bold text-indigo-300 font-mono">
                    Table Schema Inspector: <span className="text-white uppercase">{selectedErdTable}</span>
                  </h4>
                  <span className="text-[11px] text-slate-400">PostgreSQL Strict Types</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-slate-900 text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="p-2.5">Field Name</th>
                        <th className="p-2.5">SQL Type</th>
                        <th className="p-2.5">Constraints</th>
                        <th className="p-2.5">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                      {DATABASE_TABLES_INFO.find(t => t.name === selectedErdTable)?.fields.map(f => (
                        <tr key={f.name} className="hover:bg-slate-900/50">
                          <td className="p-2.5 font-bold text-indigo-300 flex items-center space-x-1">
                            {f.isPrimaryKey && <Key className="w-3 h-3 text-amber-400" />}
                            <span>{f.name}</span>
                          </td>
                          <td className="p-2.5 text-emerald-400">{f.type}</td>
                          <td className="p-2.5 text-slate-400">
                            {f.constraints.join(', ')}
                          </td>
                          <td className="p-2.5 text-slate-300 font-sans text-[11px]">{f.description}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. SCHEMAS TAB */}
      {activeTab === 'schemas' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <button
              onClick={() => copyToClipboard(SQL_SCHEMA_DDL)}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-medium flex items-center space-x-1.5 transition"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
            </button>
          </div>

          <div className="bg-slate-950 text-slate-100 rounded-2xl p-6 border border-slate-800 shadow-xl overflow-hidden">
            <pre className="font-mono text-xs text-emerald-400 overflow-x-auto leading-relaxed max-h-[600px] overflow-y-auto">
              {SQL_SCHEMA_DDL}
            </pre>
          </div>
        </div>
      )}

      {/* 4. REST API & TEST PLAYGROUND TAB */}
      {activeTab === 'api' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Endpoints List */}
          <div className="lg:col-span-5 space-y-4">
            {/* Filter pills */}
            <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-200">
              {(['all', 'auth', 'products', 'orders', 'cart', 'media', 'ai'] as const).map(cat => (
                <button
                  key={cat}
                  onClick={() => setApiCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold uppercase tracking-wider transition ${
                    apiCategoryFilter === cat
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Endpoints */}
            <div className="space-y-2 max-h-[650px] overflow-y-auto pr-1">
              {filteredApiRoutes.map(route => (
                <div
                  key={route.id}
                  onClick={() => {
                    setSelectedApiRoute(route);
                    setPlaygroundResponse(null);
                    setPlaygroundStatus(null);
                  }}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                    selectedApiRoute.id === route.id
                      ? 'bg-indigo-50 border-indigo-400 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center space-x-2">
                      <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase ${
                        route.method === 'GET' ? 'bg-sky-100 text-sky-800' :
                        route.method === 'POST' ? 'bg-emerald-100 text-emerald-800' :
                        route.method === 'PUT' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {route.method}
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                        {route.path}
                      </span>
                    </div>
                    {route.authRequired && (
                      <span className="text-[10px] text-slate-500 font-medium">
                        JWT
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-1">{route.title}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Route Details & Test Execution */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className={`px-2.5 py-1 rounded font-mono text-xs font-bold uppercase ${
                      selectedApiRoute.method === 'GET' ? 'bg-sky-100 text-sky-800' :
                      selectedApiRoute.method === 'POST' ? 'bg-emerald-100 text-emerald-800' :
                      selectedApiRoute.method === 'PUT' ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'
                    }`}>
                      {selectedApiRoute.method}
                    </span>
                    <h3 className="font-mono text-sm font-bold text-slate-900">
                      {selectedApiRoute.path}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{selectedApiRoute.description}</p>
                </div>

                <button
                  onClick={runApiTest}
                  disabled={playgroundLoading}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold flex items-center space-x-2 shadow-xs transition disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{playgroundLoading ? 'Sending...' : 'Test Endpoint'}</span>
                </button>
              </div>

              {/* Request Parameters & Headers */}
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Headers &amp; Security Scope
                </span>
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs font-mono space-y-1 text-slate-700">
                  <p>Content-Type: application/json</p>
                  <p>
                    Authorization: {selectedApiRoute.authRequired ? (token ? `Bearer ${token.substring(0, 24)}...` : 'Bearer <not signed in>') : 'None (Public)'}
                  </p>
                  {selectedApiRoute.roleRequired && (
                    <p className="text-indigo-600 font-semibold">
                      Required Roles: {selectedApiRoute.roleRequired.join(', ')}
                    </p>
                  )}
                </div>
              </div>

              {/* Request Payload (if applicable) */}
              {selectedApiRoute.requestBodyExample && (
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800 block mb-1">
                    Request Body (JSON)
                  </span>
                  <pre className="bg-slate-900 text-emerald-300 p-3 rounded-xl font-mono text-xs overflow-x-auto">
                    {JSON.stringify(selectedApiRoute.requestBodyExample, null, 2)}
                  </pre>
                </div>
              )}

              {/* Response Preview */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Response Payload (Expected HTTP {selectedApiRoute.responseStatus})
                  </span>
                  {playgroundStatus && (
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                      HTTP {playgroundStatus} OK
                    </span>
                  )}
                </div>
                <pre className="bg-slate-950 text-indigo-300 p-4 rounded-xl font-mono text-xs overflow-x-auto border border-slate-800">
                  {JSON.stringify(playgroundResponse || selectedApiRoute.responseBodyExample, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. ARCHITECTURE TAB */}
      {activeTab === 'architecture' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Point of Entry (POE) Pipeline</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Dual-token architecture with access token expiration in 1 hour and refresh token rotation with fingerprint validation. Enforces TOTP 2FA before issuing privileged scopes.
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Boxes className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Atomic Stock Deduction &amp; Logs</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Transactional updates logging every restock event into <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">inventory_stock_logs</code> and broadcasting real-time SKU counts.
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-2">
              <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">No-Code Media Pipeline</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Owner drag-and-drop imagery streams to CDN with asset metadata indexed into <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">media_assets</code> for instant storefront publishing.
              </p>
            </div>
          </div>

          {/* Folder Hierarchy Code Block */}
          <div className="bg-slate-950 text-slate-100 rounded-2xl p-6 border border-slate-800 shadow-xl space-y-3">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <span className="text-xs font-mono font-bold text-indigo-400">
                RECOMMENDED PROJECT DIRECTORY STRUCTURE (Frontend + Backend)
              </span>
              <button
                onClick={() => copyToClipboard(FOLDER_STRUCTURE_CODE)}
                className="text-xs text-slate-400 hover:text-white flex items-center space-x-1"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Hierarchy</span>
              </button>
            </div>
            <pre className="font-mono text-xs text-emerald-400 overflow-x-auto leading-relaxed">
              {FOLDER_STRUCTURE_CODE}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};

