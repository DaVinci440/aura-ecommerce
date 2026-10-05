import { APIRouteSpec, DatabaseTable } from '../types';

export const SQL_SCHEMA_DDL = `-- ============================================================================
-- Supabase Postgres schema for Modest and Stylish by Ohemaaba
-- ============================================================================

-- 1. ENUMS
CREATE TYPE user_role AS ENUM ('owner', 'admin', 'sales', 'customer', 'pending');
CREATE TYPE order_status AS ENUM ('pending', 'paid', 'shipped', 'delivered', 'cancelled');
CREATE TYPE product_category AS ENUM ('dresses', 'tops', 'bottoms', 'outerwear', 'accessories');
CREATE TYPE payment_gateway AS ENUM ('stripe', 'paypal', 'mobile_money');

-- 2. USERS TABLE (App-managed authentication)
CREATE TABLE users (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role user_role NOT NULL DEFAULT 'customer',
    two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    two_factor_secret TEXT,
    status TEXT NOT NULL DEFAULT 'active'
      CHECK (status IN ('active', 'awaiting_approval', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. PASSWORD RESET TOKENS
CREATE TABLE password_reset_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
);

-- 4. ACTIVITY AUDIT LOG
CREATE TABLE activities (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    "user" TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'sales', 'customer')),
    action VARCHAR(500) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. SYSTEM SPECIFICATIONS
CREATE TABLE specs (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    title VARCHAR(200) NOT NULL,
    url VARCHAR(2000) NOT NULL,
    description VARCHAR(1000),
    kind TEXT NOT NULL DEFAULT 'specification'
      CHECK (kind IN ('specification', 'wireframe', 'documentation')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by TEXT NOT NULL
);

-- 6. PRODUCTS TABLE
CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    slug VARCHAR(250) UNIQUE NOT NULL,
    description TEXT NOT NULL,
    category product_category NOT NULL,
    size VARCHAR(10) NOT NULL DEFAULT 'M',
    sizes VARCHAR(10)[] NOT NULL DEFAULT ARRAY['XS', 'S', 'M', 'L', 'XL'],
    color VARCHAR(50) NOT NULL DEFAULT 'Blue',
    colors VARCHAR(50)[] NOT NULL DEFAULT ARRAY['Blue', 'Noir'],
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    original_price NUMERIC(10, 2),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    image_url VARCHAR(500) NOT NULL,
    secondary_images TEXT[],
    rating NUMERIC(3, 2) DEFAULT 0.0,
    reviews_count INTEGER DEFAULT 0,
    is_featured BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. INVENTORY_STOCK_LOGS TABLE (Real-Time Owner Restock & Audit Trail)
CREATE TABLE inventory_stock_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    previous_stock INTEGER NOT NULL,
    stock_adjustment INTEGER NOT NULL,
    current_stock INTEGER NOT NULL,
    reason VARCHAR(255) NOT NULL DEFAULT 'Owner dashboard restock',
    performed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. MEDIA_ASSETS TABLE (Drag-and-Drop Image CDN Uploads)
CREATE TABLE media_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_name VARCHAR(255) NOT NULL,
    cdn_url VARCHAR(500) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    size_bytes INTEGER NOT NULL,
    uploaded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. ORDERS TABLE
CREATE TABLE orders (
    id VARCHAR(36) PRIMARY KEY, -- e.g. ORD-2026-8891
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    subtotal NUMERIC(10, 2) NOT NULL,
    shipping NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    tax NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    discount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    total NUMERIC(10, 2) NOT NULL CHECK (total >= 0),
    status order_status NOT NULL DEFAULT 'pending',
    payment_method payment_gateway NOT NULL,
    payment_transaction_id VARCHAR(120),
    shipping_full_name VARCHAR(150) NOT NULL,
    shipping_street VARCHAR(255) NOT NULL,
    shipping_city VARCHAR(100) NOT NULL,
    shipping_state VARCHAR(100) NOT NULL,
    shipping_zip VARCHAR(30) NOT NULL,
    shipping_country VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. ORDER_ITEMS TABLE
CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id VARCHAR(36) NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    selected_size VARCHAR(10) NOT NULL,
    selected_color VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. CART_ITEMS TABLE (Server-side Session/User Cart Persistence)
CREATE TABLE cart_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    size VARCHAR(10) NOT NULL,
    color VARCHAR(50) NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, product_id, size, color)
);

-- 10. PRODUCT_REVIEWS TABLE
CREATE TABLE product_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    verified_purchase BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 11. INDEXES FOR HIGH-THROUGHPUT SEARCH & FILTERING
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_price ON products(price);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_cart_user_id ON cart_items(user_id);
CREATE INDEX users_pending_accounts_idx ON users(created_at DESC) WHERE role = 'pending' AND status = 'awaiting_approval';
CREATE UNIQUE INDEX users_one_owner_idx ON users(role) WHERE role = 'owner';
CREATE INDEX activities_timestamp_idx ON activities(timestamp DESC);
CREATE INDEX activities_role_timestamp_idx ON activities(role, timestamp DESC);
CREATE INDEX specs_updated_at_idx ON specs(updated_at DESC);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE specs ENABLE ROW LEVEL SECURITY;`;

