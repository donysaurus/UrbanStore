import React from 'react';
import { Outlet } from 'react-router-dom';
import { AiStylistWidget } from '../components/AiStylistWidget';
import { CartDrawer } from '../components/CartDrawer';
import { Footer } from '../components/Footer';
import { Navbar } from '../components/Navbar';
import { SearchModal } from '../components/SearchModal';
import { SizeGuideModal } from '../components/SizeGuideModal';
import { Toast } from '../components/Toast';

export const StorefrontLayout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <Navbar />

      <main className="flex-1 pt-16">
        <Outlet />
      </main>

      <Footer />

      {/* Storefront Overlays */}
      <CartDrawer />
      <SizeGuideModal />
      <SearchModal />
      <Toast />
      <AiStylistWidget />
    </div>
  );
};
