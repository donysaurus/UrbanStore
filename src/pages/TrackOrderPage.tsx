import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Package,
  Search,
  Truck,
} from 'lucide-react';
import { EditorialImage } from '../components/EditorialImage';
import { useStore } from '../context/StoreContext';
import { OrderRecord } from '../types';
import { formatIDR } from '../utils/format';

interface TrackingStep {
  key: string;
  title: string;
  subtitle: string;
  done: boolean;
  active: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

export const TrackOrderPage: React.FC = () => {
  const { orderNumber: paramOrderNumber } = useParams<{ orderNumber: string }>();
  const navigate = useNavigate();
  const { getOrder, fetchOrderByNumber, showToast } = useStore();

  const [inputOrderNumber, setInputOrderNumber] = useState(paramOrderNumber ?? '');
  const [order, setOrder] = useState<OrderRecord | null>(() =>
    paramOrderNumber ? getOrder(paramOrderNumber) ?? null : null
  );
  const [loading, setLoading] = useState(Boolean(paramOrderNumber));
  const [searched, setSearched] = useState(Boolean(paramOrderNumber));

  useEffect(() => {
    if (!paramOrderNumber) {
      setOrder(null);
      setLoading(false);
      setSearched(false);
      return;
    }

    setInputOrderNumber(paramOrderNumber);
    setSearched(true);
    let active = true;
    const local = getOrder(paramOrderNumber);
    if (local) setOrder(local);
    setLoading(!local);

    fetchOrderByNumber(paramOrderNumber)
      .then((fetched) => {
        if (!active) return;
        if (fetched) setOrder(fetched);
        else if (!local) setOrder(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchOrderByNumber, getOrder, paramOrderNumber]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputOrderNumber.trim().toUpperCase();
    if (!cleaned) {
      showToast('Masukin nomor pesanan dulu ya (contoh: US-2026-1001AB).', 'error');
      return;
    }
    navigate(`/track-order/${encodeURIComponent(cleaned)}`);
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} berhasil disalin!`, 'success');
    } catch {
      showToast(`Gagal menyalin ${label}.`, 'error');
    }
  };

  const buildSteps = (ord: OrderRecord): TrackingStep[] => {
    const isCancelled = ord.status === 'Dibatalkan';
    const isPaid = Boolean(ord.isPaid) || ord.status !== 'Menunggu Pembayaran';
    const isPreparing =
      ord.status === 'Diproses Kurator' || ord.status === 'Dikirim' || ord.status === 'Selesai';
    const isShipped = ord.status === 'Dikirim' || ord.status === 'Selesai';
    const isDelivered = ord.status === 'Selesai';

    if (isCancelled) return [];

    return [
      {
        key: 'created',
        title: 'Pesanan Dibuat',
        subtitle: `Order #${ord.orderNumber} tercatat pada ${new Date(ord.createdAt).toLocaleString('id-ID')}.`,
        done: true,
        active: ord.status === 'Menunggu Pembayaran' && !isPaid,
        icon: Clock,
      },
      {
        key: 'paid',
        title: 'Pembayaran Terverifikasi',
        subtitle:
          ord.paymentMethod.id === 'cod'
            ? 'Metode COD aktif — pembayaran dilakukan saat paket tiba.'
            : isPaid
              ? 'Pembayaran telah dikonfirmasi Lunas oleh Admin UrbanStore.'
              : 'Menunggu konfirmasi pembayaran / upload bukti transfer.',
        done: isPaid,
        active: false,
        icon: CheckCircle2,
      },
      {
        key: 'packing',
        title: 'Persiapan & Quality Check Kurator',
        subtitle:
          'Kurator UrbanStore melakukan pengecekan jahitan, ukuran, dan pengemasan rapi dari studio.',
        done: isPreparing,
        active: ord.status === 'Diproses Kurator',
        icon: Package,
      },
      {
        key: 'shipped',
        title: 'Diserahkan ke Kurir & Dalam Pengiriman',
        subtitle: ord.trackingNumber
          ? `Paket dikirim via ${ord.shippingMethod.name} dengan No. Resi ${ord.trackingNumber}.`
          : `Paket dalam proses serah terima ke kurir ${ord.shippingMethod.name}.`,
        done: isShipped,
        active: ord.status === 'Dikirim',
        icon: Truck,
      },
      {
        key: 'delivering',
        title: isDelivered ? 'Pesanan Telah Diterima' : 'Kurir Segera Mengantar ke Alamat Customer',
        subtitle: isDelivered
          ? `Paket sudah sampai di alamat ${ord.customer.fullName}. Terima kasih sudah belanja di UrbanStore!`
          : `Kurir sedang menuju alamat tujuan: ${ord.customer.address}, Kec. ${ord.customer.district}, ${ord.customer.city}.`,
        done: isDelivered,
        active: ord.status === 'Dikirim',
        icon: MapPin,
      },
    ];
  };

  const steps = order ? buildSteps(order) : [];

  return (
    <div className="w-full bg-canvas py-10 lg:py-16">
      <div className="max-w-3xl mx-auto px-4 lg:px-8 space-y-8">
        {/* Header & Search */}
        <div className="border-b border-hairline pb-8 space-y-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-terracotta block mb-1.5">
              Live Order Tracking
            </span>
            <h1 className="font-editorial text-3xl sm:text-4xl uppercase text-ink">
              Lacak Pesanan Lo
            </h1>
            <p className="text-[14px] text-muted-slate mt-1.5">
              Pantau langkah persiapan kurator hingga kurir mengantarkan paket ke alamat tujuan.
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3 pt-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-muted-slate absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inputOrderNumber}
                onChange={(e) => setInputOrderNumber(e.target.value)}
                placeholder="Masukkan Nomor Order (contoh: US-2026-1001AB)"
                className="w-full h-12 pl-10 pr-4 bg-canvas border border-hairline text-[14px] text-ink focus:outline-none focus:border-ink"
              />
            </div>
            <button
              type="submit"
              className="h-12 px-7 bg-ink text-canvas text-[12px] font-semibold uppercase tracking-widest hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
            >
              Lacak Sekarang
            </button>
          </form>
        </div>

        {/* Loading */}
        {loading && (
          <div className="py-16 text-center text-[12px] uppercase tracking-widest text-muted-slate">
            Mencari status pengiriman pesanan...
          </div>
        )}

        {/* Not Found */}
        {!loading && searched && !order && (
          <div className="border border-hairline bg-surface-alt p-8 text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-terracotta mx-auto stroke-[1.5]" />
            <h2 className="font-editorial text-2xl uppercase text-ink">
              Pesanan Tidak Ditemukan
            </h2>
            <p className="text-[13px] text-muted-slate max-w-md mx-auto">
              Pastikan nomor order <strong className="text-ink">#{paramOrderNumber}</strong> sudah
              benar sesuai invoice atau konfirmasi checkout lo.
            </p>
          </div>
        )}

        {/* Tracking Result */}
        {!loading && order && (
          <div className="space-y-8">
            {/* Summary Banner */}
            <div className="border border-hairline bg-surface-alt p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block">
                  Nomor Pesanan
                </span>
                <p className="text-lg font-semibold text-ink tabular-nums">#{order.orderNumber}</p>
                <p className="text-[12px] text-muted-slate">
                  Kurir: <strong className="text-ink">{order.shippingMethod.name}</strong>
                </p>
              </div>

              <div className="text-left sm:text-right space-y-2">
                <span className="inline-block px-3 py-1 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-widest">
                  {order.status}
                </span>
                {order.trackingNumber && (
                  <div className="flex items-center sm:justify-end gap-2">
                    <span className="text-[12px] text-muted-slate">
                      Resi: <strong className="text-ink tabular-nums">{order.trackingNumber}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(order.trackingNumber!, 'Nomor Resi')}
                      className="text-[11px] font-semibold uppercase text-terracotta hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      Salin
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Cancelled Notice or Timeline */}
            {order.status === 'Dibatalkan' ? (
              <div className="border border-terracotta bg-surface-alt p-6 flex items-start gap-3 text-terracotta">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[13px] font-semibold uppercase tracking-wider">
                    Pesanan Dibatalkan
                  </p>
                  <p className="text-[13px] text-muted-slate mt-1">
                    Pesanan ini telah dibatalkan. Silakan buat pesanan baru di katalog jika masih
                    berminat.
                  </p>
                </div>
              </div>
            ) : (
              <div className="border border-hairline bg-canvas p-6 sm:p-8">
                <h2 className="text-[12px] font-semibold uppercase tracking-widest text-muted-slate mb-6">
                  Progres Persiapan &amp; Pengiriman
                </h2>
                <div className="space-y-6">
                  {steps.map((step, idx) => {
                    const Icon = step.icon;
                    const isLast = idx === steps.length - 1;
                    return (
                      <div key={step.key} className="relative flex gap-4">
                        {!isLast && (
                          <div
                            className={`absolute left-[15px] top-9 bottom-[-24px] w-[2px] ${
                              step.done ? 'bg-ink' : 'bg-hairline'
                            }`}
                          />
                        )}
                        <div
                          className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 z-10 ${
                            step.done
                              ? 'bg-ink text-canvas border-ink'
                              : step.active
                                ? 'bg-terracotta text-canvas border-terracotta'
                                : 'bg-canvas text-muted-slate border-hairline'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="pb-1">
                          <p
                            className={`text-[14px] font-semibold ${
                              step.done || step.active ? 'text-ink' : 'text-muted-slate'
                            }`}
                          >
                            {step.title}
                            {step.active && (
                              <span className="ml-2 px-2 py-0.5 bg-terracotta text-canvas text-[10px] uppercase tracking-wider">
                                Sedang Berjalan
                              </span>
                            )}
                          </p>
                          <p className="text-[13px] text-muted-slate mt-0.5 leading-relaxed">
                            {step.subtitle}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Destination & Items */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="border border-hairline bg-surface-alt p-5 space-y-1.5 text-[13px]">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block mb-1">
                  Alamat Tujuan
                </span>
                <p className="font-semibold text-ink">{order.customer.fullName}</p>
                <p className="text-muted-slate">{order.customer.whatsapp}</p>
                <p className="text-muted-slate">
                  {order.customer.address}, Kec. {order.customer.district}, {order.customer.city},{' '}
                  {order.customer.province} {order.customer.postalCode}
                </p>
              </div>

              <div className="border border-hairline bg-surface-alt p-5 space-y-3 text-[13px]">
                <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block">
                  Item Dikirim ({order.items.length})
                </span>
                <div className="space-y-2.5">
                  {order.items.map((item) => (
                    <div
                      key={`${item.productId}-${item.size}-${item.colorName}`}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-12 bg-studio-gray border border-hairline shrink-0 overflow-hidden">
                          <EditorialImage src={item.image} alt={item.name} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-ink truncate">{item.name}</p>
                          <p className="text-[11px] text-muted-slate">
                            Size {item.size} · {item.colorName} ×{item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="font-semibold text-ink tabular-nums shrink-0">
                        {formatIDR(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to={`/order/${encodeURIComponent(order.orderNumber)}/invoice`}
                className="px-6 py-3 border border-ink text-ink text-[11px] font-semibold uppercase tracking-widest hover:bg-ink hover:text-canvas transition-colors"
              >
                Lihat Invoice ↗
              </Link>
              <Link
                to="/catalog"
                className="px-6 py-3 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-widest hover:bg-neutral-800 transition-colors"
              >
                Belanja Lagi ↗
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