export const API_ROUTES_SPECS: APIRouteSpec[] = [
  // 1. Auth & POE
  {
    id: 'auth_register',
    category: 'auth',
    method: 'POST',
    path: '/api/auth/register',
    title: 'Customer/Admin Registration',
    description: 'Registers a new user with password hashing (bcrypt salt=12), assigns default customer role, and issues initial JWT access & refresh tokens.',
    authRequired: false,
    requestBodyExample: {
      name: 'Elena Vance',
      email: 'elena.vance@example.com',
      password: 'SecurePassword!2026',
      confirmPassword: 'SecurePassword!2026'
    },
    responseStatus: 201,
    responseBodyExample: {
      success: true,
      message: 'Account created successfully',
      user: {
        id: 'usr_c1084291',
        name: 'Elena Vance',
        email: 'elena.vance@example.com',
        role: 'customer',
        twoFactorEnabled: false
      },
      accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfYzEwODQyOTEiLCJlbWFpbCI6ImVsZW5hLnZhbmNlQGV4YW1wbGUuY29tIiwicm9sZSI6ImN1c3RvbWVyIiwiaWF0IjoxNzg0ODAwMDAwLCJleHAiOjE3ODQ4MDM2MDB9.EXAMPLE_SIGNATURE',
      expiresIn: 3600
    }
  },
  {
    id: 'auth_login',
    category: 'auth',
    method: 'POST',
    path: '/api/auth/login',
    title: 'POE User Authentication',
    description: 'Validates email/password credentials. If 2FA is active, returns a temporary session token for 2FA challenge. Otherwise issues access token.',
    authRequired: false,
    requestBodyExample: {
      email: 'admin@auraboutique.com',
      password: 'AdminPassword!2026'
    },
    responseStatus: 200,
    responseBodyExample: {
      success: true,
      requires2FA: false,
      user: {
        id: 'usr_admin_001',
        name: 'Elena Vance (Admin)',
        email: 'admin@auraboutique.com',
        role: 'admin',
        twoFactorEnabled: true
      },
      accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfYWRtaW5fMDAxIiwiZW1haWwiOiJhZG1pbkBhdXJhYm91dGlxdWUuY29tIiwicm9sZSI6ImFkbWluIiwiaWF0IjoxNzg0ODAwMDAwLCJleHAiOjE3ODQ4MDM2MDB9.SIGNATURE',
      refreshToken: 'rt_908127394871239847123984'
    }
  },
  {
    id: 'auth_verify_2fa',
    category: 'auth',
    method: 'POST',
    path: '/api/auth/verify-2fa',
    title: 'Verify 2FA TOTP Code',
    description: 'Verifies 6-digit Time-based One-Time Password (RFC 6238) and promotes temporary login session to full authenticated JWT.',
    authRequired: false,
    requestBodyExample: {
      tempToken: 'tmp_sess_819238912',
      code: '849201'
    },
    responseStatus: 200,
    responseBodyExample: {
      success: true,
      user: {
        id: 'usr_admin_001',
        email: 'admin@auraboutique.com',
        role: 'admin',
        twoFactorVerified: true
      },
      accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfYWRtaW5fMDAxIiwicm9sZSI6ImFkbWluIiwidHdvRmFjdG9yVmVyaWZpZWQiOnRydWV9.SIGNATURE'
    }
  },
  {
    id: 'auth_social_login',
    category: 'auth',
    method: 'POST',
    path: '/api/auth/oauth/callback',
    title: 'OAuth Social Login (Google/Facebook)',
    description: 'Receives OAuth authorization code or ID token, checks/provisions user account, and returns authenticated JWT.',
    authRequired: false,
    requestBodyExample: {
      provider: 'google',
      idToken: 'eyJhbGciOiJSUzI1NiIsImtpZCI6IjFkZ...GOOGLE_ID_TOKEN'
    },
    responseStatus: 200,
    responseBodyExample: {
      success: true,
      provider: 'google',
      user: {
        id: 'usr_g_98231',
        name: 'Amara Chen',
        email: 'amara.chen@gmail.com',
        role: 'customer'
      },
      accessToken: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
    }
  },
  {
    id: 'auth_password_reset',
    category: 'auth',
    method: 'POST',
    path: '/api/auth/password-reset',
    title: 'Password Reset Request / Confirm',
    description: 'Step 1 triggers a cryptographically signed reset token via email. Step 2 validates token and updates password_hash.',
    authRequired: false,
    requestBodyExample: {
      action: 'confirm',
      resetToken: 'rst_90812739481239847',
      newPassword: 'BrandNewSecurePassword!2026'
    },
    responseStatus: 200,
    responseBodyExample: {
      success: true,
      message: 'Password has been updated. Please log in with your new credentials.'
    }
  },
  {
    id: 'auth_logout',
    category: 'auth',
    method: 'POST',
    path: '/api/auth/logout',
    title: 'User Logout & Token Revocation',
    description: 'Revokes the active refresh token in the database and clears HttpOnly session cookies.',
    authRequired: true,
    responseStatus: 200,
    responseBodyExample: {
      success: true,
      message: 'Logged out successfully from POE system.'
    }
  },

  // 2. Products
  {
    id: 'products_get_all',
    category: 'products',
    method: 'GET',
    path: '/api/products',
    title: 'Get All Products (with filters)',
    description: 'Retrieves product catalog supporting category, size, color, price range, search, pagination, and sorting.',
    authRequired: false,
    queryParams: [
      { name: 'category', type: 'string', required: false, description: 'dresses | tops | bottoms | outerwear | accessories' },
      { name: 'size', type: 'string', required: false, description: 'XS | S | M | L | XL' },
      { name: 'color', type: 'string', required: false, description: 'Filter by color name' },
      { name: 'minPrice', type: 'number', required: false, description: 'Minimum price filter' },
      { name: 'maxPrice', type: 'number', required: false, description: 'Maximum price filter' },
      { name: 'sort', type: 'string', required: false, description: 'price_asc | price_desc | rating | newest' }
    ],
    responseStatus: 200,
    responseBodyExample: {
      total: 10,
      page: 1,
      limit: 20,
      products: [
        {
          id: 'prod_dr_01',
          name: 'Satin Bias-Cut Slip Gown',
          category: 'dresses',
          sizes: ['XS', 'S', 'M', 'L'],
          colors: ['Champagne', 'Midnight Navy', 'Emerald', 'Noir'],
          price: 245,
          stock: 14,
          imageUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8',
          rating: 4.9,
          reviewsCount: 38
        }
      ]
    }
  },
  {
    id: 'products_get_one',
    category: 'products',
    method: 'GET',
    path: '/api/products/:id',
    title: 'Get Product Details',
    description: 'Fetches single product specifications including full image gallery, stock counts by variant, and customer reviews.',
    authRequired: false,
    responseStatus: 200,
    responseBodyExample: {
      id: 'prod_dr_01',
      name: 'Satin Bias-Cut Slip Gown',
      description: 'Crafted from heavyweight mulberry silk satin with a fluid, liquid drape...',
      category: 'dresses',
      sizes: ['XS', 'S', 'M', 'L'],
      colors: ['Champagne', 'Midnight Navy', 'Emerald', 'Noir'],
      price: 245,
      stock: 14,
      imageUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8',
      secondaryImages: ['https://images.unsplash.com/photo-1566174053879-31528523f8ae'],
      rating: 4.9,
      reviews: [
        {
          id: 'rev_01',
          userName: 'Claire Sterling',
          rating: 5,
          comment: 'The drape on this silk gown is absolutely immaculate.',
          verifiedPurchase: true
        }
      ]
    }
  },
  {
    id: 'products_post_upload',
    category: 'products',
    method: 'POST',
    path: '/api/products/upload',
    title: 'Product Upload (Metadata & Image URL)',
    description: 'Owner no-code endpoint to publish new garments with metadata, category, size, color, pricing, stock count, and uploaded CDN image URL.',
    authRequired: true,
    roleRequired: ['admin'],
    requestBodyExample: {
      name: 'Casual Blouse',
      description: 'Lightweight cotton blouse for everyday wear',
      category: 'tops',
      size: 'L',
      color: 'Blue',
      price: 75.00,
      stock: 30,
      image_url: 'https://cdn.ohemaaba.com/products/blouse-blue.jpg'
    },
    responseStatus: 201,
    responseBodyExample: {
      message: 'Product uploaded successfully',
      product_id: 502
    }
  },
  {
    id: 'products_restock_admin',
    category: 'products',
    method: 'POST',
    path: '/api/products/restock',
    title: 'Real-Time Product Restocking',
    description: 'Enables store owner to instantly restock inventory counts in real time with audit trail logging.',
    authRequired: true,
    roleRequired: ['admin'],
    requestBodyExample: {
      product_id: 502,
      stock_adjustment: 20,
      reason: 'Restocked from Accra workshop shipment'
    },
    responseStatus: 200,
    responseBodyExample: {
      message: 'Inventory restocked successfully',
      product_id: 502,
      previous_stock: 30,
      current_stock: 50,
      updated_at: '2026-08-21T16:55:00Z'
    }
  },
  {
    id: 'media_upload_dropzone',
    category: 'products',
    method: 'POST',
    path: '/api/media/upload',
    title: 'Drag-and-Drop Image Binary Upload',
    description: 'Multipart/form-data endpoint handling direct drag-and-drop garment photos, automated compression, and CDN URL generation.',
    authRequired: true,
    roleRequired: ['admin'],
    requestBodyExample: {
      file: '[Binary File: blouse-blue.jpg (JPEG/PNG/WebP, max 10MB)]',
      folder: 'products'
    },
    responseStatus: 201,
    responseBodyExample: {
      message: 'Image uploaded successfully',
      image_url: 'https://cdn.ohemaaba.com/products/blouse-blue.jpg',
      file_name: 'blouse-blue.jpg',
      size_bytes: 1420800,
      mime_type: 'image/jpeg'
    }
  },
  {
    id: 'products_put_admin',
    category: 'products',
    method: 'PUT',
    path: '/api/products/:id',
    title: 'Edit Product Details & Specs',
    description: 'Modifies existing product details, descriptions, fabric notes, price adjustments, or inventory stock quantities.',
    authRequired: true,
    roleRequired: ['admin'],
    requestBodyExample: {
      name: 'Casual Blouse (Updated)',
      description: 'Lightweight breathable organic cotton blouse for everyday wear and modest styling',
      price: 80.00,
      stock: 45,
      isFeatured: true
    },
    responseStatus: 200,
    responseBodyExample: {
      message: 'Product 502 updated successfully',
      product_id: 502
    }
  },
  {
    id: 'products_delete_admin',
    category: 'products',
    method: 'DELETE',
    path: '/api/products/:id',
    title: 'Delete Product from Catalog',
    description: 'Removes garment from active catalog and archive listings. Requires Owner/Admin authorization.',
    authRequired: true,
    roleRequired: ['admin'],
    responseStatus: 200,
    responseBodyExample: {
      message: 'Product 502 removed from catalog successfully',
      product_id: 502
    }
  },

  // 3. Cart
  {
    id: 'cart_get',
    category: 'cart',
    method: 'GET',
    path: '/api/cart',
    title: 'View Active Cart',
    description: 'Fetches all items in the user or guest session cart with live inventory verification and price calculations.',
    authRequired: false,
    responseStatus: 200,
    responseBodyExample: {
      items: [
        {
          productId: 'prod_dr_01',
          name: 'Satin Bias-Cut Slip Gown',
          size: 'S',
          color: 'Champagne',
          quantity: 1,
          unitPrice: 245,
          subtotal: 245
        }
      ],
      totalItems: 1,
      estimatedSubtotal: 245
    }
  },
  {
    id: 'cart_add',
    category: 'cart',
    method: 'POST',
    path: '/api/cart/add',
    title: 'Add Item to Cart',
    description: 'Adds item variant (size + color) to cart and validates stock availability.',
    authRequired: false,
    requestBodyExample: {
      productId: 'prod_dr_01',
      size: 'S',
      color: 'Champagne',
      quantity: 1
    },
    responseStatus: 200,
    responseBodyExample: {
      success: true,
      message: 'Item added to cart',
      totalItems: 2
    }
  },
  {
    id: 'cart_remove',
    category: 'cart',
    method: 'POST',
    path: '/api/cart/remove',
    title: 'Remove Item from Cart',
    description: 'Removes or decrements item variant from the shopping cart.',
    authRequired: false,
    requestBodyExample: {
      cartItemId: 'item_101'
    },
    responseStatus: 200,
    responseBodyExample: {
      success: true,
      message: 'Item removed'
    }
  },

  // 4. Orders
  {
    id: 'orders_create',
    category: 'orders',
    method: 'POST',
    path: '/api/orders',
    title: 'Create Order & Initiate Checkout',
    description: 'Creates pending order, validates stock atomically, deducts inventory, and interacts with payment gateway (Stripe / PayPal / Mobile Money).',
    authRequired: true,
    requestBodyExample: {
      items: [
        { productId: 'prod_dr_01', size: 'S', color: 'Champagne', quantity: 1, price: 245 }
      ],
      paymentMethod: 'stripe',
      shippingAddress: {
        fullName: 'Sophia Laurent',
        street: '742 Evergreen Terrace',
        city: 'Seattle',
        state: 'WA',
        zipCode: '98101',
        country: 'United States'
      }
    },
    responseStatus: 201,
    responseBodyExample: {
      success: true,
      orderId: 'ORD-2026-9042',
      total: 264.6,
      status: 'paid',
      paymentTransactionId: 'ch_3N8vK92eZvKYlo2C19mQrPzk',
      estimatedDelivery: '2026-08-25'
    }
  },
  {
    id: 'orders_get_user',
    category: 'orders',
    method: 'GET',
    path: '/api/orders',
    title: 'Get User Orders History',
    description: 'Returns all historical orders for the currently authenticated customer with status timeline.',
    authRequired: true,
    responseStatus: 200,
    responseBodyExample: {
      orders: [
        {
          id: 'ORD-2026-8891',
          total: 466.4,
          status: 'shipped',
          itemsCount: 2,
          createdAt: '2026-08-18T10:14:00Z'
        }
      ]
    }
  },
  {
    id: 'orders_get_details',
    category: 'orders',
    method: 'GET',
    path: '/api/orders/:id',
    title: 'Get Order Details & Invoice',
    description: 'Fetches comprehensive order breakdown, tracking number, itemized receipts, and shipping coordinates.',
    authRequired: true,
    responseStatus: 200,
    responseBodyExample: {
      id: 'ORD-2026-8891',
      status: 'shipped',
      subtotal: 455,
      tax: 36.4,
      shipping: 0,
      total: 466.4,
      paymentMethod: 'stripe',
      items: [
        { productName: 'Satin Bias-Cut Slip Gown', size: 'S', color: 'Champagne', quantity: 1, price: 245 }
      ],
      shippingAddress: {
        fullName: 'Sophia Laurent',
        city: 'Seattle'
      }
    }
  },
  {
    id: 'orders_put_status_admin',
    category: 'orders',
    method: 'PUT',
    path: '/api/orders/:id/status',
    title: 'Update Order Status (Admin Only)',
    description: 'Allows Admin to advance order through fulfillment stages: pending -> paid -> shipped -> delivered -> cancelled.',
    authRequired: true,
    roleRequired: ['admin'],
    requestBodyExample: {
      status: 'shipped',
      trackingNumber: 'TRK-98234-DHL',
      carrier: 'DHL Express'
    },
    responseStatus: 200,
    responseBodyExample: {
      success: true,
      orderId: 'ORD-2026-8891',
      status: 'shipped',
      updatedAt: '2026-08-21T09:15:00Z'
    }
  },

  // 5. AI Stylist & Search Grounding (Gemini 2.5/3.7)
  {
    id: 'ai_chat_completion',
    category: 'ai',
    method: 'POST',
    path: '/api/chat',
    title: 'Gemini Multi-Turn Chat with Google Search Grounding',
    description: 'Processes multi-turn conversations with Ohemaaba AI stylist using @google/genai SDK, maintaining conversation history, persona roles, and dynamic Google Search grounding citations.',
    authRequired: false,
    requestBodyExample: {
      messages: [
        { role: 'user', content: 'Suggest an elegant modest outfit for a Sunday church service in Accra under GH₵ 400.' }
      ],
      model: 'gemini-3.7-flash',
      useSearch: true,
      systemInstruction: 'You are Ohemaaba AI, premier Personal Modest Fashion & Styling Concierge for Modest and Stylish by Ohemaaba.'
    },
    responseStatus: 200,
    responseBodyExample: {
      reply: 'Akwaaba! For a graceful Sunday church service in Accra under GH₵ 400, here is a stunning styling pairing:\n\n1. **Satin Bias-Cut Slip Gown** in Champagne (GH₵ 245.00)\n2. **Lightweight Cotton Blouse Layer** in White (GH₵ 75.00)\n3. **Tonal Silk Headwrap**\n\n**Total Estimated Cost**: GH₵ 320.00 — remaining well within your GH₵ 400 budget while maintaining supreme modest elegance!',
      model: 'gemini-3.7-flash',
      sources: [
        {
          title: 'West African Modest Sunday Styling & Fabric Trends',
          uri: 'https://fashionweek.example.com/modest-accra'
        }
      ],
      searchUsed: true
    }
  },
  {
    id: 'ai_search_grounding_topic',
    category: 'ai',
    method: 'POST',
    path: '/api/search-grounding',
    title: 'Real-Time Google Search Grounding & Fashion Trend Report',
    description: 'Queries live Google Search via Gemini 3.7 Flash for 2026 runway trends, fabric care knowledge, and local Ghanaian fashion events.',
    authRequired: false,
    requestBodyExample: {
      query: 'What are the top 2026 modest fashion trends in West Africa?',
      topic: 'modest fashion trends 2026'
    },
    responseStatus: 200,
    responseBodyExample: {
      result: 'The 2026 West African modest fashion movement centers on breathable luxury, earth tones, and architectural drape:\n\n- **Voluminous Sleeves & Kimono Robes**: Flowing duster layers in lightweight batiks and organic silks.\n- **Jewel Tone Accents**: Pairing neutrals with Emerald and Terracotta accents.\n- **Structured Headwraps**: Geometric Gele and modern turbans.',
      sources: [
        {
          title: 'Vogue Global Modest Fashion Trends 2026',
          uri: 'https://vogue.example.com/2026-modest-trends'
        }
      ]
    }
  }
];

