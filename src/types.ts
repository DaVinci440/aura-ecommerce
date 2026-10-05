export type Role = 'owner' | 'admin' | 'sales' | 'customer' | 'pending';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl?: string;
  twoFactorEnabled?: boolean;
  status?: 'active' | 'awaiting_approval' | 'rejected';
  createdAt: string;
  lastLogin?: string;
}

export type ProductCategory = 'dresses' | 'tops' | 'bottoms' | 'outerwear' | 'accessories';

export type ProductSize = 'XS' | 'S' | 'M' | 'L' | 'XL';

export type ProductColor = 'Champagne' | 'Midnight Navy' | 'Terracotta' | 'Olive' | 'Cream' | 'Noir' | 'Rose Quartz' | 'Emerald';

export interface ProductReview {
  id: string;
  productId: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  comment: string;
  createdAt: string;
  verifiedPurchase: boolean;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  category: ProductCategory;
  sizes: ProductSize[];
  colors: ProductColor[];
  price: number;
  originalPrice?: number;
  stock: number;
  imageUrl: string;
  secondaryImages?: string[];
  rating: number;
  reviewsCount: number;
  isFeatured?: boolean;
  isNewArrival?: boolean;
  tags?: string[];
  createdAt: string;
}

export interface CartItem {
  id: string; // unique cart item id (product_id + size + color)
  productId: string;
  product: Product;
  size: ProductSize;
  color: ProductColor;
  quantity: number;
  price: number;
}

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';

export type PaymentMethod = 'stripe' | 'paypal' | 'mobile_money' | 'cash' | 'card';

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  productImage: string;
  size: ProductSize;
  color: ProductColor;
  quantity: number;
  price: number;
}

export interface Order {
  channel?: 'online' | 'pos';
  id: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  tax: number;
  discount: number;
  total: number;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentDetails?: {
    cardLast4?: string;
    paypalEmail?: string;
    mobileMoneyProvider?: 'mpesa' | 'mtn' | 'airtel';
    mobileNumber?: string;
    transactionId: string;
  };
  shippingAddress: {
    fullName: string;
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface JWTPayload {
  sub: string;
  email: string;
  name: string;
  role: Role;
  twoFactorVerified: boolean;
  iat: number;
  exp: number;
  iss: string;
}

export interface DecodedToken {
  header: {
    alg: string;
    typ: string;
  };
  payload: JWTPayload;
  signature: string;
  raw: string;
}

export interface APIRouteSpec {
  id: string;
  category: 'auth' | 'products' | 'orders' | 'cart' | 'admin' | 'media' | 'ai';
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  title: string;
  description: string;
  authRequired: boolean;
  roleRequired?: Role[];
  requestHeaders?: Record<string, string>;
  requestBodyExample?: any;
  responseStatus: number;
  responseBodyExample: any;
  queryParams?: { name: string; type: string; required: boolean; description: string }[];
}

export interface DatabaseField {
  name: string;
  type: string;
  constraints: string[];
  description: string;
  isPrimaryKey?: boolean;
  isForeignKey?: boolean;
  references?: string;
}

export interface DatabaseTable {
  name: string;
  description: string;
  fields: DatabaseField[];
}

export type AIChatModel = 'gemini-3.7-flash' | 'gemini-3.1-flash-lite' | 'gemini-3.1-pro-preview';

export type AIRolePersona = 'stylist' | 'care' | 'trends';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  sources?: GroundingSource[];
  modelUsed?: AIChatModel;
  searchUsed?: boolean;
}
