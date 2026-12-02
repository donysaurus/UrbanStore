-- ============================================================================
-- URBANSTORE — INITIAL REFERENCE SEED DATA
-- Produk dummy dihapus: Admin menambahkan produk real langsung dari /admin.
-- Jalankan setelah supabase/schema.sql di Supabase SQL Editor.
-- ============================================================================

-- 1. SHIPPING METHODS
INSERT INTO public.shipping_methods (id, name, eta, fee, free_threshold, description, is_active, sort_order)
VALUES
  ('reguler', 'Kurir Reguler (JNE / J&T)', 'Estimasi 2–3 hari kerja', 18000, 499000, 'Gratis ongkir otomatis untuk total belanja di atas Rp499.000.', true, 1),
  ('express', 'SiCepat Best / Next Day', 'Estimasi 1–2 hari kerja', 29000, NULL, 'Prioritas kirim cepat dengan tracking real-time via WhatsApp.', true, 2),
  ('instant', 'Instant Same-Day (Jabodetabek)', 'Tiba hari ini (order sebelum 15:00 WIB)', 45000, NULL, 'Dikirim langsung dari studio gudang Jakarta Selatan.', true, 3)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  eta = EXCLUDED.eta,
  fee = EXCLUDED.fee,
  free_threshold = EXCLUDED.free_threshold,
  description = EXCLUDED.description,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order;

-- 2. PAYMENT METHODS
INSERT INTO public.payment_methods (id, name, subtitle, badge, max_order_amount, is_active, sort_order)
VALUES
  ('qris', 'QRIS Instan', 'Bayar sat-set dari m-Banking, GoPay, OVO, Dana, atau ShopeePay', 'Otomatis Verifikasi', NULL, true, 1),
  ('va', 'Virtual Account (BCA / Mandiri / BNI)', 'Transfer langsung tanpa perlu upload bukti bayar manual', NULL, NULL, true, 2),
  ('cod', 'COD (Bayar di Tempat)', 'Bayar tunai ke kurir saat paket sampai (maks. order Rp1.500.000)', NULL, 1500000, true, 3)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  subtitle = EXCLUDED.subtitle,
  badge = EXCLUDED.badge,
  max_order_amount = EXCLUDED.max_order_amount,
  is_active = EXCLUDED.is_active,
  sort_order = EXCLUDED.sort_order;

-- 3. PROMO CODES
INSERT INTO public.promo_codes (code, discount_type, discount_value, min_subtotal, max_discount, usage_limit, is_active)
VALUES
  ('URBAN10', 'percentage', 10, 0, NULL, NULL, true),
  ('HEMAT50', 'fixed', 50000, 350000, NULL, NULL, true)
ON CONFLICT (code) DO UPDATE SET
  discount_type = EXCLUDED.discount_type,
  discount_value = EXCLUDED.discount_value,
  min_subtotal = EXCLUDED.min_subtotal,
  max_discount = EXCLUDED.max_discount,
  is_active = EXCLUDED.is_active;