export const DATABASE_TABLES_INFO: DatabaseTable[] = [
  {
    name: 'users',
    description: 'Core customer & administrator identity table with POE authentication metadata, 2FA secret, and role credentials.',
    fields: [
      { name: 'id', type: 'UUID', constraints: ['PRIMARY KEY', 'NOT NULL'], description: 'Unique user identifier', isPrimaryKey: true },
      { name: 'name', type: 'VARCHAR(120)', constraints: ['NOT NULL'], description: 'Customer or administrator full name' },
      { name: 'email', type: 'VARCHAR(255)', constraints: ['UNIQUE', 'NOT NULL'], description: 'User login email address' },
      { name: 'password_hash', type: 'VARCHAR(255)', constraints: ['NOT NULL'], description: 'Bcrypt hashed password (cost factor 12)' },
      { name: 'role', type: 'ENUM(\'admin\', \'customer\')', constraints: ['DEFAULT \'customer\''], description: 'Role-Based Access Control identifier' },
      { name: 'two_factor_enabled', type: 'BOOLEAN', constraints: ['DEFAULT FALSE'], description: 'TOTP 2-Factor Authentication state' },
      { name: 'two_factor_secret', type: 'VARCHAR(64)', constraints: ['NULLABLE'], description: 'Encrypted Base32 TOTP secret key' },
      { name: 'oauth_provider', type: 'VARCHAR(50)', constraints: ['NULLABLE'], description: 'e.g. google, facebook, local' },
      { name: 'created_at', type: 'TIMESTAMP', constraints: ['DEFAULT NOW()'], description: 'Account registration timestamp' }
    ]
  },
  {
    name: 'products',
    description: 'Garment catalog storing categories, size matrices, palette options, pricing, and stock levels.',
    fields: [
      { name: 'id', type: 'UUID', constraints: ['PRIMARY KEY', 'NOT NULL'], description: 'Unique product identifier', isPrimaryKey: true },
      { name: 'name', type: 'VARCHAR(200)', constraints: ['NOT NULL'], description: 'Garment display title' },
      { name: 'description', type: 'TEXT', constraints: ['NOT NULL'], description: 'Detailed fabric, cut, and craftsmanship description' },
      { name: 'category', type: 'ENUM(\'dresses\', \'tops\', \'bottoms\', \'outerwear\', \'accessories\')', constraints: ['NOT NULL'], description: 'Garment category taxonomy' },
      { name: 'sizes', type: 'VARCHAR[]', constraints: ['NOT NULL'], description: 'Available sizing array (XS, S, M, L, XL)' },
      { name: 'colors', type: 'VARCHAR[]', constraints: ['NOT NULL'], description: 'Available color palette array' },
      { name: 'price', type: 'NUMERIC(10,2)', constraints: ['CHECK (price >= 0)'], description: 'Current selling price in GH₵ (Ghana Cedis)' },
      { name: 'stock', type: 'INTEGER', constraints: ['CHECK (stock >= 0)'], description: 'Real-time inventory stock count' },
      { name: 'image_url', type: 'VARCHAR(500)', constraints: ['NOT NULL'], description: 'Primary high-res product visual' },
      { name: 'rating', type: 'NUMERIC(3,2)', constraints: ['DEFAULT 0.0'], description: 'Aggregated review rating score' },
      { name: 'created_at', type: 'TIMESTAMP', constraints: ['DEFAULT NOW()'], description: 'Product creation timestamp' }
    ]
  },
  {
    name: 'orders',
    description: 'Customer purchase orders with financial totals, shipping destinations, payment gateway logs, and lifecycle status.',
    fields: [
      { name: 'id', type: 'VARCHAR(36)', constraints: ['PRIMARY KEY', 'NOT NULL'], description: 'Human-readable Order ID (e.g. ORD-2026-8891)', isPrimaryKey: true },
      { name: 'user_id', type: 'UUID', constraints: ['FOREIGN KEY -> users.id'], description: 'Customer identifier', isForeignKey: true, references: 'users.id' },
      { name: 'subtotal', type: 'NUMERIC(10,2)', constraints: ['NOT NULL'], description: 'Total item cost before taxes and shipping' },
      { name: 'total', type: 'NUMERIC(10,2)', constraints: ['NOT NULL'], description: 'Final charged amount' },
      { name: 'status', type: 'ENUM(\'pending\', \'paid\', \'shipped\', \'delivered\', \'cancelled\')', constraints: ['DEFAULT \'pending\''], description: 'Order lifecycle state' },
      { name: 'payment_method', type: 'ENUM(\'stripe\', \'paypal\', \'mobile_money\')', constraints: ['NOT NULL'], description: 'Processed payment gateway' },
      { name: 'payment_transaction_id', type: 'VARCHAR(120)', constraints: ['NOT NULL'], description: 'External gateway transaction identifier' },
      { name: 'shipping_full_name', type: 'VARCHAR(150)', constraints: ['NOT NULL'], description: 'Recipient name' },
      { name: 'created_at', type: 'TIMESTAMP', constraints: ['DEFAULT NOW()'], description: 'Order placement timestamp' }
    ]
  },
  {
    name: 'order_items',
    description: 'Line item records detailing individual garments, selected sizes, colors, and snapshot unit prices.',
    fields: [
      { name: 'id', type: 'UUID', constraints: ['PRIMARY KEY', 'NOT NULL'], description: 'Line item identifier', isPrimaryKey: true },
      { name: 'order_id', type: 'VARCHAR(36)', constraints: ['FOREIGN KEY -> orders.id ON DELETE CASCADE'], description: 'Parent order reference', isForeignKey: true, references: 'orders.id' },
      { name: 'product_id', type: 'UUID', constraints: ['FOREIGN KEY -> products.id'], description: 'Purchased garment reference', isForeignKey: true, references: 'products.id' },
      { name: 'quantity', type: 'INTEGER', constraints: ['CHECK (quantity > 0)'], description: 'Purchased quantity' },
      { name: 'price', type: 'NUMERIC(10,2)', constraints: ['NOT NULL'], description: 'Snapshot price at time of checkout' },
      { name: 'selected_size', type: 'VARCHAR(10)', constraints: ['NOT NULL'], description: 'Selected size variant (e.g. S)' },
      { name: 'selected_color', type: 'VARCHAR(50)', constraints: ['NOT NULL'], description: 'Selected color variant (e.g. Champagne)' }
    ]
  },
  {
    name: 'inventory_stock_logs',
    description: 'Real-time audit log tracking stock adjustments, restock quantities, notes, and authorized owner timestamps.',
    fields: [
      { name: 'id', type: 'UUID', constraints: ['PRIMARY KEY', 'NOT NULL'], description: 'Stock event log identifier', isPrimaryKey: true },
      { name: 'product_id', type: 'INTEGER', constraints: ['FOREIGN KEY -> products.id ON DELETE CASCADE'], description: 'Restocked product reference', isForeignKey: true, references: 'products.id' },
      { name: 'previous_stock', type: 'INTEGER', constraints: ['NOT NULL'], description: 'Stock quantity prior to update' },
      { name: 'stock_adjustment', type: 'INTEGER', constraints: ['NOT NULL'], description: 'Delta units (+/- restock amount)' },
      { name: 'current_stock', type: 'INTEGER', constraints: ['NOT NULL'], description: 'Resulting stock in inventory' },
      { name: 'reason', type: 'VARCHAR(255)', constraints: ['NOT NULL'], description: 'Restocking reason or batch note' },
      { name: 'created_at', type: 'TIMESTAMP', constraints: ['DEFAULT NOW()'], description: 'Timestamp of restock event' }
    ]
  },
  {
    name: 'media_assets',
    description: 'Metadata records for owner drag-and-drop uploaded product photography and CDN assets.',
    fields: [
      { name: 'id', type: 'UUID', constraints: ['PRIMARY KEY', 'NOT NULL'], description: 'Media asset identifier', isPrimaryKey: true },
      { name: 'file_name', type: 'VARCHAR(255)', constraints: ['NOT NULL'], description: 'Original image filename' },
      { name: 'cdn_url', type: 'VARCHAR(500)', constraints: ['NOT NULL'], description: 'Hosted CDN public URL' },
      { name: 'mime_type', type: 'VARCHAR(100)', constraints: ['NOT NULL'], description: 'e.g. image/jpeg, image/png, image/webp' },
      { name: 'size_bytes', type: 'INTEGER', constraints: ['NOT NULL'], description: 'File size in bytes' },
      { name: 'created_at', type: 'TIMESTAMP', constraints: ['DEFAULT NOW()'], description: 'Upload timestamp' }
    ]
  }
];

