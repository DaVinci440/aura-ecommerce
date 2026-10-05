import dotenv from 'dotenv';
import { INITIAL_PRODUCTS } from '../../src/data/mockData';
import { getSupabaseClient } from '../supabase';

dotenv.config();

const supabase = getSupabaseClient();

const rows = INITIAL_PRODUCTS.map((p) => ({
  id: p.id,
  name: p.name,
  description: p.description,
  category: p.category,
  sizes: p.sizes,
  colors: p.colors,
  price: p.price,
  original_price: p.originalPrice ?? null,
  stock: p.stock,
  image_url: p.imageUrl,
  secondary_images: p.secondaryImages || [],
  rating: p.rating,
  reviews_count: p.reviewsCount,
  is_featured: Boolean(p.isFeatured),
  is_new_arrival: Boolean(p.isNewArrival),
  tags: p.tags || [],
  created_at: p.createdAt,
}));

const { error } = await supabase.from('products').upsert(rows, { onConflict: 'id' });
if (error) {
  console.error('Store seed failed:', error);
  process.exit(1);
}
console.log(`Seeded ${rows.length} Aura products into Supabase.`);
