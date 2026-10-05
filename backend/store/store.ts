import express from 'express';
import { getSupabaseClient } from '../supabase';
import { AuthenticatedRequest, requireAuth, requireAnyRole } from '../auth/auth';

export const storeRouter = express.Router();
const staffRoles = requireAnyRole('admin', 'owner', 'sales');

const productFromRow = (r: any) => ({
  id:r.id,name:r.name,description:r.description,category:r.category,sizes:r.sizes||[],colors:r.colors||[],price:Number(r.price),
  originalPrice:r.original_price==null?undefined:Number(r.original_price),stock:Number(r.stock),imageUrl:r.image_url,secondaryImages:r.secondary_images||[],
  rating:Number(r.rating||0),reviewsCount:Number(r.reviews_count||0),isFeatured:Boolean(r.is_featured),isNewArrival:Boolean(r.is_new_arrival),tags:r.tags||[],createdAt:r.created_at
});
const orderFromRows = (o:any, items:any[]) => ({
  id:o.id,userId:o.user_id||'guest',customerName:o.customer_name,customerEmail:o.customer_email,channel:o.channel||'online',
  items:items.map((i:any)=>({id:i.id,orderId:o.id,productId:i.product_id,productName:i.product_name,productImage:i.product_image,size:i.size,color:i.color,quantity:Number(i.quantity),price:Number(i.price)})),
  subtotal:Number(o.subtotal),shipping:Number(o.shipping),tax:Number(o.tax),discount:Number(o.discount),total:Number(o.total),status:o.status,paymentMethod:o.payment_method,paymentDetails:o.payment_details||undefined,
  shippingAddress:o.shipping_address,createdAt:o.created_at,updatedAt:o.updated_at
});

storeRouter.get('/products', async (_req,res)=>{
  try { const {data,error}=await getSupabaseClient().from('products').select('*').order('created_at',{ascending:false}); if(error) throw error; res.json({products:(data||[]).map(productFromRow)}); }
  catch(e){ console.error(e); res.status(503).json({error:'Product service is unavailable'}); }
});

storeRouter.post('/products', requireAuth, requireAnyRole('admin','owner'), async (req,res)=>{
  try { const p=req.body||{}; if(!p.name||!p.category||!Number.isFinite(Number(p.price))||Number(p.stock)<0) return res.status(400).json({error:'Name, category, valid price and non-negative stock are required'});
    const {data,error}=await getSupabaseClient().from('products').insert({id:p.id||`prod_${Date.now()}_${Math.random().toString(36).slice(2,7)}`,name:p.name.trim(),description:p.description||'',category:p.category,sizes:p.sizes||[],colors:p.colors||[],price:Number(p.price),original_price:p.originalPrice??null,stock:Number(p.stock),image_url:p.imageUrl||'',secondary_images:p.secondaryImages||[],rating:Number(p.rating||0),reviews_count:Number(p.reviewsCount||0),is_featured:Boolean(p.isFeatured),is_new_arrival:Boolean(p.isNewArrival),tags:p.tags||[]}).select('*').single();
    if(error) throw error; res.status(201).json({product:productFromRow(data)});
  } catch(e:any){ console.error(e); res.status(500).json({error:e.message||'Could not create product'}); }
});

storeRouter.put('/products/:id', requireAuth, requireAnyRole('admin','owner'), async(req,res)=>{
  try { const p=req.body||{}, updates:any={}; const map:any={originalPrice:'original_price',imageUrl:'image_url',secondaryImages:'secondary_images',reviewsCount:'reviews_count',isFeatured:'is_featured',isNewArrival:'is_new_arrival'};
    for(const [k,v] of Object.entries(p)){if(k!=='id'&&k!=='createdAt') updates[map[k]||k]=v;} if(updates.price!=null) updates.price=Number(updates.price); if(updates.stock!=null) updates.stock=Number(updates.stock);
    const {data,error}=await getSupabaseClient().from('products').update(updates).eq('id',req.params.id).select('*').single(); if(error) throw error; res.json({product:productFromRow(data)});
  }catch(e:any){console.error(e);res.status(500).json({error:e.message||'Could not update product'});}
});
storeRouter.delete('/products/:id',requireAuth,requireAnyRole('admin','owner'),async(req,res)=>{const {error}=await getSupabaseClient().from('products').delete().eq('id',req.params.id);if(error)return res.status(500).json({error:error.message});res.status(204).send();});

