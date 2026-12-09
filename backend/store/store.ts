import express, { type RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import { getSupabaseClient } from '../supabase';
import { AuthenticatedRequest, requireAuth, requireAnyRole } from '../auth/auth';
import { imageUploadRateLimit, orderRateLimit, orderTrackRateLimit } from '../security';
import { priceToCents, signOfflinePrice, verifyOfflinePrice } from './price-snapshot';
import { calculateShipping, isDeliveryMethod } from './checkout-shipping';

export const storeRouter = express.Router();
const paystackSecret = () => { const key = process.env.PAYSTACK_SECRET_KEY; return key && /^sk_(test|live)_[A-Za-z0-9]+$/.test(key) ? key : undefined; };
const offlinePriceSigningKey = () => process.env.POS_OFFLINE_PRICE_SIGNING_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const paystackRequest = async (path: string, init?: RequestInit) => {
  const secret = paystackSecret();
  if (!secret) throw new Error('Card and Mobile Money payments are not configured. Contact the store.');
  const response = await fetch(`https://api.paystack.co${path}`, { ...init, headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json', ...init?.headers } });
  const result = await response.json() as any;
  if (!response.ok || !result.status) throw new Error(result.message || 'Payment gateway request failed');
  return result.data;
};
const staffRoles = requireAnyRole('admin', 'owner', 'sales');
const requirePOSAccess: RequestHandler = (req, res, next) => {
  if (req.body?.channel !== 'pos') return next();
  return requireAuth(req, res, () => staffRoles(req, res, next));
};
const categorySlug = (name: string) => name.trim().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const categoryName = (name: string) => name.trim().replace(/\s+/g, ' ');
async function categoryExists(slug: unknown) {
  if (typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 60) return false;
  const { data, error } = await getSupabaseClient().from('store_categories').select('slug').eq('slug', slug).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}
const safeImageUrl = (value: unknown): value is string => {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
};
const safeStringArray = (value: unknown, maxCount = 20) => Array.isArray(value) && value.length <= maxCount
  && value.every(item => typeof item === 'string' && item.trim().length <= 80);
const safeUrlArray = (value: unknown) => Array.isArray(value) && value.length <= 10 && value.every(safeImageUrl);
const validEmail = (value: unknown): value is string => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
const validId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(value);

const productFromRow = (r: any) => ({
  id:r.id,name:r.name,description:r.description,category:r.category,barcode:r.barcode||undefined,sizes:r.sizes||[],colors:r.colors||[],price:Number(r.price),
  originalPrice:r.original_price==null?undefined:Number(r.original_price),stock:Number(r.stock),imageUrl:r.image_url,secondaryImages:r.secondary_images||[],
  rating:Number(r.rating||0),reviewsCount:Number(r.reviews_count||0),isFeatured:Boolean(r.is_featured),isNewArrival:Boolean(r.is_new_arrival),tags:r.tags||[],createdAt:r.created_at
});
type PosFeatureSettings = { barcodeEnabled: boolean; cashRegisterEnabled: boolean };
const defaultPosFeatureSettings: PosFeatureSettings = { barcodeEnabled: false, cashRegisterEnabled: true };
async function getPosFeatureSettings(): Promise<PosFeatureSettings> {
  const { data, error } = await getSupabaseClient().from('store_pos_settings').select('barcode_enabled,cash_register_enabled').eq('id','store').maybeSingle();
  if (error) throw error;
  return data ? { barcodeEnabled: Boolean(data.barcode_enabled), cashRegisterEnabled: Boolean(data.cash_register_enabled) } : defaultPosFeatureSettings;
}
const validBarcode = (value: unknown) => value === undefined || value === null || value === '' || (typeof value === 'string' && value.trim().length <= 80 && !/[\r\n]/.test(value));
const normalizedBarcode = (value: unknown) => typeof value === 'string' && value.trim() ? value.trim().toUpperCase() : null;
const orderFromRows = (o:any, items:any[]) => ({
  id:o.id,userId:o.user_id||'guest',customerName:o.customer_name,customerEmail:o.customer_email,channel:o.channel||'online',
  items:items.map((i:any)=>({id:i.id,orderId:o.id,productId:i.product_id,productName:i.product_name,productImage:i.product_image,size:i.size,color:i.color,quantity:Number(i.quantity),price:Number(i.price)})),
  subtotal:Number(o.subtotal),shipping:Number(o.shipping),tax:Number(o.tax),discount:Number(o.discount),total:Number(o.total),status:o.status,paymentMethod:o.payment_method,paymentDetails:o.payment_details||undefined,
  shippingAddress:o.shipping_address,createdAt:o.created_at,updatedAt:o.updated_at
});

storeRouter.get('/products', async (_req,res)=>{
  try { const {data,error}=await getSupabaseClient().from('products').select('*').order('created_at',{ascending:false}); if(error) throw error; const secret=offlinePriceSigningKey(); res.json({products:(data||[]).map(row=>{const {barcode:_barcode,...product}=productFromRow(row);return {...product,offlinePriceProof:signOfflinePrice(secret,row.id,row.price)};})}); }
  catch(e){ console.error(e); res.status(503).json({error:'Product service is unavailable'}); }
});

storeRouter.get('/pos-products', requireAuth, staffRoles, async (_req,res)=>{
  try { const {data,error}=await getSupabaseClient().from('products').select('*').order('created_at',{ascending:false}); if(error) throw error; const secret=offlinePriceSigningKey(); res.json({products:(data||[]).map(row=>({...productFromRow(row),offlinePriceProof:signOfflinePrice(secret,row.id,row.price)}))}); }
  catch(e){ console.error(e); res.status(503).json({error:'POS product catalog is unavailable'}); }
});

storeRouter.get('/pos-settings', requireAuth, staffRoles, async (_req,res)=>{
  try { return res.json({settings:await getPosFeatureSettings()}); }
  catch(error) { console.error('POS settings read failed:',error); return res.status(503).json({error:'POS settings are unavailable'}); }
});

storeRouter.put('/pos-settings', requireAuth, requireAnyRole('admin','owner'), async (req,res)=>{
  const body=req.body||{};
  if(Object.keys(body).some(key=>!['barcodeEnabled','cashRegisterEnabled'].includes(key))||Object.entries(body).some(([key,value])=>!['barcodeEnabled','cashRegisterEnabled'].includes(key)||typeof value!=='boolean')) return res.status(400).json({error:'POS feature settings must be boolean values'});
  try {
    const current=await getPosFeatureSettings();
    const settings={...current,...body} as PosFeatureSettings;
    if(current.cashRegisterEnabled&&!settings.cashRegisterEnabled){
      const {data,error}=await getSupabaseClient().from('register_sessions').select('id').eq('register_name','Main register').is('closed_at',null).maybeSingle();
      if(error) throw error;
      if(data) return res.status(409).json({error:'Close the main register before turning off cash register tracking.'});
    }
    const {data,error}=await getSupabaseClient().from('store_pos_settings').upsert({id:'store',barcode_enabled:settings.barcodeEnabled,cash_register_enabled:settings.cashRegisterEnabled,updated_at:new Date().toISOString()},{onConflict:'id'}).select('barcode_enabled,cash_register_enabled').single();
    if(error) throw error;
    return res.json({settings:{barcodeEnabled:Boolean(data.barcode_enabled),cashRegisterEnabled:Boolean(data.cash_register_enabled)}});
  } catch(error) { console.error('POS settings update failed:',error); return res.status(503).json({error:'POS settings could not be saved'}); }
});

const imageTypes = new Map([
  ['image/jpeg', { ext: 'jpg', signature: (b: Buffer) => b.length >= 3 && b[0]===0xff && b[1]===0xd8 && b[2]===0xff }],
  ['image/png', { ext: 'png', signature: (b: Buffer) => b.length >= 8 && b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) }],
  ['image/webp', { ext: 'webp', signature: (b: Buffer) => b.length >= 12 && b.toString('ascii',0,4)==='RIFF' && b.toString('ascii',8,12)==='WEBP' }],
]);
const imageBucket = 'product-images';
const maxProductImageBytes = 2 * 1024 * 1024;

storeRouter.get('/categories', async (_req,res)=>{
  try {
    const {data,error}=await getSupabaseClient().from('store_categories').select('slug,name').order('name');
    if(error) throw error;
    return res.json({categories:data||[]});
  } catch(error) {
    console.error('Category list failed:',error);
    return res.status(503).json({error:'Categories are unavailable'});
  }
});

storeRouter.post('/categories', requireAuth, requireAnyRole('admin','owner'), async(req,res)=>{
  const rawName=req.body?.name;
  if(typeof rawName!=='string') return res.status(400).json({error:'A category name is required'});
  const name=categoryName(rawName);
  const slug=categorySlug(name);
  if(!name||name.length>80||!slug||slug.length>60) return res.status(400).json({error:'Category names must be 1–80 characters and include letters or numbers'});
  try {
    const {data,error}=await getSupabaseClient().from('store_categories').insert({slug,name}).select('slug,name').single();
    if(error) {
      if(error.code==='23505') return res.status(409).json({error:'That category already exists'});
      throw error;
    }
    return res.status(201).json({category:data});
  } catch(error) {
    console.error('Category creation failed:',error);
    return res.status(503).json({error:'Could not create category'});
  }
});

storeRouter.delete('/categories/:slug', requireAuth, requireAnyRole('admin','owner'), async(req,res)=>{
  const slug=String(req.params.slug);
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>60) return res.status(400).json({error:'Invalid category'});
  try {
    const sb=getSupabaseClient();
    const [{data:category,error:categoryError},{count,error:productsError}]=await Promise.all([
      sb.from('store_categories').select('slug').eq('slug',slug).maybeSingle(),
      sb.from('products').select('id',{count:'exact',head:true}).eq('category',slug),
    ]);
    if(categoryError) throw categoryError;
    if(productsError) throw productsError;
    if(!category) return res.status(404).json({error:'Category not found'});
    if((count||0)>0) return res.status(409).json({error:`Move the ${(count||0)} product(s) in this category before deleting it`});
    const {error}=await sb.from('store_categories').delete().eq('slug',slug);
    if(error) throw error;
    return res.status(204).send();
  } catch(error) {
    console.error('Category deletion failed:',error);
    return res.status(503).json({error:'Could not delete category'});
  }
});

async function registerExpectedCash(session: { id: string; opening_cash: number | string }) {
  const {data,error}=await getSupabaseClient().from('orders').select('total')
    .eq('channel','pos').eq('payment_method','cash')
    .contains('payment_details',{register_session_id:session.id});
  if(error) throw error;
  return Number(session.opening_cash)+(data||[]).reduce((sum:any,order:any)=>sum+Number(order.total),0);
}

storeRouter.get('/register-session',requireAuth,staffRoles,async(_req,res)=>{
  try {
    if(!(await getPosFeatureSettings()).cashRegisterEnabled) return res.json({session:null});
    const {data,error}=await getSupabaseClient().from('register_sessions')
      .select('id,register_name,opened_by,opened_at,opening_cash,client_session_id')
      .eq('register_name','Main register').is('closed_at',null).maybeSingle();
    if(error) throw error;
    if(!data) return res.json({session:null});
    return res.json({session:{id:data.id,registerName:data.register_name,openedBy:data.opened_by,openedAt:data.opened_at,openingCash:Number(data.opening_cash),expectedCash:await registerExpectedCash(data),clientSessionId:data.client_session_id||undefined}});
  } catch(error) {
    console.error('Register status failed:',error);
    return res.status(503).json({error:'Register status is unavailable'});
  }
});

storeRouter.post('/register-session/open',requireAuth,staffRoles,async(req,res)=>{
  try { if(!(await getPosFeatureSettings()).cashRegisterEnabled) return res.status(409).json({error:'Cash register tracking is turned off for this store'}); }
  catch(error) { console.error('Register settings read failed:',error); return res.status(503).json({error:'Could not check cash register settings'}); }
  const openingCash=Number(req.body?.openingCash);
  if(!Number.isFinite(openingCash)||openingCash<0||openingCash>9999999999.99) return res.status(400).json({error:'Enter a valid opening cash amount'});
  const clientSessionId=req.body?.clientSessionId;
  if(clientSessionId!==undefined&&(typeof clientSessionId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clientSessionId))) return res.status(400).json({error:'Invalid register session key'});
  try {
    const actor=(req as AuthenticatedRequest).user!;
    const sb=getSupabaseClient();
    if(clientSessionId){
      const prior=await sb.from('register_sessions').select('id,register_name,opened_by,opened_at,opening_cash,client_session_id').eq('client_session_id',clientSessionId).maybeSingle();
      if(prior.error)throw prior.error;
      if(prior.data){if(prior.data.opened_by!==actor.id)return res.status(403).json({error:'This offline register session belongs to another staff member'});return res.json({session:{id:prior.data.id,registerName:prior.data.register_name,openedBy:prior.data.opened_by,openedAt:prior.data.opened_at,openingCash:Number(prior.data.opening_cash),expectedCash:await registerExpectedCash(prior.data),clientSessionId:prior.data.client_session_id}});}
    }
    const {data,error}=await sb.from('register_sessions')
      .insert({register_name:'Main register',opened_by:actor.id,opening_cash:openingCash,client_session_id:clientSessionId||null})
      .select('id,register_name,opened_by,opened_at,opening_cash,client_session_id').single();
    if(error) {
      if(error.code==='23505'){
        if(clientSessionId){const prior=await sb.from('register_sessions').select('id,register_name,opened_by,opened_at,opening_cash,client_session_id').eq('client_session_id',clientSessionId).maybeSingle();if(prior.data&&prior.data.opened_by===actor.id)return res.json({session:{id:prior.data.id,registerName:prior.data.register_name,openedBy:prior.data.opened_by,openedAt:prior.data.opened_at,openingCash:Number(prior.data.opening_cash),expectedCash:await registerExpectedCash(prior.data),clientSessionId:prior.data.client_session_id}});}
        return res.status(409).json({error:'The main register is already open. Sync the current offline register after it becomes available.'});
      }
      throw error;
    }
    return res.status(201).json({session:{id:data.id,registerName:data.register_name,openedBy:data.opened_by,openedAt:data.opened_at,openingCash:Number(data.opening_cash),expectedCash:Number(data.opening_cash),clientSessionId:data.client_session_id||undefined}});
  } catch(error) {
    console.error('Register open failed:',error);
    return res.status(503).json({error:'Could not open the register'});
  }
});

