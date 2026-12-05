import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/useAuth';

const AuthLoadingFallback: React.FC = () => (
  <div className="w-full py-28 flex flex-col items-center justify-center bg-canvas">
    <div className="w-6 h-6 border-2 border-ink border-t-transparent animate-spin mb-3" />
    <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate">
      Memeriksa Sesi Akun...
    </span>
  </div>
);

export const GuestOnlyRoute: React.FC = () => {
  const { isAuthenticated, isAdmin, isLoading, profile } = useAuth();
  const location = useLocation();

  if (isLoading || (isAuthenticated && !profile)) return <AuthLoadingFallback />;

  if (isAuthenticated) {
    const params = new URLSearchParams(location.search);
    const redirectTarget = params.get('redirect');
    if (redirectTarget && redirectTarget.startsWith('/')) {
      return <Navigate to={redirectTarget} replace />;
    }
    return <Navigate to={isAdmin ? '/admin/orders' : '/account/orders'} replace />;
  }

  return <Outlet />;
};

export const ProtectedRoute: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <AuthLoadingFallback />;

  if (!isAuthenticated) {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  return <Outlet />;
};

export const AdminRoute: React.FC = () => {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <AuthLoadingFallback />;

  if (!isAuthenticated) {
    const redirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center">
        <ShieldAlert className="w-10 h-10 text-terracotta mx-auto mb-4 stroke-[1.25]" />
        <span className="text-[11px] font-semibold uppercase tracking-widest text-terracotta block mb-2">
          403 · Forbidden
        </span>
        <h1 className="font-editorial text-3xl uppercase text-ink mb-3">
          Akses Ditolak (Khusus Admin).
        </h1>
        <p className="text-[14px] text-muted-slate mb-6 leading-relaxed">
          Halaman ini hanya bisa diakses oleh akun dengan role <strong>admin</strong>.
        </p>
        <a
          href="/"
          className="inline-block px-8 py-3.5 bg-ink text-canvas text-[12px] font-semibold uppercase tracking-widest hover:bg-neutral-800 transition-colors"
        >
          Balik ke Beranda ↗
        </a>
      </div>
    );
  }

  return <Outlet />;
};
