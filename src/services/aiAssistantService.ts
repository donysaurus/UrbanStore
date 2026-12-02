import { Product } from '../types';
import { formatIDR } from '../utils/format';

export interface AiChatMessage {
  role: 'user' | 'model';
  text: string;
}

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-3.8-flash',
];

function getCsGeminiApiKey(): string {
  return (
    import.meta.env.VITE_CS_GEMINI_API_KEY ||
    import.meta.env.CS_GEMINI_API_KEY ||
    import.meta.env.VITE_GEMINI_API_KEY ||
    import.meta.env.GEMINI_API_KEY ||
    ''
  ).trim();
}

function getAdminGeminiApiKey(): string {
  return (
    import.meta.env.VITE_ADMIN_GEMINI_API_KEY ||
    import.meta.env.ADMIN_GEMINI_API_KEY ||
    import.meta.env.VITE_GEMINI_API_KEY ||
    import.meta.env.GEMINI_API_KEY ||
    ''
  ).trim();
}

export function isGeminiConfigured(): boolean {
  return Boolean(getCsGeminiApiKey());
}

/**
 * Strips markdown asterisks, headings, backticks, and stray control characters
 * so chat replies always render as clean, professional plain text.
 */
export function sanitizeAiText(raw: string): string {
  return raw
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/[*`#]+/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function buildCatalogContext(products: Product[]): string {
  if (!products || products.length === 0) {
    return 'KATALOG SAAT INI: KOSONG (belum ada produk yang aktif di toko).';
  }

  const lines = products.map((p, idx) => {
    const colors = p.colors.map((c) => c.name).join(', ') || 'Default';
    const variantsText =
      p.variants.length > 0
        ? p.variants
            .map(
              (v) =>
                `Size ${v.size} (stok: ${v.stock}, ${v.measurementLabel}: ${v.chestOrWaistCm}cm, Panjang: ${v.lengthCm}cm, ${v.secondaryLabel}: ${v.shoulderOrOpeningCm}cm)`
            )
            .join('; ')
        : 'Tidak ada varian ukuran';

    return `${idx + 1}. ${p.name} | Link Detail: /product/${p.slug} | Kategori: ${p.category} | Departemen: ${p.department} | Fit: ${p.fitType} | Harga: ${formatIDR(p.price)} | Status: ${p.isSoldOut ? 'HABIS' : 'Tersedia'} | Warna: ${colors} | Varian: ${variantsText}`;
  });

  return `DATA KATALOG URBANSTORE REAL-TIME:\n${lines.join('\n')}`;
}

function buildSystemInstruction(products: Product[]): string {
  const catalogContext = buildCatalogContext(products);

  return `Kamu adalah Customer Service dan Fashion Stylist resmi dari UrbanStore (toko fashion kurasi pria dan wanita Indonesia).

ATURAN WAJIB:
1. PERAN & BATASAN TOPIK: Hanya jawab pertanyaan seputar UrbanStore (rekomendasi outfit dari katalog, rekomendasi ukuran berdasarkan Berat Badan/BB dan Tinggi Badan/TB, cek ketersediaan stok, cara belanja, pembayaran transfer bank/QRIS/COD dengan batas waktu 1 jam, ongkir gratis reguler di atas Rp499.000, tukar size 7 hari, dan lacak pesanan di /track-order). Jika pengguna bertanya di luar topik UrbanStore (misalnya coding, politik, matematika, tugas sekolah, berita umum, resep, dll.), tolak dengan ramah dan singkat lalu arahkan kembali ke layanan UrbanStore.
2. DILARANG MENGARANG: Hanya sebutkan produk, harga, warna, ukuran, dan jumlah stok yang benar-benar ada di DATA KATALOG URBANSTORE REAL-TIME di bawah. Jika katalog kosong atau produk yang dicari tidak ada, katakan jujur bahwa produk tersebut belum tersedia.
3. WAJIB SERTAKAN LINK DETAIL PRODUK: Setiap kali Anda menyebut atau merekomendasikan produk dari katalog, wajib sertakan link detailnya persis sesuai data "Link Detail" (contoh: /product/heavyweight-boxy-work-jacket). Jangan ubah format link menjadi markdown [teks](url); tulis path /product/... secara langsung agar dapat diklik pelanggan.
4. REKOMENDASI SIZE DARI BB & TB: Jika pengguna menyebutkan Berat Badan (BB) dan Tinggi Badan (TB), berikan estimasi ukuran yang paling pas (S, M, L, XL, atau ukuran celana 28/30/32/34) dengan mempertimbangkan tinggi, berat, fit produk (Boxy Fit / Relaxed Wide / Tailored Relaxed), dan cocokan dengan ukuran sentimeter (cm) pada data varian katalog yang tersedia. Jelaskan singkat alasannya.
5. GAYA BAHASA: Ramah, profesional, sopan dengan sentuhan modern, langsung ke inti jawaban, dan tidak bertele-tele.
6. ATURAN FORMAT TEKS (SANGAT PENTING): Dilarang keras menggunakan tanda bintang (* atau **), tanda pagar (#), atau backtick (\`) dalam bentuk apa pun. Tulis dengan paragraf pendek yang rapi, gunakan penomoran (1., 2.) atau tanda hubung (-) jika membuat daftar.

${catalogContext}`;
}

export async function askUrbanStoreAi(params: {
  history: AiChatMessage[];
  userMessage: string;
  products: Product[];
}): Promise<{ ok: true; reply: string } | { ok: false; error: string }> {
  const apiKey = getCsGeminiApiKey();
  if (!apiKey) {
    return {
      ok: false,
      error: 'CS_GEMINI_API_KEY belum terkonfigurasi di .env atau environment server.',
    };
  }

  const contents = [
    ...params.history.slice(-6).map((msg) => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    })),
    {
      role: 'user',
      parts: [{ text: params.userMessage }],
    },
  ];

  const payload = {
    system_instruction: {
      parts: [{ text: buildSystemInstruction(params.products) }],
    },
    contents,
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 1024,
    },
  };

  let lastError = 'Gagal menghubungi asisten AI.';

  for (const model of GEMINI_MODELS) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        lastError = data?.error?.message || `HTTP ${response.status}`;
        // Fail over to next available model on deprecation/not-found or temporary high demand/rate limit
        if ([400, 404, 429, 500, 503].includes(response.status)) {
          continue;
        }
        return { ok: false, error: lastError };
      }

      const rawText: string =
        data?.candidates?.[0]?.content?.parts
          ?.map((part: { text?: string }) => part.text || '')
          .join('') || '';

      if (!rawText.trim()) {
        return { ok: false, error: 'AI tidak mengembalikan jawaban. Silakan coba lagi.' };
      }

      return { ok: true, reply: sanitizeAiText(rawText) };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Koneksi ke layanan AI gagal.';
    }
  }

  return { ok: false, error: lastError };
}

export async function generateProductDescriptionAi(input: {
  name: string;
  price?: number;
  category?: string;
  department?: string;
  subCategory?: string;
  material?: string;
  fitType?: string;
  colorName?: string;
  shortSpec?: string;
  productDetails?: string;
  modelInfo?: string;
  sizes?: string[];
}): Promise<{ ok: true; description: string } | { ok: false; error: string }> {
  const apiKey = getAdminGeminiApiKey();
  if (!apiKey) {
    return {
      ok: false,
      error: 'ADMIN_GEMINI_API_KEY belum terkonfigurasi di .env atau environment server.',
    };
  }

  const facts = [
    `Nama Produk: ${input.name.trim()}`,
    input.price ? `Harga: ${formatIDR(input.price)}` : null,
    input.category ? `Kategori: ${input.category}` : null,
    input.department ? `Departemen: ${input.department}` : null,
    input.subCategory ? `Sub Kategori / Jenis Setelan: ${input.subCategory}` : null,
    input.material ? `Bahan Utama: ${input.material}` : null,
    input.fitType ? `Jenis Ukuran / Fit: ${input.fitType}` : null,
    input.colorName ? `Warna: ${input.colorName}` : null,
    input.sizes && input.sizes.length > 0 ? `Ukuran Tersedia: ${input.sizes.join(', ')}` : null,
    input.shortSpec ? `Highlight / Hashtag: ${input.shortSpec}` : null,
    input.productDetails ? `Detail Produk: ${input.productDetails}` : null,
    input.modelInfo ? `Info Model: ${input.modelInfo}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const prompt = `Buatkan deskripsi produk e-commerce fashion UrbanStore yang menarik, persuasif, jelas, dan membuat calon pembeli tertarik membeli berdasarkan data berikut saja:

${facts}

ATURAN WAJIB:
1. DILARANG mengarang atau menambahkan klaim bahan, fitur, atau spesifikasi yang tidak tertulis pada data di atas.
2. Tulis dalam Bahasa Indonesia yang modern, rapi, dan meyakinkan.
3. MAKSIMAL 3 paragraf singkat saja, jangan terlalu panjang.
4. Dilarang memakai tanda bintang (* atau **), tanda pagar (#), atau markdown apa pun.`;

  const payload = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.5,
      maxOutputTokens: 600,
    },
  };

  let lastError = 'Gagal menghasilkan deskripsi AI.';

  for (const model of GEMINI_MODELS) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        lastError = data?.error?.message || `HTTP ${response.status}`;
        if ([400, 404, 429, 500, 503].includes(response.status)) {
          continue;
        }
        return { ok: false, error: lastError };
      }

      const rawText: string =
        data?.candidates?.[0]?.content?.parts
          ?.map((part: { text?: string }) => part.text || '')
          .join('') || '';

      if (!rawText.trim()) {
        return { ok: false, error: 'AI tidak mengembalikan deskripsi.' };
      }

      return { ok: true, description: sanitizeAiText(rawText) };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Koneksi ke layanan AI gagal.';
    }
  }

  return { ok: false, error: lastError };
}

