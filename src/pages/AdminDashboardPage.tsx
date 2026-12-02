import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Database, Package, RefreshCw, ShieldAlert, Sparkles, Tag } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { useStore } from '../context/StoreContext';
import { generateProductDescriptionAi } from '../services/aiAssistantService';
import {
  adminConfirmOrderPayment,
  adminCreateProduct,
  adminCreatePromoCode,
  adminDeleteProduct,
  adminFetchAllOrders,
  adminFetchCustomerQuotas,
  adminFetchProductEditLogs,
  adminFetchPromoCodes,
  adminResetCustomerAiQuota,
  adminToggleProductSoldOut,
  adminTogglePromoCode,
  adminUpdateOrderStatus,
  adminUpdateProduct,
  adminUpdateVariantStock,
  fetchCatalogFromSupabase,
  uploadProductImageToSupabase,
} from '../services/storeService';
import {
  OrderRecord,
  OrderStatus,
  Product,
  ProductEditLog,
  PromoCodeRecord,
  SilhouetteFit,
  UserProfile,
} from '../types';
import { formatIDR } from '../utils/format';

type AdminTab = 'overview' | 'orders' | 'inventory' | 'promos' | 'ai-quota';

const ORDER_STATUSES: OrderStatus[] = [
  'Menunggu Pembayaran',
  'Diproses Kurator',
  'Dikirim',
  'Selesai',
  'Dibatalkan',
];

interface AdminDashboardPageProps {
  section?: AdminTab;
}

const SIZE_PRESETS: Array<{
  size: string;
  chestOrWaistCm: number;
  lengthCm: number;
  shoulderOrOpeningCm: number;
}> = [
  { size: 'XS', chestOrWaistCm: 52, lengthCm: 65, shoulderOrOpeningCm: 46 },
  { size: 'S', chestOrWaistCm: 55, lengthCm: 68, shoulderOrOpeningCm: 48 },
  { size: 'M', chestOrWaistCm: 58, lengthCm: 71, shoulderOrOpeningCm: 50 },
  { size: 'L', chestOrWaistCm: 61, lengthCm: 74, shoulderOrOpeningCm: 52 },
  { size: 'XL', chestOrWaistCm: 64, lengthCm: 77, shoulderOrOpeningCm: 54 },
  { size: '2XL', chestOrWaistCm: 67, lengthCm: 79, shoulderOrOpeningCm: 56 },
];

