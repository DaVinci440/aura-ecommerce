// src/context/StoreContext.tsx
import React, { createContext, useContext, useState, useCallback, useMemo, useEffect, ReactNode } from "react";
import {
  User, Role, Product, ProductCategory, ProductSize, ProductColor, ProductReview,
  CartItem, Order, OrderStatus, PaymentMethod, DecodedToken, AIChatModel, AIRolePersona, ChatMessage
} from "../types";
import { INITIAL_USERS, INITIAL_PRODUCTS, INITIAL_REVIEWS, INITIAL_ORDERS } from "../data/mockData";

export type ViewMode = "store" | "profile" | "admin" | "owner-dashboard" | "sales-dashboard" | "specs";
type AuthStep = "login" | "register" | "2fa" | "forgot" | "jwt-inspector";
type PoeStep = AuthStep;
type NotificationType = "success" | "error" | "info";

interface Notification {
  message: string;
  type: NotificationType;
}

// ---------------------------------------------------------------------------
// JWT decoding for the JWT Inspector panel. This only base64url-decodes the
// header/payload for DISPLAY purposes — it does not verify the signature.
// Signature verification happens server-side; this is purely a dev/demo tool.
// ---------------------------------------------------------------------------
function decodeJwt(token: string): DecodedToken | null {
  try {
    const [headerB64, payloadB64, signature] = token.split(".");
    if (!headerB64 || !payloadB64) return null;
    const decode = (segment: string) => {
      const base64 = segment.replace(/-/g, "+").replace(/_/g, "/");
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
      return JSON.parse(atob(padded));
    };
    return {
      header: decode(headerB64),
      payload: decode(payloadB64),
      signature: signature || "",
      raw: token,
    };
  } catch {
    return null;
  }
}

const cartItemId = (productId: string, size: ProductSize, color: ProductColor) => `${productId}__${size}__${color}`;

interface StoreContextType {
  // Auth
  currentUser: User | null;
  token: string | null;
  decodedToken: DecodedToken | null;
  tempLoginUser: Pick<User, "id" | "name" | "email" | "role"> | null;
  login: (identifier: string, password: string, role?: Exclude<Role, "pending">) => Promise<boolean>;
  register: (name: string, email: string, password: string) => Promise<boolean>;
  verify2FA: (code: string) => Promise<boolean>;
  socialLogin: (provider: "google" | "facebook") => void;
  logout: () => void;
  switchUserPreset: (role: Role) => void;
  requestSalesAccount: (name: string, password: string) => Promise<boolean>;
  createOwnerAccount: (name: string, email: string, password: string, role: "sales" | "customer") => Promise<boolean>;
  registerOwner: (name: string, email: string, password: string, setupSecret: string) => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<string | null>;
  confirmPasswordReset: (token: string, newPassword: string) => Promise<boolean>;
  toggleUser2FA: () => void;

  // Notifications
  notification: Notification | null;
  showNotification: (message: string, type?: NotificationType) => void;

  // Navigation / UI
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  authStep: AuthStep;
  setAuthStep: (step: AuthStep) => void;
  isPOEModalOpen: boolean;
  setIsPOEModalOpen: (open: boolean) => void;
  poeStep: PoeStep;
  setPOEStep: (step: PoeStep) => void;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isCheckoutOpen: boolean;
  setIsCheckoutOpen: (open: boolean) => void;
  isChatOpen: boolean;
  setIsChatOpen: (open: boolean) => void;
  selectedProductId: string | null;
  setSelectedProductId: (id: string | null) => void;

  // Catalog / filters
  products: Product[];
  selectedCategory: ProductCategory | "all";
  setSelectedCategory: (category: ProductCategory | "all") => void;
  selectedSizes: ProductSize[];
  toggleSizeFilter: (size: ProductSize) => void;
  selectedColors: ProductColor[];
  toggleColorFilter: (color: ProductColor) => void;
  priceRange: [number, number];
  setPriceRange: (range: [number, number]) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  sortBy: string;
  setSortBy: (sort: string) => void;

