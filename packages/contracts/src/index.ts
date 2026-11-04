export type Role = 'owner' | 'admin' | 'sales' | 'customer' | 'pending';
export type SalesChannel = 'online' | 'pos';
export type PaymentMethod = 'cash' | 'card' | 'mobile_money';

export interface PosFeatureSettings {
  barcodeEnabled: boolean;
  cashRegisterEnabled: boolean;
}

export interface CatalogProduct {
  id: string;
  name: string;
  description: string;
  category: string;
  barcode?: string;
  sizes: string[];
  colors: string[];
  price: number;
  offlinePriceProof?: string;
  stock: number;
  imageUrl: string;
  tags: string[];
}

export interface CreateOrderItem {
  productId: string;
  quantity: number;
  size?: string | null;
  color?: string | null;
}

export interface CreateOrderRequest {
  channel: SalesChannel;
  customerName: string;
  customerEmail: string;
  paymentMethod: PaymentMethod;
  items: CreateOrderItem[];
}

export interface SessionProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
}