storeRouter.post('/register-session/:id/close',requireAuth,staffRoles,async(req,res)=>{
  const closingCash=Number(req.body?.closingCash);
  if(!Number.isFinite(closingCash)||closingCash<0||closingCash>9999999999.99) return res.status(400).json({error:'Enter a valid closing cash amount'});
  try {
    const sb=getSupabaseClient();
    const actor=(req as AuthenticatedRequest).user!;
    const {data:session,error:sessionError}=await sb.from('register_sessions')
      .select('id,register_name,opened_by,opened_at,opening_cash')
      .eq('id',req.params.id).is('closed_at',null).maybeSingle();
    if(sessionError) throw sessionError;
    if(!session) return res.status(404).json({error:'This register session is already closed'});
    if(!['owner','admin'].includes(actor.role)&&session.opened_by!==actor.id) return res.status(403).json({error:'Only the staff member who opened this register or a manager can close it'});
    const expectedCash=await registerExpectedCash(session);
    const {data,error}=await sb.from('register_sessions').update({closed_by:actor.id,closed_at:new Date().toISOString(),closing_cash:closingCash,expected_cash:expectedCash,cash_variance:Number((closingCash-expectedCash).toFixed(2))})
      .eq('id',session.id).is('closed_at',null).select('id,register_name,opened_at,opening_cash,closed_at,closing_cash,expected_cash,cash_variance').maybeSingle();
    if(error) throw error;
    if(!data) return res.status(409).json({error:'This register was closed by another staff member'});
    return res.json({session:{id:data.id,registerName:data.register_name,openedAt:data.opened_at,openingCash:Number(data.opening_cash),closedAt:data.closed_at,closingCash:Number(data.closing_cash),expectedCash:Number(data.expected_cash),cashVariance:Number(data.cash_variance)}});
  } catch(error) {
    console.error('Register close failed:',error);
    return res.status(503).json({error:'Could not close the register'});
  }
});

