// src/context/StoreContext.tsx
import React, { createContext, useContext, useState, useCallback, useMemo, useEffect, ReactNode } from "react";
import {
  User, Role, Product, ProductCategory, ProductSize, ProductColor, ProductReview,
  CartItem, Order, OrderStatus, PaymentMethod, DecodedToken, AIChatModel, AIRolePersona, ChatMessage
} from "../types";
import { INITIAL_USERS, INITIAL_PRODUCTS, INITIAL_REVIEWS, INITIAL_ORDERS } from "../data/mockData";
import { getBrowserSupabaseClient } from "../lib/supabase";

export type ViewMode = "store" | "profile" | "admin" | "owner-dashboard" | "sales-dashboard" | "pos" | "specs";
type AuthStep = "login" | "register" | "2fa" | "forgot" | "jwt-inspector";
type PoeStep = AuthStep;
type NotificationType = "success" | "error" | "info";

interface Notification {
  message: string;
  type: NotificationType;
}

export interface MfaEnrollment {
  factorId: string;
  qrCode: string;
  secret: string;
}

// ---------------------------------------------------------------------------
// JWT decoding for the JWT Inspector panel. This only base64url-decodes the
// header/payload for DISPLAY purposes â€” it does not verify the signature.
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
  tempLoginUser: Pick<User, "id" | "name" | "email" | "role" | "twoFactorEnabled"> | null;
  login: (identifier: string, password: string, role?: Exclude<Role, "pending">) => Promise<Role | "mfa_required" | null>;
  register: (name: string, email: string, password: string) => Promise<boolean>;
  verify2FA: (code: string) => Promise<boolean>;
  isPasswordRecovery: boolean;
  socialLogin: (provider: "google" | "facebook") => void;
  logout: () => void;
  switchUserPreset: (role: Role) => void;
  requestSalesAccount: (name: string, email: string, password: string) => Promise<boolean>;
  createOwnerAccount: (name: string, email: string, password: string, role: "sales" | "customer") => Promise<boolean>;
  registerOwner: (name: string, email: string, password: string, setupSecret: string) => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<boolean>;
  confirmPasswordReset: (newPassword: string) => Promise<boolean>;
  mfaEnrollment: MfaEnrollment | null;
  beginMfaEnrollment: () => Promise<MfaEnrollment | null>;
  verifyMfaEnrollment: (code: string) => Promise<boolean>;
  disableMfa: (code: string) => Promise<boolean>;
  cancelMfaEnrollment: () => Promise<void>;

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
  refreshProducts: () => Promise<void>;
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
  }) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  createPOSOrder: (details: { customerName: string; customerEmail: string; paymentMethod: PaymentMethod; paymentDetails?: Order["paymentDetails"]; items: CartItem[] }) => Promise<Order>;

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

