import express from 'express';
import { getSupabaseClient } from '../supabase';
import { AuthenticatedRequest, requireAuth, requireAnyRole } from '../auth/auth';

export const storeRouter = express.Router();
const paystackSecret = () => process.env.PAYSTACK_SECRET_KEY;
const paystackRequest = async (path: string, init?: RequestInit) => {
  const secret = paystackSecret();
  if (!secret) throw new Error('Card and Mobile Money payments are not configured. Contact the store.');
  const response = await fetch(`https://api.paystack.co${path}`, { ...init, headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json', ...init?.headers } });
  const result = await response.json() as any;
  if (!response.ok || !result.status) throw new Error(result.message || 'Payment gateway request failed');
  return result.data;
};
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
    const method = b.channel === 'pos' ? b.paymentMethod : (b.paymentMethod === 'mobile_money' ? 'mobile_money' : 'card');
    if (b.channel !== 'pos' && !['card','mobile_money'].includes(method)) return res.status(400).json({error:'Choose card or Mobile Money'});
    if (b.channel !== 'pos' && (!paystackSecret() || !process.env.APP_URL || process.env.APP_URL === 'MY_APP_URL')) return res.status(503).json({error:'Card and Mobile Money checkout is not configured yet'});
    const r=await sb.rpc('create_store_order',{p_user_id:userId,p_customer_name:b.customerName,p_customer_email:b.customerEmail,p_channel:b.channel==='pos'?'pos':'online',p_payment_method:method,p_payment_details:{provider:'paystack',status:'pending'},p_shipping_address:b.shippingAddress||{},p_shipping:Number(b.shipping||0),p_tax_rate:Number(b.taxRate??0.08),p_discount:Number(b.discount||0),p_items:b.items.map((i:any)=>({productId:i.productId,quantity:Number(i.quantity),size:i.size||null,color:i.color||null}))});
    if(r.error)return res.status(/insufficient stock|product .* not found/i.test(r.error.message)?409:400).json({error:r.error.message});
    const id=r.data; const [o,its]=await Promise.all([sb.from('orders').select('*').eq('id',id).single(),sb.from('order_items').select('*').eq('order_id',id)]); if(o.error)throw o.error;if(its.error)throw its.error;
    if (b.channel !== 'pos') {
      const appUrl = process.env.APP_URL;
      if (!appUrl || appUrl === 'MY_APP_URL') return res.status(503).json({error:'Payment return URL is not configured'});
      const reference = `aura_${id}_${Date.now()}`;
      const payment = await paystackRequest('/transaction/initialize', { method:'POST', body:JSON.stringify({email:b.customerEmail,amount:Math.round(Number(o.data.total)*100),currency:'GHS',reference,callback_url:`${appUrl.replace(/\/$/,'')}/api/store/payments/paystack/callback`,channels:method==='mobile_money'?['mobile_money']:['card'],metadata:{order_id:id,custom_fields:[{display_name:'Order ID',variable_name:'order_id',value:id}]}}) });
      await sb.from('orders').update({payment_details:{provider:'paystack',status:'pending',reference}}).eq('id',id);
      return res.status(201).json({paymentUrl:payment.authorization_url});
    }
    res.status(201).json({order:orderFromRows(o.data,its.data||[])});
  }catch(e:any){console.error(e);res.status(500).json({error:e.message||'Could not complete transaction'});}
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
  try {const status=String(req.body?.status||'');if(!['pending','paid','shipped','delivered','cancelled'].includes(status))return res.status(400).json({error:'Invalid order status'});const sb=getSupabaseClient();const {data,error}=await sb.from('orders').update({status,updated_at:new Date().toISOString()}).eq('id',req.params.id).select('*').single();if(error)throw error;const it=await sb.from('order_items').select('*').eq('order_id',req.params.id);if(it.error)throw it.error;res.json({order:orderFromRows(data,it.data||[])});}catch(e:any){console.error(e);res.status(500).json({error:e.message||'Could not update order'});}
});

storeRouter.get('/inventory',requireAuth,staffRoles,async(_req,res)=>{const {data,error}=await getSupabaseClient().from('products').select('id,name,stock,price,image_url').order('name');if(error)return res.status(503).json({error:'Inventory service is unavailable'});res.json({inventory:data||[]});});
