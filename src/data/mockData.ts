import { Product, ProductReview, Order, User } from '../types';

export const INITIAL_USERS: User[] = [
  {
    id: 'usr_admin_001',
    name: 'Elena Vance (Admin)',
    email: 'admin@modestandstylish.com',
    role: 'admin',
    avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
    twoFactorEnabled: true,
    twoFactorSecret: 'JBSWY3DPEHPK3PXP',
    createdAt: '2026-01-10T08:30:00Z',
    lastLogin: '2026-08-21T08:45:00Z',
  },
  {
    id: 'usr_cust_001',
    name: 'Sophia Laurent',
    email: 'sophia.laurent@example.com',
    role: 'customer',
    avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80',
    twoFactorEnabled: false,
    createdAt: '2026-03-15T12:00:00Z',
    lastLogin: '2026-08-20T16:20:00Z',
  }
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod_dr_01',
    name: 'Satin Bias-Cut Slip Gown',
    description: 'Crafted from heavyweight mulberry silk satin with a fluid, liquid drape and delicate French seam detailing. Features an alluring low-back cowl neckline and adjustable spaghetti straps.',
    category: 'dresses',
    sizes: ['XS', 'S', 'M', 'L'],
    colors: ['Champagne', 'Midnight Navy', 'Emerald', 'Noir'],
    price: 245,
    originalPrice: 290,
    stock: 14,
    imageUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80',
    secondaryImages: [
      'https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?auto=format&fit=crop&w=800&q=80'
    ],
    rating: 4.9,
    reviewsCount: 38,
    isFeatured: true,
    isNewArrival: true,
    tags: ['Silk', 'Evening', 'Best Seller'],
    createdAt: '2026-07-01T10:00:00Z',
  },
  {
    id: 'prod_tp_01',
    name: 'Relaxed Ribbed Cashmere Knit',
    description: 'Ultra-soft Grade-A Mongolian cashmere with dropped shoulder seams and ribbed cuffs. Designed for an effortless, elevated everyday silhouette with superior breathability and thermal comfort.',
    category: 'tops',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: ['Cream', 'Terracotta', 'Olive', 'Noir'],
    price: 185,
    originalPrice: 220,
    stock: 22,
    imageUrl: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=800&q=80',
    secondaryImages: [
      'https://images.unsplash.com/photo-1434389677669-e08b4cac3105?auto=format&fit=crop&w=800&q=80'
    ],
    rating: 4.8,
    reviewsCount: 45,
    isFeatured: true,
    tags: ['Cashmere', 'Essential'],
    createdAt: '2026-07-05T11:30:00Z',
  },
  {
    id: 'prod_bt_01',
    name: 'Pleated Wide-Leg Palazzo Trouser',
    description: 'High-waisted tailored trousers featuring deep front knife pleats, tailored slant pockets, and a fluid drape. Made with structured Italian wool-crepe blend that resists creasing.',
    category: 'bottoms',
    sizes: ['XS', 'S', 'M', 'L'],
    colors: ['Cream', 'Midnight Navy', 'Olive', 'Noir'],
    price: 165,
    stock: 18,
    imageUrl: 'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=800&q=80',
    rating: 4.7,
    reviewsCount: 29,
    isFeatured: false,
    tags: ['Tailored', 'Workwear'],
    createdAt: '2026-07-12T14:15:00Z',
  },
  {
    id: 'prod_ow_01',
    name: 'Double-Breasted Wool Wrap Coat',
    description: 'A timeless double-breasted outerwear masterpiece made of virgin wool and cashmere. Accented with tortoiseshell buttons, storm flaps, and a matching self-tie waist belt.',
    category: 'outerwear',
    sizes: ['S', 'M', 'L', 'XL'],
    colors: ['Terracotta', 'Olive', 'Noir', 'Cream'],
    price: 395,
    originalPrice: 460,
    stock: 8,
    imageUrl: 'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=800&q=80',
    secondaryImages: [
      'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=800&q=80'
    ],
    rating: 5.0,
    reviewsCount: 52,
    isFeatured: true,
    isNewArrival: true,
    tags: ['Luxury', 'Winter', 'Statement'],
    createdAt: '2026-06-28T09:00:00Z',
  },
  {
    id: 'prod_ac_01',
    name: 'Structured Calfskin Crossbody Bag',
    description: 'Handcrafted in Florence from buttery grain calfskin leather. Accented with brushed 24k gold-plated hardware, magnetic clasp closure, and an adjustable shoulder strap.',
    category: 'accessories',
    sizes: ['M'],
    colors: ['Terracotta', 'Midnight Navy', 'Noir', 'Cream'],
    price: 210,
    stock: 12,
    imageUrl: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80',
    rating: 4.9,
    reviewsCount: 64,
    isFeatured: true,
    tags: ['Handcrafted', 'Leather'],
    createdAt: '2026-07-18T16:40:00Z',
  },
  {
    id: 'prod_dr_02',
    name: 'Linen Tiered Midi Sundress',
    description: 'Breezy organic washed linen midi dress featuring a square neckline, subtle smocked bodice, and a tiered flared skirt for warm coastal days and garden parties.',
    category: 'dresses',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    colors: ['Terracotta', 'Cream', 'Olive'],
    price: 155,
    stock: 25,
    imageUrl: 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?auto=format&fit=crop&w=800&q=80',
    rating: 4.6,
    reviewsCount: 22,
    isFeatured: false,
    tags: ['Organic', 'Summer'],
    createdAt: '2026-07-20T10:10:00Z',
  },
  {
    id: 'prod_tp_02',
    name: 'Architectural Silk Poplin Blouse',
    description: 'A sculptural button-down blouse with voluminous raglan bishop sleeves, crisp pointed collar, and mother-of-pearl buttons. Pairs seamlessly with tailored trousers or denim.',
    category: 'tops',
    sizes: ['XS', 'S', 'M', 'L'],
    colors: ['Cream', 'Midnight Navy', 'Rose Quartz'],
    price: 140,
    stock: 19,
    imageUrl: 'https://images.unsplash.com/photo-1551163943-3f6a855d1153?auto=format&fit=crop&w=800&q=80',
    rating: 4.8,
    reviewsCount: 31,
    tags: ['Silk Blend', 'Contemporary'],
    createdAt: '2026-07-22T13:20:00Z',
  },
  {
    id: 'prod_bt_02',
    name: 'Raw-Hem Vintage Straight Denim',
    description: 'Sustainably milled 100% organic cotton rigid denim in a flattering high-rise vintage straight cut. Finished with authentic whiskering and refined copper rivets.',
    category: 'bottoms',
    sizes: ['XS', 'S', 'M', 'L'],
    colors: ['Midnight Navy', 'Noir'],
    price: 135,
    originalPrice: 160,
    stock: 30,
    imageUrl: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=800&q=80',
    rating: 4.7,
    reviewsCount: 41,
    tags: ['Denim', 'Sustainable'],
    createdAt: '2026-07-25T08:45:00Z',
  },
  {
    id: 'prod_ow_02',
    name: 'Heritage Trench Coat with Storm Collar',
    description: 'Weather-resistant bonded gabardine cotton trench coat with detachable buckled storm collar, deep storm flap, and iconic tartan-lined interior.',
    category: 'outerwear',
    sizes: ['XS', 'S', 'M', 'L'],
    colors: ['Cream', 'Olive', 'Noir'],
    price: 340,
    stock: 11,
    imageUrl: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=800&q=80',
    rating: 4.9,
    reviewsCount: 37,
    isFeatured: true,
    tags: ['Waterproof', 'Heritage'],
    createdAt: '2026-08-01T15:00:00Z',
  },
  {
    id: 'prod_ac_02',
    name: 'Hand-Rolled Botanical Silk Scarf',
    description: '100% pure twill silk scarf showcasing original hand-drawn botanical illustrations with contrast hand-rolled edges. Wear as a neckerchief, head wrap, or handbag accent.',
    category: 'accessories',
    sizes: ['S'],
    colors: ['Champagne', 'Emerald', 'Terracotta'],
    price: 85,
    stock: 40,
    imageUrl: 'https://images.unsplash.com/photo-1601924994987-69e26d50dc26?auto=format&fit=crop&w=800&q=80',
    rating: 4.8,
    reviewsCount: 19,
    tags: ['Artisanal', 'Gift Idea'],
    createdAt: '2026-08-05T09:30:00Z',
  }
];