export const FOLDER_STRUCTURE_CODE = `aura-womens-apparel/
├── .env.example
├── README.md
│
├── client/                          # Next.js / React Frontend
│   ├── public/                      # Static assets & brand media
│   ├── src/
│   │   ├── app/ (or pages/)         # Next.js App Router
│   │   │   ├── layout.tsx           # Global Root Layout & Font Definitions
│   │   │   ├── page.tsx             # Homepage with Hero & Featured Collections
│   │   │   ├── catalog/             # Product catalog with Size/Color/Category Filters
│   │   │   ├── product/[id]/        # Product Detail view (Images, Reviews, Stock)
│   │   │   ├── cart/                # Slide-over & Cart Page
│   │   │   ├── checkout/            # Multi-Gateway Checkout (Stripe, PayPal, Mobile Money)
│   │   │   ├── profile/             # Order Tracking, Wishlist & 2FA Security
│   │   │   ├── poe/                 # Point of Entry (Login, Register, OAuth, 2FA)
│   │   │   └── admin/               # Protected Admin Dashboard
│   │   │       ├── inventory/       # Stock & Garment CRUD
│   │   │       ├── orders/          # Fulfillment Pipeline
│   │   │       └── analytics/       # Revenue & Conversion Dashboards
│   │   ├── components/
│   │   │   ├── common/              # Buttons, Modals, Badges, Loaders
│   │   │   ├── auth/                # POE Modal, Social Login, 2FA Keypad
│   │   │   ├── catalog/             # Filter Sidebar, Product Card, Quick View
│   │   │   ├── checkout/            # Stripe Element, PayPal Button, M-Pesa Prompt
│   │   │   └── admin/               # Metric Cards, Recharts, Product Modal
│   │   ├── hooks/                   # useAuth, useCart, useWishlist, use2FA
│   │   ├── services/                # Axios/Fetch API client modules
│   │   └── types/                   # Shared TypeScript Interfaces
│
└── server/                          # Node.js + Express Backend
    ├── src/
    │   ├── config/                  # Supabase Postgres and JWT configuration
    │   │   ├── database.ts
    │   │   ├── jwt.ts
    │   │   └── paymentGateways.ts   # Stripe, PayPal, M-Pesa / MTN SDK initializers
    │   ├── controllers/
    │   │   ├── authController.ts    # Login, Register, OAuth callbacks, 2FA verify
    │   │   ├── productController.ts # Catalog CRUD, filter queries, inventory check
    │   │   ├── orderController.ts   # Atomic order placement, status updates
    │   │   ├── cartController.ts    # Server-side cart sync
    │   │   └── adminController.ts   # Sales aggregations & audit logs
    │   ├── middlewares/
    │   │   ├── authenticateJWT.ts   # Bearer token validation & decode
    │   │   ├── requireRole.ts       # RBAC ('admin' | 'customer') guard
    │   │   ├── rateLimiter.ts       # POE brute-force defense (express-rate-limit)
    │   │   ├── validateSchema.ts    # Zod / Joi payload validation
    │   │   └── errorHandler.ts      # Global centralized error handler
    │   ├── models/                  # Supabase Postgres row types and data access
    │   │   ├── User.ts
    │   │   ├── Product.ts
    │   │   ├── Order.ts
    │   │   └── OrderItem.ts
    │   ├── routes/
    │   │   ├── authRoutes.ts        # /api/auth/*
    │   │   ├── productRoutes.ts     # /api/products/*
    │   │   ├── orderRoutes.ts       # /api/orders/*
    │   │   ├── cartRoutes.ts        # /api/cart/*
    │   │   └── webhookRoutes.ts     # /api/webhooks/stripe, /api/webhooks/paypal
    │   ├── services/                # Business logic (TokenService, MailerService, TOTPService)
    │   └── server.ts                # Express server entry point & middleware mounting`;