storeRouter.get('/orders',requireAuth,async(req,res)=>{
  try { const actor=(req as AuthenticatedRequest).user!; let q=getSupabaseClient().from('orders').select('*').order('created_at',{ascending:false}); if(actor.role==='customer') q=q.eq('user_id',actor.id); if(['online','pos'].includes(String(req.query.channel))) q=q.eq('channel',String(req.query.channel)); const {data:orders,error}=await q.limit(200); if(error) throw error;
    const ids=(orders||[]).map((o:any)=>o.id); let items:any[]=[]; if(ids.length){const r=await getSupabaseClient().from('order_items').select('*').in('order_id',ids);if(r.error)throw r.error;items=r.data||[];} res.json({orders:(orders||[]).map((o:any)=>orderFromRows(o,items.filter(i=>i.order_id===o.id)))});
  }catch(e){console.error(e);res.status(503).json({error:'Order service is unavailable'});}
});

storeRouter.post('/orders',async(req,res)=>{
  try { const b=req.body||{}, sb=getSupabaseClient(); let userId:null|string=null; const h=req.header('authorization'); if(h?.startsWith('Bearer ')){const {data}=await sb.auth.getUser(h.slice(7));userId=data.user?.id||null;}
    if(!Array.isArray(b.items)||!b.items.length)return res.status(400).json({error:'At least one item is required'}); if(!b.customerName||!b.customerEmail)return res.status(400).json({error:'Customer name and email are required'});
    const r=await sb.rpc('create_store_order',{p_user_id:userId,p_customer_name:b.customerName,p_customer_email:b.customerEmail,p_channel:b.channel==='pos'?'pos':'online',p_payment_method:b.paymentMethod||'cash',p_payment_details:b.paymentDetails||{},p_shipping_address:b.shippingAddress||{},p_shipping:Number(b.shipping||0),p_tax_rate:Number(b.taxRate??0.08),p_discount:Number(b.discount||0),p_items:b.items.map((i:any)=>({productId:i.productId,quantity:Number(i.quantity),size:i.size||null,color:i.color||null}))});
    if(r.error)return res.status(/insufficient stock|product .* not found/i.test(r.error.message)?409:400).json({error:r.error.message});
    const id=r.data; const [o,its]=await Promise.all([sb.from('orders').select('*').eq('id',id).single(),sb.from('order_items').select('*').eq('order_id',id)]); if(o.error)throw o.error;if(its.error)throw its.error; res.status(201).json({order:orderFromRows(o.data,its.data||[])});
  }catch(e:any){console.error(e);res.status(500).json({error:e.message||'Could not complete transaction'});}
});

storeRouter.patch('/orders/:id/status',requireAuth,staffRoles,async(req,res)=>{
  try {const status=String(req.body?.status||'');if(!['pending','paid','shipped','delivered','cancelled'].includes(status))return res.status(400).json({error:'Invalid order status'});const sb=getSupabaseClient();const {data,error}=await sb.from('orders').update({status,updated_at:new Date().toISOString()}).eq('id',req.params.id).select('*').single();if(error)throw error;const it=await sb.from('order_items').select('*').eq('order_id',req.params.id);if(it.error)throw it.error;res.json({order:orderFromRows(data,it.data||[])});}catch(e:any){console.error(e);res.status(500).json({error:e.message||'Could not update order'});}
});

storeRouter.get('/inventory',requireAuth,staffRoles,async(_req,res)=>{const {data,error}=await getSupabaseClient().from('products').select('id,name,stock,price,image_url').order('name');if(error)return res.status(503).json({error:'Inventory service is unavailable'});res.json({inventory:data||[]});});