storeRouter.post('/uploads/product-image',imageUploadRateLimit,requireAuth,requireAnyRole('admin','owner'),async(req,res)=>{
  try {
    const contentType=req.body?.contentType;
    const encoded=req.body?.base64;
    const type=imageTypes.get(contentType);
    if(!type||typeof encoded!=='string'||encoded.length<1||encoded.length>Math.ceil(maxProductImageBytes*4/3)+8||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) return res.status(400).json({error:'Upload must be a PNG, JPEG, or WebP image up to 2 MB'});
    const bytes=Buffer.from(encoded,'base64');
    if(bytes.length<1||bytes.length>maxProductImageBytes||bytes.toString('base64')!==encoded||!type.signature(bytes)) return res.status(400).json({error:'The file contents do not match a supported image'});
    const storage=getSupabaseClient().storage;
    const {data:existing,error:bucketError}=await storage.getBucket(imageBucket);
    if(bucketError&&String(bucketError.statusCode)!=='404') throw bucketError;
    const bucketOptions={public:true,fileSizeLimit:maxProductImageBytes,allowedMimeTypes:[...imageTypes.keys()]};
    if(bucketError) {
      const {error}=await storage.createBucket(imageBucket,bucketOptions);
      if(error&&!String(error.message).toLowerCase().includes('already exists')) throw error;
    } else if(!existing?.public||existing.file_size_limit==null||Number(existing.file_size_limit)>maxProductImageBytes||!existing.allowed_mime_types||[...imageTypes.keys()].some(type=>!existing.allowed_mime_types?.includes(type))) {
      const {error}=await storage.updateBucket(imageBucket,bucketOptions);
      if(error) throw error;
    }
    const objectPath=`${crypto.randomUUID()}.${type.ext}`;
    const {error:uploadError}=await storage.from(imageBucket).upload(objectPath,bytes,{contentType,cacheControl:'31536000',upsert:false});
    if(uploadError) throw uploadError;
    return res.status(201).json({url:storage.from(imageBucket).getPublicUrl(objectPath).data.publicUrl});
  } catch(error) {
    console.error('Product image upload failed:',error);
    return res.status(503).json({error:'Image upload is unavailable'});
  }
});