export const INITIAL_REVIEWS: ProductReview[] = [
  {
    id: 'rev_01',
    productId: 'prod_dr_01',
    userName: 'Claire Sterling',
    userAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=150&q=80',
    rating: 5,
    comment: 'The drape on this silk gown is absolutely immaculate. Wore it to a black-tie gala and received compliments all night. Fits true to size.',
    createdAt: '2026-08-10T14:20:00Z',
    verifiedPurchase: true
  },
  {
    id: 'rev_02',
    productId: 'prod_dr_01',
    userName: 'Isabelle Moreau',
    userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
    rating: 5,
    comment: 'Substantial silk weight, not sheer at all. The Champagne tone has a subtle golden sheen that catches evening light beautifully.',
    createdAt: '2026-08-14T11:05:00Z',
    verifiedPurchase: true
  },
  {
    id: 'rev_03',
    productId: 'prod_tp_01',
    userName: 'Amara Chen',
    userAvatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80',
    rating: 5,
    comment: 'Ridiculously soft cashmere. It keeps you warm without bulk. The terracotta hue is earthy and sophisticated.',
    createdAt: '2026-08-12T09:40:00Z',
    verifiedPurchase: true
  },
  {
    id: 'rev_04',
    productId: 'prod_ow_01',
    userName: 'Victoria Montgomery',
    userAvatar: 'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?auto=format&fit=crop&w=150&q=80',
    rating: 5,
    comment: 'The tailoring on this coat is worthy of high couture. The wool-cashmere blend feels heavy and warm, and the belt sculpts the waistline nicely.',
    createdAt: '2026-08-16T18:30:00Z',
    verifiedPurchase: true
  }
];