export const StoreProvider: React.FC<StoreProviderProps> = ({ children }) => {
  // --- Auth state ---------------------------------------------------------
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [tempFactorId, setTempFactorId] = useState<string | null>(null);
  const [pendingRole, setPendingRole] = useState<Exclude<Role, "pending">>("customer");
  const [tempLoginUser, setTempLoginUser] = useState<Pick<User, "id" | "name" | "email" | "role" | "twoFactorEnabled"> | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [mfaEnrollment, setMfaEnrollment] = useState<MfaEnrollment | null>(null);

  const decodedToken = useMemo(() => (token ? decodeJwt(token) : null), [token]);

  // --- Notifications -------------------------------------------------------
  const [notification, setNotification] = useState<Notification | null>(null);
  const showNotification = useCallback((message: string, type: NotificationType = "info") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(current => (current?.message === message ? null : current)), 4000);
  }, []);

  const loadAuthenticatedProfile = useCallback(async (
    accessToken: string,
    expectedRole?: Exclude<Role, "pending">
  ): Promise<User | null> => {
    const response = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not load the Supabase user profile');
    if (expectedRole && data.user.role !== expectedRole && !(expectedRole === 'admin' && data.user.role === 'owner')) {
      throw new Error('This account is not authorized for this portal');
    }
    const { data: factors, error: factorsError } = await getBrowserSupabaseClient().auth.mfa.listFactors();
    if (factorsError) throw factorsError;
    const verifiedFactor = factors.totp.find(factor => factor.status === 'verified');
    if (data.requiresMfa || (verifiedFactor && !data.user.twoFactorEnabled)) {
      if (!verifiedFactor) throw new Error('MFA is enabled for this account, but no verified TOTP factor is available');
      setTempFactorId(verifiedFactor.id);
      setPendingRole(expectedRole ?? data.user.role);
      setTempLoginUser(data.user);
      setAuthStep('2fa');
      setIsAuthModalOpen(true);
      return null;
    }
    setCurrentUser(data.user);
    setTempFactorId(null);
    setTempLoginUser(null);
    setIsAuthModalOpen(false);
    setAuthStep('login');
    return data.user as User;
  }, []);

  useEffect(() => {
    let active = true;
    try {
      const client = getBrowserSupabaseClient();
      localStorage.removeItem('token');
      localStorage.removeItem('role');
      const hydrate = async (session: { access_token: string } | null) => {
        if (!active) return;
        setToken(session?.access_token ?? null);
        if (!session) {
          setCurrentUser(null);
          setTempFactorId(null);
          setTempLoginUser(null);
          return;
        }
        try {
          await loadAuthenticatedProfile(session.access_token);
        } catch (error) {
          console.error('Supabase session restore failed:', error);
          setCurrentUser(null);
          showNotification(error instanceof Error ? error.message : 'Could not restore your Supabase session', 'error');
        }
      };
      const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
        if (!active) return;
        setToken(session?.access_token ?? null);
        if (event === 'SIGNED_OUT') {
          setCurrentUser(null);
          setTempFactorId(null);
          setTempLoginUser(null);
          setIsPasswordRecovery(false);
        }
        if (event === 'PASSWORD_RECOVERY') setIsPasswordRecovery(true);
        if (session && ['INITIAL_SESSION', 'PASSWORD_RECOVERY', 'USER_UPDATED'].includes(event)) {
          queueMicrotask(() => void hydrate(session));
        }
      });
      void client.auth.getSession().then(({ data, error }) => {
        if (error) throw error;
        return hydrate(data.session);
      }).catch(error => {
        console.error('Supabase session restore failed:', error);
        if (active) showNotification('Could not restore your Supabase session', 'error');
      });
      return () => {
        active = false;
        subscription.unsubscribe();
      };
    } catch (error) {
      console.error('Supabase client configuration error:', error);
      showNotification(error instanceof Error ? error.message : 'Supabase is not configured', 'error');
      return () => {
        active = false;
      };
    }
  }, [loadAuthenticatedProfile, showNotification]);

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

  const apiHeaders = useCallback((): HeadersInit => token ? { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } : { "Content-Type": "application/json" }, [token]);

  const refreshProducts = useCallback(async () => {
    try {
      const response = await fetch("/api/store/products");
      if (!response.ok) throw new Error("Product service unavailable");
      const data = await response.json();
      if (Array.isArray(data.products) && data.products.length) setProducts(data.products);
    } catch (error) {
      console.warn("Using local catalog fallback:", error);
    }
  }, []);

  const refreshOrders = useCallback(async () => {
    if (!token || !currentUser) return;
    try {
      const response = await fetch("/api/store/orders", { headers: apiHeaders() });
      if (!response.ok) return;
      const data = await response.json();
      if (Array.isArray(data.orders)) setOrders(data.orders);
    } catch (error) { console.warn("Could not refresh orders:", error); }
  }, [token, currentUser, apiHeaders]);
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

  useEffect(() => { refreshProducts(); }, [refreshProducts]);
  useEffect(() => { refreshOrders(); }, [refreshOrders]);

  useEffect(() => {
    const client = getBrowserSupabaseClient();
    const channel = client.channel("aura-store-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "products" }, () => refreshProducts())
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => refreshOrders())
      .subscribe();
    return () => { client.removeChannel(channel); };
  }, [refreshProducts, refreshOrders]);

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
      const client = getBrowserSupabaseClient();
      const { data, error } = await client.auth.signInWithPassword({
        email: identifier.trim().toLowerCase(),
        password,
      });
      if (error) throw error;
      if (!data.session) throw new Error('Supabase Auth did not create a session');
      setToken(data.session.access_token);
      setPendingRole(role);
      const user = await loadAuthenticatedProfile(data.session.access_token, role);
      return user?.role ?? 'mfa_required';
    } catch (err) {
      console.error("Login failed:", err);
      try {
        const { error } = await getBrowserSupabaseClient().auth.signOut();
        if (error) console.error('Could not clear the rejected Supabase session:', error);
      } catch (signOutError) {
        console.error('Could not clear the rejected Supabase session:', signOutError);
      }
      showNotification(err instanceof Error ? err.message : "Could not sign in with Supabase Auth", "error");
      return null;
    }
  }, [loadAuthenticatedProfile, showNotification]);

  const register = useCallback(async (name: string, email: string, password: string) => {
    try {
      const { data, error } = await getBrowserSupabaseClient().auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: { data: { name: name.trim() } },
      });
      if (error) throw error;
      if (data.session) {
        setToken(data.session.access_token);
        await loadAuthenticatedProfile(data.session.access_token, 'customer');
      } else {
        showNotification('Check your email to confirm your account before signing in.', 'info');
      }
      return true;
    } catch (err) {
      console.error("Registration failed:", err);
      showNotification(err instanceof Error ? err.message : "Could not register with Supabase Auth", "error");
      return false;
    }
  }, [loadAuthenticatedProfile, showNotification]);

  const verify2FA = useCallback(async (code: string) => {
    if (!tempFactorId) {
      showNotification("Your MFA challenge expired â€” please sign in again.", "error");
      setAuthStep("login");
      return false;
    }
    try {
      const { error } = await getBrowserSupabaseClient().auth.mfa.challengeAndVerify({
        factorId: tempFactorId,
        code,
      });
      if (error) throw error;
      const { data, error: sessionError } = await getBrowserSupabaseClient().auth.getSession();
      if (sessionError) throw sessionError;
      if (!data.session) throw new Error('Supabase session expired during MFA verification');
      setToken(data.session.access_token);
      if (tempLoginUser?.twoFactorEnabled === false) {
        const response = await fetch('/api/auth/mfa-status', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${data.session.access_token}`,
          },
          body: JSON.stringify({ enabled: true }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not enable MFA for this profile');
      }
      return Boolean(await loadAuthenticatedProfile(data.session.access_token, pendingRole));
    } catch (err) {
      console.error("2FA verification failed:", err);
      showNotification(err instanceof Error ? err.message : "Invalid authentication code", "error");
      return false;
    }
  }, [tempFactorId, tempLoginUser, pendingRole, loadAuthenticatedProfile, showNotification]);

  const socialLogin = useCallback(async (provider: "google" | "facebook") => {
    try {
      const { error } = await getBrowserSupabaseClient().auth.signInWithOAuth({
        provider,
        options: { redirectTo: window.location.origin },
      });
      if (error) throw error;
    } catch (error) {
      console.error(`${provider} sign-in failed:`, error);
      showNotification(error instanceof Error ? error.message : `${provider} sign-in failed`, "error");
    }
  }, [showNotification]);

  const logout = useCallback(() => {
    try {
      void getBrowserSupabaseClient().auth.signOut().then(({ error }) => {
        if (error) {
          console.error('Supabase sign-out failed:', error);
          showNotification(error.message, 'error');
        }
      }).catch(error => {
        console.error('Supabase sign-out failed:', error);
        showNotification('Could not sign out of Supabase Auth', 'error');
      });
    } catch (error) {
      console.error('Supabase sign-out failed:', error);
      showNotification(error instanceof Error ? error.message : 'Could not sign out of Supabase Auth', 'error');
    }
    setToken(null);
    setCurrentUser(null);
    setTempFactorId(null);
    setTempLoginUser(null);
    setIsAuthModalOpen(false);
    setAuthStep('login');
    setViewMode("store");
  }, [showNotification]);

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

  const requestSalesAccount = useCallback(async (name: string, email: string, password: string) => {
    try {
      const res = await fetch("/api/auth/request-sales-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showNotification(data.error || "Request failed", "error");
        return false;
      }
      return true;
    } catch (err) {
      console.error("Sales account request failed:", err);
      showNotification(err instanceof Error ? err.message : "Could not reach the server", "error");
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
      return Boolean(await login(email, password, 'admin'));
    } catch (err) {
      console.error("Owner registration failed:", err);
      showNotification(err instanceof Error ? err.message : "Could not reach the server", "error");
      return false;
    }
  }, [login, showNotification]);

  const requestPasswordReset = useCallback(async (email: string) => {
    try {
      const { error } = await getBrowserSupabaseClient().auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/auth?reset=1`,
      });
      if (error) throw error;
      showNotification('If an account exists for that email, Supabase Auth will send a password reset link.', 'info');
      return true;
    } catch (err) {
      console.error("Password reset request failed:", err);
      showNotification(err instanceof Error ? err.message : "Could not start password reset", "error");
      return false;
    }
  }, [showNotification]);

  const confirmPasswordReset = useCallback(async (newPassword: string) => {
    try {
      const { error } = await getBrowserSupabaseClient().auth.updateUser({ password: newPassword });
      if (error) throw error;
      const { error: signOutError } = await getBrowserSupabaseClient().auth.signOut();
      if (signOutError) throw signOutError;
      setIsPasswordRecovery(false);
      showNotification('Password updated. Sign in with your new password.', 'success');
      return true;
    } catch (err) {
      console.error("Password reset confirmation failed:", err);
      showNotification(err instanceof Error ? err.message : "Could not reset password", "error");
      return false;
    }
  }, [showNotification]);

  const beginMfaEnrollment = useCallback(async () => {
    try {
      const { data, error } = await getBrowserSupabaseClient().auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Modest & Stylish authenticator',
      });
      if (error) throw error;
      if (!data.totp) throw new Error('Supabase Auth did not return TOTP enrollment details');
      const enrollment = {
        factorId: data.id,
        qrCode: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(data.totp.qr_code)}`,
        secret: data.totp.secret,
      };
      setMfaEnrollment(enrollment);
      return enrollment;
    } catch (error) {
      console.error('MFA enrollment could not start:', error);
      showNotification(error instanceof Error ? error.message : 'Could not start TOTP enrollment', 'error');
      return null;
    }
  }, [showNotification]);

  const verifyMfaEnrollment = useCallback(async (code: string) => {
    if (!mfaEnrollment) return false;
    try {
      const client = getBrowserSupabaseClient();
      const { error } = await client.auth.mfa.challengeAndVerify({
        factorId: mfaEnrollment.factorId,
        code,
      });
      if (error) throw error;
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) throw new Error('Supabase session expired during MFA enrollment');
      const response = await fetch('/api/auth/mfa-status', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionData.session.access_token}`,
        },
        body: JSON.stringify({ enabled: true }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not enable MFA for this profile');
      setToken(sessionData.session.access_token);
      setCurrentUser(result.user);
      setMfaEnrollment(null);
      showNotification('Supabase Auth TOTP MFA is enabled.', 'success');
      return true;
    } catch (error) {
      console.error('MFA enrollment verification failed:', error);
      showNotification(error instanceof Error ? error.message : 'Could not verify the TOTP code', 'error');
      return false;
    }
  }, [mfaEnrollment, showNotification]);

  const disableMfa = useCallback(async (code: string) => {
    try {
      const client = getBrowserSupabaseClient();
      const { data: factorData, error: factorError } = await client.auth.mfa.listFactors();
      if (factorError) throw factorError;
      const factor = factorData.totp.find(item => item.status === 'verified');
      if (!factor) throw new Error('No verified TOTP factor is available to disable');
      const { error: challengeError } = await client.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
      if (challengeError) throw challengeError;
      const { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) throw new Error('Supabase session expired during MFA verification');

      const updateStatus = async (enabled: boolean) => {
        const response = await fetch('/api/auth/mfa-status', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionData.session!.access_token}`,
          },
          body: JSON.stringify({ enabled }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not update MFA settings');
        return result.user as User;
      };

      const updatedUser = await updateStatus(false);
      const { error: unenrollError } = await client.auth.mfa.unenroll({ factorId: factor.id });
      if (unenrollError) {
        try {
          await updateStatus(true);
        } catch (restoreError) {
          console.error('Could not restore the MFA profile flag after unenrollment failed:', restoreError);
        }
        throw unenrollError;
      }
      setCurrentUser({ ...updatedUser, twoFactorEnabled: false });
      showNotification('Supabase Auth TOTP MFA is disabled.', 'success');
      return true;
    } catch (error) {
      console.error('MFA disable failed:', error);
      showNotification(error instanceof Error ? error.message : 'Could not disable MFA', 'error');
      return false;
    }
  }, [showNotification]);

  const cancelMfaEnrollment = useCallback(async () => {
    if (!mfaEnrollment) return;
    const { error } = await getBrowserSupabaseClient().auth.mfa.unenroll({
      factorId: mfaEnrollment.factorId,
    });
    if (error) {
      console.error('Could not cancel MFA enrollment:', error);
      showNotification(error.message, 'error');
      return;
    }
    setMfaEnrollment(null);
  }, [mfaEnrollment, showNotification]);

  // =====================================================================
  // Catalog / cart / wishlist / orders / reviews
  // =====================================================================

  const addProduct = useCallback(async (product: Omit<Product, "id" | "rating" | "reviewsCount" | "createdAt">) => {
    const response = await fetch("/api/store/products", { method: "POST", headers: apiHeaders(), body: JSON.stringify(product) });
    if (!response.ok) throw new Error((await response.json()).error || "Could not create product");
    const data = await response.json();
    setProducts(prev => [data.product, ...prev.filter(p => p.id !== data.product.id)]);
  }, [apiHeaders]);

  const updateProduct = useCallback(async (id: string, updates: Partial<Product>) => {
    const response = await fetch(`/api/store/products/${id}`, { method: "PUT", headers: apiHeaders(), body: JSON.stringify(updates) });
    if (!response.ok) throw new Error((await response.json()).error || "Could not update product");
    const data = await response.json();
    setProducts(prev => prev.map(p => p.id === id ? data.product : p));
  }, [apiHeaders]);

  const deleteProduct = useCallback(async (id: string) => {
    const response = await fetch(`/api/store/products/${id}`, { method: "DELETE", headers: apiHeaders() });
    if (!response.ok) throw new Error((await response.json()).error || "Could not delete product");
    setProducts(prev => prev.filter(p => p.id !== id));
  }, [apiHeaders]);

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

  const createOrder = useCallback(async (details: {
    paymentMethod: PaymentMethod;
    shippingAddress: Order["shippingAddress"];
    paymentDetails?: Order["paymentDetails"];
  }): Promise<Order> => {
    const shipping = cartSubtotal >= 150 ? 0 : 15;
    const response = await fetch("/api/store/orders", {
      method: "POST",
      headers: apiHeaders(),
      body: JSON.stringify({
        channel: "online", customerName: details.shippingAddress.fullName, customerEmail: currentUser?.email || "guest@example.com",
        items: cart.map(item => ({ productId: item.productId, size: item.size, color: item.color, quantity: item.quantity })),
        shipping, taxRate: 0.08, discount: 0, paymentMethod: details.paymentMethod, paymentDetails: details.paymentDetails, shippingAddress: details.shippingAddress
      })
    });
    if (!response.ok) throw new Error((await response.json()).error || "Could not complete order");
    const data = await response.json();
    if (data.paymentUrl) {
      window.location.assign(data.paymentUrl);
      return data.order as Order;
    }
    setOrders(prev => [data.order, ...prev.filter(o => o.id !== data.order.id)]);
    setCart([]);
    await refreshProducts();
    return data.order;
  }, [cart, cartSubtotal, currentUser, apiHeaders, refreshProducts]);

  const updateOrderStatus = useCallback(async (orderId: string, status: OrderStatus) => {
    const response = await fetch(`/api/store/orders/${orderId}/status`, { method: "PATCH", headers: apiHeaders(), body: JSON.stringify({ status }) });
    if (!response.ok) throw new Error((await response.json()).error || "Could not update order");
    const data = await response.json();
    setOrders(prev => prev.map(o => o.id === orderId ? data.order : o));
  }, [apiHeaders]);

  const createPOSOrder = useCallback(async (details: { customerName: string; customerEmail: string; paymentMethod: PaymentMethod; paymentDetails?: Order["paymentDetails"]; items: CartItem[] }): Promise<Order> => {
    const response = await fetch("/api/store/orders", {
      method: "POST", headers: apiHeaders(),
      body: JSON.stringify({ channel: "pos", customerName: details.customerName, customerEmail: details.customerEmail, paymentMethod: details.paymentMethod, paymentDetails: details.paymentDetails, items: details.items.map(i => ({ productId: i.productId, size: i.size, color: i.color, quantity: i.quantity })), shipping: 0, taxRate: 0.08, discount: 0, shippingAddress: {} })
    });
    if (!response.ok) throw new Error((await response.json()).error || "Could not complete POS sale");
    const data = await response.json();
    setOrders(prev => [data.order, ...prev.filter(o => o.id !== data.order.id)]);
    await refreshProducts();
    return data.order;
  }, [apiHeaders, refreshProducts]);

  // =====================================================================
  // AI stylist chat â€” calls the real /api/chat endpoint (backend/server.ts)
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
    currentUser, token, decodedToken, tempLoginUser, isPasswordRecovery,
    login, register, verify2FA, socialLogin, logout, switchUserPreset,
    requestSalesAccount, createOwnerAccount, registerOwner, requestPasswordReset, confirmPasswordReset,
    mfaEnrollment, beginMfaEnrollment, verifyMfaEnrollment, disableMfa, cancelMfaEnrollment,
    notification, showNotification,
    viewMode, setViewMode,
    isAuthModalOpen, setIsAuthModalOpen, authStep, setAuthStep,
    isPOEModalOpen, setIsPOEModalOpen, poeStep, setPOEStep,
    isCartOpen, setIsCartOpen, isCheckoutOpen, setIsCheckoutOpen,
    isChatOpen, setIsChatOpen, selectedProductId, setSelectedProductId,
    products, refreshProducts, selectedCategory, setSelectedCategory,
    selectedSizes, toggleSizeFilter, selectedColors, toggleColorFilter,
    priceRange, setPriceRange, searchQuery, setSearchQuery, sortBy, setSortBy,
    addProduct, updateProduct, deleteProduct,
    reviews, addReview,
    cart, addToCart, removeFromCart, updateCartQuantity, cartCount, cartSubtotal,
    wishlist, toggleWishlist,
    orders, createOrder, updateOrderStatus, createPOSOrder,
    chatMessages, chatLoading, chatModel, setChatModel,
    useSearchGrounding, setUseSearchGrounding, chatPersona, setChatPersona,
    sendChatMessage, clearChat, askStylistAboutProduct,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};