storeRouter.post('/products', requireAuth, requireAnyRole('admin','owner'), async (req,res)=>{
  try { const p=req.body||{}; if(typeof p.name!=='string'||!p.name.trim()||p.name.trim().length>160||typeof p.description!=='string'||p.description.length>4000||!validBarcode(p.barcode)||!Number.isFinite(Number(p.price))||Number(p.price)<0||!Number.isInteger(Number(p.stock))||Number(p.stock)<0||!safeImageUrl(p.imageUrl)||!safeStringArray(p.sizes??[])||!safeStringArray(p.colors??[])||!safeStringArray(p.tags??[])||!safeUrlArray(p.secondaryImages??[])||(p.id!==undefined&&!validId(p.id))||(p.originalPrice!=null&&(!Number.isFinite(Number(p.originalPrice))||Number(p.originalPrice)<0))||(p.rating!==undefined&&(!Number.isFinite(Number(p.rating))||Number(p.rating)<0||Number(p.rating)>5))||(p.reviewsCount!==undefined&&(!Number.isInteger(Number(p.reviewsCount))||Number(p.reviewsCount)<0))||(p.isFeatured!==undefined&&typeof p.isFeatured!=='boolean')||(p.isNewArrival!==undefined&&typeof p.isNewArrival!=='boolean')) return res.status(400).json({error:'Valid product details, image, price, stock, sizes, colors and tags are required'});
    if(!await categoryExists(p.category)) return res.status(400).json({error:'Choose an available category'});
    const {data,error}=await getSupabaseClient().from('products').insert({id:p.id||`prod_${Date.now()}_${Math.random().toString(36).slice(2,7)}`,name:p.name.trim(),description:p.description||'',category:p.category,barcode:normalizedBarcode(p.barcode),sizes:p.sizes||[],colors:p.colors||[],price:Number(p.price),original_price:p.originalPrice??null,stock:Number(p.stock),image_url:p.imageUrl||'',secondary_images:p.secondaryImages||[],rating:Number(p.rating||0),reviews_count:Number(p.reviewsCount||0),is_featured:Boolean(p.isFeatured),is_new_arrival:Boolean(p.isNewArrival),tags:p.tags||[]}).select('*').single();
    if(error?.code==='23505') return res.status(409).json({error:'That barcode is already assigned to another product'});
    if(error) throw error; res.status(201).json({product:productFromRow(data)});
  } catch(e:any){ console.error('Product creation failed:',e); res.status(503).json({error:'Could not create product'}); }
});

