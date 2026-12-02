import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Toast } from '../components/Toast';

export const AuthLayout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <header className="h-16 border-b border-hairline bg-canvas px-4 lg:px-12 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 font-editorial text-2xl uppercase tracking-wider text-ink"
        >
          <BrandLogo size={28} />
          <span>URBANSTORE.</span>
        </Link>
        <Link
          to="/catalog"
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-slate hover:text-ink transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Toko</span>
        </Link>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <Toast />
    </div>
  );
};
