import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { compressImageToWebP } from '../utils/imageUpload';
import {
  AiReportInsight,
  CartItem,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductColor,
  ProductEditLog,
  PromoCodeRecord,
  ShippingAddress,
  ShippingMethod,
  SizeMeasurement,
  UserProfile,
  UserRole,
} from '../types';

interface DbProductVariantRow {
  id: string;
  product_id: string;
  sku: string | null;
  size: string;
  stock: number;
  chest_or_waist_cm: number;
  length_cm: number;
  shoulder_or_opening_cm: number;
  measurement_label: 'Lebar Dada' | 'Lingkar Pinggang';
  secondary_label: 'Bahu' | 'Leg Opening';
  sort_order: number;
}

interface DbProductRow {
  id: string;
  slug: string;
  name: string;
  category: Product['category'];
  department: Product['department'];
  look_number: string;
  price: number;
  original_price: number | null;
  discount_percent: number | null;
  badge: Product['badge'] | null;
  rating: number | string;
  review_count: number;
  short_spec: string;
  description: string;
  material: string;
  care_instructions: string[];
  fit_type: Product['fitType'];
  colors: ProductColor[];
  images: string[];
  home_featured: boolean;
  home_span: Product['homeSpan'] | null;
  is_sold_out: boolean;
  is_best_seller?: boolean;
  sku?: string | null;
  sub_category?: string | null;
  model_info?: string | null;
  product_details?: string | null;
  is_active: boolean;
  sort_order: number;
  product_variants?: DbProductVariantRow[];
}

function mapDbProduct(row: DbProductRow): Product {
  const variants: SizeMeasurement[] = (row.product_variants ?? [])
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((v) => ({
      id: v.id,
      sku: v.sku ?? undefined,
      size: v.size,
      stock: v.stock,
      chestOrWaistCm: v.chest_or_waist_cm,
      lengthCm: v.length_cm,
      shoulderOrOpeningCm: v.shoulder_or_opening_cm,
      measurementLabel: v.measurement_label,
      secondaryLabel: v.secondary_label,
    }));

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    department: row.department,
    lookNumber: row.look_number,
    price: row.price,
    originalPrice: row.original_price ?? undefined,
    discountPercent: row.discount_percent ?? undefined,
    badge: row.badge ?? undefined,
    rating: Number(row.rating ?? 5),
    reviewCount: row.review_count ?? 0,
    shortSpec: row.short_spec,
    description: row.description,
    material: row.material,
    careInstructions: row.care_instructions ?? [],
    fitType: row.fit_type,
    colors: row.colors ?? [],
    variants,
    images: row.images ?? [],
    homeFeatured: row.home_featured,
    homeSpan: row.home_span ?? undefined,
    isSoldOut: row.is_sold_out,
    isBestSeller: row.is_best_seller ?? false,
    sku: row.sku ?? undefined,
    subCategory: row.sub_category ?? undefined,
    modelInfo: row.model_info ?? undefined,
    productDetails: row.product_details ?? undefined,
    isActive: row.is_active,
  };
}

export async function fetchCatalogFromSupabase(includeInactive = false): Promise<{
  ok: boolean;
  products: Product[];
  shippingMethods: ShippingMethod[];
  paymentMethods: PaymentMethod[];
  error?: string;
}> {
  if (!isSupabaseConfigured) {
    return { ok: false, products: [], shippingMethods: [], paymentMethods: [], error: 'Not configured' };
  }

  let prodQuery = supabase
    .from('products')
    .select('*, product_variants(*)')
    .order('sort_order', { ascending: true });

  if (!includeInactive) {
    prodQuery = prodQuery.eq('is_active', true);
  }

  const [prodRes, shipRes, payRes] = await Promise.all([
    prodQuery,
    supabase.from('shipping_methods').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    supabase.from('payment_methods').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
  ]);

  if (prodRes.error || shipRes.error || payRes.error) {
    return {
      ok: false,
      products: [],
      shippingMethods: [],
      paymentMethods: [],
      error: prodRes.error?.message || shipRes.error?.message || payRes.error?.message,
    };
  }

  const products = ((prodRes.data ?? []) as DbProductRow[]).map(mapDbProduct);
  const shippingMethods: ShippingMethod[] = (shipRes.data ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    eta: s.eta,
    fee: s.fee,
    freeThreshold: s.free_threshold,
    description: s.description,
  }));
  const paymentMethods: PaymentMethod[] = (payRes.data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    subtitle: p.subtitle,
    badge: p.badge ?? undefined,
    maxOrderAmount: p.max_order_amount,
  }));

  return { ok: true, products, shippingMethods, paymentMethods };
}