storeRouter.put('/products/:id', requireAuth, requireAnyRole('admin','owner'), async(req,res)=>{
  try { const p=req.body||{}, updates:any={}; if(!validId(req.params.id)) return res.status(400).json({error:'Invalid product ID'});
    const allowed = new Set(['name','description','category','barcode','sizes','colors','price','originalPrice','stock','imageUrl','secondaryImages','rating','reviewsCount','isFeatured','isNewArrival','tags']);
    if(Object.keys(p).some(key=>!allowed.has(key))) return res.status(400).json({error:'Unsupported product field'});
    if(p.name!==undefined&&(typeof p.name!=='string'||!p.name.trim()||p.name.trim().length>160)) return res.status(400).json({error:'Invalid product name'});
    if(p.description!==undefined&&(typeof p.description!=='string'||p.description.length>4000)) return res.status(400).json({error:'Invalid product description'});
    if(p.category!==undefined&&!await categoryExists(p.category)) return res.status(400).json({error:'Invalid product category'});
    if(p.imageUrl!==undefined&&!safeImageUrl(p.imageUrl)) return res.status(400).json({error:'Image URL must use HTTPS'});
    if(p.barcode!==undefined&&!validBarcode(p.barcode)) return res.status(400).json({error:'Barcode must be at most 80 characters'});
    for(const key of ['sizes','colors','tags']) if(p[key]!==undefined&&!safeStringArray(p[key])) return res.status(400).json({error:`Invalid ${key}`});
    if(p.secondaryImages!==undefined&&!safeUrlArray(p.secondaryImages)) return res.status(400).json({error:'Invalid secondary image URLs'});
    for(const key of ['price','stock','rating','reviewsCount']) if(p[key]!==undefined&&(!Number.isFinite(Number(p[key]))||Number(p[key])<0||(key==='stock'&&!Number.isInteger(Number(p[key]))))) return res.status(400).json({error:`Invalid ${key}`});
    if(p.rating!==undefined&&Number(p.rating)>5) return res.status(400).json({error:'Invalid rating'});
    for(const key of ['isFeatured','isNewArrival']) if(p[key]!==undefined&&typeof p[key]!=='boolean') return res.status(400).json({error:`Invalid ${key}`});
    const map:any={originalPrice:'original_price',imageUrl:'image_url',secondaryImages:'secondary_images',reviewsCount:'reviews_count',isFeatured:'is_featured',isNewArrival:'is_new_arrival'};
    for(const [k,v] of Object.entries(p)) updates[map[k]||k]=k==='barcode'?normalizedBarcode(v):['price','stock','rating','reviewsCount','originalPrice'].includes(k)?Number(v):v;
    const {data,error}=await getSupabaseClient().from('products').update(updates).eq('id',req.params.id).select('*').single(); if(error?.code==='23505') return res.status(409).json({error:'That barcode is already assigned to another product'}); if(error) throw error; res.json({product:productFromRow(data)});
  }catch(e:any){console.error('Product update failed:',e);res.status(503).json({error:'Could not update product'});}
});
storeRouter.delete('/products/:id',requireAuth,requireAnyRole('admin','owner'),async(req,res)=>{if(!validId(req.params.id))return res.status(400).json({error:'Invalid product ID'});const {error}=await getSupabaseClient().from('products').delete().eq('id',req.params.id);if(error){console.error('Product deletion failed:',error);return res.status(503).json({error:'Could not delete product'});}res.status(204).send();});

storeRouter.post('/orders/track',orderTrackRateLimit,async(req,res)=>{
  const orderId=req.body?.orderId;
  const email=req.body?.email;
  if(typeof orderId!=='string'||!validId(orderId.trim())||!validEmail(email))return res.status(400).json({error:'Enter a valid order number and checkout email'});
  try {
    const sb=getSupabaseClient();
    const {data:order,error}=await sb.from('orders').select('id,status,payment_details,created_at,updated_at,subtotal,shipping,total')
      .eq('id',orderId.trim()).eq('customer_email',email.trim().toLowerCase()).eq('channel','online').maybeSingle();
    if(error)throw error;
    if(!order)return res.status(404).json({error:'We could not find an order matching those details'});
    const {data:items,error:itemsError}=await sb.from('order_items').select('product_name,quantity,size,color').eq('order_id',order.id);
    if(itemsError)throw itemsError;
    return res.json({order:{
      id:order.id,
      status:order.status,
      paymentStatus:order.payment_details?.status||order.status,
      createdAt:order.created_at,
      updatedAt:order.updated_at,
      subtotal:Number(order.subtotal),
      shipping:Number(order.shipping),
      total:Number(order.total),
      items:(items||[]).map((item:any)=>({productName:item.product_name,quantity:Number(item.quantity),size:item.size,color:item.color})),
    }});
  } catch(error) {
    console.error('Order tracking failed:',error);
    return res.status(503).json({error:'Order tracking is temporarily unavailable'});
  }
});