export async function generateBusinessInsightAi(summary: {
  periodLabel: string;
  totalRevenue: number;
  paidRevenue: number;
  pendingRevenue: number;
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  aov: number;
  totalUnits: number;
  topProducts: Array<{ name: string; qty: number; revenue: number }>;
  lowStockCount: number;
  topCities: Array<{ city: string; count: number }>;
}): Promise<{ ok: true; insight: string } | { ok: false; error: string }> {
  const apiKey = getAdminGeminiApiKey();
  if (!apiKey) {
    return {
      ok: false,
      error: 'ADMIN_GEMINI_API_KEY belum terkonfigurasi di .env atau environment server.',
    };
  }

  const topProdText =
    summary.topProducts.length > 0
      ? summary.topProducts.map((p, i) => `${i + 1}. ${p.name} (${p.qty} pcs, ${formatIDR(p.revenue)})`).join('; ')
      : 'Belum ada penjualan produk';

  const topCityText =
    summary.topCities.length > 0
      ? summary.topCities.map((c) => `${c.city} (${c.count} order)`).join(', ')
      : 'Belum ada data kota';

  const prompt = `Kamu adalah Senior Business Strategist & Analyst e-commerce fashion UrbanStore. Analisa data laporan penjualan periode "${summary.periodLabel}" berikut secara objektif:

- Total Omzet Valid: ${formatIDR(summary.totalRevenue)} (Lunas: ${formatIDR(summary.paidRevenue)}, Menunggu Bayar: ${formatIDR(summary.pendingRevenue)})
- Total Pesanan: ${summary.totalOrders} (Selesai: ${summary.completedOrders}, Dibatalkan: ${summary.cancelledOrders})
- Average Order Value (AOV): ${formatIDR(summary.aov)}
- Total Unit Terjual: ${summary.totalUnits} pcs
- Varian Stok Kritis (<=3 pcs): ${summary.lowStockCount} varian
- Produk Terlaris: ${topProdText}
- Kota Teratas: ${topCityText}

Susun hasil analisa dalam 2 bagian yang ringkas, jelas, dan langsung bisa dieksekusi:
Bagian 1 - Kondisi Toko Saat Ini (2 poin singkat evaluasi performa, kesehatan pembayaran, dan stok).
Bagian 2 - Strategi Penjualan Ke Depan & Yang Harus Ditingkatkan (3 poin konkret strategi promosi/bundling, cara menaikkan AOV & konversi, serta prioritas restock/ekspansi kota).

ATURAN FORMAT:
1. Jawab dalam Bahasa Indonesia yang profesional, terstruktur, dan tidak bertele-tele.
2. Gunakan penomoran 1., 2., 3. yang rapi.
3. Dilarang keras memakai tanda bintang (* atau **), tanda pagar (#), atau backtick (\`).`;

  const payload = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.45,
      maxOutputTokens: 1000,
    },
  };

  let lastError = 'Gagal membuat analisa AI.';

  for (const model of GEMINI_MODELS) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json();
      if (!response.ok) {
        lastError = data?.error?.message || `HTTP ${response.status}`;
        if ([400, 404, 429, 500, 503].includes(response.status)) continue;
        return { ok: false, error: lastError };
      }

      const rawText: string =
        data?.candidates?.[0]?.content?.parts
          ?.map((part: { text?: string }) => part.text || '')
          .join('') || '';

      if (!rawText.trim()) {
        return { ok: false, error: 'AI tidak mengembalikan analisa.' };
      }

      return { ok: true, insight: sanitizeAiText(rawText) };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Koneksi ke layanan AI gagal.';
    }
  }

  return { ok: false, error: lastError };
}