-- 4. 10 CURATED PRODUCTS (SVG Editorial Studio Illustrations)
INSERT INTO public.products (
  id, slug, name, category, department, look_number, price, original_price, discount_percent,
  badge, rating, review_count, short_spec, description, material, care_instructions,
  fit_type, colors, images, home_featured, home_span, is_sold_out, is_active, sort_order
) VALUES
  (
    'prod-work-jacket', 'heavyweight-boxy-work-jacket', 'Heavyweight Boxy Work Jacket',
    'pria', 'Outerwear', 'LOOK N° 01', 389000, 449000, 13,
    'NEW DROP', 4.9, 34, '12oz canvas cotton, metal zip front, double chest utility pockets',
    'Jaket workwear berbahan kanvas katun tebal 12oz dengan potongan boxy dan kerah lipat klasik.',
    '100% Heavyweight Cotton Canvas (340 GSM)',
    ARRAY['Cuci air dingin mode lembut', 'Jemur di tempat teduh', 'Jangan gunakan pemutih'],
    'Boxy Fit', '[{"name":"Onyx Black","hex":"#1E1E1D"},{"name":"Charcoal","hex":"#383836"}]'::jsonb,
    ARRAY['/images/products/work-jacket.svg'], true, 'spotlight-5', false, true, 1
  ),
  (
    'prod-nylon-windbreaker', 'cropped-technical-nylon-windbreaker', 'Cropped Technical Nylon Windbreaker',
    'unisex', 'Outerwear', 'LOOK N° 02', 329000, NULL, NULL,
    'NEW DROP', 4.8, 21, 'Water-repellent crinkle nylon, raglan sleeves, cropped elastic hem',
    'Windbreaker ringan berbahan nylon crinkle tahan percikan air dengan potongan cropped modern.',
    '100% Water-Repellent Crinkle Nylon',
    ARRAY['Cuci tangan atau mesin mode dingin', 'Jangan disetrika langsung'],
    'Cropped Hem', '[{"name":"Olive Sage","hex":"#5D6354"},{"name":"Onyx Black","hex":"#111111"}]'::jsonb,
    ARRAY['/images/products/nylon-windbreaker.svg'], true, 'spotlight-7', false, true, 2
  ),
  (
    'prod-supima-crewneck', 'midweight-supima-crewneck-tee', 'Midweight Supima Crewneck Tee',
    'pria', 'T-Shirts & Tops', 'LOOK N° 03', 149000, NULL, NULL,
    'RESTOCK', 4.9, 64, '240 GSM combed Supima cotton, thick ribbed collar, drop shoulder',
    'Kaus harian berbahan katun Supima 240 GSM yang adem namun tetap berstruktur.',
    '100% Supima Cotton Combed (240 GSM)',
    ARRAY['Cuci mesin air dingin', 'Jemur datar agar bentuk bahu terjaga'],
    'Boxy Fit', '[{"name":"Off White","hex":"#F5F3EE"},{"name":"Onyx Black","hex":"#111111"}]'::jsonb,
    ARRAY['/images/products/supima-crewneck.svg'], true, 'col-4', false, true, 3
  ),
  (
    'prod-mock-neck-top', 'ribbed-mock-neck-sleeveless-top', 'Ribbed Mock-Neck Sleeveless Top',
    'wanita', 'T-Shirts & Tops', 'LOOK N° 04', 169000, NULL, NULL,
    'NEW DROP', 4.8, 27, 'Stretch cotton-modal rib knit, clean mock-neck silhouette',
    'Atasan tanpa lengan berbahan rajut rib katun-modal yang lembut dan rapi.',
    '92% Cotton Modal, 8% Elastane Rib Knit',
    ARRAY['Cuci tangan dengan deterjen lembut', 'Jangan diperas terlalu kuat'],
    'Cropped Hem', '[{"name":"Espresso","hex":"#2A2624"},{"name":"Ecru","hex":"#EFECE6"}]'::jsonb,
    ARRAY['/images/products/mock-neck-top.svg'], true, 'col-4', false, true, 4
  ),
  (
    'prod-camp-collar-shirt', 'oversized-poplin-camp-collar-shirt', 'Oversized Poplin Camp Collar Shirt',
    'unisex', 'T-Shirts & Tops', 'LOOK N° 05', 229000, 269000, 15,
    'EXCLUSIVE', 4.9, 31, 'Crisp organic cotton poplin, open resort collar, chest patch pocket',
    'Kemeja lengan pendek kerah camp dengan bahan poplin katun organik yang sejuk untuk cuaca tropis.',
    '100% Organic Cotton Poplin (145 GSM)',
    ARRAY['Cuci mesin mode lembut', 'Setrika suhu sedang'],
    'Boxy Fit', '[{"name":"Warm Sand","hex":"#D9D2C5"},{"name":"Onyx Black","hex":"#111111"}]'::jsonb,
    ARRAY['/images/products/camp-collar-shirt.svg'], true, 'col-4', false, true, 5
  ),
  (
    'prod-pleated-chino', 'wide-leg-pleated-chino-trousers', 'Wide-Leg Pleated Chino Trousers',
    'pria', 'Pants & Trousers', 'LOOK N° 06', 299000, NULL, NULL,
    'NEW DROP', 4.9, 39, 'Brushed cotton twill, double front pleats, clean wide leg opening',
    'Celana chino potongan lebar dengan lipatan depan ganda yang memberi ruang gerak lega.',
    '100% Brushed Cotton Twill (280 GSM)',
    ARRAY['Cuci mesin air dingin', 'Setrika sepanjang garis lipatan tengah'],
    'Relaxed Wide', '[{"name":"Khaki Stone","hex":"#C4B59B"},{"name":"Charcoal","hex":"#2D2D2B"}]'::jsonb,
    ARRAY['/images/products/pleated-chino.svg'], false, NULL, false, true, 6
  ),
  (
    'prod-drape-culottes', 'high-waist-drape-culottes', 'High-Waist Drape Culottes',
    'wanita', 'Pants & Trousers', 'LOOK N° 07', 279000, NULL, NULL,
    'RESTOCK', 4.9, 45, 'Flowy Tencel-poly suiting, high-rise waistband, hidden side zip',
    'Kulot high-waist dengan bahan jatuh yang ringan dan anti-kusut.',
    '65% Tencel Lyocell, 35% Matte Polyester',
    ARRAY['Cuci lembut air dingin', 'Gunakan steamer untuk merapikan'],
    'Relaxed Wide', '[{"name":"Slate Charcoal","hex":"#3B3A37"},{"name":"Cream Ivory","hex":"#EFECE6"}]'::jsonb,
    ARRAY['/images/products/drape-culottes.svg'], false, NULL, false, true, 7
  ),
  (
    'prod-utility-cargo', 'relaxed-utility-cargo-pants', 'Relaxed Utility Cargo Pants',
    'unisex', 'Pants & Trousers', 'LOOK N° 08', 319000, 369000, 14,
    'LIMITED RUN', 4.8, 29, 'Ripstop cotton blend, articulated knee darts, expandable side pockets',
    'Celana kargo utilitas berbahan ripstop tangguh dengan saku samping bervolume.',
    '70% Cotton Ripstop, 30% Nylon',
    ARRAY['Cuci mesin air dingin', 'Balik celana saat menjemur'],
    'Relaxed Wide', '[{"name":"Forest Olive","hex":"#464E43"},{"name":"Onyx Black","hex":"#111111"}]'::jsonb,
    ARRAY['/images/products/utility-cargo.svg'], false, NULL, false, true, 8
  ),
  (
    'prod-double-breasted-blazer', 'double-breasted-wool-blend-blazer', 'Double-Breasted Wool-Blend Blazer',
    'wanita', 'Blazers & Tailoring', 'LOOK N° 09', 499000, NULL, NULL,
    'EXCLUSIVE', 4.9, 19, 'Structured peak lapel, 6-button front, breathable half-lined interior',
    'Blazer double-breasted dengan kerah peak lapel tegas dan potongan tailored rileks.',
    'Poly-Wool Matte Suiting · Breathable Bemberg Lining',
    ARRAY['Dry clean direkomendasikan', 'Simpan dengan hanger bahu lebar'],
    'Tailored Relaxed', '[{"name":"Deep Mocha","hex":"#4E3829"},{"name":"Onyx Black","hex":"#111111"}]'::jsonb,
    ARRAY['/images/products/double-breasted-blazer.svg'], false, NULL, false, true, 9
  ),
  (
    'prod-studio-blazer', 'single-breasted-minimalist-studio-blazer', 'Single-Breasted Minimalist Studio Blazer',
    'pria', 'Blazers & Tailoring', 'LOOK N° 10', 469000, 529000, 11,
    'NEW DROP', 4.9, 24, 'Soft-shoulder tailoring, 2-button notch lapel, internal welt pocket',
    'Blazer minimalis dengan bantalan bahu tipis yang natural untuk tampilan clean modern.',
    'Japanese Poly-Rayon Twill Suiting',
    ARRAY['Dry clean atau steam lembut', 'Jangan dilipat saat penyimpanan jangka panjang'],
    'Tailored Relaxed', '[{"name":"Carbon Black","hex":"#232322"},{"name":"Warm Charcoal","hex":"#464644"}]'::jsonb,
    ARRAY['/images/products/studio-blazer.svg'], false, NULL, false, true, 10
  )
