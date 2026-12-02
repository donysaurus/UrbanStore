import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookmarkCheck,
  Download,
  FileText,
  RefreshCw,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useAuth } from '../../context/useAuth';
import { generateBusinessInsightAi } from '../../services/aiAssistantService';
import {
  adminDeleteReportInsight,
  adminFetchAllOrders,
  adminFetchPromoCodes,
  adminFetchReportInsights,
  adminSaveReportInsight,
  fetchCatalogFromSupabase,
} from '../../services/storeService';
import { AiReportInsight, OrderRecord, Product, PromoCodeRecord } from '../../types';
import { formatIDR } from '../../utils/format';
import { exportSalesReportPdf } from '../../utils/reportPdfExport';

type ReportPeriod = 'today' | '7d' | '30d' | 'month' | 'all';

const PERIOD_OPTIONS: Array<{ id: ReportPeriod; label: string }> = [
  { id: 'today', label: 'Hari Ini' },
  { id: '7d', label: '7 Hari Terakhir' },
  { id: '30d', label: '30 Hari Terakhir' },
  { id: 'month', label: 'Bulan Ini' },
  { id: 'all', label: 'Semua Waktu' },
];

export const AdminReportsPage: React.FC = () => {
  const { isAdmin, profile } = useAuth();
  const { showToast } = useStore();

  const [period, setPeriod] = useState<ReportPeriod>('30d');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [promos, setPromos] = useState<PromoCodeRecord[]>([]);
  const [savedInsights, setSavedInsights] = useState<AiReportInsight[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [savingInsight, setSavingInsight] = useState(false);

  const loadData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [ordersRes, catalogRes, promosRes, insightsRes] = await Promise.all([
        adminFetchAllOrders(),
        fetchCatalogFromSupabase(true),
        adminFetchPromoCodes(),
        adminFetchReportInsights(),
      ]);
      setOrders(ordersRes.orders);
      if (catalogRes.ok) setProducts(catalogRes.products);
      setPromos(promosRes.promos);
      setSavedInsights(insightsRes);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredOrders = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    return orders.filter((o) => {
      const created = new Date(o.createdAt).getTime();
      if (period === 'today') return created >= startOfToday;
      if (period === '7d') return created >= now.getTime() - 7 * 86400000;
      if (period === '30d') return created >= now.getTime() - 30 * 86400000;
      if (period === 'month') return created >= startOfMonth;
      return true;
    });
  }, [orders, period]);

  const metrics = useMemo(() => {
    const validOrders = filteredOrders.filter((o) => o.status !== 'Dibatalkan');
    const cancelledOrders = filteredOrders.filter((o) => o.status === 'Dibatalkan');
    const completedOrders = filteredOrders.filter((o) => o.status === 'Selesai');

    const totalRevenue = validOrders.reduce((s, o) => s + o.total, 0);
    const paidRevenue = validOrders
      .filter((o) => o.isPaid || o.status !== 'Menunggu Pembayaran')
      .reduce((s, o) => s + o.total, 0);
    const pendingRevenue = Math.max(0, totalRevenue - paidRevenue);
    const totalDiscount = validOrders.reduce((s, o) => s + (o.discount || 0), 0);
    const totalUnits = validOrders.reduce(
      (s, o) => s + o.items.reduce((isum, i) => isum + i.quantity, 0),
      0
    );
    const aov = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;
    const completionRate =
      filteredOrders.length > 0
        ? Math.round((completedOrders.length / filteredOrders.length) * 100)
        : 0;

    // Daily trend (last 10 active days or sorted days)
    const dailyMap = new Map<string, { label: string; revenue: number; count: number }>();
    for (const o of validOrders) {
      const d = new Date(o.createdAt);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      const prev = dailyMap.get(key) || { label, revenue: 0, count: 0 };
      prev.revenue += o.total;
      prev.count += 1;
      dailyMap.set(key, prev);
    }
    const dailyTrend = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([, v]) => v);
    const maxDailyRevenue = Math.max(1, ...dailyTrend.map((d) => d.revenue));

    // Top products
    const prodSales = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const o of validOrders) {
      for (const item of o.items) {
        const prev = prodSales.get(item.productId) || { name: item.name, qty: 0, revenue: 0 };
        prev.qty += item.quantity;
        prev.revenue += item.unitPrice * item.quantity;
        prodSales.set(item.productId, prev);
      }
    }
    const topProducts = Array.from(prodSales.values())
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
      .slice(0, 5);

    // Category & Department breakdown
    const catMap = new Map<string, { qty: number; revenue: number }>();
    const deptMap = new Map<string, { qty: number; revenue: number }>();
    const prodById = new Map(products.map((p) => [p.id, p]));
    for (const o of validOrders) {
      for (const item of o.items) {
        const prod = prodById.get(item.productId);
        const cat = prod?.category ?? 'lainnya';
        const dept = prod?.department ?? 'Lainnya';
        const cPrev = catMap.get(cat) || { qty: 0, revenue: 0 };
        cPrev.qty += item.quantity;
        cPrev.revenue += item.unitPrice * item.quantity;
        catMap.set(cat, cPrev);

        const dPrev = deptMap.get(dept) || { qty: 0, revenue: 0 };
        dPrev.qty += item.quantity;
        dPrev.revenue += item.unitPrice * item.quantity;
        deptMap.set(dept, dPrev);
      }
    }

    // Status distribution
    const statusMap = new Map<string, number>();
    for (const o of filteredOrders) {
      statusMap.set(o.status, (statusMap.get(o.status) || 0) + 1);
    }

    // Payment & Shipping
    const paymentMap = new Map<string, number>();
    const shippingMap = new Map<string, number>();
    const cityMap = new Map<string, number>();
    for (const o of validOrders) {
      paymentMap.set(o.paymentMethod.name, (paymentMap.get(o.paymentMethod.name) || 0) + 1);
      shippingMap.set(o.shippingMethod.name, (shippingMap.get(o.shippingMethod.name) || 0) + 1);
      const cityLabel = o.customer.city ? `${o.customer.city}` : 'Lainnya';
      cityMap.set(cityLabel, (cityMap.get(cityLabel) || 0) + 1);
    }

    const topCities = Array.from(cityMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([city, count]) => ({ city, count }));

    // Low stock & Sold out
    const lowStockVariants: Array<{ productName: string; size: string; stock: number }> = [];
    for (const p of products) {
      for (const v of p.variants) {
        if (v.stock <= 3) {
          lowStockVariants.push({ productName: p.name, size: v.size, stock: v.stock });
        }
      }
    }

    return {
      totalOrders: filteredOrders.length,
      validOrdersCount: validOrders.length,
      cancelledCount: cancelledOrders.length,
      completedCount: completedOrders.length,
      completionRate,
      totalRevenue,
      paidRevenue,
      pendingRevenue,
      totalDiscount,
      totalUnits,
      aov,
      dailyTrend,
      maxDailyRevenue,
      topProducts,
      categories: Array.from(catMap.entries()).sort((a, b) => b[1].revenue - a[1].revenue),
      departments: Array.from(deptMap.entries()).sort((a, b) => b[1].revenue - a[1].revenue),
      statuses: Array.from(statusMap.entries()),
      payments: Array.from(paymentMap.entries()).sort((a, b) => b[1] - a[1]),
      shippings: Array.from(shippingMap.entries()).sort((a, b) => b[1] - a[1]),
      topCities,
      lowStockVariants,
    };
  }, [filteredOrders, products]);

  const handleExportCsv = () => {
    const header = [
      'No Order',
      'Tanggal',
      'Customer',
      'Kota',
      'Status Pesanan',
      'Status Bayar',
      'Metode Bayar',
      'Kurir',
      'Subtotal',
      'Diskon',
      'Ongkir',
      'Total',
    ];
    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      new Date(o.createdAt).toLocaleString('id-ID'),
      `"${o.customer.fullName.replace(/"/g, '""')}"`,
      `"${o.customer.city.replace(/"/g, '""')}"`,
      o.status,
      o.isPaid ? 'LUNAS' : 'BELUM LUNAS',
      `"${o.paymentMethod.name}"`,
      `"${o.shippingMethod.name}"`,
      o.subtotal,
      o.discount,
      o.shippingFee,
      o.total,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `urbanstore-laporan-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Laporan CSV berhasil diunduh!', 'success');
  };

  const handleExportPdf = () => {
    const periodLabel = PERIOD_OPTIONS.find((p) => p.id === period)?.label || period;
    exportSalesReportPdf({
      periodId: period,
      periodLabel,
      generatedBy: profile?.fullName || profile?.email || 'Admin UrbanStore',
      totalRevenue: metrics.totalRevenue,
      paidRevenue: metrics.paidRevenue,
      pendingRevenue: metrics.pendingRevenue,
      totalOrders: metrics.totalOrders,
      completedCount: metrics.completedCount,
      cancelledCount: metrics.cancelledCount,
      completionRate: metrics.completionRate,
      aov: metrics.aov,
      totalUnits: metrics.totalUnits,
      totalDiscount: metrics.totalDiscount,
      topProducts: metrics.topProducts,
      lowStockVariants: metrics.lowStockVariants,
      orders: filteredOrders,
      aiInsight,
    });
    showToast('Dokumen PDF laporan penjualan berhasil diunduh!', 'success');
  };

  const handleSaveAiInsight = async () => {
    if (!aiInsight) return;
    setSavingInsight(true);
    const periodLabel = PERIOD_OPTIONS.find((p) => p.id === period)?.label || period;
    const res = await adminSaveReportInsight({
      periodId: period,
      periodLabel,
      insightText: aiInsight,
      authorId: profile?.id,
      authorName: profile?.fullName || profile?.email || 'Admin UrbanStore',
    });
    setSavingInsight(false);
    if (res.ok && res.item) {
      setSavedInsights((prev) => [res.item!, ...prev]);
      showToast('Hasil insight AI berhasil disimpan agar bisa dibaca ulang!', 'success');
    } else {
      showToast(res.error || 'Gagal menyimpan insight.', 'error');
    }
  };

  const handleAiInsight = async () => {
    setGeneratingAi(true);
    const periodLabel = PERIOD_OPTIONS.find((p) => p.id === period)?.label || period;
    const res = await generateBusinessInsightAi({
      periodLabel,
      totalRevenue: metrics.totalRevenue,
      paidRevenue: metrics.paidRevenue,
      pendingRevenue: metrics.pendingRevenue,
      totalOrders: metrics.totalOrders,
      completedOrders: metrics.completedCount,
      cancelledOrders: metrics.cancelledCount,
      aov: metrics.aov,
      totalUnits: metrics.totalUnits,
      topProducts: metrics.topProducts,
      lowStockCount: metrics.lowStockVariants.length,
      topCities: metrics.topCities,
    });
    setGeneratingAi(false);
    if (res.ok) {
      setAiInsight(res.insight);
      showToast('Analisa bisnis AI selesai dibuat!', 'success');
    } else {
      showToast(res.error, 'error');
    }
  };

  return (
    <div className="w-full bg-canvas py-8 lg:py-10">
      <div className="max-w-[1440px] mx-auto px-4 lg:px-10 space-y-8">
        {/* Header */}
        <div className="border-b border-hairline pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-terracotta block mb-1">
              Business Intelligence · UrbanStore
            </span>
            <h1 className="font-editorial text-3xl sm:text-4xl uppercase text-ink">
              Laporan Penjualan &amp; Insight Toko
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="px-3.5 py-2 border border-hairline bg-canvas text-[11px] font-semibold uppercase tracking-wider text-ink hover:border-ink inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 border border-hairline bg-canvas text-[11px] font-semibold uppercase tracking-wider text-ink hover:border-ink inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="px-3.5 py-2 border border-hairline bg-canvas text-[11px] font-semibold uppercase tracking-wider text-ink hover:border-ink inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              disabled={generatingAi || loading}
              onClick={handleAiInsight}
              className="px-4 py-2 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-wider hover:bg-neutral-800 disabled:bg-neutral-400 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-terracotta" />
              <span>{generatingAi ? 'Menganalisa...' : 'Analisa Bisnis AI'}</span>
            </button>
          </div>
        </div>

        {/* Period Filter */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setPeriod(opt.id);
                setAiInsight(null);
              }}
              className={`px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider border cursor-pointer ${
                period === opt.id
                  ? 'bg-ink text-canvas border-ink'
                  : 'bg-canvas text-muted-slate border-hairline hover:border-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* AI Insight Box */}
        {aiInsight && (
          <div className="border border-ink bg-surface-alt p-5 sm:p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-3">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-terracotta">
                <Sparkles className="w-4 h-4" />
                <span>Analisa &amp; Strategi Penjualan AI</span>
              </div>
              <button
                type="button"
                disabled={savingInsight}
                onClick={handleSaveAiInsight}
                className="px-3.5 py-1.5 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-wider hover:bg-neutral-800 disabled:bg-neutral-400 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <BookmarkCheck className="w-3.5 h-3.5 text-terracotta" />
                <span>{savingInsight ? 'Menyimpan...' : 'Simpan Insight'}</span>
              </button>
            </div>
            <p className="text-[13px] text-ink leading-relaxed whitespace-pre-line">{aiInsight}</p>
          </div>
        )}

        {/* Executive KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="border border-hairline bg-surface-alt p-5 space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block">
              Total Omzet Valid
            </span>
            <p className="font-editorial text-2xl sm:text-3xl text-ink tabular-nums">
              {formatIDR(metrics.totalRevenue)}
            </p>
            <p className="text-[11px] text-muted-slate tabular-nums">
              Lunas: {formatIDR(metrics.paidRevenue)} · Pending: {formatIDR(metrics.pendingRevenue)}
            </p>
          </div>

          <div className="border border-hairline bg-surface-alt p-5 space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block">
              Total Pesanan
            </span>
            <p className="font-editorial text-2xl sm:text-3xl text-ink tabular-nums">
              {metrics.totalOrders} Order
            </p>
            <p className="text-[11px] text-muted-slate tabular-nums">
              Selesai: {metrics.completedCount} ({metrics.completionRate}%) · Batal: {metrics.cancelledCount}
            </p>
          </div>

          <div className="border border-hairline bg-surface-alt p-5 space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block">
              Average Order Value (AOV)
            </span>
            <p className="font-editorial text-2xl sm:text-3xl text-ink tabular-nums">
              {formatIDR(metrics.aov)}
            </p>
            <p className="text-[11px] text-muted-slate tabular-nums">
              Rata-rata belanja per transaksi valid
            </p>
          </div>

          <div className="border border-hairline bg-surface-alt p-5 space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block">
              Unit Terjual &amp; Diskon
            </span>
            <p className="font-editorial text-2xl sm:text-3xl text-ink tabular-nums">
              {metrics.totalUnits} Pcs
            </p>
            <p className="text-[11px] text-terracotta tabular-nums">
              Total Diskon Promo: {formatIDR(metrics.totalDiscount)}
            </p>
          </div>
        </div>

        {/* Daily Revenue Trend Chart */}
        <div className="border border-hairline bg-canvas p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-terracotta" />
              <h2 className="text-[12px] font-semibold uppercase tracking-widest text-ink">
                Tren Omzet Harian
              </h2>
            </div>
            <span className="text-[11px] text-muted-slate">Maks 14 hari aktif terakhir</span>
          </div>

          {metrics.dailyTrend.length === 0 ? (
            <p className="text-[13px] text-muted-slate py-8 text-center">
              Belum ada transaksi pada periode ini.
            </p>
          ) : (
            <div className="h-52 flex items-end gap-2 sm:gap-3 pt-6 border-b border-hairline pb-2 overflow-x-auto">
              {metrics.dailyTrend.map((day) => {
                const heightPct = Math.max(8, Math.round((day.revenue / metrics.maxDailyRevenue) * 100));
                return (
                  <div
                    key={day.label}
                    className="flex-1 min-w-[44px] h-full flex flex-col items-center justify-end gap-1.5 group"
                    title={`${day.label}: ${formatIDR(day.revenue)} (${day.count} order)`}
                  >
                    <span className="text-[10px] text-muted-slate tabular-nums opacity-0 group-hover:opacity-100 transition-opacity">
                      {day.count}x
                    </span>
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full max-w-[36px] bg-ink group-hover:bg-terracotta transition-colors"
                    />
                    <span className="text-[10px] text-muted-slate whitespace-nowrap">
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Product Performance & Low Stock */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 border border-hairline bg-canvas p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <BarChart3 className="w-4 h-4 text-ink" />
              <h2 className="text-[12px] font-semibold uppercase tracking-widest text-ink">
                Top 5 Produk Terlaris
              </h2>
            </div>
            {metrics.topProducts.length === 0 ? (
              <p className="text-[13px] text-muted-slate">Belum ada penjualan produk.</p>
            ) : (
              <div className="divide-y divide-hairline text-[13px]">
                {metrics.topProducts.map((p, idx) => (
                  <div key={p.name} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="font-medium text-ink truncate">
                      {idx + 1}. {p.name}
                    </span>
                    <span className="text-muted-slate tabular-nums shrink-0">
                      <strong className="text-ink">{p.qty} pcs</strong> · {formatIDR(p.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 border border-hairline bg-canvas p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-hairline pb-3">
              <AlertTriangle className="w-4 h-4 text-terracotta" />
              <h2 className="text-[12px] font-semibold uppercase tracking-widest text-ink">
                Peringatan Stok Kritis (&le; 3 pcs)
              </h2>
            </div>
            {metrics.lowStockVariants.length === 0 ? (
              <p className="text-[13px] text-muted-slate">Seluruh stok varian dalam kondisi aman.</p>
            ) : (
              <div className="divide-y divide-hairline max-h-60 overflow-y-auto text-[13px]">
                {metrics.lowStockVariants.map((item, idx) => (
                  <div key={`${item.productName}-${item.size}-${idx}`} className="py-2 flex items-center justify-between gap-3">
                    <span className="text-ink truncate">
                      {item.productName} (Size {item.size})
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                        item.stock === 0 ? 'bg-terracotta text-canvas' : 'bg-surface-alt text-terracotta border border-terracotta'
                      }`}
                    >
                      {item.stock === 0 ? 'HABIS' : `Sisa ${item.stock}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Category, Status, Payment, Shipping, Cities & Promos */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-[13px]">
          <div className="border border-hairline bg-surface-alt p-5 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-widest text-ink border-b border-hairline pb-2">
              Kategori &amp; Departemen
            </h3>
            {metrics.categories.map(([cat, val]) => (
              <div key={cat} className="flex justify-between">
                <span className="uppercase text-muted-slate">{cat}</span>
                <span className="font-semibold text-ink tabular-nums">
                  {val.qty} pcs · {formatIDR(val.revenue)}
                </span>
              </div>
            ))}
            <div className="pt-2 border-t border-hairline space-y-1.5">
              {metrics.departments.map(([dept, val]) => (
                <div key={dept} className="flex justify-between text-[12px]">
                  <span className="text-muted-slate">{dept}</span>
                  <span className="text-ink tabular-nums">{val.qty} pcs</span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-hairline bg-surface-alt p-5 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-widest text-ink border-b border-hairline pb-2">
              Status, Pembayaran &amp; Kurir
            </h3>
            {metrics.statuses.map(([st, count]) => (
              <div key={st} className="flex justify-between">
                <span className="text-muted-slate">{st}</span>
                <span className="font-semibold text-ink tabular-nums">{count}</span>
              </div>
            ))}
            <div className="pt-2 border-t border-hairline space-y-1.5">
              {metrics.payments.map(([name, count]) => (
                <div key={name} className="flex justify-between text-[12px]">
                  <span className="text-muted-slate truncate pr-2">{name}</span>
                  <span className="text-ink tabular-nums shrink-0">{count}×</span>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-hairline bg-surface-alt p-5 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-widest text-ink border-b border-hairline pb-2">
              Top Kota Pembeli &amp; Promo
            </h3>
            {metrics.topCities.length === 0 ? (
              <p className="text-muted-slate">Belum ada data kota.</p>
            ) : (
              metrics.topCities.map((c) => (
                <div key={c.city} className="flex justify-between">
                  <span className="text-muted-slate">{c.city}</span>
                  <span className="font-semibold text-ink tabular-nums">{c.count} order</span>
                </div>
              ))
            )}
            <div className="pt-2 border-t border-hairline space-y-1.5">
              {promos.map((pr) => (
                <div key={pr.code} className="flex justify-between text-[12px]">
                  <span className="font-semibold text-ink">{pr.code}</span>
                  <span className="text-muted-slate tabular-nums">Dipakai {pr.usedCount}×</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Saved AI Insights Archive */}
        <div className="border border-hairline bg-canvas p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <div className="flex items-center gap-2">
              <BookmarkCheck className="w-4 h-4 text-ink" />
              <h2 className="text-[12px] font-semibold uppercase tracking-widest text-ink">
                Arsip Insight AI Tersimpan ({savedInsights.length})
              </h2>
            </div>
          </div>

          {savedInsights.length === 0 ? (
            <p className="text-[13px] text-muted-slate">
              Belum ada insight AI yang disimpan. Klik &ldquo;Analisa Bisnis AI&rdquo; lalu pilih &ldquo;Simpan Insight&rdquo; untuk menyimpannya di sini.
            </p>
          ) : (
            <div className="space-y-3">
              {savedInsights.map((item) => (
                <div key={item.id} className="border border-hairline bg-surface-alt p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-slate">
                      <span className="text-terracotta mr-2">{item.periodLabel}</span>
                      <span>
                        {new Date(item.createdAt).toLocaleString('id-ID')} · {item.authorName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminDeleteReportInsight(item.id);
                        setSavedInsights((prev) => prev.filter((x) => x.id !== item.id));
                        showToast('Arsip insight dihapus.', 'info');
                      }}
                      className="text-[11px] font-semibold uppercase text-terracotta hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Hapus</span>
                    </button>
                  </div>
                  <p className="text-[13px] text-ink leading-relaxed whitespace-pre-line">
                    {item.insightText}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