const INITIAL_SIZE_STOCKS: Record<string, { enabled: boolean; stock: number }> = {
  XS: { enabled: false, stock: 5 },
  S: { enabled: true, stock: 10 },
  M: { enabled: true, stock: 10 },
  L: { enabled: true, stock: 10 },
  XL: { enabled: true, stock: 5 },
  '2XL': { enabled: false, stock: 5 },
};

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({ section = 'orders' }) => {
  const { isAuthenticated, isAdmin, isLoading, profile } = useAuth();
  const { isSupabaseSynced, dbSyncError, refreshCatalog, navigate, showToast } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>(section);

  useEffect(() => {
    setActiveTab(section);
  }, [section]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [promos, setPromos] = useState<PromoCodeRecord[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [productLogs, setProductLogs] = useState<ProductEditLog[]>([]);
  const [historyProductId, setHistoryProductId] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Order edits map
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [orderEdits, setOrderEdits] = useState<
    Record<string, { status: OrderStatus; trackingNumber: string }>
  >({});

  // Stock edits map (variantId -> number)
  const [stockEdits, setStockEdits] = useState<Record<string, number>>({});

  // New promo form
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoType, setNewPromoType] = useState<'percentage' | 'fixed'>('percentage');
  const [newPromoValue, setNewPromoValue] = useState('15');
  const [newPromoMin, setNewPromoMin] = useState('0');

  // New product form
  const [showCreateForm, setShowCreateForm] = useState(true);
  const [prodName, setProdName] = useState('');
  const [prodSku, setProdSku] = useState('');
  const [prodCategory, setProdCategory] = useState<'pria' | 'wanita' | 'unisex'>('pria');
  const [prodDept, setProdDept] = useState<
    'Outerwear' | 'T-Shirts & Tops' | 'Pants & Trousers' | 'Blazers & Tailoring'
  >('Outerwear');
  const [prodSubCategory, setProdSubCategory] = useState('');
  const [prodPrice, setProdPrice] = useState('249000');
  const [prodMaterial, setProdMaterial] = useState('');
  const [prodFitType, setProdFitType] = useState<SilhouetteFit>('Reguler');
  const [prodBestSeller, setProdBestSeller] = useState(false);
  const [prodColorName, setProdColorName] = useState('Onyx Black');
  const [prodColorHex, setProdColorHex] = useState('#111111');
  const [prodSpec, setProdSpec] = useState('');
  const [prodModelInfo, setProdModelInfo] = useState('');
  const [prodDescription, setProdDescription] = useState('');
  const [prodDetails, setProdDetails] = useState('');
  const [prodCare, setProdCare] = useState('');
  const [prodImages, setProdImages] = useState<string[]>([]);
  const [prodImageUrlInput, setProdImageUrlInput] = useState('');
  const [sizeStocks, setSizeStocks] =
    useState<Record<string, { enabled: boolean; stock: number }>>(INITIAL_SIZE_STOCKS);
  const [creatingProd, setCreatingProd] = useState(false);
  const [generatingCreateDesc, setGeneratingCreateDesc] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadInfo, setUploadInfo] = useState<string | null>(null);

  const resetCreateForm = () => {
    setProdName('');
    setProdSku('');
    setProdCategory('pria');
    setProdDept('Outerwear');
    setProdSubCategory('');
    setProdPrice('249000');
    setProdMaterial('');
    setProdFitType('Reguler');
    setProdBestSeller(false);
    setProdColorName('Onyx Black');
    setProdColorHex('#111111');
    setProdSpec('');
    setProdModelInfo('');
    setProdDescription('');
    setProdDetails('');
    setProdCare('');
    setProdImages([]);
    setProdImageUrlInput('');
    setSizeStocks(INITIAL_SIZE_STOCKS);
    setUploadInfo(null);
  };

  // Edit product state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editProdName, setEditProdName] = useState('');
  const [editProdSku, setEditProdSku] = useState('');
  const [editProdCategory, setEditProdCategory] = useState<'pria' | 'wanita' | 'unisex'>('pria');
  const [editProdDept, setEditProdDept] = useState<
    'Outerwear' | 'T-Shirts & Tops' | 'Pants & Trousers' | 'Blazers & Tailoring'
  >('Outerwear');
  const [editProdSubCategory, setEditProdSubCategory] = useState('');
  const [editProdPrice, setEditProdPrice] = useState('');
  const [editProdMaterial, setEditProdMaterial] = useState('');
  const [editProdFitType, setEditProdFitType] = useState<SilhouetteFit>('Reguler');
  const [editProdBestSeller, setEditProdBestSeller] = useState(false);
  const [editProdColorName, setEditProdColorName] = useState('Onyx Black');
  const [editProdColorHex, setEditProdColorHex] = useState('#111111');
  const [editProdSpec, setEditProdSpec] = useState('');
  const [editProdModelInfo, setEditProdModelInfo] = useState('');
  const [editProdDescription, setEditProdDescription] = useState('');
  const [editProdDetails, setEditProdDetails] = useState('');
  const [editProdCare, setEditProdCare] = useState('');
  const [editProdImages, setEditProdImages] = useState<string[]>([]);
  const [editSizeStocks, setEditSizeStocks] =
    useState<Record<string, { enabled: boolean; stock: number }>>(INITIAL_SIZE_STOCKS);
  const [savingEditProd, setSavingEditProd] = useState(false);
  const [generatingEditDesc, setGeneratingEditDesc] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const [ordersRes, catalogRes, promosRes, customersRes, logsRes] = await Promise.all([
        adminFetchAllOrders(),
        fetchCatalogFromSupabase(true),
        adminFetchPromoCodes(),
        adminFetchCustomerQuotas(),
        adminFetchProductEditLogs(),
      ]);

      setCustomers(customersRes.customers);
      setProductLogs(logsRes.logs);

      setOrders(ordersRes.orders);
      const nextOrderEdits: Record<string, { status: OrderStatus; trackingNumber: string }> = {};
      for (const o of ordersRes.orders) {
        if (o.id) {
          nextOrderEdits[o.id] = {
            status: o.status,
            trackingNumber: o.trackingNumber ?? '',
          };
        }
      }
      setOrderEdits(nextOrderEdits);

      if (catalogRes.ok) {
        setAdminProducts(catalogRes.products);
        const nextStock: Record<string, number> = {};
        for (const p of catalogRes.products) {
          for (const v of p.variants) {
            if (v.id) nextStock[v.id] = v.stock;
          }
        }
        setStockEdits(nextStock);
      }

      setPromos(promosRes.promos);
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin && isSupabaseSynced) {
      loadAdminData();
    }
  }, [isAdmin, isSupabaseSynced, loadAdminData]);

  const stats = useMemo(() => {
    const totalRevenue = orders
      .filter((o) => o.status !== 'Dibatalkan')
      .reduce((sum, o) => sum + o.total, 0);
    const pendingOrders = orders.filter(
      (o) => o.status === 'Menunggu Pembayaran' || o.status === 'Diproses Kurator'
    ).length;
    const lowStockCount = adminProducts.reduce(
      (count, p) => count + p.variants.filter((v) => v.stock <= 3).length,
      0
    );
    return {
      totalOrders: orders.length,
      pendingOrders,
      totalRevenue,
      lowStockCount,
    };
  }, [adminProducts, orders]);

  if (isLoading) {
    return (
      <div className="py-24 text-center text-[12px] uppercase tracking-widest text-muted-slate">
        Memverifikasi hak akses...
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center">
        <ShieldAlert className="w-10 h-10 text-terracotta mx-auto mb-4 stroke-[1.25]" />
        <h1 className="font-editorial text-3xl uppercase text-ink mb-3">
          Login Diperlukan.
        </h1>
        <p className="text-[14px] text-muted-slate mb-6">
          Masuk dengan akun berstatus Admin untuk mengelola pesanan, stok produk, dan promo.
        </p>
        <button
          type="button"
          onClick={() => navigate({ page: 'login' })}
          className="px-8 py-3.5 bg-ink text-canvas text-[12px] font-semibold uppercase tracking-widest cursor-pointer"
        >
          Masuk ke Portal ↗
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center">
        <ShieldAlert className="w-10 h-10 text-terracotta mx-auto mb-4 stroke-[1.25]" />
        <span className="text-[11px] font-semibold uppercase tracking-widest text-terracotta block mb-2">
          403 · Akses Ditolak
        </span>
        <h1 className="font-editorial text-3xl uppercase text-ink mb-3">
          Area Khusus Admin / Kurator.
        </h1>
        <p className="text-[14px] text-muted-slate mb-6">
          Akun lo ({profile?.email}) saat ini memiliki role <strong>{profile?.role}</strong>.
          Halaman ini hanya dapat diakses oleh akun dengan role <strong>admin</strong>.
        </p>
        <button
          type="button"
          onClick={() => navigate({ page: 'home' })}
          className="px-8 py-3.5 bg-ink text-canvas text-[12px] font-semibold uppercase tracking-widest cursor-pointer"
        >
          Balik ke Home ↗
        </button>
      </div>
    );
  }

  const handleSaveOrder = async (orderId: string) => {
    const edit = orderEdits[orderId];
    if (!edit) return;
    const res = await adminUpdateOrderStatus(orderId, edit.status, edit.trackingNumber);
    if (res.ok) {
      showToast('Status pesanan & nomor resi berhasil disimpan!', 'success');
      await loadAdminData();
    } else {
      showToast(res.error || 'Gagal memperbarui pesanan.', 'error');
    }
  };

  const handleSaveVariantStock = async (
    variantId: string,
    productId: string,
    sizeLabel?: string
  ) => {
    const nextStock = stockEdits[variantId] ?? 0;
    const res = await adminUpdateVariantStock(variantId, nextStock, productId, sizeLabel, {
      id: profile?.id,
      name: profile?.fullName || profile?.email || 'Admin',
      email: profile?.email,
    });
    if (res.ok) {
      showToast('Stok varian berhasil diperbarui!', 'success');
      await Promise.all([loadAdminData(), refreshCatalog()]);
    } else {
      showToast(res.error || 'Gagal memperbarui stok.', 'error');
    }
  };

  const handleToggleSoldOut = async (productId: string, current: boolean) => {
    const res = await adminToggleProductSoldOut(productId, !current);
    if (res.ok) {
      showToast('Status ketersediaan produk diperbarui.', 'success');
      await Promise.all([loadAdminData(), refreshCatalog()]);
    } else {
      showToast(res.error || 'Gagal mengubah status.', 'error');
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromoCode.trim()) return;
    const res = await adminCreatePromoCode({
      code: newPromoCode,
      discountType: newPromoType,
      discountValue: Number(newPromoValue) || 10,
      minSubtotal: Number(newPromoMin) || 0,
    });
    if (res.ok) {
      showToast(`Kode promo ${newPromoCode.toUpperCase()} dibuat!`, 'success');
      setNewPromoCode('');
      await loadAdminData();
    } else {
      showToast(res.error || 'Gagal membuat kode promo.', 'error');
    }
  };

  const handleTogglePromo = async (code: string, currentActive: boolean) => {
    const res = await adminTogglePromoCode(code, !currentActive);
    if (res.ok) {
      showToast(`Status promo ${code} diperbarui.`, 'info');
      await loadAdminData();
    }
  };

  const visibleOrders =
    statusFilter === 'ALL' ? orders : orders.filter((o) => o.status === statusFilter);

  return (
    <div className="w-full bg-canvas py-10 lg:py-14">
      <div className="max-w-[1440px] mx-auto px-4 lg:px-12">
        {/* Header */}
        <div className="border-b border-hairline pb-6 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-terracotta block mb-1">
              Curator Operations · Role: Admin
            </span>
            <h1 className="font-editorial text-3xl sm:text-4xl uppercase text-ink">
              UrbanStore Admin Dashboard
            </h1>
          </div>

          <button
            type="button"
            onClick={loadAdminData}
            disabled={loadingData}
            className="px-4 py-2.5 border border-ink text-[11px] font-semibold uppercase tracking-widest text-ink hover:bg-ink hover:text-canvas transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span>Sinkron Ulang DB</span>
          </button>
        </div>

        {/* Supabase Schema Warning Banner if DB not yet initialized */}
        {!isSupabaseSynced && (
          <div className="mb-8 border border-terracotta bg-surface-alt p-5 flex items-start gap-4">
            <AlertTriangle className="w-5 h-5 text-terracotta shrink-0 mt-0.5" />
            <div className="text-[13px] space-y-1">
              <p className="font-semibold text-ink uppercase tracking-wider text-[12px]">
                Database Supabase Belum Diinisialisasi / Tabel Belum Ditemukan
              </p>
              <p className="text-muted-slate">
                Jalankan file <code>supabase/schema.sql</code> dan <code>supabase/seed.sql</code> di
                Supabase Dashboard → SQL Editor terlebih dahulu untuk mengaktifkan data produk,
                pesanan, dan stok riil.
                {dbSyncError ? ` (Detail: ${dbSyncError})` : ''}
              </p>
            </div>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="border border-hairline bg-surface-alt p-5">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block mb-1">
              Total Pesanan
            </span>
            <p className="font-editorial text-3xl text-ink tabular-nums">{stats.totalOrders}</p>
          </div>
          <div className="border border-hairline bg-surface-alt p-5">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block mb-1">
              Perlu Diproses
            </span>
            <p className="font-editorial text-3xl text-terracotta tabular-nums">
              {stats.pendingOrders}
            </p>
          </div>
          <div className="border border-hairline bg-surface-alt p-5">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block mb-1">
              Total Omzet
            </span>
            <p className="font-editorial text-2xl sm:text-3xl text-ink tabular-nums">
              {formatIDR(stats.totalRevenue)}
            </p>
          </div>
          <div className="border border-hairline bg-surface-alt p-5">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block mb-1">
              Varian Stok Kritis (≤3)
            </span>
            <p className="font-editorial text-3xl text-ink tabular-nums">{stats.lowStockCount}</p>
          </div>
        </div>

        {/* Admin Tabs */}
        <div className="flex flex-wrap border-b border-hairline mb-8 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`px-5 py-3 text-[12px] font-semibold uppercase tracking-widest inline-flex items-center gap-2 cursor-pointer border-b-2 transition-colors ${
              activeTab === 'orders'
                ? 'border-ink text-ink'
                : 'border-transparent text-muted-slate hover:text-ink'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Pesanan ({orders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`px-5 py-3 text-[12px] font-semibold uppercase tracking-widest inline-flex items-center gap-2 cursor-pointer border-b-2 transition-colors ${
              activeTab === 'inventory'
                ? 'border-ink text-ink'
                : 'border-transparent text-muted-slate hover:text-ink'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>Inventori &amp; Stok ({adminProducts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('promos')}
            className={`px-5 py-3 text-[12px] font-semibold uppercase tracking-widest inline-flex items-center gap-2 cursor-pointer border-b-2 transition-colors ${
              activeTab === 'promos'
                ? 'border-ink text-ink'
                : 'border-transparent text-muted-slate hover:text-ink'
            }`}
          >
            <Tag className="w-4 h-4" />
            <span>Kode Promo ({promos.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ai-quota')}
            className={`px-5 py-3 text-[12px] font-semibold uppercase tracking-widest inline-flex items-center gap-2 cursor-pointer border-b-2 transition-colors ${
              activeTab === 'ai-quota'
                ? 'border-ink text-ink'
                : 'border-transparent text-muted-slate hover:text-ink'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Kuota AI ({customers.length})</span>
          </button>
        </div>

        {/* TAB 1: ORDERS */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', ...ORDER_STATUSES] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider border cursor-pointer ${
                    statusFilter === st
                      ? 'bg-ink text-canvas border-ink'
                      : 'bg-canvas text-muted-slate border-hairline hover:border-ink'
                  }`}
                >
                  {st === 'ALL' ? 'Semua Status' : st}
                </button>
              ))}
            </div>

            {visibleOrders.length === 0 ? (
              <div className="border border-hairline bg-surface-alt p-10 text-center text-[13px] text-muted-slate">
                Belum ada pesanan di kategori status ini.
              </div>
            ) : (
              <div className="space-y-4">
                {visibleOrders.map((order) => {
                  const oid = order.id || order.orderNumber;
                  const edit = orderEdits[oid] || {
                    status: order.status,
                    trackingNumber: order.trackingNumber ?? '',
                  };

                  return (
                    <div key={oid} className="border border-hairline bg-canvas p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-3">
                        <div>
                          <span className="font-semibold text-ink text-[14px] tabular-nums">
                            #{order.orderNumber}
                          </span>
                          <span className="text-[12px] text-muted-slate ml-3">
                            {new Date(order.createdAt).toLocaleString('id-ID')}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest border ${
                              order.isPaid
                                ? 'bg-emerald-700 text-canvas border-emerald-700'
                                : 'bg-surface-alt text-terracotta border-terracotta'
                            }`}
                          >
                            {order.isPaid ? 'LUNAS' : 'BELUM LUNAS'}
                          </span>
                          <span className="text-[15px] font-semibold text-ink tabular-nums">
                            {formatIDR(order.total)}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-[13px]">
                        <div className="lg:col-span-5 space-y-1">
                          <p className="font-semibold text-ink">
                            {order.customer.fullName} · {order.customer.whatsapp}
                          </p>
                          <p className="text-muted-slate">{order.customer.email}</p>
                          <p className="text-muted-slate">
                            {order.customer.address}, Kec. {order.customer.district},{' '}
                            {order.customer.city}, {order.customer.province}{' '}
                            {order.customer.postalCode}
                          </p>
                          {order.paymentProofUrl && (
                            <div className="pt-2 flex items-center gap-2.5">
                              <img
                                src={order.paymentProofUrl}
                                alt="Bukti Transfer"
                                className="w-12 h-12 object-cover border border-hairline shrink-0"
                              />
                              <a
                                href={order.paymentProofUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[11px] font-semibold uppercase tracking-wider text-terracotta underline"
                              >
                                Lihat Bukti Transfer ↗
                              </a>
                            </div>
                          )}
                        </div>

                        <div className="lg:col-span-4 space-y-1">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-slate block">
                            Item ({order.items.length}) · {order.shippingMethod.name}
                          </span>
                          {order.items.map((item) => (
                            <p key={`${item.productId}-${item.size}`} className="text-ink">
                              {item.name} ({item.size}, {item.colorName}) ×{item.quantity}
                            </p>
                          ))}
                          {!order.isPaid && order.status === 'Menunggu Pembayaran' && order.id && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await adminConfirmOrderPayment(order.id!);
                                if (res.ok) {
                                  showToast(`Pembayaran #${order.orderNumber} dikonfirmasi LUNAS!`, 'success');
                                  await loadAdminData();
                                } else {
                                  showToast(res.error || 'Gagal konfirmasi pembayaran.', 'error');
                                }
                              }}
                              className="mt-2 px-3 py-1.5 bg-emerald-700 text-canvas text-[10px] font-semibold uppercase tracking-widest hover:bg-emerald-800 cursor-pointer"
                            >
                              Konfirmasi Pembayaran (Lunas)
                            </button>
                          )}
                        </div>

                        <div className="lg:col-span-3 space-y-2">
                          <select
                            value={edit.status}
                            onChange={(e) =>
                              setOrderEdits((prev) => ({
                                ...prev,
                                [oid]: { ...edit, status: e.target.value as OrderStatus },
                              }))
                            }
                            className="w-full h-9 px-2.5 border border-hairline bg-canvas text-[12px] font-semibold text-ink"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            placeholder="Input No. Resi (AWB)..."
                            value={edit.trackingNumber}
                            onChange={(e) =>
                              setOrderEdits((prev) => ({
                                ...prev,
                                [oid]: { ...edit, trackingNumber: e.target.value },
                              }))
                            }
                            className="w-full h-9 px-2.5 border border-hairline bg-canvas text-[12px] text-ink"
                          />
                          {order.id && (
                            <button
                              type="button"
                              onClick={() => handleSaveOrder(order.id!)}
                              className="w-full h-9 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-widest hover:bg-neutral-800 cursor-pointer inline-flex items-center justify-center gap-1.5"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Simpan Update</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: INVENTORY */}
        {activeTab === 'inventory' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-[12px] font-semibold uppercase tracking-widest text-muted-slate">
                Manajemen Produk &amp; Stok ({adminProducts.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateForm((v) => !v)}
                className="px-4 py-2 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-widest hover:bg-neutral-800 cursor-pointer"
              >
                {showCreateForm ? 'Tutup Form' : '+ Tambah Produk Baru'}
              </button>
            </div>

            {showCreateForm && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!prodName.trim()) return;
                  const activeVariants = SIZE_PRESETS.filter((p) => sizeStocks[p.size]?.enabled).map(
                    (p) => ({
                      ...p,
                      stock: Math.max(0, Number(sizeStocks[p.size]?.stock) || 0),
                    })
                  );
                  if (activeVariants.length === 0) {
                    showToast('Pilih minimal 1 ukuran (XS - 2XL).', 'error');
                    return;
                  }

                  setCreatingProd(true);
                  const careList = prodCare
                    .split('\n')
                    .map((line) => line.trim())
                    .filter(Boolean);

                  const res = await adminCreateProduct({
                    name: prodName,
                    sku: prodSku,
                    category: prodCategory,
                    department: prodDept,
                    subCategory: prodSubCategory,
                    price: Number(prodPrice) || 0,
                    material: prodMaterial,
                    fitType: prodFitType,
                    isBestSeller: prodBestSeller,
                    colorName: prodColorName,
                    colorHex: prodColorHex,
                    shortSpec: prodSpec,
                    modelInfo: prodModelInfo,
                    description: prodDescription,
                    productDetails: prodDetails,
                    careInstructions: careList.length > 0 ? careList : undefined,
                    images: prodImages,
                    sizes: activeVariants,
                  });
                  setCreatingProd(false);
                  if (res.ok) {
                    showToast('Produk baru berhasil disimpan ke database!', 'success');
                    resetCreateForm();
                    await loadAdminData();
                    await refreshCatalog();
                  } else {
                    showToast(res.error || 'Gagal menambah produk.', 'error');
                  }
                }}
                className="border border-hairline bg-surface-alt p-5 sm:p-6 space-y-5"
              >
                <div className="flex items-center justify-between border-b border-hairline pb-3">
                  <h3 className="text-[12px] font-semibold uppercase tracking-widest text-ink">
                    + Tambah Produk Baru
                  </h3>
                  <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={prodBestSeller}
                      onChange={(e) => setProdBestSeller(e.target.checked)}
                      className="accent-ink w-4 h-4"
                    />
                    <span>Best Seller (Opsional)</span>
                  </label>
                </div>

                {/* Row 1: Nama, SKU, Harga, Kategori */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      Nama Produk *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Boxy Heavyweight Jacket"
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      SKU *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: US-JKT-001"
                      value={prodSku}
                      onChange={(e) => setProdSku(e.target.value)}
                      className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] text-ink uppercase"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      Harga (IDR) *
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      placeholder="249000"
                      value={prodPrice}
                      onChange={(e) => setProdPrice(e.target.value)}
                      className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] text-ink tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      Kategori *
                    </label>
                    <select
                      value={prodCategory}
                      onChange={(e) => setProdCategory(e.target.value as 'pria' | 'wanita' | 'unisex')}
                      className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                    >
                      <option value="pria">Pria</option>
                      <option value="wanita">Wanita</option>
                      <option value="unisex">Unisex</option>
                    </select>
                  </div>
                </div>

                {/* Row 2: Departemen, Sub Kategori, Bahan Utama, Jenis Ukuran */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      Departemen *
                    </label>
                    <select
                      value={prodDept}
                      onChange={(e) =>
                        setProdDept(
                          e.target.value as
                            | 'Outerwear'
                            | 'T-Shirts & Tops'
                            | 'Pants & Trousers'
                            | 'Blazers & Tailoring'
                        )
                      }
                      className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                    >
                      <option value="Outerwear">Outerwear</option>
                      <option value="T-Shirts & Tops">T-Shirts &amp; Tops</option>
                      <option value="Pants & Trousers">Pants &amp; Trousers</option>
                      <option value="Blazers & Tailoring">Blazers &amp; Tailoring</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      Sub Kategori / Jenis Setelan *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Setelan Workwear / Blazer Set"
                      value={prodSubCategory}
                      onChange={(e) => setProdSubCategory(e.target.value)}
                      className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      Bahan Utama Setelan *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: 100% Cotton Twill 290 GSM"
                      value={prodMaterial}
                      onChange={(e) => setProdMaterial(e.target.value)}
                      className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      Jenis Ukuran (Fit) *
                    </label>
                    <select
                      value={prodFitType}
                      onChange={(e) => setProdFitType(e.target.value as SilhouetteFit)}
                      className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                    >
                      <option value="Reguler">Reguler</option>
                      <option value="Slim Fit">Slim Fit</option>
                      <option value="Fit">Fit</option>
                      <option value="Oversize">Oversize</option>
                      <option value="Boxy Fit">Boxy Fit</option>
                      <option value="Relaxed Wide">Relaxed Wide</option>
                      <option value="Cropped Hem">Cropped Hem</option>
                      <option value="Tailored Relaxed">Tailored Relaxed</option>
                    </select>
                  </div>
                </div>

                {/* Row 3: Nama Warna, Subtitle Hashtag, Info Model */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      Nama Warna *
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={prodColorHex}
                        onChange={(e) => setProdColorHex(e.target.value)}
                        className="w-10 h-10 p-1 bg-canvas border border-hairline cursor-pointer shrink-0"
                        title="Pilih Kode Warna"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Contoh: Onyx Black"
                        value={prodColorName}
                        onChange={(e) => setProdColorName(e.target.value)}
                        className="flex-1 h-10 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      Subtitle Singkat / Hashtag *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: #OversizeFit #UrbanClean"
                      value={prodSpec}
                      onChange={(e) => setProdSpec(e.target.value)}
                      className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      Info Model
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: Tinggi model 175 cm, BB 65 kg memakai size L"
                      value={prodModelInfo}
                      onChange={(e) => setProdModelInfo(e.target.value)}
                      className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                    />
                  </div>
                </div>

                {/* Row 4: Upload Foto Maks 5 (Auto Compress WebP Max 5MB) */}
                <div className="border border-hairline bg-canvas p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-ink block">
                        Foto Produk ({prodImages.length}/5) · Auto Compress WebP (Max 5 MB)
                      </span>
                      {uploadInfo && (
                        <p className="text-[11px] text-emerald-700 font-medium mt-0.5">{uploadInfo}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        className={`h-9 px-3.5 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-wider inline-flex items-center cursor-pointer ${
                          prodImages.length >= 5 || uploadingImage ? 'opacity-50 pointer-events-none' : 'hover:bg-neutral-800'
                        }`}
                      >
                        <span>
                          {uploadingImage ? 'Mengompres WebP...' : '+ Upload Foto (Max 5)'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          disabled={uploadingImage || prodImages.length >= 5}
                          className="hidden"
                          onChange={async (e) => {
                            const files = Array.from(e.target.files ?? []).slice(
                              0,
                              5 - prodImages.length
                            );
                            if (files.length === 0) return;
                            setUploadingImage(true);
                            setUploadInfo(null);
                            for (const file of files) {
                              const res = await uploadProductImageToSupabase(file);
                              if (res.ok && res.url) {
                                setProdImages((prev) => [...prev, res.url!].slice(0, 5));
                                const origKb = Math.round((res.originalSize ?? 0) / 1024);
                                const compKb = Math.round((res.compressedSize ?? 0) / 1024);
                                setUploadInfo(`Terakhir dikompres ke WebP (${origKb} KB → ${compKb} KB)`);
                              } else {
                                showToast(res.error || 'Gagal upload gambar.', 'error');
                              }
                            }
                            setUploadingImage(false);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          placeholder="Atau URL foto..."
                          value={prodImageUrlInput}
                          onChange={(e) => setProdImageUrlInput(e.target.value)}
                          className="h-9 px-2.5 bg-surface-alt border border-hairline text-[12px] text-ink w-40"
                        />
                        <button
                          type="button"
                          disabled={!prodImageUrlInput.trim() || prodImages.length >= 5}
                          onClick={() => {
                            if (!prodImageUrlInput.trim()) return;
                            setProdImages((prev) => [...prev, prodImageUrlInput.trim()].slice(0, 5));
                            setProdImageUrlInput('');
                          }}
                          className="h-9 px-2.5 border border-hairline text-[11px] font-semibold uppercase hover:border-ink disabled:opacity-40 cursor-pointer"
                        >
                          Tambah
                        </button>
                      </div>
                    </div>
                  </div>

                  {prodImages.length > 0 && (
                    <div className="flex flex-wrap gap-3">
                      {prodImages.map((url, idx) => (
                        <div key={`${url}-${idx}`} className="relative w-20 h-24 border border-hairline bg-studio-gray">
                          <img src={url} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setProdImages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="absolute -top-2 -right-2 w-5 h-5 bg-ink text-canvas text-[10px] font-bold flex items-center justify-center cursor-pointer"
                            title="Hapus foto"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Row 5: Pilihan Ukuran XS - 2XL & Stok Awal */}
                <div className="border border-hairline bg-canvas p-4 space-y-3">
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-ink block">
                    Pilihan Ukuran (XS – 2XL) &amp; Stok Awal *
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                    {SIZE_PRESETS.map((preset) => {
                      const state = sizeStocks[preset.size] || { enabled: false, stock: 0 };
                      return (
                        <div
                          key={preset.size}
                          className={`p-2.5 border space-y-2 ${
                            state.enabled ? 'border-ink bg-surface-alt' : 'border-hairline bg-canvas opacity-70'
                          }`}
                        >
                          <label className="flex items-center gap-2 text-[12px] font-semibold text-ink cursor-pointer">
                            <input
                              type="checkbox"
                              checked={state.enabled}
                              onChange={(e) =>
                                setSizeStocks((prev) => ({
                                  ...prev,
                                  [preset.size]: { ...state, enabled: e.target.checked },
                                }))
                              }
                              className="accent-ink"
                            />
                            <span>{preset.size}</span>
                          </label>
                          <input
                            type="number"
                            min={0}
                            disabled={!state.enabled}
                            value={state.stock}
                            onChange={(e) =>
                              setSizeStocks((prev) => ({
                                ...prev,
                                [preset.size]: {
                                  ...state,
                                  stock: Math.max(0, Number(e.target.value)),
                                },
                              }))
                            }
                            placeholder="Stok"
                            className="w-full h-8 px-2 bg-canvas border border-hairline text-[12px] text-center tabular-nums disabled:opacity-50"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Row 6: Deskripsi Rinci, Detail Produk, Cara Merawat (Opsional) */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate">
                        Deskripsi Produk Rinci *
                      </label>
                      <button
                        type="button"
                        disabled={generatingCreateDesc}
                        onClick={async () => {
                          if (!prodName.trim()) {
                            showToast('Isi Nama Produk dulu sebelum generate deskripsi AI.', 'error');
                            return;
                          }
                          setGeneratingCreateDesc(true);
                          const activeSizes = SIZE_PRESETS.filter(
                            (p) => sizeStocks[p.size]?.enabled
                          ).map((p) => p.size);
                          const res = await generateProductDescriptionAi({
                            name: prodName,
                            price: Number(prodPrice) || undefined,
                            category: prodCategory,
                            department: prodDept,
                            subCategory: prodSubCategory,
                            material: prodMaterial,
                            fitType: prodFitType,
                            colorName: prodColorName,
                            shortSpec: prodSpec,
                            productDetails: prodDetails,
                            modelInfo: prodModelInfo,
                            sizes: activeSizes,
                          });
                          setGeneratingCreateDesc(false);
                          if (res.ok) {
                            setProdDescription(res.description);
                            showToast('Deskripsi produk berhasil dibuat oleh AI!', 'success');
                          } else {
                            showToast(res.error, 'error');
                          }
                        }}
                        className="px-2 py-0.5 bg-ink text-canvas text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1 hover:bg-neutral-800 disabled:bg-neutral-400 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3 text-terracotta" />
                        <span>{generatingCreateDesc ? 'Generating...' : 'Generate AI'}</span>
                      </button>
                    </div>
                    <textarea
                      required
                      rows={3}
                      placeholder="Jelaskan siluet, kenyamanan, dan kegunaan setelan secara rinci..."
                      value={prodDescription}
                      onChange={(e) => setProdDescription(e.target.value)}
                      className="w-full p-3 bg-canvas border border-hairline text-[13px] text-ink"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      Detail Produk
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Contoh: Jahitan double-stitch, kancing YKK, 2 saku depan..."
                      value={prodDetails}
                      onChange={(e) => setProdDetails(e.target.value)}
                      className="w-full p-3 bg-canvas border border-hairline text-[13px] text-ink"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate block mb-1">
                      Cara Merawat Setelan (Opsional, 1 per baris)
                    </label>
                    <textarea
                      rows={3}
                      placeholder={'Cuci air dingin mode lembut\nJangan gunakan pemutih\nSetrika suhu sedang'}
                      value={prodCare}
                      onChange={(e) => setProdCare(e.target.value)}
                      className="w-full p-3 bg-canvas border border-hairline text-[13px] text-ink"
                    />
                  </div>
                </div>

                {/* Action Buttons: Simpan & Batal */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={creatingProd}
                    className="px-6 py-2.5 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-widest hover:bg-neutral-800 disabled:bg-neutral-400 cursor-pointer"
                  >
                    {creatingProd ? 'Menyimpan...' : 'Simpan Produk ke Database'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetCreateForm();
                      setShowCreateForm(false);
                    }}
                    className="px-6 py-2.5 border border-hairline bg-canvas text-ink text-[11px] font-semibold uppercase tracking-widest hover:border-ink cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </form>
            )}

            {adminProducts.length === 0 ? (
              <div className="border border-hairline bg-surface-alt p-10 text-center text-[13px] text-muted-slate">
                Belum ada produk di database. Gunakan form di atas untuk menambahkan produk real pertama.
              </div>
            ) : (
              adminProducts.map((prod) => {
                const logsForProduct = productLogs.filter((l) => l.productId === prod.id);
                const isEditing = editingProductId === prod.id;
                const isHistoryOpen = historyProductId === prod.id;

                return (
                  <div key={prod.id} className="border border-hairline bg-canvas p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-hairline">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-slate">
                          {prod.sku ? `${prod.sku} · ` : ''}{prod.lookNumber} · {prod.department}
                          {prod.isBestSeller ? ' · BEST SELLER' : ''}
                        </span>
                        <h3 className="text-[16px] font-semibold text-ink">
                          {prod.name} — {formatIDR(prod.price)}
                        </h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingProductId(null);
                            } else {
                              setEditingProductId(prod.id);
                              setEditProdName(prod.name);
                              setEditProdSku(prod.sku ?? '');
                              setEditProdCategory(prod.category);
                              setEditProdDept(prod.department);
                              setEditProdSubCategory(prod.subCategory ?? prod.department);
                              setEditProdPrice(String(prod.price));
                              setEditProdMaterial(prod.material);
                              setEditProdFitType(prod.fitType);
                              setEditProdBestSeller(Boolean(prod.isBestSeller));
                              setEditProdColorName(prod.colors[0]?.name ?? 'Onyx Black');
                              setEditProdColorHex(prod.colors[0]?.hex ?? '#111111');
                              setEditProdSpec(prod.shortSpec);
                              setEditProdModelInfo(prod.modelInfo ?? '');
                              setEditProdDescription(prod.description);
                              setEditProdDetails(prod.productDetails ?? '');
                              setEditProdCare((prod.careInstructions ?? []).join('\n'));
                              setEditProdImages(prod.images ?? []);
                              const nextEditSizes: Record<string, { enabled: boolean; stock: number }> = {};
                              for (const preset of SIZE_PRESETS) {
                                const found = prod.variants.find((v) => v.size === preset.size);
                                nextEditSizes[preset.size] = found
                                  ? { enabled: true, stock: found.stock }
                                  : { enabled: false, stock: 0 };
                              }
                              setEditSizeStocks(nextEditSizes);
                            }
                          }}
                          className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider border border-hairline bg-surface-alt text-ink hover:border-ink cursor-pointer"
                        >
                          {isEditing ? 'Tutup Edit' : 'Edit Produk'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setHistoryProductId(isHistoryOpen ? null : prod.id)
                          }
                          className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider border border-hairline bg-canvas text-ink hover:border-ink cursor-pointer"
                        >
                          Riwayat ({logsForProduct.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSoldOut(prod.id, Boolean(prod.isSoldOut))}
                          className={`px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider border cursor-pointer ${
                            prod.isSoldOut
                              ? 'bg-terracotta text-canvas border-terracotta'
                              : 'bg-surface-alt text-ink border-hairline hover:border-ink'
                          }`}
                        >
                          {prod.isSoldOut ? 'Status: Habis Duluan' : 'Status: Tersedia'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Hapus produk "${prod.name}"?`)) return;
                            const res = await adminDeleteProduct(prod.id);
                            if (res.ok) {
                              showToast('Produk berhasil dihapus.', 'success');
                              await Promise.all([loadAdminData(), refreshCatalog()]);
                            } else {
                              showToast(res.error || 'Gagal menghapus produk.', 'error');
                            }
                          }}
                          className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider border border-hairline text-terracotta hover:border-terracotta cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="border border-ink bg-surface-alt p-4 sm:p-5 space-y-4">
                        <div className="flex items-center justify-between border-b border-hairline pb-2.5">
                          <span className="text-[11px] font-semibold uppercase tracking-widest text-ink">
                            Edit Semua Detail Produk
                          </span>
                          <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-ink cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editProdBestSeller}
                              onChange={(e) => setEditProdBestSeller(e.target.checked)}
                              className="accent-ink w-4 h-4"
                            />
                            <span>Best Seller</span>
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          <input
                            type="text"
                            value={editProdName}
                            onChange={(e) => setEditProdName(e.target.value)}
                            placeholder="Nama Produk *"
                            className="h-9 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                          />
                          <input
                            type="text"
                            value={editProdSku}
                            onChange={(e) => setEditProdSku(e.target.value)}
                            placeholder="SKU"
                            className="h-9 px-3 bg-canvas border border-hairline text-[13px] text-ink uppercase"
                          />
                          <input
                            type="number"
                            min={0}
                            value={editProdPrice}
                            onChange={(e) => setEditProdPrice(e.target.value)}
                            placeholder="Harga"
                            className="h-9 px-3 bg-canvas border border-hairline text-[13px] text-ink tabular-nums"
                          />
                          <select
                            value={editProdCategory}
                            onChange={(e) => setEditProdCategory(e.target.value as 'pria' | 'wanita' | 'unisex')}
                            className="h-9 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                          >
                            <option value="pria">Pria</option>
                            <option value="wanita">Wanita</option>
                            <option value="unisex">Unisex</option>
                          </select>
                          <select
                            value={editProdDept}
                            onChange={(e) =>
                              setEditProdDept(
                                e.target.value as
                                  | 'Outerwear'
                                  | 'T-Shirts & Tops'
                                  | 'Pants & Trousers'
                                  | 'Blazers & Tailoring'
                              )
                            }
                            className="h-9 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                          >
                            <option value="Outerwear">Outerwear</option>
                            <option value="T-Shirts & Tops">T-Shirts &amp; Tops</option>
                            <option value="Pants & Trousers">Pants &amp; Trousers</option>
                            <option value="Blazers & Tailoring">Blazers &amp; Tailoring</option>
                          </select>
                          <input
                            type="text"
                            value={editProdSubCategory}
                            onChange={(e) => setEditProdSubCategory(e.target.value)}
                            placeholder="Sub Kategori Setelan"
                            className="h-9 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                          />
                          <input
                            type="text"
                            value={editProdMaterial}
                            onChange={(e) => setEditProdMaterial(e.target.value)}
                            placeholder="Bahan Utama"
                            className="h-9 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                          />
                          <select
                            value={editProdFitType}
                            onChange={(e) => setEditProdFitType(e.target.value as SilhouetteFit)}
                            className="h-9 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                          >
                            <option value="Reguler">Reguler</option>
                            <option value="Slim Fit">Slim Fit</option>
                            <option value="Fit">Fit</option>
                            <option value="Oversize">Oversize</option>
                            <option value="Boxy Fit">Boxy Fit</option>
                            <option value="Relaxed Wide">Relaxed Wide</option>
                            <option value="Cropped Hem">Cropped Hem</option>
                            <option value="Tailored Relaxed">Tailored Relaxed</option>
                          </select>
                          <div className="flex gap-2">
                            <input
                              type="color"
                              value={editProdColorHex}
                              onChange={(e) => setEditProdColorHex(e.target.value)}
                              className="w-9 h-9 p-1 bg-canvas border border-hairline cursor-pointer shrink-0"
                            />
                            <input
                              type="text"
                              value={editProdColorName}
                              onChange={(e) => setEditProdColorName(e.target.value)}
                              placeholder="Nama Warna"
                              className="flex-1 h-9 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                            />
                          </div>
                          <input
                            type="text"
                            value={editProdSpec}
                            onChange={(e) => setEditProdSpec(e.target.value)}
                            placeholder="Subtitle / Hashtag"
                            className="h-9 px-3 bg-canvas border border-hairline text-[13px] text-ink"
                          />
                          <input
                            type="text"
                            value={editProdModelInfo}
                            onChange={(e) => setEditProdModelInfo(e.target.value)}
                            placeholder="Info Model"
                            className="h-9 px-3 bg-canvas border border-hairline text-[13px] text-ink sm:col-span-2"
                          />
                        </div>

                        {/* Edit Foto (Max 5 WebP) */}
                        <div className="border border-hairline bg-canvas p-3 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink">
                              Foto Produk ({editProdImages.length}/5)
                            </span>
                            <label className="px-3 py-1.5 bg-ink text-canvas text-[10px] font-semibold uppercase tracking-wider cursor-pointer">
                              <span>+ Upload Foto (WebP)</span>
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                disabled={editProdImages.length >= 5}
                                className="hidden"
                                onChange={async (e) => {
                                  const files = Array.from(e.target.files ?? []).slice(
                                    0,
                                    5 - editProdImages.length
                                  );
                                  for (const file of files) {
                                    const res = await uploadProductImageToSupabase(file);
                                    if (res.ok && res.url) {
                                      setEditProdImages((prev) => [...prev, res.url!].slice(0, 5));
                                    } else {
                                      showToast(res.error || 'Gagal upload foto.', 'error');
                                    }
                                  }
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          </div>
                          {editProdImages.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {editProdImages.map((url, idx) => (
                                <div key={`${url}-${idx}`} className="relative w-16 h-20 border border-hairline">
                                  <img src={url} alt="" className="w-full h-full object-cover" />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditProdImages((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-ink text-canvas text-[10px] flex items-center justify-center cursor-pointer"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Edit Ukuran XS-2XL & Stok */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                          {SIZE_PRESETS.map((preset) => {
                            const st = editSizeStocks[preset.size] || { enabled: false, stock: 0 };
                            return (
                              <div key={preset.size} className="p-2 border border-hairline bg-canvas space-y-1.5">
                                <label className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={st.enabled}
                                    onChange={(e) =>
                                      setEditSizeStocks((prev) => ({
                                        ...prev,
                                        [preset.size]: { ...st, enabled: e.target.checked },
                                      }))
                                    }
                                    className="accent-ink"
                                  />
                                  <span>{preset.size}</span>
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  disabled={!st.enabled}
                                  value={st.stock}
                                  onChange={(e) =>
                                    setEditSizeStocks((prev) => ({
                                      ...prev,
                                      [preset.size]: { ...st, stock: Math.max(0, Number(e.target.value)) },
                                    }))
                                  }
                                  className="w-full h-7 px-1.5 bg-surface-alt border border-hairline text-[12px] text-center tabular-nums disabled:opacity-50"
                                />
                              </div>
                            );
                          })}
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-slate">
                                Deskripsi Rinci
                              </span>
                              <button
                                type="button"
                                disabled={generatingEditDesc}
                                onClick={async () => {
                                  if (!editProdName.trim()) {
                                    showToast('Isi Nama Produk dulu sebelum generate deskripsi AI.', 'error');
                                    return;
                                  }
                                  setGeneratingEditDesc(true);
                                  const activeSizes = SIZE_PRESETS.filter(
                                    (p) => editSizeStocks[p.size]?.enabled
                                  ).map((p) => p.size);
                                  const res = await generateProductDescriptionAi({
                                    name: editProdName,
                                    price: Number(editProdPrice) || undefined,
                                    category: editProdCategory,
                                    department: editProdDept,
                                    subCategory: editProdSubCategory,
                                    material: editProdMaterial,
                                    fitType: editProdFitType,
                                    colorName: editProdColorName,
                                    shortSpec: editProdSpec,
                                    productDetails: editProdDetails,
                                    modelInfo: editProdModelInfo,
                                    sizes: activeSizes,
                                  });
                                  setGeneratingEditDesc(false);
                                  if (res.ok) {
                                    setEditProdDescription(res.description);
                                    showToast('Deskripsi produk berhasil dibuat oleh AI!', 'success');
                                  } else {
                                    showToast(res.error, 'error');
                                  }
                                }}
                                className="px-2 py-0.5 bg-ink text-canvas text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1 hover:bg-neutral-800 disabled:bg-neutral-400 cursor-pointer"
                              >
                                <Sparkles className="w-3 h-3 text-terracotta" />
                                <span>{generatingEditDesc ? 'Generating...' : 'Generate AI'}</span>
                              </button>
                            </div>
                            <textarea
                              rows={2}
                              value={editProdDescription}
                              onChange={(e) => setEditProdDescription(e.target.value)}
                              placeholder="Deskripsi Rinci"
                              className="w-full p-2.5 bg-canvas border border-hairline text-[12px]"
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={editProdDetails}
                            onChange={(e) => setEditProdDetails(e.target.value)}
                            placeholder="Detail Produk"
                            className="w-full p-2.5 bg-canvas border border-hairline text-[12px]"
                          />
                          <textarea
                            rows={2}
                            value={editProdCare}
                            onChange={(e) => setEditProdCare(e.target.value)}
                            placeholder="Cara Merawat (1 per baris)"
                            className="w-full p-2.5 bg-canvas border border-hairline text-[12px]"
                          />
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={savingEditProd}
                            onClick={async () => {
                              const activeSizes = SIZE_PRESETS.filter(
                                (p) => editSizeStocks[p.size]?.enabled
                              ).map((p) => ({
                                ...p,
                                stock: Math.max(0, Number(editSizeStocks[p.size]?.stock) || 0),
                              }));
                              setSavingEditProd(true);
                              const res = await adminUpdateProduct(
                                prod.id,
                                {
                                  name: editProdName,
                                  sku: editProdSku,
                                  category: editProdCategory,
                                  department: editProdDept,
                                  subCategory: editProdSubCategory,
                                  price: Number(editProdPrice) || 0,
                                  material: editProdMaterial,
                                  fitType: editProdFitType,
                                  isBestSeller: editProdBestSeller,
                                  colorName: editProdColorName,
                                  colorHex: editProdColorHex,
                                  shortSpec: editProdSpec,
                                  modelInfo: editProdModelInfo,
                                  description: editProdDescription,
                                  productDetails: editProdDetails,
                                  careInstructions: editProdCare
                                    .split('\n')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                  images: editProdImages,
                                  sizes: activeSizes.length > 0 ? activeSizes : undefined,
                                },
                                {
                                  id: profile?.id,
                                  name: profile?.fullName || profile?.email || 'Admin',
                                  email: profile?.email,
                                }
                              );
                              setSavingEditProd(false);
                              if (res.ok) {
                                showToast('Perubahan produk berhasil disimpan!', 'success');
                                setEditingProductId(null);
                                await Promise.all([loadAdminData(), refreshCatalog()]);
                              } else {
                                showToast(res.error || 'Gagal menyimpan perubahan.', 'error');
                              }
                            }}
                            className="px-5 py-2 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-widest hover:bg-neutral-800 disabled:bg-neutral-400 cursor-pointer"
                          >
                            {savingEditProd ? 'Menyimpan...' : 'Simpan Perubahan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingProductId(null)}
                            className="px-5 py-2 border border-hairline bg-canvas text-[11px] font-semibold uppercase tracking-widest hover:border-ink cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Riwayat Perubahan Produk */}
                    {isHistoryOpen && (
                      <div className="border border-hairline bg-surface-alt p-4 space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-widest text-ink">
                          History Perubahan Data Produk
                        </p>
                        {logsForProduct.length === 0 ? (
                          <p className="text-[12px] text-muted-slate">
                            Belum ada riwayat perubahan yang tercatat untuk produk ini.
                          </p>
                        ) : (
                          <div className="divide-y divide-hairline">
                            {logsForProduct.map((log) => (
                              <div key={log.id} className="py-2 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                                <div>
                                  <span className="font-semibold text-ink">{log.editorName}</span>
                                  {log.editorEmail && (
                                    <span className="text-muted-slate ml-1.5">({log.editorEmail})</span>
                                  )}
                                  <p className="text-muted-slate">{log.changeSummary}</p>
                                </div>
                                <span className="text-[11px] text-muted-slate tabular-nums">
                                  {new Date(log.createdAt).toLocaleString('id-ID', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    second: '2-digit',
                                  })}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Quick Edit Stok per Varian */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {prod.variants.map((v) => {
                        const vid = v.id || `${prod.id}-${v.size}`;
                        const currentVal = stockEdits[vid] ?? v.stock;
                        return (
                          <div
                            key={vid}
                            className="border border-hairline bg-surface-alt p-3 flex items-center justify-between gap-2"
                          >
                            <div>
                              <span className="text-[13px] font-semibold text-ink block">
                                Size {v.size}
                              </span>
                              <span className="text-[11px] text-muted-slate">{v.sku}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                value={currentVal}
                                onChange={(e) =>
                                  setStockEdits((prev) => ({
                                    ...prev,
                                    [vid]: Math.max(0, Number(e.target.value)),
                                  }))
                                }
                                className="w-16 h-8 px-2 bg-canvas border border-hairline text-[13px] text-center tabular-nums"
                              />
                              {v.id && (
                                <button
                                  type="button"
                                  onClick={() => handleSaveVariantStock(v.id!, prod.id, v.size)}
                                  className="h-8 px-2.5 bg-ink text-canvas text-[10px] font-semibold uppercase tracking-wider cursor-pointer"
                                >
                                  Save
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: PROMO CODES */}
        {activeTab === 'promos' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 border border-hairline bg-surface-alt p-6 space-y-4">
              <h2 className="font-editorial text-xl uppercase text-ink border-b border-hairline pb-3">
                Buat Kode Promo Baru
              </h2>
              <form onSubmit={handleCreatePromo} className="space-y-3">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-widest text-ink block mb-1">
                    Kode Promo
                  </label>
                  <input
                    type="text"
                    required
                    value={newPromoCode}
                    onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                    placeholder="MISAL: DROP20"
                    className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] uppercase"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-widest text-ink block mb-1">
                      Tipe
                    </label>
                    <select
                      value={newPromoType}
                      onChange={(e) =>
                        setNewPromoType(e.target.value as 'percentage' | 'fixed')
                      }
                      className="w-full h-10 px-2.5 bg-canvas border border-hairline text-[13px]"
                    >
                      <option value="percentage">Persentase (%)</option>
                      <option value="fixed">Nominal (Rp)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-widest text-ink block mb-1">
                      Nilai
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={newPromoValue}
                      onChange={(e) => setNewPromoValue(e.target.value)}
                      className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] tabular-nums"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-widest text-ink block mb-1">
                    Min. Belanja (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={newPromoMin}
                    onChange={(e) => setNewPromoMin(e.target.value)}
                    className="w-full h-10 px-3 bg-canvas border border-hairline text-[13px] tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full h-10 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-widest hover:bg-neutral-800 cursor-pointer"
                >
                  Simpan Promo
                </button>
              </form>
            </div>

            <div className="lg:col-span-8 space-y-3">
              {promos.map((p) => (
                <div
                  key={p.code}
                  className="border border-hairline bg-canvas p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <span className="font-semibold text-ink text-[15px] tracking-wider">
                      {p.code}
                    </span>
                    <p className="text-[12px] text-muted-slate">
                      Diskon:{' '}
                      {p.discountType === 'percentage'
                        ? `${p.discountValue}%`
                        : formatIDR(p.discountValue)}{' '}
                      · Min. {formatIDR(p.minSubtotal)} · Dipakai {p.usedCount}×
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleTogglePromo(p.code, p.isActive)}
                    className={`px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider border cursor-pointer ${
                      p.isActive
                        ? 'bg-ink text-canvas border-ink'
                        : 'bg-surface-alt text-muted-slate border-hairline'
                    }`}
                  >
                    {p.isActive ? 'Aktif (Klik Nonaktifkan)' : 'Nonaktif'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: KUOTA AI CUSTOMER */}
        {activeTab === 'ai-quota' && (
          <div className="space-y-4">
            <div className="border border-hairline bg-surface-alt p-4 text-[13px] text-muted-slate">
              Kelola kuota chat AI (maks. 5 chat per 24 jam) untuk customer terdaftar. Customer yang
              kuotanya sudah habis (0/5) dapat di-reset kembali ke 5/5 secara instan.
            </div>

            {customers.length === 0 ? (
              <div className="border border-hairline bg-surface-alt p-10 text-center text-[13px] text-muted-slate">
                Belum ada customer terdaftar di database.
              </div>
            ) : (
              <div className="space-y-3">
                {customers.map((c) => {
                  const used = c.aiChatCount ?? 0;
                  const remaining = Math.max(0, 5 - used);
                  const isExhausted = remaining === 0;
                  return (
                    <div
                      key={c.id}
                      className="border border-hairline bg-canvas p-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-ink text-[14px]">
                            {c.fullName || 'Customer UrbanStore'}
                          </span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest border ${
                              isExhausted
                                ? 'bg-surface-alt text-terracotta border-terracotta'
                                : 'bg-surface-alt text-ink border-hairline'
                            }`}
                          >
                            Sisa {remaining}/5 Chat
                          </span>
                        </div>
                        <p className="text-[12px] text-muted-slate">
                          {c.email}
                          {c.phoneWhatsapp ? ` · ${c.phoneWhatsapp}` : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={used === 0}
                        onClick={async () => {
                          const res = await adminResetCustomerAiQuota(c.id);
                          if (res.ok) {
                            showToast(`Kuota AI ${c.email} di-reset ke 5/5!`, 'success');
                            await loadAdminData();
                          } else {
                            showToast(res.error || 'Gagal reset kuota AI.', 'error');
                          }
                        }}
                        className="px-4 py-2 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-widest hover:bg-neutral-800 disabled:bg-neutral-300 disabled:text-neutral-600 cursor-pointer"
                      >
                        {used === 0 ? 'Sudah Penuh (5/5)' : 'Reset Kuota ke 5/5'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
