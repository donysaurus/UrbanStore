import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Copy,
  PackageCheck,
  Printer,
  Upload,
} from 'lucide-react';
import { EditorialImage } from '../components/EditorialImage';
import { useStore } from '../context/StoreContext';
import { uploadPaymentProofToSupabase } from '../services/storeService';
import { OrderRecord } from '../types';
import { formatIDR } from '../utils/format';

interface OrderSuccessPageProps {
  orderNumber?: string;
}

const BANK_ACCOUNTS = [
  { bank: 'BCA', number: '880123456789', holder: 'PT UrbanStore Indonesia' },
  { bank: 'Mandiri', number: '1240009876543', holder: 'PT UrbanStore Indonesia' },
];

export const OrderSuccessPage: React.FC<OrderSuccessPageProps> = ({
  orderNumber: propOrderNumber,
}) => {
  const { orderNumber: paramOrderNumber } = useParams<{ orderNumber: string }>();
  const resolvedOrderNumber = propOrderNumber ?? paramOrderNumber ?? '';
  const { getOrder, fetchOrderByNumber, navigate, showToast } = useStore();

  const localOrder = getOrder(resolvedOrderNumber);
  const [remoteOrder, setRemoteOrder] = useState<OrderRecord | null>(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofInfo, setProofInfo] = useState<string | null>(null);

  const order = remoteOrder ?? localOrder;

  useEffect(() => {
    if (!resolvedOrderNumber) return;
    let active = true;
    setLoadingOrder(!localOrder);
    fetchOrderByNumber(resolvedOrderNumber)
      .then((fetched) => {
        if (active && fetched) setRemoteOrder(fetched);
      })
      .finally(() => {
        if (active) setLoadingOrder(false);
      });
    return () => {
      active = false;
    };
  }, [fetchOrderByNumber, localOrder, resolvedOrderNumber]);

  const expiresAtMs = useMemo(() => {
    if (!order) return 0;
    if (order.paymentExpiresAt) return new Date(order.paymentExpiresAt).getTime();
    return new Date(order.createdAt).getTime() + 60 * 60 * 1000;
  }, [order]);

  useEffect(() => {
    if (!order || order.status !== 'Menunggu Pembayaran') return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [order]);

  const remainingMs = Math.max(0, expiresAtMs - nowMs);
  const isExpired =
    Boolean(order) &&
    order?.status === 'Menunggu Pembayaran' &&
    order?.paymentMethod.id !== 'cod' &&
    !order?.paymentProofUrl &&
    remainingMs <= 0;

  const formatCountdown = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleCopyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(`${label} berhasil disalin!`, 'success');
    } catch {
      showToast(`Gagal menyalin ${label}.`, 'error');
    }
  };

  const handleUploadProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !order) return;
    setUploadingProof(true);
    setProofInfo(null);
    const res = await uploadPaymentProofToSupabase(order.orderNumber, file);
    setUploadingProof(false);
    e.target.value = '';

    if (res.ok && res.url) {
      const origKb = Math.round((res.originalSize ?? 0) / 1024);
      const compKb = Math.round((res.compressedSize ?? 0) / 1024);
      setProofInfo(`Bukti transfer WebP terunggah (${origKb} KB → ${compKb} KB)`);
      setRemoteOrder((prev) => ({
        ...(prev ?? order),
        paymentProofUrl: res.url,
        paymentProofUploadedAt: new Date().toISOString(),
      }));
      showToast('Bukti transfer berhasil dikirim! Menunggu konfirmasi Admin.', 'success');
    } else {
      showToast(res.error || 'Gagal mengunggah bukti transfer.', 'error');
    }
  };

  if (loadingOrder) {
    return (
      <div className="py-24 text-center text-[12px] uppercase tracking-widest text-muted-slate">
        Memuat detail pesanan...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-editorial text-3xl uppercase text-ink mb-3">
          Order Nggak Ditemukan.
        </h1>
        <p className="text-[14px] text-muted-slate mb-6">
          Nomor pesanan tidak ditemukan. Pastikan nomor order benar ya.
        </p>
        <button
          type="button"
          onClick={() => navigate({ page: 'catalog', category: 'all' })}
          className="px-8 py-3.5 bg-ink text-canvas text-[12px] font-semibold uppercase tracking-widest cursor-pointer"
        >
          Balik ke Katalog ↗
        </button>
      </div>
    );
  }

  const isPaid = Boolean(order.isPaid) || (order.status !== 'Menunggu Pembayaran' && order.status !== 'Dibatalkan');

  return (
    <div className="w-full bg-canvas py-12 lg:py-16">
      <div className="max-w-3xl mx-auto px-4 lg:px-8">
        <div className="border border-hairline bg-canvas p-6 sm:p-10">
          {/* Status Banner */}
          <div className="border-b border-hairline pb-8 mb-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-terracotta">
                <CheckCircle2 className="w-4 h-4" />
                <span>Order Confirmed · #{order.orderNumber}</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest border ${
                    isPaid
                      ? 'bg-emerald-700 text-canvas border-emerald-700'
                      : 'bg-surface-alt text-terracotta border-terracotta'
                  }`}
                >
                  INVOICE · {isPaid ? 'LUNAS' : 'BELUM LUNAS'}
                </span>
                <Link
                  to={`/track-order/${encodeURIComponent(order.orderNumber)}`}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink border border-hairline px-2.5 py-1 hover:border-ink"
                >
                  <PackageCheck className="w-3 h-3" />
                  <span>Lacak Pengiriman</span>
                </Link>
                <Link
                  to={`/order/${encodeURIComponent(order.orderNumber)}/invoice`}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink border border-hairline px-2.5 py-1 hover:border-ink"
                >
                  <Printer className="w-3 h-3" />
                  <span>Lihat &amp; Cetak Invoice</span>
                </Link>
                <button
                  type="button"
                  onClick={() => handleCopyText(order.orderNumber, 'Nomor Order')}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink border border-hairline px-2.5 py-1 hover:border-ink cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Salin No. Order</span>
                </button>
              </div>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl uppercase text-ink leading-tight">
              Orderan Lo Udah Masuk!
            </h1>
            <p className="text-[14px] text-muted-slate mt-2 leading-relaxed">
              Simpan nomor pesanan{' '}
              <strong className="text-ink tabular-nums">#{order.orderNumber}</strong>. Update
              pengiriman dikirim ke WhatsApp{' '}
              <strong className="text-ink">{order.customer.whatsapp}</strong> &amp; email{' '}
              <strong className="text-ink">{order.customer.email}</strong>.
            </p>

            {/* 1-Hour Payment Countdown Timer */}
            {order.paymentMethod.id !== 'cod' && order.status === 'Menunggu Pembayaran' && (
              <div
                className={`mt-5 p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isExpired
                    ? 'border-terracotta bg-surface-alt text-terracotta'
                    : 'border-ink bg-surface-alt text-ink'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {isExpired ? (
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                  ) : (
                    <Clock className="w-5 h-5 text-terracotta shrink-0" />
                  )}
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest">
                      {isExpired
                        ? 'Batas Waktu Pembayaran Habis (1 Jam)'
                        : order.paymentProofUrl
                          ? 'Bukti Transfer Terkirim · Menunggu Verifikasi Admin'
                          : 'Batas Waktu Pembayaran (1 Jam)'}
                    </p>
                    <p className="text-[12px] text-muted-slate">
                      {isExpired
                        ? 'Silakan buat pesanan baru jika belum melakukan transfer.'
                        : 'Selesaikan transfer dan unggah bukti pembayaran sebelum timer habis.'}
                    </p>
                  </div>
                </div>
                {!isExpired && (
                  <div className="text-2xl font-semibold tabular-nums tracking-wider text-terracotta shrink-0">
                    {formatCountdown(remainingMs)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Payment / Shipping Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8 pb-8 border-b border-hairline text-[13px]">
            <div className="bg-surface-alt border border-hairline p-4 space-y-3">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block">
                Info Rekening &amp; Transfer
              </span>
              <p className="font-semibold text-ink">{order.paymentMethod.name}</p>
              <p className="text-muted-slate">Status Pesanan: {order.status}</p>

              {order.paymentMethod.id === 'cod' ? (
                <p className="text-[12px] text-terracotta font-medium pt-1">
                  Siapkan uang pas sejumlah {formatIDR(order.total)} saat kurir tiba ya.
                </p>
              ) : (
                <div className="space-y-2 pt-2 border-t border-hairline">
                  {BANK_ACCOUNTS.map((acc) => (
                    <div
                      key={acc.bank}
                      className="flex items-center justify-between gap-2 bg-canvas border border-hairline px-3 py-2"
                    >
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-muted-slate">
                          Bank {acc.bank} · a.n. {acc.holder}
                        </p>
                        <p className="font-semibold text-ink tabular-nums text-[13px]">
                          {acc.number}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyText(acc.number, `No. Rekening ${acc.bank}`)}
                        className="text-[11px] font-semibold uppercase text-terracotta hover:underline cursor-pointer shrink-0"
                      >
                        Salin
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-surface-alt border border-hairline p-4 space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block">
                Alamat &amp; Kurir
              </span>
              <p className="font-semibold text-ink">{order.customer.fullName}</p>
              <p className="text-muted-slate">
                {order.customer.address}, Kec. {order.customer.district}, {order.customer.city},{' '}
                {order.customer.province} {order.customer.postalCode}
              </p>
              {order.customer.notes && (
                <p className="text-[12px] text-muted-slate italic">
                  Catatan: &ldquo;{order.customer.notes}&rdquo;
                </p>
              )}
              <p className="text-ink font-medium pt-1 inline-flex items-center gap-1.5">
                <PackageCheck className="w-3.5 h-3.5" />
                {order.shippingMethod.name}
              </p>
            </div>
          </div>

          {/* Upload Bukti Transfer (Compressed WebP) */}
          {order.paymentMethod.id !== 'cod' && (
            <div className="mb-8 pb-8 border-b border-hairline space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[12px] font-semibold uppercase tracking-widest text-ink">
                    Upload Bukti Transfer
                  </h2>
                  <p className="text-[12px] text-muted-slate mt-0.5">
                    Semua format gambar diterima (maks. 5 MB). Otomatis dikompres ke WebP.
                  </p>
                </div>
                {!isExpired && !isPaid && (
                  <label className="px-4 py-2.5 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-widest hover:bg-neutral-800 cursor-pointer inline-flex items-center gap-2">
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploadingProof
                        ? 'Mengompres WebP...'
                        : order.paymentProofUrl
                          ? 'Ganti Bukti Transfer'
                          : 'Pilih & Upload Bukti'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingProof}
                      onChange={handleUploadProof}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              {proofInfo && <p className="text-[12px] text-emerald-700 font-medium">{proofInfo}</p>}

              {order.paymentProofUrl && (
                <div className="border border-hairline bg-surface-alt p-4 flex items-center gap-4">
                  <img
                    src={order.paymentProofUrl}
                    alt="Bukti Transfer"
                    className="w-20 h-20 object-cover border border-hairline shrink-0"
                  />
                  <div className="text-[12px] space-y-1">
                    <p className="font-semibold text-ink">Bukti Transfer Sudah Diunggah</p>
                    <p className="text-muted-slate">
                      Admin UrbanStore akan segera memverifikasi pembayaran lo.
                    </p>
                    <a
                      href={order.paymentProofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block text-terracotta font-semibold underline"
                    >
                      Lihat Gambar Penuh ↗
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Receipt Items */}
          <div className="space-y-4 mb-8">
            <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate">
              Ringkasan Item ({order.items.length})
            </h2>
            <div className="divide-y divide-hairline border-t border-b border-hairline">
              {order.items.map((item) => (
                <div
                  key={`${item.productId}-${item.size}-${item.colorName}`}
                  className="py-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-18 bg-studio-gray border border-hairline shrink-0 overflow-hidden">
                      <EditorialImage src={item.image} alt={item.name} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-ink truncate">{item.name}</p>
                      <p className="text-[12px] text-muted-slate">
                        Size {item.size} · {item.colorName} · Qty {item.quantity}
                      </p>
                    </div>
                  </div>
                  <span className="text-[14px] font-semibold text-ink tabular-nums shrink-0">
                    {formatIDR(item.unitPrice * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Total Breakdown */}
          <div className="space-y-2 text-[14px] mb-8">
            <div className="flex justify-between text-muted-slate">
              <span>Subtotal</span>
              <span className="text-ink tabular-nums">{formatIDR(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-terracotta">
                <span>Diskon ({order.promoCode})</span>
                <span className="tabular-nums">-{formatIDR(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-muted-slate">
              <span>Ongkir</span>
              <span className="text-ink tabular-nums">
                {order.shippingFee === 0 ? 'GRATIS' : formatIDR(order.shippingFee)}
              </span>
            </div>
            <div className="pt-3 border-t border-hairline flex justify-between items-baseline">
              <span className="text-[15px] font-semibold text-ink">Total Pembayaran</span>
              <span className="text-xl font-semibold text-ink tabular-nums">
                {formatIDR(order.total)}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => navigate({ page: 'catalog', category: 'all' })}
              className="flex-1 py-4 bg-ink text-canvas text-[12px] font-semibold uppercase tracking-widest hover:bg-neutral-800 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Kepoin Koleksi Lainnya</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'home' })}
              className="py-4 px-8 border border-ink text-ink text-[12px] font-semibold uppercase tracking-widest hover:bg-ink hover:text-canvas transition-colors cursor-pointer"
            >
              Balik ke Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
