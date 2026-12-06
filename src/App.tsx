import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { AdminLayout } from './layouts/AdminLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { StorefrontLayout } from './layouts/StorefrontLayout';
import { HomePage } from './pages/HomePage';
import { AdminRoute, GuestOnlyRoute, ProtectedRoute } from './routes/RouteGuards';

const CatalogPage = lazy(() =>
  import('./pages/CatalogPage').then((m) => ({ default: m.CatalogPage }))
);
const ProductDetailPage = lazy(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const LookbookPage = lazy(() =>
  import('./pages/LookbookPage').then((m) => ({ default: m.LookbookPage }))
);
const CartPage = lazy(() =>
  import('./pages/CartPage').then((m) => ({ default: m.CartPage }))
);
const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const WishlistPage = lazy(() =>
  import('./pages/WishlistPage').then((m) => ({ default: m.WishlistPage }))
);
const OrderSuccessPage = lazy(() =>
  import('./pages/OrderSuccessPage').then((m) => ({ default: m.OrderSuccessPage }))
);
const InvoicePage = lazy(() =>
  import('./pages/InvoicePage').then((m) => ({ default: m.InvoicePage }))
);
const TrackOrderPage = lazy(() =>
  import('./pages/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const AccountPage = lazy(() =>
  import('./pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminReportsPage = lazy(() =>
  import('./pages/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage }))
);
const AdminProfilePage = lazy(() =>
  import('./pages/admin/AdminProfilePage').then((m) => ({ default: m.AdminProfilePage }))
);
const SizeGuidePage = lazy(() =>
  import('./pages/info/InfoPages').then((m) => ({ default: m.SizeGuidePage }))
);
const ShippingReturnsPage = lazy(() =>
  import('./pages/info/InfoPages').then((m) => ({ default: m.ShippingReturnsPage }))
);
const PrivacyPage = lazy(() =>
  import('./pages/info/InfoPages').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = lazy(() =>
  import('./pages/info/InfoPages').then((m) => ({ default: m.TermsPage }))
);

const PageFallback: React.FC = () => (
  <div className="w-full py-28 flex flex-col items-center justify-center bg-canvas">
    <div className="w-6 h-6 border-2 border-ink border-t-transparent animate-spin mb-3" />
    <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-slate">
      Memuat Halaman...
    </span>
  </div>
);

const NotFoundPage: React.FC = () => {
  const { navigate } = useStore();
  return (
    <div className="max-w-xl mx-auto px-4 py-24 text-center">
      <span className="text-[11px] font-semibold uppercase tracking-widest text-terracotta block mb-2">
        404 · Halaman Tidak Ditemukan
      </span>
      <h1 className="font-editorial text-4xl uppercase text-ink mb-3">
        Waduh, Rutenya Nyasar Nih.
      </h1>
      <p className="text-[14px] text-muted-slate mb-8 leading-relaxed">
        Halaman yang lo cari nggak tersedia atau udah dipindahin. Yuk balik ke beranda atau
        langsung kepoin koleksi terbaru kita.
      </p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <button
          type="button"
          onClick={() => navigate({ page: 'catalog', category: 'all' })}
          className="px-8 py-3.5 bg-ink text-canvas text-[12px] font-semibold uppercase tracking-widest hover:bg-neutral-800 transition-colors cursor-pointer"
        >
          Kepoin Koleksi ↗
        </button>
        <button
          type="button"
          onClick={() => navigate({ page: 'home' })}
          className="px-8 py-3.5 border border-ink text-ink text-[12px] font-semibold uppercase tracking-widest hover:bg-ink hover:text-canvas transition-colors cursor-pointer"
        >
          Balik ke Home
        </button>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <StoreProvider>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              {/* 1. Auth Routes (Minimal Layout + GuestOnly Guard) */}
              <Route element={<GuestOnlyRoute />}>
                <Route element={<AuthLayout />}>
                  <Route path="/login" element={<LoginPage initialMode="login" />} />
                  <Route path="/register" element={<LoginPage initialMode="register" />} />
                </Route>
              </Route>

              {/* 2. Admin Routes (Dedicated AdminLayout + AdminRoute Guard) */}
              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<Navigate to="/admin/orders" replace />} />
                  <Route path="overview" element={<AdminDashboardPage section="overview" />} />
                  <Route path="reports" element={<AdminReportsPage />} />
                  <Route path="orders" element={<AdminDashboardPage section="orders" />} />
                  <Route path="products" element={<AdminDashboardPage section="inventory" />} />
                  <Route path="promos" element={<AdminDashboardPage section="promos" />} />
                  <Route path="ai-quota" element={<AdminDashboardPage section="ai-quota" />} />
                  <Route path="profile" element={<AdminProfilePage />} />
                </Route>
              </Route>

              {/* 3. Public & Customer Storefront Routes */}
              <Route element={<StorefrontLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/catalog" element={<CatalogPage />} />
                <Route path="/products" element={<CatalogPage />} />
                <Route path="/product/:slug" element={<ProductDetailPage />} />
                <Route path="/lookbook" element={<LookbookPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/wishlist" element={<WishlistPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/order-success/:orderNumber" element={<OrderSuccessPage />} />
                <Route path="/order/:orderNumber/invoice" element={<InvoicePage />} />
                <Route path="/track-order" element={<TrackOrderPage />} />
                <Route path="/track-order/:orderNumber" element={<TrackOrderPage />} />

                {/* Info & Legal Pages */}
                <Route path="/size-guide" element={<SizeGuidePage />} />
                <Route path="/shipping-returns" element={<ShippingReturnsPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />

                {/* Protected Customer Account Routes */}
                <Route element={<ProtectedRoute />}>
                  <Route path="/account" element={<AccountPage />} />
                  <Route path="/account/orders" element={<AccountPage />} />
                  <Route path="/account/profile" element={<AccountPage />} />
                </Route>

                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </Suspense>
        </StoreProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