storeRouter.get('/orders',requireAuth,async(req,res)=>{
  try { const actor=(req as AuthenticatedRequest).user!; let q=getSupabaseClient().from('orders').select('*').order('created_at',{ascending:false}); if(actor.role==='customer') q=q.eq('user_id',actor.id); if(['online','pos'].includes(String(req.query.channel))) q=q.eq('channel',String(req.query.channel)); const {data:orders,error}=await q.limit(200); if(error) throw error;
    const ids=(orders||[]).map((o:any)=>o.id); let items:any[]=[]; if(ids.length){const r=await getSupabaseClient().from('order_items').select('*').in('order_id',ids);if(r.error)throw r.error;items=r.data||[];} res.json({orders:(orders||[]).map((o:any)=>orderFromRows(o,items.filter(i=>i.order_id===o.id)))});
  }catch(e){console.error(e);res.status(503).json({error:'Order service is unavailable'});}
});

storeRouter.post('/orders',orderRateLimit,requirePOSAccess,async(req,res)=>{
  try { const b=req.body||{}, sb=getSupabaseClient(); let userId:null|string=null; const h=req.header('authorization'); if(h?.startsWith('Bearer ')){const {data,error}=await sb.auth.getUser(h.slice(7));if(error||!data.user)return res.status(401).json({error:'Invalid or expired session'});userId=data.user.id;}
    if(b.channel!=='online'&&b.channel!=='pos')return res.status(400).json({error:'Invalid order channel'});
    const clientSaleId=typeof b.clientSaleId==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.clientSaleId)?b.clientSaleId:null;
    if(b.channel==='pos'&&clientSaleId){const prior=await sb.from('orders').select('*').eq('channel','pos').contains('payment_details',{client_sale_id:clientSaleId}).maybeSingle();if(prior.error)throw prior.error;if(prior.data){const existingItems=await sb.from('order_items').select('*').eq('order_id',prior.data.id);if(existingItems.error)throw existingItems.error;return res.status(200).json({order:orderFromRows(prior.data,existingItems.data||[])});}}
    if(!Array.isArray(b.items)||!b.items.length||b.items.length>50)return res.status(400).json({error:'Between 1 and 50 order items are required'});
    const emailProvided=typeof b.customerEmail==='string'&&b.customerEmail.trim().length>0;
    if(typeof b.customerName!=='string'||!b.customerName.trim()||b.customerName.trim().length>120||(emailProvided&&!validEmail(b.customerEmail)))return res.status(400).json({error:'A valid customer name and optional email are required'});
    if(b.items.some((item:any)=>!validId(item?.productId)||!Number.isInteger(Number(item?.quantity))||Number(item.quantity)<1||Number(item.quantity)>50||(item.size!=null&&(typeof item.size!=='string'||item.size.length>40))||(item.color!=null&&(typeof item.color!=='string'||item.color.length>80)))) return res.status(400).json({error:'Order contains invalid product selections or quantities'});
    const deliveryMethod=b.channel==='online'?(b.deliveryMethod??'delivery'):'delivery';
    if(b.channel==='online'&&!isDeliveryMethod(deliveryMethod))return res.status(400).json({error:'Choose delivery or store pickup'});
    const address=b.shippingAddress||{};
    const addressFields=['fullName','street','city','state','zipCode','country','phone','deliveryMethod','specialInstructions'];
    if(typeof address!=='object'||Array.isArray(address)||addressFields.some(key=>address[key]!==undefined&&(typeof address[key]!=='string'||address[key].length>300))) return res.status(400).json({error:'Shipping address contains invalid fields'});
    if(b.channel==='online'&&(!address.fullName?.trim()||!address.phone?.trim()||(deliveryMethod==='delivery'&&(!address.street?.trim()||!address.city?.trim()||!address.state?.trim()))))return res.status(400).json({error:'Complete your contact and delivery details'});
    const method = b.paymentMethod;
    if (b.channel === 'pos' ? !['cash','card','mobile_money'].includes(method) : !['card','mobile_money'].includes(method)) return res.status(400).json({error:b.channel==='pos'?'Choose cash, card, or Mobile Money':'Choose card or Mobile Money'});
    let registerSessionId: string | null = null;
    if (b.channel === 'pos' && (await getPosFeatureSettings()).cashRegisterEnabled) {
      const {data:registerSession,error:registerError}=await sb.from('register_sessions').select('id')
        .eq('register_name','Main register').is('closed_at',null).maybeSingle();
      if(registerError) throw registerError;
      if(!registerSession) return res.status(409).json({error:'Open the main register before completing a POS sale'});
      registerSessionId=registerSession.id;
    }
    const discountRate = b.channel === 'pos' ? Number(b.discountRate ?? 0) : 0;
    if (!Number.isFinite(discountRate) || discountRate < 0 || discountRate > 100) return res.status(400).json({error:'Sale discount must be between 0% and 100%'});
    const customerEmail = validEmail(b.customerEmail) ? b.customerEmail.trim().toLowerCase() : b.channel === 'pos' ? 'walk-in@pos.local' : `guest-${randomUUID()}@example.com`;
    if (b.channel !== 'pos' && (!paystackSecret() || !process.env.APP_URL || process.env.APP_URL === 'MY_APP_URL')) return res.status(503).json({error:'Card and Mobile Money checkout is not configured yet'});
    const products=await sb.from('products').select('id,name,price').in('id',b.items.map((i:any)=>i.productId));
    if(products.error)throw products.error;
    if(!products.data||products.data.length!==new Set(b.items.map((i:any)=>i.productId)).size)return res.status(400).json({error:'Order contains an unavailable product'});
    let invalidSnapshot = false;
    const snapshotPriceByProduct=new Map<string,number>();
    const snapshotItems=b.items.map((item:any)=>{
      if(b.channel!=='pos'||(item.unitPrice===undefined&&item.offlinePriceProof===undefined))return item;
      const unitPriceCents=priceToCents(item.unitPrice);
      if(unitPriceCents===null||!verifyOfflinePrice(offlinePriceSigningKey(),item.productId,item.unitPrice,item.offlinePriceProof)){invalidSnapshot=true;return item;}
      const knownPrice=snapshotPriceByProduct.get(item.productId);
      if(knownPrice!==undefined&&knownPrice!==unitPriceCents){invalidSnapshot=true;return item;}
      snapshotPriceByProduct.set(item.productId,unitPriceCents);
      return {...item,unitPrice:unitPriceCents/100};
    });
    if(invalidSnapshot)return res.status(409).json({error:'The saved product price could not be verified consistently. Review this sale before retrying.'});
    const subtotal=products.data.reduce((sum:any,product:any)=>sum+snapshotItems.filter((item:any)=>item.productId===product.id).reduce((qty:number,item:any)=>qty+Number(item.quantity),0)*Number(snapshotPriceByProduct.get(product.id)===undefined?product.price:snapshotPriceByProduct.get(product.id)!/100),0);
    const shipping=b.channel==='pos'?0:calculateShipping(subtotal,deliveryMethod);
    const discount=Number((subtotal*discountRate/100).toFixed(2));
    const tax=Number((Math.max(0,subtotal-discount)*0.20/1.20).toFixed(2));
    const totalDue=Number((subtotal+shipping-discount).toFixed(2));
    const tenderedAmount=b.channel==='pos'&&method==='cash'?Number(b.amountReceived):null;
    if(b.channel==='pos'&&method==='cash'&&(!Number.isFinite(tenderedAmount)||tenderedAmount!<totalDue))return res.status(400).json({error:`Cash received must be at least ${totalDue.toFixed(2)}`});
    if(b.channel==='pos'&&method!=='cash'&&b.amountReceived!=null)return res.status(400).json({error:'Cash received is only used for cash sales'});
    const changeDue=tenderedAmount==null?0:Number((tenderedAmount-totalDue).toFixed(2));
    const safeAddress=Object.fromEntries(addressFields.filter(key=>typeof address[key]==='string').map(key=>[key,address[key].trim()]));
    if(b.channel==='online')safeAddress.deliveryMethod=deliveryMethod;
    const r=await sb.rpc('create_store_order',{p_user_id:userId,p_customer_name:b.customerName.trim(),p_customer_email:customerEmail,p_channel:b.channel,p_payment_method:method,p_payment_details:{provider:b.channel==='pos'?'in_person':'paystack',status:b.channel==='pos'?'paid':'pending',customer_email_provided:validEmail(b.customerEmail),method:b.channel==='pos'?method:undefined,register_session_id:registerSessionId,client_sale_id:b.channel==='pos'?clientSaleId:undefined,price_snapshot_verified:b.channel==='pos'&&snapshotItems.some((item:any)=>item.unitPrice!==undefined),discount_rate:b.channel==='pos'?discountRate:undefined,tendered_amount:tenderedAmount,change_due:b.channel==='pos'?changeDue:undefined},p_shipping_address:safeAddress,p_shipping:shipping,p_tax_rate:0.20,p_discount:discount,p_items:snapshotItems.map((i:any)=>({productId:i.productId,quantity:Number(i.quantity),size:i.size||null,color:i.color||null,...(i.unitPrice!==undefined?{unitPrice:i.unitPrice}:{})}))});
    if(r.error) {
      if(clientSaleId&&/duplicate key|unique constraint/i.test(r.error.message)){const prior=await sb.from('orders').select('*').eq('channel','pos').contains('payment_details',{client_sale_id:clientSaleId}).maybeSingle();if(prior.data){const existingItems=await sb.from('order_items').select('*').eq('order_id',prior.data.id);if(!existingItems.error)return res.status(200).json({order:orderFromRows(prior.data,existingItems.data||[])});}}
      const conflict=/insufficient stock|product .* not found/i.test(r.error.message);
      if (!conflict) console.error('Order database operation failed:', r.error);
      return res.status(conflict?409:400).json({error:conflict?r.error.message:'Order could not be validated'});
    }
    const id=r.data; const [o,its]=await Promise.all([sb.from('orders').select('*').eq('id',id).single(),sb.from('order_items').select('*').eq('order_id',id)]); if(o.error)throw o.error;if(its.error)throw its.error;
    if (b.channel !== 'pos') {
      const appUrl = process.env.APP_URL;
      if (!appUrl || appUrl === 'MY_APP_URL') return res.status(503).json({error:'Payment return URL is not configured'});
      const reference = `aura_${id}_${Date.now()}`;
      const payment = await paystackRequest('/transaction/initialize', { method:'POST', body:JSON.stringify({email:customerEmail,amount:Math.round(Number(o.data.total)*100),currency:'GHS',reference,callback_url:`${appUrl.replace(/\/$/,'')}/api/store/payments/paystack/callback`,channels:method==='mobile_money'?['mobile_money']:['card'],metadata:{order_id:id,custom_fields:[{display_name:'Order ID',variable_name:'order_id',value:id}]}}) });
      await sb.from('orders').update({payment_details:{provider:'paystack',status:'pending',reference,customer_email_provided:emailProvided}}).eq('id',id);
      return res.status(201).json({paymentUrl:payment.authorization_url,accessCode:payment.access_code});
    }
    res.status(201).json({order:orderFromRows(o.data,its.data||[])});
  }catch(e:any){console.error('Order processing failed:',e);res.status(503).json({error:'Could not complete transaction'});}
});