  // Admin product management
  addProduct: (product: Omit<Product, "id" | "rating" | "reviewsCount" | "createdAt">) => void;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;

  // Reviews
  reviews: ProductReview[];
  addReview: (productId: string, rating: number, comment: string) => void;

  // Cart / wishlist
  cart: CartItem[];
  addToCart: (product: Product, size: ProductSize, color: ProductColor, quantity?: number) => void;
  removeFromCart: (itemId: string) => void;
  updateCartQuantity: (itemId: string, quantity: number) => void;
  cartCount: number;
  cartSubtotal: number;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;

  // Orders
  orders: Order[];
  createOrder: (details: {
    paymentMethod: PaymentMethod;
    shippingAddress: Order["shippingAddress"];
    paymentDetails?: Order["paymentDetails"];
  }) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;

  // AI stylist chat
  chatMessages: ChatMessage[];
  chatLoading: boolean;
  chatModel: AIChatModel;
  setChatModel: (model: AIChatModel) => void;
  useSearchGrounding: boolean;
  setUseSearchGrounding: (value: boolean) => void;
  chatPersona: AIRolePersona;
  setChatPersona: (persona: AIRolePersona) => void;
  sendChatMessage: (text: string) => Promise<void>;
  clearChat: () => void;
  askStylistAboutProduct: (product: Product) => void;
}

const StoreContext = createContext<StoreContextType | null>(null);

export const useStore = () => {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
};

interface StoreProviderProps {
  children: ReactNode;
}

const loginPathForRole = (role: string) => {
  if (role === "admin") return "/api/admin/login";
  if (role === "sales") return "/api/sales/login";
  return "/api/login"; // customer
};