export async function fetchProfileById(userId: string): Promise<UserProfile | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    console.error('[UrbanStore] fetchProfileById error:', error.message, error);
    return null;
  }
  if (!data) {
    console.warn('[UrbanStore] fetchProfileById: no profile row found for userId', userId);
    return null;
  }

  return {
    id: data.id,
    email: data.email,
    fullName: data.full_name ?? '',
    phoneWhatsapp: data.phone_whatsapp ?? null,
    role: (data.role as UserRole) ?? 'customer',
    defaultAddress: (data.default_address as ShippingAddress | null) ?? null,
    aiChatCount: typeof data.ai_chat_count === 'number' ? data.ai_chat_count : 0,
    aiFirstChatAt: data.ai_first_chat_at ?? null,
    aiQuotaResetAt: data.ai_quota_reset_at ?? null,
    createdAt: data.created_at,
  };
}

export async function validatePromoViaSupabase(
  code: string,
  subtotal: number
): Promise<{ ok: boolean; code?: string; discount: number; message: string } | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.rpc('validate_promo_code', {
    p_code: code,
    p_subtotal: Math.round(subtotal),
  });
  if (error || !data) return null;
  return data as { ok: boolean; code?: string; discount: number; message: string };
}

export async function createOrderViaSupabase(params: {
  customer: ShippingAddress;
  items: CartItem[];
  shippingMethodId: string;
  paymentMethodId: string;
  promoCode: string | null;
}): Promise<{ ok: true; order: OrderRecord } | { ok: false; error: string }> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: 'Supabase belum dikonfigurasi.' };
  }

  const payloadItems = params.items.map((item) => ({
    product_id: item.productId,
    size: item.size,
    color_name: item.colorName,
    color_hex: item.colorHex,
    quantity: item.quantity,
  }));

  const { data, error } = await supabase.rpc('create_order', {
    p_customer: params.customer,
    p_items: payloadItems,
    p_shipping_method_id: params.shippingMethodId,
    p_payment_method_id: params.paymentMethodId,
    p_promo_code: params.promoCode,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  return { ok: true, order: data as OrderRecord };
}

export async function fetchOrderByNumberViaSupabase(orderNumber: string): Promise<OrderRecord | null> {
  if (!isSupabaseConfigured || !orderNumber) return null;
  const { data, error } = await supabase.rpc('get_order_by_number', {
    p_order_number: orderNumber,
  });
  if (error || !data) return null;
  return data as OrderRecord;
}

export async function fetchMyOrdersViaSupabase(userId: string): Promise<OrderRecord[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return data.map(mapDbOrderRow);
}

interface DbOrderItemRow {
  product_id: string;
  slug: string;
  product_name: string;
  image_url: string;
  color_name: string;
  color_hex: string;
  size: string;
  unit_price: number;
  original_price: number | null;
  quantity: number;
  measurement_summary: string;
}

interface DbOrderRow {
  id: string;
  order_number: string;
  created_at: string;
  user_id: string | null;
  shipping_address: ShippingAddress;
  subtotal: number;
  discount_amount: number;
  promo_code: string | null;
  shipping_method_id: string;
  shipping_method_name: string;
  shipping_fee: number;
  payment_method_id: string;
  payment_method_name: string;
  total: number;
  status: OrderStatus;
  tracking_number: string | null;
  payment_expires_at?: string | null;
  payment_proof_url?: string | null;
  payment_proof_uploaded_at?: string | null;
  is_paid?: boolean;
  order_items?: DbOrderItemRow[];
}

function mapDbOrderRow(row: DbOrderRow): OrderRecord {
  return {
    id: row.id,
    orderNumber: row.order_number,
    createdAt: row.created_at,
    userId: row.user_id,
    customer: row.shipping_address,
    items: (row.order_items ?? []).map((oi) => ({
      productId: oi.product_id,
      slug: oi.slug,
      name: oi.product_name,
      image: oi.image_url,
      colorName: oi.color_name,
      colorHex: oi.color_hex,
      size: oi.size,
      unitPrice: oi.unit_price,
      originalPrice: oi.original_price ?? undefined,
      quantity: oi.quantity,
      maxStock: oi.quantity,
      measurementSummary: oi.measurement_summary,
    })),
    subtotal: row.subtotal,
    discount: row.discount_amount,
    promoCode: row.promo_code,
    shippingMethod: {
      id: row.shipping_method_id,
      name: row.shipping_method_name,
      eta: '',
      fee: row.shipping_fee,
      description: '',
    },
    shippingFee: row.shipping_fee,
    paymentMethod: {
      id: row.payment_method_id,
      name: row.payment_method_name,
      subtitle: '',
    },
    total: row.total,
    status: row.status,
    trackingNumber: row.tracking_number,
    paymentExpiresAt: row.payment_expires_at ?? null,
    paymentProofUrl: row.payment_proof_url ?? null,
    paymentProofUploadedAt: row.payment_proof_uploaded_at ?? null,
    isPaid: row.is_paid ?? row.status !== 'Menunggu Pembayaran',
  };
}

export async function subscribeNewsletterViaSupabase(
  email: string
): Promise<{ ok: boolean; message: string }> {
  if (!isSupabaseConfigured) {
    return { ok: true, message: 'Sip! Email lo udah masuk daftar early access drop tiap Jumat.' };
  }

  const { error } = await supabase
    .from('newsletter_subscribers')
    .insert({ email: email.trim().toLowerCase() });

  if (error) {
    if (error.code === '23505') {
      return { ok: true, message: 'Email lo udah terdaftar sebelumnya. Aman!' };
    }
    return { ok: false, message: error.message };
  }

  return { ok: true, message: 'Sip! Email lo udah masuk daftar early access drop tiap Jumat.' };
}

export async function syncWishlistFromSupabase(
  userId: string,
  guestWishlistIds: string[]
): Promise<string[]> {
  if (!isSupabaseConfigured) return guestWishlistIds;

  const { data: existing, error } = await supabase
    .from('wishlists')
    .select('product_id')
    .eq('user_id', userId);

  if (error) return guestWishlistIds;

  const dbIds = (existing ?? []).map((r) => r.product_id as string);
  const toInsert = guestWishlistIds.filter((id) => !dbIds.includes(id));

  if (toInsert.length > 0) {
    await supabase
      .from('wishlists')
      .upsert(
        toInsert.map((product_id) => ({ user_id: userId, product_id })),
        { onConflict: 'user_id,product_id', ignoreDuplicates: true }
      );
  }

  return Array.from(new Set([...dbIds, ...guestWishlistIds]));
}

export async function toggleWishlistInSupabase(
  userId: string,
  productId: string,
  shouldExist: boolean
): Promise<void> {
  if (!isSupabaseConfigured) return;
  if (shouldExist) {
    await supabase
      .from('wishlists')
      .upsert({ user_id: userId, product_id: productId }, { onConflict: 'user_id,product_id' });
  } else {
    await supabase.from('wishlists').delete().eq('user_id', userId).eq('product_id', productId);
  }
}

export async function syncCartFromSupabase(
  userId: string,
  guestCart: CartItem[],
  catalogProducts: Product[]
): Promise<CartItem[]> {
  if (!isSupabaseConfigured) return guestCart;

  // Merge guest items into server cart first
  if (guestCart.length > 0) {
    for (const item of guestCart) {
      await supabase.from('cart_items').upsert(
        {
          user_id: userId,
          product_id: item.productId,
          size: item.size,
          color_name: item.colorName,
          color_hex: item.colorHex,
          quantity: item.quantity,
        },
        { onConflict: 'user_id,product_id,size,color_name' }
      );
    }
  }

  const { data, error } = await supabase.from('cart_items').select('*').eq('user_id', userId);
  if (error || !data) return guestCart;

  const mapped: CartItem[] = [];
  for (const row of data) {
    const product = catalogProducts.find((p) => p.id === row.product_id);
    const variant = product?.variants.find((v) => v.size === row.size);
    if (!product || !variant || variant.stock <= 0 || product.isSoldOut) continue;

    mapped.push({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images[0] || '',
      colorName: row.color_name,
      colorHex: row.color_hex,
      size: row.size,
      unitPrice: product.price,
      originalPrice: product.originalPrice,
      quantity: Math.min(row.quantity, variant.stock),
      maxStock: variant.stock,
      measurementSummary: `${variant.measurementLabel}: ${variant.chestOrWaistCm} cm · Panjang: ${variant.lengthCm} cm`,
    });
  }

  return mapped;
}

export async function upsertCartItemInSupabase(userId: string, item: CartItem): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.from('cart_items').upsert(
    {
      user_id: userId,
      product_id: item.productId,
      size: item.size,
      color_name: item.colorName,
      color_hex: item.colorHex,
      quantity: item.quantity,
    },
    { onConflict: 'user_id,product_id,size,color_name' }
  );
}