storeRouter.get('/payments/paystack/callback',async(req,res)=>{
  const reference=String(req.query.reference||'');
  try {
    if(!reference.startsWith('aura_')) throw new Error('Invalid payment reference');
    const payment=await paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`);
    const orderId=String(payment.metadata?.order_id||'');
    const sb=getSupabaseClient();
    const {data:order,error}=await sb.from('orders').select('id,total,payment_details,status').eq('id',orderId).single();
    if(error||!order||order.payment_details?.reference!==reference) throw new Error('Payment does not match an order');
    if(payment.status!=='success'||payment.currency!=='GHS'||Number(payment.amount)!==Math.round(Number(order.total)*100)) throw new Error('Payment was not completed');
    const details={...order.payment_details,provider:'paystack',status:'success',reference,channel:payment.channel,paid_at:payment.paid_at};
    const {error:updateError}=await sb.from('orders').update({status:'paid',payment_details:details,updated_at:new Date().toISOString()}).eq('id',orderId);
    if(updateError) throw updateError;
    res.redirect(`${process.env.APP_URL!.replace(/\/$/, '')}/shop/?payment=success&order=${encodeURIComponent(orderId)}`);
  } catch(e:any) {
    console.error('Paystack callback verification failed:',e.message);
    res.redirect(`${process.env.APP_URL!.replace(/\/$/, '')}/shop/?payment=failed`);
  }
});

storeRouter.post('/payments/paystack/webhook',async(req,res)=>{
  const request=req as any;
  const signature=request.header('x-paystack-signature');
  const secret=paystackSecret();
  if(!secret||!signature||!request.rawBody) return res.sendStatus(401);
  const expected=await import('node:crypto').then(({createHmac})=>createHmac('sha512',secret).update(request.rawBody).digest('hex'));
  const {timingSafeEqual}=await import('node:crypto');
  const supplied=Buffer.from(signature,'hex'), calculated=Buffer.from(expected,'hex');
  if(supplied.length!==calculated.length||!timingSafeEqual(supplied,calculated)) return res.sendStatus(401);
  const event=request.body;
  if(event?.event==='charge.success') {
    const payment=event.data;
    const orderId=String(payment.metadata?.order_id||'');
    const sb=getSupabaseClient();
    const {data:order}=await sb.from('orders').select('id,total,payment_details').eq('id',orderId).maybeSingle();
    if(order&&order.payment_details?.reference===payment.reference&&payment.currency==='GHS'&&Number(payment.amount)===Math.round(Number(order.total)*100)) await sb.from('orders').update({status:'paid',payment_details:{...order.payment_details,status:'success',channel:payment.channel,paid_at:payment.paid_at},updated_at:new Date().toISOString()}).eq('id',orderId);
  }
  return res.sendStatus(200);
});

storeRouter.patch('/orders/:id/status',requireAuth,staffRoles,async(req,res)=>{
  try {const status=String(req.body?.status||'');if(!['pending','paid','shipped','delivered','cancelled'].includes(status))return res.status(400).json({error:'Invalid order status'});const sb=getSupabaseClient();const {data,error}=await sb.from('orders').update({status,updated_at:new Date().toISOString()}).eq('id',req.params.id).select('*').single();if(error)throw error;const it=await sb.from('order_items').select('*').eq('order_id',req.params.id);if(it.error)throw it.error;res.json({order:orderFromRows(data,it.data||[])});}catch(e){console.error('Order status update failed:',e);res.status(503).json({error:'Could not update order status'});}
});

storeRouter.get('/inventory',requireAuth,staffRoles,async(_req,res)=>{const {data,error}=await getSupabaseClient().from('products').select('id,name,stock,price,image_url').order('name');if(error)return res.status(503).json({error:'Inventory service is unavailable'});res.json({inventory:data||[]});});

