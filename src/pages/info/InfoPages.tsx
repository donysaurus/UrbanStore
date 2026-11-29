import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Ruler, ShieldCheck, Truck } from 'lucide-react';

export const SizeGuidePage: React.FC = () => (
  <div className="w-full bg-canvas py-12 lg:py-16">
    <div className="max-w-4xl mx-auto px-4 lg:px-8 space-y-8">
      <div className="border-b border-hairline pb-6">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-terracotta block mb-2">
          Size Confidence · Panduan Ukuran CM
        </span>
        <h1 className="font-editorial text-3xl sm:text-4xl uppercase text-ink">
          Size Guide UrbanStore
        </h1>
        <p className="text-[14px] text-muted-slate mt-2">
          Semua produk UrbanStore diukur datar (flat-lay) dalam satuan sentimeter (cm) dengan toleransi ±1–2 cm.
        </p>
      </div>

      <div className="space-y-6">
        <div className="border border-hairline bg-surface-alt p-6 space-y-4">
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-widest text-ink">
            <Ruler className="w-4 h-4 text-terracotta" />
            <span>Atasan &amp; Outerwear (cm)</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead>
                <tr className="border-b border-hairline text-[11px] uppercase tracking-wider text-muted-slate">
                  <th className="py-2.5 pr-4">Size</th>
                  <th className="py-2.5 pr-4">Lebar Dada</th>
                  <th className="py-2.5 pr-4">Panjang Baju</th>
                  <th className="py-2.5">Lebar Bahu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                <tr><td className="py-2.5 pr-4 font-semibold">S</td><td>56 cm</td><td>69 cm</td><td>49 cm</td></tr>
                <tr><td className="py-2.5 pr-4 font-semibold">M</td><td>59 cm</td><td>72 cm</td><td>51 cm</td></tr>
                <tr><td className="py-2.5 pr-4 font-semibold">L</td><td>62 cm</td><td>75 cm</td><td>53 cm</td></tr>
                <tr><td className="py-2.5 pr-4 font-semibold">XL</td><td>65 cm</td><td>78 cm</td><td>55 cm</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="border border-hairline bg-surface-alt p-6 space-y-4">
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-widest text-ink">
            <Ruler className="w-4 h-4 text-terracotta" />
            <span>Bawahan &amp; Trousers (cm)</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead>
                <tr className="border-b border-hairline text-[11px] uppercase tracking-wider text-muted-slate">
                  <th className="py-2.5 pr-4">Size</th>
                  <th className="py-2.5 pr-4">Lingkar Pinggang</th>
                  <th className="py-2.5 pr-4">Panjang Celana</th>
                  <th className="py-2.5">Leg Opening</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                <tr><td className="py-2.5 pr-4 font-semibold">28 / S</td><td>76 cm</td><td>98 cm</td><td>22 cm</td></tr>
                <tr><td className="py-2.5 pr-4 font-semibold">30 / M</td><td>80 cm</td><td>100 cm</td><td>23 cm</td></tr>
                <tr><td className="py-2.5 pr-4 font-semibold">32 / L</td><td>84 cm</td><td>102 cm</td><td>24 cm</td></tr>
                <tr><td className="py-2.5 pr-4 font-semibold">34 / XL</td><td>88 cm</td><td>104 cm</td><td>25 cm</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Link
        to="/catalog"
        className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-widest text-ink underline hover:text-terracotta"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Kembali ke Katalog</span>
      </Link>
    </div>
  </div>
);

export const ShippingReturnsPage: React.FC = () => (
  <div className="w-full bg-canvas py-12 lg:py-16">
    <div className="max-w-3xl mx-auto px-4 lg:px-8 space-y-8">
      <div className="border-b border-hairline pb-6">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-terracotta block mb-2">
          Info &amp; Bantuan
        </span>
        <h1 className="font-editorial text-3xl sm:text-4xl uppercase text-ink">
          Pengiriman &amp; Tukar Size
        </h1>
      </div>

      <div className="space-y-6 text-[14px] text-muted-slate leading-relaxed">
        <div className="border border-hairline bg-surface-alt p-6 space-y-2">
          <div className="flex items-center gap-2 text-ink font-semibold uppercase text-[12px] tracking-wider">
            <Truck className="w-4 h-4 text-terracotta" />
            <span>Jadwal Pengiriman</span>
          </div>
          <p>
            Pesanan yang pembayaran-nya sudah dikonfirmasi sebelum pukul 15:00 WIB dikirim di hari yang sama dari studio Jakarta Selatan. Gratis ongkir reguler berlaku otomatis untuk belanja di atas Rp499.000.
          </p>
        </div>

        <div className="border border-hairline bg-surface-alt p-6 space-y-2">
          <div className="flex items-center gap-2 text-ink font-semibold uppercase text-[12px] tracking-wider">
            <ShieldCheck className="w-4 h-4 text-terracotta" />
            <span>Garansi Tukar Size 7 Hari</span>
          </div>
          <p>
            Salah pilih ukuran? Lo bisa ajukan tukar size dalam 7 hari kerja setelah paket tiba selama hangtag masih utuh, produk belum dicuci, dan bebas noda/parfum.
          </p>
        </div>
      </div>

      <Link
        to="/catalog"
        className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-widest text-ink underline hover:text-terracotta"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Kepoin Koleksi</span>
      </Link>
    </div>
  </div>
);

export const PrivacyPage: React.FC = () => (
  <div className="w-full bg-canvas py-12 lg:py-16">
    <div className="max-w-3xl mx-auto px-4 lg:px-8 space-y-6 text-[14px] text-muted-slate leading-relaxed">
      <div className="border-b border-hairline pb-6">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-terracotta block mb-2">
          Legal · UrbanStore
        </span>
        <h1 className="font-editorial text-3xl sm:text-4xl uppercase text-ink">
          Privacy Policy
        </h1>
      </div>
      <p>
        UrbanStore menghargai privasi lo. Data nama, nomor WhatsApp, email, dan alamat pengiriman hanya digunakan untuk memproses pesanan, mengirimkan nomor resi, dan keperluan garansi tukar size.
      </p>
      <p>
        Kami tidak pernah menjual atau membagikan data pribadi pelanggan kepada pihak ketiga di luar mitra logistik pengiriman.
      </p>
      <Link to="/" className="inline-block text-[12px] font-semibold uppercase tracking-widest text-ink underline">
        ← Kembali ke Home
      </Link>
    </div>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="w-full bg-canvas py-12 lg:py-16">
    <div className="max-w-3xl mx-auto px-4 lg:px-8 space-y-6 text-[14px] text-muted-slate leading-relaxed">
      <div className="border-b border-hairline pb-6">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-terracotta block mb-2">
          Legal · UrbanStore
        </span>
        <h1 className="font-editorial text-3xl sm:text-4xl uppercase text-ink">
          Terms &amp; Conditions
        </h1>
      </div>
      <p>
        Dengan melakukan pemesanan di UrbanStore, lo menyetujui batas waktu pembayaran selama 1 jam untuk metode transfer bank/QRIS serta ketentuan retur dalam 7 hari kerja untuk produk dengan tag utuh.
      </p>
      <p>
        Seluruh harga ditampilkan dalam Rupiah (IDR) dan stok dikunci secara atomik saat pesanan dibuat.
      </p>
      <Link to="/" className="inline-block text-[12px] font-semibold uppercase tracking-widest text-ink underline">
        ← Kembali ke Home
      </Link>
    </div>
  </div>
);