ON CONFLICT (id) DO NOTHING;

-- 5. VARIANTS & CM MEASUREMENTS FOR 10 PRODUCTS
INSERT INTO public.product_variants (product_id, sku, size, stock, chest_or_waist_cm, length_cm, shoulder_or_opening_cm, measurement_label, secondary_label, sort_order) VALUES
  ('prod-work-jacket', 'US-WJ-S', 'S', 8, 56, 66, 48, 'Lebar Dada', 'Bahu', 1),
  ('prod-work-jacket', 'US-WJ-M', 'M', 12, 59, 69, 50, 'Lebar Dada', 'Bahu', 2),
  ('prod-work-jacket', 'US-WJ-L', 'L', 10, 62, 72, 52, 'Lebar Dada', 'Bahu', 3),
  ('prod-work-jacket', 'US-WJ-XL', 'XL', 5, 65, 75, 54, 'Lebar Dada', 'Bahu', 4),

  ('prod-nylon-windbreaker', 'US-NW-S', 'S', 10, 57, 62, 49, 'Lebar Dada', 'Bahu', 1),
  ('prod-nylon-windbreaker', 'US-NW-M', 'M', 15, 60, 65, 51, 'Lebar Dada', 'Bahu', 2),
  ('prod-nylon-windbreaker', 'US-NW-L', 'L', 9, 63, 68, 53, 'Lebar Dada', 'Bahu', 3),
  ('prod-nylon-windbreaker', 'US-NW-XL', 'XL', 4, 66, 70, 55, 'Lebar Dada', 'Bahu', 4),

  ('prod-supima-crewneck', 'US-SC-S', 'S', 18, 53, 68, 47, 'Lebar Dada', 'Bahu', 1),
  ('prod-supima-crewneck', 'US-SC-M', 'M', 22, 56, 71, 49, 'Lebar Dada', 'Bahu', 2),
  ('prod-supima-crewneck', 'US-SC-L', 'L', 16, 59, 74, 51, 'Lebar Dada', 'Bahu', 3),
  ('prod-supima-crewneck', 'US-SC-XL', 'XL', 8, 62, 76, 53, 'Lebar Dada', 'Bahu', 4),

  ('prod-mock-neck-top', 'US-MN-S', 'S', 14, 42, 53, 34, 'Lebar Dada', 'Bahu', 1),
  ('prod-mock-neck-top', 'US-MN-M', 'M', 16, 45, 55, 36, 'Lebar Dada', 'Bahu', 2),
  ('prod-mock-neck-top', 'US-MN-L', 'L', 10, 48, 57, 38, 'Lebar Dada', 'Bahu', 3),

  ('prod-camp-collar-shirt', 'US-CC-S', 'S', 11, 55, 69, 48, 'Lebar Dada', 'Bahu', 1),
  ('prod-camp-collar-shirt', 'US-CC-M', 'M', 15, 58, 72, 50, 'Lebar Dada', 'Bahu', 2),
  ('prod-camp-collar-shirt', 'US-CC-L', 'L', 12, 61, 74, 52, 'Lebar Dada', 'Bahu', 3),
  ('prod-camp-collar-shirt', 'US-CC-XL', 'XL', 6, 64, 76, 54, 'Lebar Dada', 'Bahu', 4),

  ('prod-pleated-chino', 'US-PC-28', '28', 8, 76, 99, 23, 'Lingkar Pinggang', 'Leg Opening', 1),
  ('prod-pleated-chino', 'US-PC-30', '30', 14, 80, 101, 24, 'Lingkar Pinggang', 'Leg Opening', 2),
  ('prod-pleated-chino', 'US-PC-32', '32', 12, 84, 103, 25, 'Lingkar Pinggang', 'Leg Opening', 3),
  ('prod-pleated-chino', 'US-PC-34', '34', 6, 88, 104, 26, 'Lingkar Pinggang', 'Leg Opening', 4),

  ('prod-drape-culottes', 'US-DC-S', 'S', 12, 68, 97, 29, 'Lingkar Pinggang', 'Leg Opening', 1),
  ('prod-drape-culottes', 'US-DC-M', 'M', 16, 72, 99, 30, 'Lingkar Pinggang', 'Leg Opening', 2),
  ('prod-drape-culottes', 'US-DC-L', 'L', 10, 76, 101, 31, 'Lingkar Pinggang', 'Leg Opening', 3),

  ('prod-utility-cargo', 'US-UC-28', '28', 7, 76, 100, 22, 'Lingkar Pinggang', 'Leg Opening', 1),
  ('prod-utility-cargo', 'US-UC-30', '30', 13, 80, 102, 23, 'Lingkar Pinggang', 'Leg Opening', 2),
  ('prod-utility-cargo', 'US-UC-32', '32', 11, 84, 104, 24, 'Lingkar Pinggang', 'Leg Opening', 3),
  ('prod-utility-cargo', 'US-UC-34', '34', 5, 88, 105, 25, 'Lingkar Pinggang', 'Leg Opening', 4),

  ('prod-double-breasted-blazer', 'US-DB-S', 'S', 6, 50, 70, 42, 'Lebar Dada', 'Bahu', 1),
  ('prod-double-breasted-blazer', 'US-DB-M', 'M', 9, 53, 72, 44, 'Lebar Dada', 'Bahu', 2),
  ('prod-double-breasted-blazer', 'US-DB-L', 'L', 5, 56, 74, 46, 'Lebar Dada', 'Bahu', 3),

  ('prod-studio-blazer', 'US-SB-S', 'S', 7, 53, 72, 45, 'Lebar Dada', 'Bahu', 1),
  ('prod-studio-blazer', 'US-SB-M', 'M', 11, 56, 74, 47, 'Lebar Dada', 'Bahu', 2),
  ('prod-studio-blazer', 'US-SB-L', 'L', 8, 59, 76, 49, 'Lebar Dada', 'Bahu', 3),
  ('prod-studio-blazer', 'US-SB-XL', 'XL', 4, 62, 78, 51, 'Lebar Dada', 'Bahu', 4)
ON CONFLICT (product_id, size) DO NOTHING;