export const INITIAL_ORDERS: Order[] = [
  {
    id: 'ORD-2026-8891',
    userId: 'usr_cust_001',
    customerName: 'Sophia Laurent',
    customerEmail: 'sophia.laurent@example.com',
    items: [
      {
        id: 'item_101',
        orderId: 'ORD-2026-8891',
        productId: 'prod_dr_01',
        productName: 'Satin Bias-Cut Slip Gown',
        productImage: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=300&q=80',
        size: 'S',
        color: 'Champagne',
        quantity: 1,
        price: 245
      },
      {
        id: 'item_102',
        orderId: 'ORD-2026-8891',
        productId: 'prod_ac_01',
        productName: 'Structured Calfskin Crossbody Bag',
        productImage: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=300&q=80',
        size: 'M',
        color: 'Terracotta',
        quantity: 1,
        price: 210
      }
    ],
    subtotal: 455,
    shipping: 0,
    tax: 36.4,
    discount: 25,
    total: 466.4,
    status: 'shipped',
    paymentMethod: 'stripe',
    paymentDetails: {
      cardLast4: '4242',
      transactionId: 'ch_3N8vK92eZvKYlo2C19mQrPzk'
    },
    shippingAddress: {
      fullName: 'Sophia Laurent',
      street: '742 Evergreen Terrace, Suite 4B',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98101',
      country: 'United States'
    },
    createdAt: '2026-08-18T10:14:00Z',
    updatedAt: '2026-08-19T14:30:00Z'
  },
  {
    id: 'ORD-2026-8890',
    userId: 'usr_cust_002',
    customerName: 'Danielle Dubois',
    customerEmail: 'danielle.d@paris-fashion.fr',
    items: [
      {
        id: 'item_103',
        orderId: 'ORD-2026-8890',
        productId: 'prod_ow_01',
        productName: 'Double-Breasted Wool Wrap Coat',
        productImage: 'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=300&q=80',
        size: 'M',
        color: 'Terracotta',
        quantity: 1,
        price: 395
      }
    ],
    subtotal: 395,
    shipping: 15,
    tax: 31.6,
    discount: 0,
    total: 441.6,
    status: 'delivered',
    paymentMethod: 'paypal',
    paymentDetails: {
      paypalEmail: 'danielle.d@paris-fashion.fr',
      transactionId: 'PAYID-MTU764Q102847'
    },
    shippingAddress: {
      fullName: 'Danielle Dubois',
      street: '18 Rue de Rivoli',
      city: 'Paris',
      state: 'Île-de-France',
      zipCode: '75001',
      country: 'France'
    },
    createdAt: '2026-08-15T15:22:00Z',
    updatedAt: '2026-08-18T09:00:00Z'
  },
  {
    id: 'ORD-2026-8889',
    userId: 'usr_cust_003',
    customerName: 'Amina Osei',
    customerEmail: 'amina.osei@accra-tech.gh',
    items: [
      {
        id: 'item_104',
        orderId: 'ORD-2026-8889',
        productId: 'prod_tp_01',
        productName: 'Relaxed Ribbed Cashmere Knit',
        productImage: 'https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=300&q=80',
        size: 'S',
        color: 'Olive',
        quantity: 2,
        price: 185
      }
    ],
    subtotal: 370,
    shipping: 0,
    tax: 29.6,
    discount: 0,
    total: 399.6,
    status: 'paid',
    paymentMethod: 'mobile_money',
    paymentDetails: {
      mobileMoneyProvider: 'mtn',
      mobileNumber: '+233 24 555 0192',
      transactionId: 'MM-MTN-984712093'
    },
    shippingAddress: {
      fullName: 'Amina Osei',
      street: 'Plot 12 Independence Avenue',
      city: 'Accra',
      state: 'Greater Accra',
      zipCode: 'GA-182',
      country: 'Ghana'
    },
    createdAt: '2026-08-20T08:45:00Z',
    updatedAt: '2026-08-20T08:46:00Z'
  }
];

export const SALES_ANALYTICS_DATA = [
  { month: 'Mar', revenue: 14200, orders: 48, visitors: 3200 },
  { month: 'Apr', revenue: 18500, orders: 62, visitors: 4100 },
  { month: 'May', revenue: 23100, orders: 79, visitors: 5600 },
  { month: 'Jun', revenue: 27800, orders: 94, visitors: 6800 },
  { month: 'Jul', revenue: 34200, orders: 118, visitors: 8400 },
  { month: 'Aug', revenue: 41650, orders: 142, visitors: 10200 },
];

export const CATEGORY_DISTRIBUTION = [
  { name: 'Dresses', value: 38, color: '#0F172A' },
  { name: 'Outerwear', value: 26, color: '#334155' },
  { name: 'Tops', value: 18, color: '#64748B' },
  { name: 'Accessories', value: 12, color: '#94A3B8' },
  { name: 'Bottoms', value: 6, color: '#CBD5E1' }
];
