import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { OrderRecord } from '../types';
import { formatIDR } from '../utils/format';

export const InvoicePage: React.FC = () => {
  const { orderNumber = '' } = useParams<{ orderNumber: string }>();
  const { getOrder, fetchOrderByNumber } = useStore();
  const localOrder = getOrder(orderNumber);
  const [remoteOrder, setRemoteOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(!localOrder);

  const order = remoteOrder ?? localOrder;

  useEffect(() => {
    if (!orderNumber) return;
    let active = true;
    fetchOrderByNumber(orderNumber)
      .then((res) => {
        if (active && res) setRemoteOrder(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchOrderByNumber, orderNumber]);

  if (loading) {
    return (
      <div className="py-24 text-center text-[12px] uppercase tracking-widest text-muted-slate">
        Memuat Invoice...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-editorial text-3xl uppercase text-ink">Invoice Tidak Ditemukan</h1>
        <Link
          to="/catalog"
          className="inline-block px-6 py-3 bg-ink text-canvas text-[12px] font-semibold uppercase tracking-widest"
        >
          Kembali ke Katalog
        </Link>
      </div>
    );
  }

  const isPaid =
    Boolean(order.isPaid) || (order.status !== 'Menunggu Pembayaran' && order.status !== 'Dibatalkan');

  return (
    <div className="w-full bg-canvas py-10 lg:py-14">
      <div className="max-w-3xl mx-auto px-4 lg:px-8 space-y-6">
        <div className="flex items-center justify-between gap-4 print:hidden">
          <Link
            to={`/order-success/${encodeURIComponent(order.orderNumber)}`}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-widest text-muted-slate hover:text-ink"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Status Order</span>
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 bg-ink text-canvas text-[11px] font-semibold uppercase tracking-widest inline-flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>

        <div className="border border-hairline bg-canvas p-6 sm:p-10 space-y-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-6">
            <div>
              <p className="font-editorial text-2xl uppercase tracking-wider text-ink">URBANSTORE.</p>
              <p className="text-[12px] text-muted-slate mt-1">
                PT UrbanStore Indonesia · Jakarta Selatan
              </p>
            </div>
            <div className="text-left sm:text-right space-y-1.5">
              <span
                className={`inline-block px-3 py-1 text-[11px] font-semibold uppercase tracking-widest border ${
                  isPaid
                    ? 'bg-emerald-700 text-canvas border-emerald-700'
                    : 'bg-surface-alt text-terracotta border-terracotta'
                }`}
              >
                {isPaid ? 'LUNAS' : 'BELUM LUNAS'}
              </span>
              <p className="text-[13px] font-semibold text-ink tabular-nums">
                INVOICE #{order.orderNumber}
              </p>
              <p className="text-[12px] text-muted-slate">
                Tanggal: {new Date(order.createdAt).toLocaleString('id-ID')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-[13px]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate mb-1">
                Ditagihkan Kepada
              </p>
              <p className="font-semibold text-ink">{order.customer.fullName}</p>
              <p className="text-muted-slate">{order.customer.email}</p>
              <p className="text-muted-slate">{order.customer.whatsapp}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate mb-1">
                Alamat Pengiriman
              </p>
              <p className="text-muted-slate">
                {order.customer.address}, Kec. {order.customer.district}, {order.customer.city},{' '}
                {order.customer.province} {order.customer.postalCode}
              </p>
              <p className="text-ink font-medium mt-1">
                Kurir: {order.shippingMethod.name} · {order.paymentMethod.name}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead>
                <tr className="border-b border-hairline text-[11px] uppercase tracking-wider text-muted-slate">
                  <th className="py-2.5 pr-4">Produk</th>
                  <th className="py-2.5 pr-4">Varian</th>
                  <th className="py-2.5 pr-4 text-right">Qty</th>
                  <th className="py-2.5 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {order.items.map((item) => (
                  <tr key={`${item.productId}-${item.size}-${item.colorName}`}>
                    <td className="py-3 pr-4 font-medium text-ink">{item.name}</td>
                    <td className="py-3 pr-4 text-muted-slate">
                      Size {item.size} · {item.colorName}
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums">{item.quantity}</td>
                    <td className="py-3 text-right font-semibold tabular-nums">
                      {formatIDR(item.unitPrice * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-hairline pt-4 space-y-2 text-[13px] max-w-xs ml-auto">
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
            <div className="border-t border-hairline pt-2 flex justify-between text-[15px] font-semibold text-ink">
              <span>Total</span>
              <span className="tabular-nums">{formatIDR(order.total)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
