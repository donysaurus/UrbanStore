import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ArrowLeft, BarChart3, LayoutDashboard, LogOut, Package, ShoppingBag, Sparkles, Tag, User } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Toast } from '../components/Toast';
import { useAuth } from '../context/useAuth';

const ADMIN_NAV = [
  { to: '/admin/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/reports', label: 'Laporan', icon: BarChart3 },
  { to: '/admin/orders', label: 'Pesanan', icon: ShoppingBag },
  { to: '/admin/products', label: 'Produk & Stok', icon: Package },
  { to: '/admin/promos', label: 'Kode Promo', icon: Tag },
  { to: '/admin/ai-quota', label: 'Kuota AI', icon: Sparkles },
  { to: '/admin/profile', label: 'Profil Admin', icon: User },
];

export const AdminLayout: React.FC = () => {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-canvas text-ink">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 border-b lg:border-b-0 lg:border-r border-hairline bg-surface-alt shrink-0 flex flex-col justify-between">
        <div>
          <div className="h-16 px-5 border-b border-hairline flex items-center justify-between">
            <Link to="/admin/overview" className="inline-flex items-center gap-2 font-editorial text-xl uppercase tracking-wider text-ink">
              <BrandLogo size={24} />
              <span>
                URBANSTORE <span className="text-terracotta text-[11px] font-sans font-semibold">ADMIN</span>
              </span>
            </Link>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `px-3.5 py-2.5 text-[12px] font-semibold uppercase tracking-wider inline-flex items-center gap-2.5 whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-ink text-canvas'
                        : 'text-muted-slate hover:text-ink hover:bg-canvas'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-hairline hidden lg:block space-y-3">
          <div className="text-[12px]">
            <p className="font-semibold text-ink truncate">{profile?.fullName || 'Admin UrbanStore'}</p>
            <p className="text-muted-slate truncate">{profile?.email}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Link
              to="/"
              className="px-3 py-2 border border-hairline bg-canvas text-[11px] font-semibold uppercase tracking-wider text-ink hover:border-ink inline-flex items-center gap-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Lihat Storefront</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-2 border border-hairline text-[11px] font-semibold uppercase tracking-wider text-terracotta hover:border-terracotta inline-flex items-center gap-2 cursor-pointer text-left"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <Outlet />
      </main>

      <Toast />
    </div>
  );
};