export async function removeCartItemInSupabase(
  userId: string,
  productId: string,
  size: string,
  colorName: string
): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase
    .from('cart_items')
    .delete()
    .eq('user_id', userId)
    .eq('product_id', productId)
    .eq('size', size)
    .eq('color_name', colorName);
}

export async function clearCartInSupabase(userId: string): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase.from('cart_items').delete().eq('user_id', userId);
}

// ============================================================================
// ADMIN-ONLY OPERATIONS (Protected by Supabase RLS is_admin())
// ============================================================================

export async function adminFetchAllOrders(): Promise<{ orders: OrderRecord[]; error?: string }> {
  if (!isSupabaseConfigured) return { orders: [], error: 'Supabase belum terkonfigurasi.' };
  const { data, error } = await supabase
    .from('orders')
    .select('*, order_items(*)')
    .order('created_at', { ascending: false });

  if (error) return { orders: [], error: error.message };
  return { orders: (data ?? []).map(mapDbOrderRow) };
}

export async function adminUpdateOrderStatus(
  orderId: string,
  status: OrderStatus,
  trackingNumber: string | null
): Promise<{ ok: boolean; error?: string }> {
  const isPaid = status === 'Diproses Kurator' || status === 'Dikirim' || status === 'Selesai';
  const { error } = await supabase
    .from('orders')
    .update({
      status,
      is_paid: isPaid,
      tracking_number: trackingNumber?.trim() || null,
    })
    .eq('id', orderId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function adminConfirmOrderPayment(
  orderId: string
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from('orders')
    .update({
      is_paid: true,
      status: 'Diproses Kurator',
    })
    .eq('id', orderId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export interface AdminEditorInfo {
  id?: string | null;
  name: string;
  email?: string | null;
}

async function recordProductEditLog(
  productId: string,
  actionType: string,
  changeSummary: string,
  editor?: AdminEditorInfo
): Promise<void> {
  if (!isSupabaseConfigured || !editor) return;
  await supabase.from('product_edit_logs').insert({
    product_id: productId,
    editor_id: editor.id ?? null,
    editor_name: editor.name || editor.email || 'Admin',
    editor_email: editor.email ?? null,
    action_type: actionType,
    change_summary: changeSummary,
  });
}

export async function adminFetchProductEditLogs(): Promise<{
  logs: ProductEditLog[];
  error?: string;
}> {
  if (!isSupabaseConfigured) return { logs: [] };
  const { data, error } = await supabase
    .from('product_edit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(200);

  if (error) return { logs: [], error: error.message };

  return {
    logs: (data ?? []).map((row) => ({
      id: row.id,
      productId: row.product_id,
      editorName: row.editor_name,
      editorEmail: row.editor_email,
      actionType: row.action_type,
      changeSummary: row.change_summary,
      createdAt: row.created_at,
    })),
  };
}

export async function adminUpdateVariantStock(
  variantId: string,
  stock: number,
  productId: string,
  sizeLabel?: string,
  editor?: AdminEditorInfo
): Promise<{ ok: boolean; error?: string }> {
  const safeStock = Math.max(0, Math.floor(stock));
  const { error } = await supabase
    .from('product_variants')
    .update({ stock: safeStock })
    .eq('id', variantId);

  if (error) return { ok: false, error: error.message };

  // Re-evaluate product is_sold_out flag
  const { data: variants } = await supabase
    .from('product_variants')
    .select('stock')
    .eq('product_id', productId);

  const totalStock = (variants ?? []).reduce((sum, v) => sum + (v.stock ?? 0), 0);
  await supabase
    .from('products')
    .update({ is_sold_out: totalStock <= 0 })
    .eq('id', productId);

  await recordProductEditLog(
    productId,
    'UPDATE_STOCK',
    `Update stok Size ${sizeLabel || '-'} menjadi ${safeStock} pcs`,
    editor
  );

  return { ok: true };
}

export async function adminToggleProductSoldOut(
  productId: string,
  isSoldOut: boolean
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from('products')
    .update({ is_sold_out: isSoldOut })
    .eq('id', productId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function adminFetchPromoCodes(): Promise<{ promos: PromoCodeRecord[]; error?: string }> {
  const { data, error } = await supabase
    .from('promo_codes')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) return { promos: [], error: error.message };

  return {
    promos: (data ?? []).map((p) => ({
      code: p.code,
      discountType: p.discount_type,
      discountValue: p.discount_value,
      minSubtotal: p.min_subtotal,
      maxDiscount: p.max_discount,
      usageLimit: p.usage_limit,
      usedCount: p.used_count,
      isActive: p.is_active,
      expiresAt: p.expires_at,
    })),
  };
}

export async function adminTogglePromoCode(
  code: string,
  isActive: boolean
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from('promo_codes')
    .update({ is_active: isActive })
    .eq('code', code);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function adminCreatePromoCode(promo: {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minSubtotal: number;
}): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.from('promo_codes').insert({
    code: promo.code.trim().toUpperCase(),
    discount_type: promo.discountType,
    discount_value: Math.max(1, Math.floor(promo.discountValue)),
    min_subtotal: Math.max(0, Math.floor(promo.minSubtotal)),
    is_active: true,
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function adminCreateProduct(input: {
  name: string;
  sku?: string;
  category: 'pria' | 'wanita' | 'unisex';
  department: 'Outerwear' | 'T-Shirts & Tops' | 'Pants & Trousers' | 'Blazers & Tailoring';
  subCategory?: string;
  price: number;
  shortSpec: string;
  description: string;
  material: string;
  productDetails?: string;
  modelInfo?: string;
  careInstructions?: string[];
  fitType: Product['fitType'];
  isBestSeller?: boolean;
  images: string[];
  colorName: string;
  colorHex: string;
  sizes: Array<{ size: string; stock: number; chestOrWaistCm: number; lengthCm: number; shoulderOrOpeningCm: number }>;
}): Promise<{ ok: boolean; error?: string }> {
  const slugBase = input.name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-');
  const slug = `${slugBase}-${Date.now().toString(36).slice(-4)}`;
  const isPants = input.department === 'Pants & Trousers';
  const cleanSku = input.sku?.trim().toUpperCase() || `US-${Date.now().toString(36).toUpperCase().slice(-5)}`;
  const cleanImages = input.images.map((u) => u.trim()).filter(Boolean).slice(0, 5);
  const cleanCare =
    input.careInstructions && input.careInstructions.length > 0
      ? input.careInstructions
      : ['Cuci air dingin mode lembut', 'Jemur di tempat teduh'];

  const { data: prod, error: prodError } = await supabase
    .from('products')
    .insert({
      slug,
      sku: cleanSku,
      name: input.name.trim(),
      category: input.category,
      department: input.department,
      sub_category: input.subCategory?.trim() || input.department,
      look_number: `LOOK N° ${Math.floor(10 + Math.random() * 89)}`,
      price: Math.max(0, Math.floor(input.price)),
      badge: input.isBestSeller ? 'EXCLUSIVE' : 'NEW DROP',
      is_best_seller: Boolean(input.isBestSeller),
      short_spec: input.shortSpec.trim() || input.name.trim(),
      description: input.description.trim() || input.shortSpec.trim() || input.name.trim(),
      material: input.material.trim() || '100% Cotton',
      product_details: input.productDetails?.trim() || null,
      model_info: input.modelInfo?.trim() || null,
      care_instructions: cleanCare,
      fit_type: input.fitType,
      colors: [{ name: input.colorName.trim() || 'Onyx Black', hex: input.colorHex || '#111111' }],
      images: cleanImages,
      home_featured: true,
      home_span: 'col-4',
      is_active: true,
    })
    .select('id')
    .single();

  if (prodError || !prod) {
    return { ok: false, error: prodError?.message || 'Gagal membuat produk.' };
  }

  const variantsPayload = input.sizes.map((s, idx) => ({
    product_id: prod.id,
    sku: `${cleanSku}-${s.size}`,
    size: s.size,
    stock: Math.max(0, Math.floor(s.stock)),
    chest_or_waist_cm: s.chestOrWaistCm,
    length_cm: s.lengthCm,
    shoulder_or_opening_cm: s.shoulderOrOpeningCm,
    measurement_label: isPants ? 'Lingkar Pinggang' : 'Lebar Dada',
    secondary_label: isPants ? 'Leg Opening' : 'Bahu',
    sort_order: idx + 1,
  }));

  const { error: varError } = await supabase.from('product_variants').insert(variantsPayload);
  if (varError) {
    return { ok: false, error: varError.message };
  }

  return { ok: true };
}

export async function uploadProductImageToSupabase(file: File): Promise<{
  ok: boolean;
  url?: string;
  originalSize?: number;
  compressedSize?: number;
  error?: string;
}> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: 'Supabase belum dikonfigurasi.' };
  }

  try {
    const compressed = await compressImageToWebP(file);
    const storagePath = `products/${compressed.fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(storagePath, compressed.blob, {
        contentType: 'image/webp',
        cacheControl: '31536000',
        upsert: false,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message };
    }

    const { data: publicData } = supabase.storage
      .from('product-images')
      .getPublicUrl(storagePath);

    return {
      ok: true,
      url: publicData.publicUrl,
      originalSize: compressed.originalSize,
      compressedSize: compressed.compressedSize,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mengunggah gambar.',
    };
  }
}

export async function adminUpdateProduct(
  productId: string,
  input: {
    name: string;
    sku?: string;
    category: 'pria' | 'wanita' | 'unisex';
    department: 'Outerwear' | 'T-Shirts & Tops' | 'Pants & Trousers' | 'Blazers & Tailoring';
    subCategory?: string;
    price: number;
    material?: string;
    fitType?: Product['fitType'];
    isBestSeller?: boolean;
    colorName?: string;
    colorHex?: string;
    shortSpec: string;
    modelInfo?: string;
    description?: string;
    productDetails?: string;
    careInstructions?: string[];
    images?: string[];
    sizes?: Array<{
      size: string;
      stock: number;
      chestOrWaistCm: number;
      lengthCm: number;
      shoulderOrOpeningCm: number;
    }>;
  },
  editor?: AdminEditorInfo
): Promise<{ ok: boolean; error?: string }> {
  const cleanSku = input.sku?.trim().toUpperCase() || undefined;
  const isPants = input.department === 'Pants & Trousers';

  const payload: Record<string, unknown> = {
    name: input.name.trim(),
    category: input.category,
    department: input.department,
    price: Math.max(0, Math.floor(input.price)),
    short_spec: input.shortSpec.trim() || input.name.trim(),
  };

  if (cleanSku !== undefined) payload.sku = cleanSku;
  if (input.subCategory !== undefined) payload.sub_category = input.subCategory.trim() || input.department;
  if (input.material !== undefined) payload.material = input.material.trim() || '100% Cotton';
  if (input.fitType !== undefined) payload.fit_type = input.fitType;
  if (input.isBestSeller !== undefined) {
    payload.is_best_seller = input.isBestSeller;
    payload.badge = input.isBestSeller ? 'EXCLUSIVE' : 'NEW DROP';
  }
  if (input.colorName !== undefined) {
    payload.colors = [{ name: input.colorName.trim() || 'Onyx Black', hex: input.colorHex || '#111111' }];
  }
  if (input.modelInfo !== undefined) payload.model_info = input.modelInfo.trim() || null;
  if (input.description !== undefined) payload.description = input.description.trim() || input.shortSpec.trim();
  if (input.productDetails !== undefined) payload.product_details = input.productDetails.trim() || null;
  if (input.careInstructions !== undefined) payload.care_instructions = input.careInstructions;
  if (input.images !== undefined) {
    payload.images = input.images.map((u) => u.trim()).filter(Boolean).slice(0, 5);
  }

  const { error } = await supabase
    .from('products')
    .update(payload)
    .eq('id', productId);

  if (error) return { ok: false, error: error.message };

  if (input.sizes && input.sizes.length > 0) {
    const variantsPayload = input.sizes.map((s, idx) => ({
      product_id: productId,
      sku: cleanSku ? `${cleanSku}-${s.size}` : undefined,
      size: s.size,
      stock: Math.max(0, Math.floor(s.stock)),
      chest_or_waist_cm: s.chestOrWaistCm,
      length_cm: s.lengthCm,
      shoulder_or_opening_cm: s.shoulderOrOpeningCm,
      measurement_label: isPants ? 'Lingkar Pinggang' : 'Lebar Dada',
      secondary_label: isPants ? 'Leg Opening' : 'Bahu',
      sort_order: idx + 1,
    }));

    const { error: varErr } = await supabase
      .from('product_variants')
      .upsert(variantsPayload, { onConflict: 'product_id,size' });

    if (varErr) return { ok: false, error: varErr.message };

    const totalStock = variantsPayload.reduce((sum, v) => sum + v.stock, 0);
    await supabase
      .from('products')
      .update({ is_sold_out: totalStock <= 0 })
      .eq('id', productId);
  }

  await recordProductEditLog(
    productId,
    'UPDATE_PRODUCT',
    `Edit detail produk "${input.name.trim()}" (Harga: Rp${Math.max(0, Math.floor(input.price)).toLocaleString('id-ID')})`,
    editor
  );

  return { ok: true };
}

export async function adminDeleteProduct(
  productId: string
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', productId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function uploadPaymentProofToSupabase(
  orderNumber: string,
  file: File
): Promise<{
  ok: boolean;
  url?: string;
  originalSize?: number;
  compressedSize?: number;
  error?: string;
}> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: 'Supabase belum dikonfigurasi.' };
  }

  try {
    const compressed = await compressImageToWebP(file);
    const safeOrder = orderNumber.replace(/[^a-zA-Z0-9-_]/g, '');
    const storagePath = `${safeOrder}/${compressed.fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('payment-proofs')
      .upload(storagePath, compressed.blob, {
        contentType: 'image/webp',
        cacheControl: '31536000',
        upsert: false,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message };
    }

    const { data: publicData } = supabase.storage
      .from('payment-proofs')
      .getPublicUrl(storagePath);

    const { data: rpcRes, error: rpcError } = await supabase.rpc('submit_payment_proof', {
      p_order_number: orderNumber,
      p_proof_url: publicData.publicUrl,
    });

    if (rpcError) {
      return { ok: false, error: rpcError.message };
    }

    const parsed = rpcRes as { ok?: boolean; error?: string } | null;
    if (parsed && parsed.ok === false) {
      return { ok: false, error: parsed.error || 'Gagal menyimpan bukti transfer.' };
    }

    return {
      ok: true,
      url: publicData.publicUrl,
      originalSize: compressed.originalSize,
      compressedSize: compressed.compressedSize,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mengunggah bukti transfer.',
    };
  }
}

export async function syncMyAiQuotaToSupabase(
  userId: string,
  count: number,
  firstChatAtMs: number | null
): Promise<void> {
  if (!isSupabaseConfigured) return;
  await supabase
    .from('profiles')
    .update({
      ai_chat_count: Math.max(0, count),
      ai_first_chat_at: firstChatAtMs ? new Date(firstChatAtMs).toISOString() : null,
    })
    .eq('id', userId);
}

export async function adminFetchCustomerQuotas(): Promise<{
  customers: UserProfile[];
  error?: string;
}> {
  if (!isSupabaseConfigured) return { customers: [], error: 'Supabase belum terkonfigurasi.' };
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'customer')
    .order('created_at', { ascending: false });

  if (error) return { customers: [], error: error.message };

  return {
    customers: (data ?? []).map((row) => ({
      id: row.id,
      email: row.email,
      fullName: row.full_name ?? '',
      phoneWhatsapp: row.phone_whatsapp ?? null,
      role: (row.role as UserRole) ?? 'customer',
      defaultAddress: (row.default_address as ShippingAddress | null) ?? null,
      aiChatCount: typeof row.ai_chat_count === 'number' ? row.ai_chat_count : 0,
      aiFirstChatAt: row.ai_first_chat_at ?? null,
      aiQuotaResetAt: row.ai_quota_reset_at ?? null,
      createdAt: row.created_at,
    })),
  };
}

export async function adminResetCustomerAiQuota(
  userId: string
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from('profiles')
    .update({
      ai_chat_count: 0,
      ai_first_chat_at: null,
      ai_quota_reset_at: new Date().toISOString(),
    })
    .eq('id', userId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

const INSIGHTS_LOCAL_KEY = 'urbanstore_saved_ai_insights_v1';

function readLocalInsights(): AiReportInsight[] {
  try {
    const raw = localStorage.getItem(INSIGHTS_LOCAL_KEY);
    return raw ? (JSON.parse(raw) as AiReportInsight[]) : [];
  } catch {
    return [];
  }
}

function writeLocalInsights(items: AiReportInsight[]): void {
  try {
    localStorage.setItem(INSIGHTS_LOCAL_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

export async function adminFetchReportInsights(): Promise<AiReportInsight[]> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('ai_report_insights')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);

    if (!error && data) {
      const mapped: AiReportInsight[] = data.map((row) => ({
        id: row.id,
        periodId: row.period_id,
        periodLabel: row.period_label,
        insightText: row.insight_text,
        authorName: row.author_name,
        createdAt: row.created_at,
      }));
      writeLocalInsights(mapped);
      return mapped;
    }
  }
  return readLocalInsights();
}

export async function adminSaveReportInsight(input: {
  periodId: string;
  periodLabel: string;
  insightText: string;
  authorId?: string | null;
  authorName: string;
}): Promise<{ ok: boolean; item?: AiReportInsight; error?: string }> {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('ai_report_insights')
      .insert({
        period_id: input.periodId,
        period_label: input.periodLabel,
        insight_text: input.insightText,
        created_by: input.authorId ?? null,
        author_name: input.authorName,
      })
      .select('*')
      .single();

    if (!error && data) {
      const saved: AiReportInsight = {
        id: data.id,
        periodId: data.period_id,
        periodLabel: data.period_label,
        insightText: data.insight_text,
        authorName: data.author_name,
        createdAt: data.created_at,
      };
      writeLocalInsights([saved, ...readLocalInsights()]);
      return { ok: true, item: saved };
    }
  }

  // Local fallback if table not yet migrated
  const fallback: AiReportInsight = {
    id: `local-${Date.now()}`,
    periodId: input.periodId,
    periodLabel: input.periodLabel,
    insightText: input.insightText,
    authorName: input.authorName,
    createdAt: new Date().toISOString(),
  };
  writeLocalInsights([fallback, ...readLocalInsights()]);
  return { ok: true, item: fallback };
}

export async function adminDeleteReportInsight(id: string): Promise<{ ok: boolean }> {
  if (isSupabaseConfigured && !id.startsWith('local-')) {
    await supabase.from('ai_report_insights').delete().eq('id', id);
  }
  const filtered = readLocalInsights().filter((x) => x.id !== id);
  writeLocalInsights(filtered);
  return { ok: true };
}
