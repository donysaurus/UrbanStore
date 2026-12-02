import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { OrderRecord } from '../types';
import { formatIDR } from './format';

export interface SalesReportPdfPayload {
  periodId: string;
  periodLabel: string;
  generatedBy: string;
  totalRevenue: number;
  paidRevenue: number;
  pendingRevenue: number;
  totalOrders: number;
  completedCount: number;
  cancelledCount: number;
  completionRate: number;
  aov: number;
  totalUnits: number;
  totalDiscount: number;
  topProducts: Array<{ name: string; qty: number; revenue: number }>;
  lowStockVariants: Array<{ productName: string; size: string; stock: number }>;
  orders: OrderRecord[];
  aiInsight?: string | null;
}

export function exportSalesReportPdf(data: SalesReportPdfPayload): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(17, 17, 17);
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(250, 247, 242);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('URBANSTORE.', 14, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('LAPORAN PENJUALAN & BUSINESS INSIGHT', 14, 20);

  doc.setFontSize(8.5);
  doc.text(`Periode: ${data.periodLabel}`, pageWidth - 14, 12, { align: 'right' });
  doc.text(
    `Dicetak: ${new Date().toLocaleString('id-ID')} · ${data.generatedBy}`,
    pageWidth - 14,
    18,
    { align: 'right' }
  );

  let cursorY = 36;

  // Section 1: Ringkasan KPI
  doc.setTextColor(17, 17, 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Ringkasan Eksekutif (KPI)', 14, cursorY);

  autoTable(doc, {
    startY: cursorY + 3,
    theme: 'grid',
    headStyles: { fillColor: [17, 17, 17], textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 30, 30] },
    head: [['Metrik Kinerja', 'Nilai']],
    body: [
      ['Total Omzet Valid (Non-Batal)', formatIDR(data.totalRevenue)],
      ['Omzet Lunas (LUNAS)', formatIDR(data.paidRevenue)],
      ['Potensi Omzet Tertunda (Menunggu Pembayaran)', formatIDR(data.pendingRevenue)],
      [
        'Total Pesanan',
        `${data.totalOrders} order (Selesai: ${data.completedCount} / ${data.completionRate}%, Batal: ${data.cancelledCount})`,
      ],
      ['Average Order Value (AOV)', formatIDR(data.aov)],
      ['Total Unit Terjual', `${data.totalUnits} pcs`],
      ['Total Diskon Promo Diberikan', formatIDR(data.totalDiscount)],
    ],
    margin: { left: 14, right: 14 },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  // Section 2: Top 5 Produk Terlaris
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Top Produk Terlaris', 14, cursorY);

  autoTable(doc, {
    startY: cursorY + 3,
    theme: 'striped',
    headStyles: { fillColor: [45, 45, 43], textColor: [255, 255, 255], fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [30, 30, 30] },
    head: [['No', 'Nama Produk', 'Qty Terjual', 'Total Omzet']],
    body:
      data.topProducts.length > 0
        ? data.topProducts.map((p, i) => [String(i + 1), p.name, `${p.qty} pcs`, formatIDR(p.revenue)])
        : [['-', 'Belum ada penjualan produk pada periode ini', '-', '-']],
    margin: { left: 14, right: 14 },
  });

  cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  // Section 3: Peringatan Stok Kritis
  if (data.lowStockVariants.length > 0) {
    if (cursorY > 240) {
      doc.addPage();
      cursorY = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('3. Peringatan Stok Kritis (<= 3 pcs)', 14, cursorY);

    autoTable(doc, {
      startY: cursorY + 3,
      theme: 'grid',
      headStyles: { fillColor: [200, 75, 49], textColor: [255, 255, 255], fontSize: 8.5 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 30, 30] },
      head: [['Nama Produk', 'Ukuran', 'Sisa Stok']],
      body: data.lowStockVariants.slice(0, 15).map((v) => [
        v.productName,
        v.size,
        v.stock === 0 ? 'HABIS (0)' : `${v.stock} pcs`,
      ]),
      margin: { left: 14, right: 14 },
    });

    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  }

  // Section 4: AI Insight (if generated)
  if (data.aiInsight && data.aiInsight.trim()) {
    if (cursorY > 225) {
      doc.addPage();
      cursorY = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('4. Analisa & Rekomendasi Strategi Penjualan (AI)', 14, cursorY);

    autoTable(doc, {
      startY: cursorY + 3,
      theme: 'plain',
      styles: { fontSize: 8.5, cellPadding: 4, fillColor: [243, 239, 232], textColor: [20, 20, 20] },
      body: [[data.aiInsight.trim()]],
      margin: { left: 14, right: 14 },
    });

    cursorY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  }

  // Section 5: Daftar Transaksi Pesanan
  if (cursorY > 235) {
    doc.addPage();
    cursorY = 18;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Rincian Transaksi Pesanan (${data.orders.length})`, 14, cursorY);

  autoTable(doc, {
    startY: cursorY + 3,
    theme: 'striped',
    headStyles: { fillColor: [17, 17, 17], textColor: [255, 255, 255], fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: [30, 30, 30] },
    head: [['No. Order', 'Tanggal', 'Customer', 'Kota', 'Status', 'Bayar', 'Total']],
    body:
      data.orders.length > 0
        ? data.orders.map((o) => [
            o.orderNumber,
            new Date(o.createdAt).toLocaleDateString('id-ID'),
            o.customer.fullName,
            o.customer.city,
            o.status,
            o.isPaid ? 'LUNAS' : 'BELUM',
            formatIDR(o.total),
          ])
        : [['-', '-', 'Tidak ada transaksi pada periode ini', '-', '-', '-', '-']],
    margin: { left: 14, right: 14 },
  });

  // Page numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 115);
    doc.text(
      `UrbanStore Sales Report · Halaman ${i} dari ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' }
    );
  }

  doc.save(`urbanstore-laporan-penjualan-${data.periodId}.pdf`);
}
