import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck, UserCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useAuth } from '../context/useAuth';

interface LoginPageProps {
  initialMode?: 'login' | 'register';
}

export const LoginPage: React.FC<LoginPageProps> = () => {
  const { signInWithGoogle, isAuthenticated, isAdmin, isLoading, profile } = useAuth();
  const { navigate: storeNavigate } = useStore();
  const routerNavigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTarget = searchParams.get('redirect');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && isAuthenticated && profile) {
      if (redirectTarget && redirectTarget.startsWith('/')) {
        routerNavigate(redirectTarget, { replace: true });
      } else if (isAdmin) {
        routerNavigate('/admin/orders', { replace: true });
      } else {
        routerNavigate('/account/orders', { replace: true });
      }
    }
  }, [isAdmin, isAuthenticated, isLoading, profile, redirectTarget, routerNavigate]);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    const res = await signInWithGoogle(redirectTarget);
    if (!res.ok) {
      setErrorMsg(res.error || 'Gagal menghubungkan ke Google. Pastikan Google OAuth sudah aktif.');
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full bg-canvas py-12 lg:py-20">
      <div className="max-w-5xl mx-auto px-4 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Editorial Value Prop */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-widest text-terracotta block mb-2">
              UrbanStore Access · Google OAuth
            </span>
            <h1 className="font-editorial text-4xl sm:text-5xl uppercase text-ink leading-none">
              Member &amp; <span className="italic">Curator</span> Portal.
            </h1>
          </div>

          <p className="text-[14px] text-muted-slate leading-relaxed">
            Masuk atau daftar instan dalam satu klik menggunakan akun Google lo untuk menyinkronkan
            keranjang, wishlist, dan memantau riwayat pesanan secara real-time.
          </p>

          <div className="border border-hairline bg-surface-alt p-5 space-y-4 text-[13px]">
            <div className="flex items-start gap-3">
              <UserCheck className="w-4 h-4 text-ink shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-ink uppercase text-[11px] tracking-wider">
                  Role Customer
                </p>
                <p className="text-muted-slate mt-0.5">
                  Otomatis aktif saat pertama kali masuk dengan Google. Simpan wishlist, sinkron
                  keranjang, auto-fill alamat checkout, dan lacak status pengiriman.
                </p>
              </div>
            </div>
            <div className="border-t border-hairline pt-4 flex items-start gap-3">
              <ShieldCheck className="w-4 h-4 text-terracotta shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-ink uppercase text-[11px] tracking-wider">
                  Role Admin / Kurator
                </p>
                <p className="text-muted-slate mt-0.5">
                  Akun Google yang sudah dipromosikan sebagai Admin otomatis diarahkan ke Portal
                  Admin untuk kelola pesanan, stok produk, laporan, dan promo.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => storeNavigate({ page: 'catalog', category: 'all' })}
              className="text-[12px] font-semibold uppercase tracking-widest text-ink underline hover:text-terracotta cursor-pointer"
            >
              Atau Lanjut Guest Browsing Tanpa Akun ↗
            </button>
          </div>
        </div>

        {/* Right: Single Google Auth Card */}
        <div className="lg:col-span-7 border border-hairline bg-canvas p-6 sm:p-10 space-y-6">
          <div className="border-b border-hairline pb-5 space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate block">
              Masuk atau Daftar Otomatis
            </span>
            <h2 className="font-editorial text-2xl sm:text-3xl uppercase text-ink">
              Satu Klik Pakai Google
            </h2>
            <p className="text-[13px] text-muted-slate">
              Nggak perlu bikin password baru. Akun customer otomatis dibuat kalau ini kunjungan
              pertama lo.
            </p>
          </div>

          {errorMsg && (
            <div className="p-4 border border-terracotta bg-surface-alt text-[13px] text-terracotta font-medium">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleLogin}
            className="w-full h-13 px-6 bg-ink text-canvas text-[12px] font-semibold uppercase tracking-widest hover:bg-neutral-800 disabled:bg-neutral-400 transition-colors flex items-center justify-center gap-3 cursor-pointer"
          >
            {/* Official Google "G" SVG */}
            <svg className="w-5 h-5 shrink-0 bg-white rounded-full p-0.5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{submitting ? 'Mengarahkan ke Google...' : 'Lanjutkan dengan Google'}</span>
          </button>

          <p className="text-[11px] text-muted-slate leading-relaxed">
            Dengan melanjutkan, lo menyetujui Privacy Policy dan Terms &amp; Conditions UrbanStore.
            Akses Admin &amp; Customer dipisahkan otomatis berdasarkan role akun di database.
          </p>
        </div>
      </div>
    </div>
  );
};
