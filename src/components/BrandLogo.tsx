import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 28, className = '' }) => (
  <img
    src="/logo.svg"
    alt="UrbanStore Lettermark Logo"
    width={size}
    height={size}
    className={`shrink-0 block ${className}`}
  />
);