export const StoreProvider: React.FC<StoreProviderProps> = ({ children }) => {
  // --- Auth state ---------------------------------------------------------
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("token"));
  const [tempToken, setTempToken] = useState<string | null>(null);
  const [tempLoginUser, setTempLoginUser] = useState<Pick<User, "id" | "name" | "email" | "role"> | null>(null);

  const decodedToken = useMemo(() => (token ? decodeJwt(token) : null), [token]);

  React.useEffect(() => {
    if (!token || currentUser) return;
    fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then(async response => {
        if (!response.ok) throw new Error('Session expired');
        return response.json();
      })
      .then(data => {
        if (data.user) {
          setCurrentUser(data.user);
          localStorage.setItem('role', data.user.role);
        }
      })
      .catch(() => {
        localStorage.removeItem('token');
        localStorage.removeItem('role');
        setToken(null);
      });
  }, [token, currentUser]);

  // Rehydrate the authenticated user after a page refresh using the server as
  // the source of truth for the current role.


  // --- Notifications -------------------------------------------------------
  const [notification, setNotification] = useState<Notification | null>(null);
  const showNotification = useCallback((message: string, type: NotificationType = "info") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(current => (current?.message === message ? null : current)), 4000);
  }, []);

  // --- Navigation / UI state ------------------------------------------------
  const [viewMode, setViewMode] = useState<ViewMode>("store");
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authStep, setAuthStep] = useState<AuthStep>("login");
  const [isPOEModalOpen, setIsPOEModalOpen] = useState(false);
  const [poeStep, setPOEStep] = useState<PoeStep>("login");
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  // --- Catalog state ---------------------------------------------------------
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | "all">("all");
  const [selectedSizes, setSelectedSizes] = useState<ProductSize[]>([]);
  const [selectedColors, setSelectedColors] = useState<ProductColor[]>([]);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 1000]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("featured");

  const toggleSizeFilter = useCallback((size: ProductSize) => {
    setSelectedSizes(prev => (prev.includes(size) ? prev.filter(s => s !== size) : [...prev, size]));
  }, []);
  const toggleColorFilter = useCallback((color: ProductColor) => {
    setSelectedColors(prev => (prev.includes(color) ? prev.filter(c => c !== color) : [...prev, color]));
  }, []);

  // --- Reviews ---------------------------------------------------------------
  const [reviews, setReviews] = useState<ProductReview[]>(INITIAL_REVIEWS);

  // --- Cart / wishlist ---------------------------------------------------------
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.quantity, 0), [cart]);

  // --- Orders ---------------------------------------------------------------
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);

  // --- AI stylist chat ---------------------------------------------------------
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatModel, setChatModel] = useState<AIChatModel>("gemini-3.7-flash");
  const [useSearchGrounding, setUseSearchGrounding] = useState(true);
  const [chatPersona, setChatPersona] = useState<AIRolePersona>("stylist");

  // =====================================================================
  // Auth actions
  // =====================================================================

  const login = useCallback(async (identifier: string, password: string, role: Exclude<Role, "pending"> = "customer") => {
    try {
      const res = await fetch(loginPathForRole(role), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: identifier, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        showNotification(data.error || "Sign in failed", "error");
        return false;
      }

      if (data.requires2FA) {
        setTempToken(data.tempToken);
        setTempLoginUser(data.user);
        setAuthStep("2fa");
        return false; // caller navigates only on a *complete* login; 2FA step handles the rest
      }

      localStorage.setItem("token", data.token);
      localStorage.setItem("role", data.user.role);
      setToken(data.token);
      setCurrentUser(data.user);
      setIsAuthModalOpen(false);
      return true;
    } catch (err) {
      console.error("Login failed:", err);
      showNotification("Could not reach the server", "error");
      return false;
    }
  }, [showNotification]);

  const register = useCallback(async (name: string, email: string, password: string) => {
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotification(data.error || "Registration failed", "error");
        return false;
      }
      // Registration doesn't auto-issue a token server-side (registerCustomer
      // only creates the account), so send the person into the normal login
      // flow immediately after rather than pretending they're signed in.
      return login(email, password, "customer");
    } catch (err) {
      console.error("Registration failed:", err);
      showNotification("Could not reach the server", "error");
      return false;
    }
  }, [login, showNotification]);

  const verify2FA = useCallback(async (code: string) => {
    if (!tempToken) {
      showNotification("Your 2FA session expired — please sign in again.", "error");
      setAuthStep("login");
      return false;
    }
    try {
      const res = await fetch("/api/auth/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tempToken, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotification(data.error || "Invalid authentication code", "error");
        return false;
      }
      localStorage.setItem("token", data.token);
      localStorage.setItem("role", data.user.role);
      setToken(data.token);
      setCurrentUser(data.user);
      setTempToken(null);
      setTempLoginUser(null);
      setIsAuthModalOpen(false);
      return true;
    } catch (err) {
      console.error("2FA verification failed:", err);
      showNotification("Could not reach the server", "error");
      return false;
    }
  }, [tempToken, showNotification]);

  // There is no OAuth provider wired up on the backend — this is a UI stub
  // so the buttons don't silently do nothing. Being upfront about that here
  // rather than faking a successful sign-in.
  const socialLogin = useCallback((provider: "google" | "facebook") => {
    showNotification(`${provider === "google" ? "Google" : "Facebook"} SSO isn't connected on the backend yet.`, "info");
  }, [showNotification]);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    setToken(null);
    setCurrentUser(null);
    setViewMode("store");
  }, []);

  // Demo convenience only (not a real auth action): lets an admin preview the
  // storefront as another role without a full sign-out/sign-in round trip.
  // Picks a matching seed user from mock data; falls back to a minimal stub.
  const switchUserPreset = useCallback((role: Role) => {
    const preset = INITIAL_USERS.find(u => u.role === role);
    if (preset) {
      setCurrentUser(preset);
    } else {
      showNotification(`No demo account available for role "${role}"`, "error");
      return;
    }
    setViewMode("store");
    showNotification(`Previewing as ${role}`, "info");
  }, [showNotification]);

  const requestSalesAccount = useCallback(async (name: string, password: string) => {
    try {
      const res = await fetch("/api/auth/request-sales-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotification(data.error || "Request failed", "error");
        return false;
      }
      return true;
    } catch (err) {
      console.error("Sales account request failed:", err);
      showNotification("Could not reach the server", "error");
      return false;
    }
  }, [showNotification]);

  const createOwnerAccount = useCallback(async (name: string, email: string, password: string, role: "sales" | "customer") => {
    try {
      const res = await fetch("/api/admin/create-account", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ name, email, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotification(data.error || "Account creation failed", "error");
        return false;
      }
      showNotification(data.message || "Account created", "success");
      return true;
    } catch (err) {
      console.error("Owner account creation failed:", err);
      showNotification("Could not reach the server", "error");
      return false;
    }
  }, [token, showNotification]);

  const registerOwner = useCallback(async (name: string, email: string, password: string, setupSecret: string) => {
    try {
      const res = await fetch("/api/owner/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Owner-Setup-Secret": setupSecret,
        },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotification(data.error || "Owner registration failed", "error");
        return false;
      }
      localStorage.setItem("token", data.token);
      localStorage.setItem("role", data.user.role);
      setToken(data.token);
      setCurrentUser(data.user);
      return true;
    } catch (err) {
      console.error("Owner registration failed:", err);
      showNotification("Could not reach the server", "error");
      return false;
    }
  }, [showNotification]);

  // Starts a password reset for any account (owner/admin/sales/customer),
  // identified by email. In dev mode the backend returns the raw reset token
  // directly in the response (there is no email-sending service wired up in
  // this project), so the caller can hand it straight to
  // confirmPasswordReset. In production the token is withheld and this
  // resolves to null — the UI should tell the user to check their email
  // once a real email service is connected.
  const requestPasswordReset = useCallback(async (email: string) => {
    try {
      const res = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotification(data.error || "Could not start password reset", "error");
        return null;
      }
      if (!data.resetToken) {
        showNotification(data.message || "If an account exists for that email, a reset link has been sent", "info");
      }
      return (data.resetToken as string | undefined) ?? null;
    } catch (err) {
      console.error("Password reset request failed:", err);
      showNotification("Could not reach the server", "error");
      return null;
    }
  }, [showNotification]);

  const confirmPasswordReset = useCallback(async (token: string, newPassword: string) => {
    try {
      const res = await fetch("/api/auth/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotification(data.error || "Could not reset password", "error");
        return false;
      }
      showNotification(data.message || "Password updated", "success");
      return true;
    } catch (err) {
      console.error("Password reset confirmation failed:", err);
      showNotification("Could not reach the server", "error");
      return false;
    }
  }, [showNotification]);

  // The backend has no endpoint to persist a 2FA enrollment change — this is
  // a local-only demo toggle so the UI has something to show, not a real
  // security setting. Said so explicitly rather than pretending it's wired up.
  const toggleUser2FA = useCallback(() => {
    setCurrentUser(prev => {
      if (!prev) return prev;
      return { ...prev, twoFactorEnabled: !prev.twoFactorEnabled };
    });
    showNotification("2FA preference updated locally (demo only — not persisted to the server).", "info");
  }, [showNotification]);

  // =====================================================================
  // Catalog / cart / wishlist / orders / reviews
  // =====================================================================

  const addProduct = useCallback((product: Omit<Product, "id" | "rating" | "reviewsCount" | "createdAt">) => {
    const newProduct: Product = {
      ...product,
      id: `prod_${Date.now()}`,
      rating: 0,
      reviewsCount: 0,
      createdAt: new Date().toISOString(),
    };
    setProducts(prev => [newProduct, ...prev]);
  }, []);

  const updateProduct = useCallback((id: string, updates: Partial<Product>) => {
    setProducts(prev => prev.map(p => (p.id === id ? { ...p, ...updates } : p)));
  }, []);

  const deleteProduct = useCallback((id: string) => {
    setProducts(prev => prev.filter(p => p.id !== id));
  }, []);

  const addReview = useCallback((productId: string, rating: number, comment: string) => {
    const review: ProductReview = {
      id: `rev_${Date.now()}`,
      productId,
      userName: currentUser?.name || "Guest Shopper",
      rating,
      comment,
      createdAt: new Date().toISOString(),
      verifiedPurchase: !!currentUser,
    };
    setReviews(prev => [review, ...prev]);
    setProducts(prev => prev.map(p => {
      if (p.id !== productId) return p;
      const totalRating = p.rating * p.reviewsCount + rating;
      const nextCount = p.reviewsCount + 1;
      return { ...p, rating: Number((totalRating / nextCount).toFixed(2)), reviewsCount: nextCount };
    }));
  }, [currentUser]);

  const addToCart = useCallback((product: Product, size: ProductSize, color: ProductColor, quantity: number = 1) => {
    const id = cartItemId(product.id, size, color);
    setCart(prev => {
      const existing = prev.find(item => item.id === id);
      if (existing) {
        return prev.map(item => (item.id === id ? { ...item, quantity: item.quantity + quantity } : item));
      }
      const newItem: CartItem = { id, productId: product.id, product, size, color, quantity, price: product.price };
      return [...prev, newItem];
    });
    setIsCartOpen(true);
  }, []);

  const removeFromCart = useCallback((itemId: string) => {
    setCart(prev => prev.filter(item => item.id !== itemId));
  }, []);

  const updateCartQuantity = useCallback((itemId: string, quantity: number) => {
    setCart(prev => {
      if (quantity <= 0) return prev.filter(item => item.id !== itemId);
      return prev.map(item => (item.id === itemId ? { ...item, quantity } : item));
    });
  }, []);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlist(prev => (prev.includes(productId) ? prev.filter(id => id !== productId) : [...prev, productId]));
  }, []);

  const createOrder = useCallback((details: {
    paymentMethod: PaymentMethod;
    shippingAddress: Order["shippingAddress"];
    paymentDetails?: Order["paymentDetails"];
  }): Order => {
    const shipping = cartSubtotal >= 150 ? 0 : 15;
    const tax = Number((cartSubtotal * 0.08).toFixed(2));
    const total = Number((cartSubtotal + shipping + tax).toFixed(2));
    const now = new Date().toISOString();
    const order: Order = {
      id: `ord_${Date.now()}`,
      userId: currentUser?.id || "guest",
      customerName: details.shippingAddress.fullName,
      customerEmail: currentUser?.email || "guest@example.com",
      items: cart.map(item => ({
        id: `${item.id}_line`,
        orderId: "",
        productId: item.productId,
        productName: item.product.name,
        productImage: item.product.imageUrl,
        size: item.size,
        color: item.color,
        quantity: item.quantity,
        price: item.price,
      })),
      subtotal: cartSubtotal,
      shipping,
      tax,
      discount: 0,
      total,
      status: "pending",
      paymentMethod: details.paymentMethod,
      paymentDetails: details.paymentDetails,
      shippingAddress: details.shippingAddress,
      createdAt: now,
      updatedAt: now,
    };
    order.items = order.items.map(item => ({ ...item, orderId: order.id }));
    setOrders(prev => [order, ...prev]);
    setCart([]);
    return order;
  }, [cart, cartSubtotal, currentUser]);

  const updateOrderStatus = useCallback((orderId: string, status: OrderStatus) => {
    setOrders(prev => prev.map(o => (o.id === orderId ? { ...o, status, updatedAt: new Date().toISOString() } : o)));
  }, []);

  // =====================================================================
  // AI stylist chat — calls the real /api/chat endpoint (backend/server.ts)
  // =====================================================================

  const sendChatMessage = useCallback(async (text: string) => {
    const userMessage: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: "user",
      content: text,
      timestamp: new Date().toISOString(),
    };
    const nextMessages = [...chatMessages, userMessage];
    setChatMessages(nextMessages);
    setChatLoading(true);
    setIsChatOpen(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map(m => ({ role: m.role, content: m.content })),
          model: chatModel,
          useSearch: useSearchGrounding,
          context: {
            products: products.slice(0, 60).map(product => ({
              id: product.id,
              name: product.name,
              category: product.category,
              price: product.price,
              stock: product.stock,
              sizes: product.sizes,
              colors: product.colors,
              rating: product.rating,
              tags: product.tags || [],
            })),
            currentUser: currentUser ? {
              name: currentUser.name,
              role: currentUser.role,
            } : null,
            myOrders: currentUser
              ? orders.filter(order => order.userId === currentUser.id).slice(0, 10).map(order => ({
                  id: order.id,
                  status: order.status,
                  total: order.total,
                  createdAt: order.createdAt,
                  items: order.items.map(item => ({ productName: item.productName, quantity: item.quantity }))
                }))
              : [],
          },
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        // The backend returns a friendly fallbackReply (e.g. when
        // GEMINI_API_KEY isn't configured) instead of just erroring out.
        const fallback: ChatMessage = {
          id: `msg_${Date.now()}_m`,
          role: "model",
          content: data.fallbackReply || data.error || "Sorry, I couldn't respond just now.",
          timestamp: new Date().toISOString(),
        };
        setChatMessages(prev => [...prev, fallback]);
        return;
      }

      const modelMessage: ChatMessage = {
        id: `msg_${Date.now()}_m`,
        role: "model",
        content: data.reply,
        timestamp: new Date().toISOString(),
        sources: data.sources,
        modelUsed: data.model,
        searchUsed: data.searchUsed,
      };
      setChatMessages(prev => [...prev, modelMessage]);
    } catch (err) {
      console.error("Chat request failed:", err);
      showNotification("Could not reach the stylist AI", "error");
    } finally {
      setChatLoading(false);
    }
  }, [chatMessages, chatModel, useSearchGrounding, showNotification, products, currentUser, orders]);

  const clearChat = useCallback(() => setChatMessages([]), []);

  const askStylistAboutProduct = useCallback((product: Product) => {
    void sendChatMessage(`Can you give me styling tips for the "${product.name}"?`);
  }, [sendChatMessage]);

  const value: StoreContextType = {
    currentUser, token, decodedToken, tempLoginUser,
    login, register, verify2FA, socialLogin, logout, switchUserPreset,
    requestSalesAccount, createOwnerAccount, registerOwner, requestPasswordReset, confirmPasswordReset, toggleUser2FA,
    notification, showNotification,
    viewMode, setViewMode,
    isAuthModalOpen, setIsAuthModalOpen, authStep, setAuthStep,
    isPOEModalOpen, setIsPOEModalOpen, poeStep, setPOEStep,
    isCartOpen, setIsCartOpen, isCheckoutOpen, setIsCheckoutOpen,
    isChatOpen, setIsChatOpen, selectedProductId, setSelectedProductId,
    products, selectedCategory, setSelectedCategory,
    selectedSizes, toggleSizeFilter, selectedColors, toggleColorFilter,
    priceRange, setPriceRange, searchQuery, setSearchQuery, sortBy, setSortBy,
    addProduct, updateProduct, deleteProduct,
    reviews, addReview,
    cart, addToCart, removeFromCart, updateCartQuantity, cartCount, cartSubtotal,
    wishlist, toggleWishlist,
    orders, createOrder, updateOrderStatus,
    chatMessages, chatLoading, chatModel, setChatModel,
    useSearchGrounding, setUseSearchGrounding, chatPersona, setChatPersona,
    sendChatMessage, clearChat, askStylistAboutProduct,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};
