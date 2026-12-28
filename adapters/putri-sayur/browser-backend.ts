/**
 * Putri Sayur (Segar ERP) — Pure-Local In-Browser API Bridge
 * Menggantikan server Express/Cloudflare Pages Functions + Supabase dengan
 * penyimpanan 100% lokal di browser (localStorage).
 */

const STATE_KEY = "daysheet_localdb__putri_sayur__state";
const SEED_FLAG = "daysheet_localdb__putri_sayur____seeded_v4";
const TX_KEY = "daysheet_localdb__putri_sayur__tx";
const BACKUPS_KEY = "daysheet_localdb__putri_sayur__backups";

const COLLECTIONS = new Set([
  "units",
  "products",
  "departments",
  "customers",
  "customerPrices",
  "suppliers",
  "users",
  "pics",
  "paymentMethods",
  "orders",
  "payments",
  "purchases",
  "supplierPayments",
  "expenses",
  "opnames",
]);

function uuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function dateOffset(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

function createDemoState() {
  const today = todayISO();
  const d1 = dateOffset(-1);
  const d2 = dateOffset(-2);
  const d4 = dateOffset(-4);
  const d6 = dateOffset(-6);
  const d9 = dateOffset(-9);
  const d12 = dateOffset(-12);
  const d15 = dateOffset(-15);
  const ym = today.slice(0, 7).replace("-", "");

  const products = [
    { id: "p-bayam", code: "SYR-001", name: "Bayam Hijau Segar", category: "Sayur", unit: "ikat", catalogPrice: 4500, referenceBuyPrice: 3000, minStock: 25, imageUrl: "/demo-media/sayur-bayam.webp" },
    { id: "p-kangkung", code: "SYR-002", name: "Kangkung Akar Hidroponik", category: "Sayur", unit: "ikat", catalogPrice: 5000, referenceBuyPrice: 3200, minStock: 20, imageUrl: "/demo-media/sayur-kangkung.webp" },
    { id: "p-wortel", code: "SYR-003", name: "Wortel Brastagi Super", category: "Sayur", unit: "kg", catalogPrice: 16000, referenceBuyPrice: 11500, minStock: 20, imageUrl: "/demo-media/sayur-wortel.webp" },
    { id: "p-tomat", code: "SYR-004", name: "Tomat Merah Grade A", category: "Sayur", unit: "kg", catalogPrice: 18500, referenceBuyPrice: 13500, minStock: 18, imageUrl: "/demo-media/sayur-tomat.webp" },
    { id: "p-cabai", code: "SYR-005", name: "Cabai Rawit Merah", category: "Sayur", unit: "kg", catalogPrice: 58000, referenceBuyPrice: 46000, minStock: 8, imageUrl: "/demo-media/sayur-cabai.webp" },
    { id: "p-bawang", code: "SYR-006", name: "Bawang Merah Brebes Kupas", category: "Sayur", unit: "kg", catalogPrice: 46000, referenceBuyPrice: 37000, minStock: 10, imageUrl: "/demo-media/sayur-bawang.webp" },
    { id: "p-brokoli", code: "SYR-007", name: "Brokoli Hijau Lembang", category: "Sayur", unit: "kg", catalogPrice: 32000, referenceBuyPrice: 24000, minStock: 10, imageUrl: "/demo-media/sayur-brokoli.webp" },
    { id: "p-kentang", code: "SYR-008", name: "Kentang Dieng AB", category: "Sayur", unit: "kg", catalogPrice: 21000, referenceBuyPrice: 16500, minStock: 25, imageUrl: "/demo-media/sayur-kentang.webp" },
    { id: "p-jeruk", code: "BH-001", name: "Jeruk Santang Madu", category: "Buah", unit: "kg", catalogPrice: 34000, referenceBuyPrice: 25500, minStock: 12, imageUrl: "/demo-media/sayur-jeruk.webp" },
    { id: "p-semangka", code: "BH-002", name: "Semangka Merah Non-Biji", category: "Buah", unit: "kg", catalogPrice: 13500, referenceBuyPrice: 9500, minStock: 20, imageUrl: "/demo-media/sayur-semangka.webp" },
    { id: "p-alpukat", code: "BH-003", name: "Alpukat Mentega Super", category: "Buah", unit: "kg", catalogPrice: 38000, referenceBuyPrice: 29000, minStock: 10, imageUrl: "/demo-media/sayur-alpukat.webp" },
    { id: "p-lemon", code: "BH-004", name: "Lemon Impor Australia", category: "Buah", unit: "kg", catalogPrice: 42000, referenceBuyPrice: 33000, minStock: 8, imageUrl: "/demo-media/sayur-lemon.webp" },
  ];

  const purchases = [
    {
      id: "pur-1",
      invoiceNumber: `PB-${ym}-001`,
      purchaseDate: d15,
      dueDate: d9,
      supplierName: "Lapak Tani Kramat Jati",
      supplierAddress: "Los C-14 Pasar Induk Kramat Jati",
      paymentMethod: "Transfer BCA",
      isCredit: false,
      pic: "Rizky",
      items: [
        { id: "pi-1", productId: "p-wortel", productName: "Wortel Brastagi Super", category: "Sayur", unit: "kg", qty: 90, buyPrice: 11500, subtotal: 1035000 },
        { id: "pi-2", productId: "p-tomat", productName: "Tomat Merah Grade A", category: "Sayur", unit: "kg", qty: 80, buyPrice: 13500, subtotal: 1080000 },
        { id: "pi-3", productId: "p-kentang", productName: "Kentang Dieng AB", category: "Sayur", unit: "kg", qty: 100, buyPrice: 16500, subtotal: 1650000 },
      ],
      totalAmount: 3765000,
      notes: "Pengadaan stok awal minggu 1",
      createdAt: `${d15}T04:30:00.000Z`,
    },
    {
      id: "pur-2",
      invoiceNumber: `PB-${ym}-002`,
      purchaseDate: d12,
      dueDate: d6,
      supplierName: "CV Agro Segar Lembang",
      supplierAddress: "Jl. Raya Lembang KM 11, Bandung Barat",
      paymentMethod: "Transfer BCA",
      isCredit: false,
      pic: "Rizky",
      items: [
        { id: "pi-4", productId: "p-brokoli", productName: "Brokoli Hijau Lembang", category: "Sayur", unit: "kg", qty: 45, buyPrice: 24000, subtotal: 1080000 },
        { id: "pi-5", productId: "p-bayam", productName: "Bayam Hijau Segar", category: "Sayur", unit: "ikat", qty: 120, buyPrice: 3000, subtotal: 360000 },
        { id: "pi-6", productId: "p-kangkung", productName: "Kangkung Akar Hidroponik", category: "Sayur", unit: "ikat", qty: 100, buyPrice: 3200, subtotal: 320000 },
      ],
      totalAmount: 1760000,
      notes: "Sayur daun & brokoli grade hotel",
      createdAt: `${d12}T05:00:00.000Z`,
    },
    {
      id: "pur-3",
      invoiceNumber: `PB-${ym}-003`,
      purchaseDate: d9,
      dueDate: d2,
      supplierName: "UD Buah Nusantara Sentosa",
      supplierAddress: "Pergudangan Sunter Agung Blok D-8, Jakarta Utara",
      paymentMethod: "Transfer BCA",
      isCredit: true,
      pic: "Rizky",
      items: [
        { id: "pi-7", productId: "p-jeruk", productName: "Jeruk Santang Madu", category: "Buah", unit: "kg", qty: 60, buyPrice: 25500, subtotal: 1530000 },
        { id: "pi-8", productId: "p-semangka", productName: "Semangka Merah Non-Biji", category: "Buah", unit: "kg", qty: 120, buyPrice: 9500, subtotal: 1140000 },
        { id: "pi-9", productId: "p-alpukat", productName: "Alpukat Mentega Super", category: "Buah", unit: "kg", qty: 45, buyPrice: 29000, subtotal: 1305000 },
        { id: "pi-10", productId: "p-lemon", productName: "Lemon Impor Australia", category: "Buah", unit: "kg", qty: 30, buyPrice: 33000, subtotal: 990000 },
      ],
      totalAmount: 4965000,
      notes: "Tempo 7 hari dari supplier buah",
      createdAt: `${d9}T06:00:00.000Z`,
    },
    {
      id: "pur-4",
      invoiceNumber: `PB-${ym}-004`,
      purchaseDate: d6,
      dueDate: today,
      supplierName: "Lapak Tani Kramat Jati",
      supplierAddress: "Los C-14 Pasar Induk Kramat Jati",
      paymentMethod: "Kas Tunai",
      isCredit: false,
      pic: "Rizky",
      items: [
        { id: "pi-11", productId: "p-cabai", productName: "Cabai Rawit Merah", category: "Sayur", unit: "kg", qty: 35, buyPrice: 46000, subtotal: 1610000 },
        { id: "pi-12", productId: "p-bawang", productName: "Bawang Merah Brebes Kupas", category: "Sayur", unit: "kg", qty: 50, buyPrice: 37000, subtotal: 1850000 },
      ],
      totalAmount: 3460000,
      notes: "Belanja bumbu dapur segar",
      createdAt: `${d6}T04:15:00.000Z`,
    },
    {
      id: "pur-5",
      invoiceNumber: `PB-${ym}-005`,
      purchaseDate: d2,
      dueDate: dateOffset(5),
      supplierName: "CV Agro Segar Lembang",
      supplierAddress: "Jl. Raya Lembang KM 11, Bandung Barat",
      paymentMethod: "Transfer BCA",
      isCredit: true,
      pic: "Rizky",
      items: [
        { id: "pi-13", productId: "p-wortel", productName: "Wortel Brastagi Super", category: "Sayur", unit: "kg", qty: 50, buyPrice: 12000, subtotal: 600000 },
        { id: "pi-14", productId: "p-brokoli", productName: "Brokoli Hijau Lembang", category: "Sayur", unit: "kg", qty: 35, buyPrice: 24500, subtotal: 857500 },
        { id: "pi-15", productId: "p-tomat", productName: "Tomat Merah Grade A", category: "Sayur", unit: "kg", qty: 55, buyPrice: 14000, subtotal: 770000 },
      ],
      totalAmount: 2227500,
      notes: "Restok menjelang akhir pekan",
      createdAt: `${d2}T05:10:00.000Z`,
    },
  ];

  const orders = [
    {
      id: "ord-1",
      invoiceNumber: `INV-${ym}-0001`,
      invoiceSeq: 1,
      noPo: `PO/HGN/${ym}/011`,
      noPr: `PR/HGN/${ym}/011`,
      orderDate: d12,
      customerName: "Hotel Grand Nusantara",
      customerAddress: "Jl. Sudirman No. 45, Jakarta Pusat",
      department: "Main Kitchen",
      pic: "Andi",
      deliveryStatus: "SHIPPED",
      deliveryDate: d12,
      suratJalanNumber: `SJ-${ym}-001`,
      items: [
        { id: "oi-1", productId: "p-wortel", productName: "Wortel Brastagi Super", category: "Sayur", unit: "kg", qty: 35, catalogPrice: 16000, subtotal: 560000, fulfillmentStatus: "READY" },
        { id: "oi-2", productId: "p-tomat", productName: "Tomat Merah Grade A", category: "Sayur", unit: "kg", qty: 30, catalogPrice: 18500, subtotal: 555000, fulfillmentStatus: "READY" },
        { id: "oi-3", productId: "p-kentang", productName: "Kentang Dieng AB", category: "Sayur", unit: "kg", qty: 45, catalogPrice: 21000, subtotal: 945000, fulfillmentStatus: "READY" },
      ],
      totalAmount: 2060000,
      notes: "Pengiriman pagi jam 06.00 WIB ke loading dock hotel",
      createdAt: `${d12}T06:00:00.000Z`,
    },
    {
      id: "ord-2",
      invoiceNumber: `INV-${ym}-0002`,
      invoiceSeq: 2,
      noPo: `PO/RSR/${ym}/004`,
      noPr: `PR/RSR/${ym}/004`,
      orderDate: d9,
      customerName: "Resto Sari Rasa Kemang",
      customerAddress: "Jl. Kemang Selatan No. 18, Jakarta Selatan",
      department: "Main Kitchen",
      pic: "Andi",
      deliveryStatus: "SHIPPED",
      deliveryDate: d9,
      suratJalanNumber: `SJ-${ym}-002`,
      items: [
        { id: "oi-4", productId: "p-bayam", productName: "Bayam Hijau Segar", category: "Sayur", unit: "ikat", qty: 45, catalogPrice: 4500, subtotal: 202500, fulfillmentStatus: "READY" },
        { id: "oi-5", productId: "p-kangkung", productName: "Kangkung Akar Hidroponik", category: "Sayur", unit: "ikat", qty: 40, catalogPrice: 5000, subtotal: 200000, fulfillmentStatus: "READY" },
        { id: "oi-6", productId: "p-brokoli", productName: "Brokoli Hijau Lembang", category: "Sayur", unit: "kg", qty: 20, catalogPrice: 32000, subtotal: 640000, fulfillmentStatus: "READY" },
      ],
      totalAmount: 1042500,
      notes: "Diterima oleh Head Chef Sari Rasa",
      createdAt: `${d9}T07:15:00.000Z`,
    },
    {
      id: "ord-3",
      invoiceNumber: `INV-${ym}-0003`,
      invoiceSeq: 3,
      noPo: `PO/HGN/${ym}/019`,
      noPr: `PR/HGN/${ym}/019`,
      orderDate: d6,
      customerName: "Hotel Grand Nusantara",
      customerAddress: "Jl. Sudirman No. 45, Jakarta Pusat",
      department: "Pantry & Beverage",
      pic: "Andi",
      deliveryStatus: "SHIPPED",
      deliveryDate: d6,
      suratJalanNumber: `SJ-${ym}-003`,
      items: [
        { id: "oi-7", productId: "p-jeruk", productName: "Jeruk Santang Madu", category: "Buah", unit: "kg", qty: 28, catalogPrice: 34000, subtotal: 952000, fulfillmentStatus: "READY" },
        { id: "oi-8", productId: "p-semangka", productName: "Semangka Merah Non-Biji", category: "Buah", unit: "kg", qty: 55, catalogPrice: 13500, subtotal: 742500, fulfillmentStatus: "READY" },
        { id: "oi-9", productId: "p-lemon", productName: "Lemon Impor Australia", category: "Buah", unit: "kg", qty: 12, catalogPrice: 42000, subtotal: 504000, fulfillmentStatus: "READY" },
      ],
      totalAmount: 2198500,
      notes: "Buah buffet sarapan & juice bar",
      createdAt: `${d6}T06:20:00.000Z`,
    },
    {
      id: "ord-4",
      invoiceNumber: `INV-${ym}-0004`,
      invoiceSeq: 4,
      noPo: `PO/CKB/${ym}/007`,
      noPr: `PR/CKB/${ym}/007`,
      orderDate: d4,
      customerName: "Catering Karya Boga",
      customerAddress: "Jl. Tebet Raya No. 64, Jakarta Selatan",
      department: "Central Kitchen",
      pic: "Bima",
      deliveryStatus: "SHIPPED",
      deliveryDate: d4,
      suratJalanNumber: `SJ-${ym}-004`,
      items: [
        { id: "oi-10", productId: "p-cabai", productName: "Cabai Rawit Merah", category: "Sayur", unit: "kg", qty: 14, catalogPrice: 58000, subtotal: 812000, fulfillmentStatus: "READY" },
        { id: "oi-11", productId: "p-bawang", productName: "Bawang Merah Brebes Kupas", category: "Sayur", unit: "kg", qty: 22, catalogPrice: 46000, subtotal: 1012000, fulfillmentStatus: "READY" },
        { id: "oi-12", productId: "p-wortel", productName: "Wortel Brastagi Super", category: "Sayur", unit: "kg", qty: 25, catalogPrice: 16000, subtotal: 400000, fulfillmentStatus: "READY" },
      ],
      totalAmount: 2224000,
      notes: "Untuk kebutuhan katering korporat 800 box",
      createdAt: `${d4}T06:40:00.000Z`,
    },
    {
      id: "ord-5",
      invoiceNumber: `INV-${ym}-0005`,
      invoiceSeq: 5,
      noPo: `PO/KPT/${ym}/003`,
      noPr: `PR/KPT/${ym}/003`,
      orderDate: d2,
      customerName: "Kopi & Bistro Senopati",
      customerAddress: "Jl. Senopati No. 72, Kebayoran Baru",
      department: "Pantry & Beverage",
      pic: "Bima",
      deliveryStatus: "SHIPPED",
      deliveryDate: d2,
      suratJalanNumber: `SJ-${ym}-005`,
      items: [
        { id: "oi-13", productId: "p-alpukat", productName: "Alpukat Mentega Super", category: "Buah", unit: "kg", qty: 18, catalogPrice: 38000, subtotal: 684000, fulfillmentStatus: "READY" },
        { id: "oi-14", productId: "p-lemon", productName: "Lemon Impor Australia", category: "Buah", unit: "kg", qty: 10, catalogPrice: 42000, subtotal: 420000, fulfillmentStatus: "READY" },
        { id: "oi-15", productId: "p-brokoli", productName: "Brokoli Hijau Lembang", category: "Sayur", unit: "kg", qty: 12, catalogPrice: 32000, subtotal: 384000, fulfillmentStatus: "READY" },
      ],
      totalAmount: 1488000,
      notes: "Alpukat pilih tingkat kematangan 80%",
      createdAt: `${d2}T07:30:00.000Z`,
    },
    {
      id: "ord-6",
      invoiceNumber: `INV-${ym}-0006`,
      invoiceSeq: 6,
      noPo: `PO/RSM/${ym}/009`,
      noPr: `PR/RSM/${ym}/009`,
      orderDate: d1,
      customerName: "RS Medika Permata",
      customerAddress: "Jl. Arteri Pondok Indah No. 12, Jakarta Selatan",
      department: "Instalasi Gizi",
      pic: "Andi",
      deliveryStatus: "READY_TO_SHIP",
      deliveryDate: today,
      suratJalanNumber: `SJ-${ym}-006`,
      items: [
        { id: "oi-16", productId: "p-bayam", productName: "Bayam Hijau Segar", category: "Sayur", unit: "ikat", qty: 40, catalogPrice: 4500, subtotal: 180000, fulfillmentStatus: "READY" },
        { id: "oi-17", productId: "p-tomat", productName: "Tomat Merah Grade A", category: "Sayur", unit: "kg", qty: 24, catalogPrice: 18500, subtotal: 444000, fulfillmentStatus: "READY" },
        { id: "oi-18", productId: "p-semangka", productName: "Semangka Merah Non-Biji", category: "Buah", unit: "kg", qty: 40, catalogPrice: 13500, subtotal: 540000, fulfillmentStatus: "READY" },
        { id: "oi-19", productId: "p-jeruk", productName: "Jeruk Santang Madu", category: "Buah", unit: "kg", qty: 18, catalogPrice: 34000, subtotal: 612000, fulfillmentStatus: "READY" },
      ],
      totalAmount: 1776000,
      notes: "Wajib packing plastik food-grade terpisah",
      createdAt: `${d1}T08:00:00.000Z`,
    },
    {
      id: "ord-7",
      invoiceNumber: `INV-${ym}-0007`,
      invoiceSeq: 7,
      noPo: `PO/HGN/${ym}/025`,
      noPr: `PR/HGN/${ym}/025`,
      orderDate: today,
      customerName: "Hotel Grand Nusantara",
      customerAddress: "Jl. Sudirman No. 45, Jakarta Pusat",
      department: "Main Kitchen",
      pic: "Bima",
      deliveryStatus: "DRAFT",
      items: [
        { id: "oi-20", productId: "p-kentang", productName: "Kentang Dieng AB", category: "Sayur", unit: "kg", qty: 30, catalogPrice: 21000, subtotal: 630000, fulfillmentStatus: "PENDING" },
        { id: "oi-21", productId: "p-cabai", productName: "Cabai Rawit Merah", category: "Sayur", unit: "kg", qty: 8, catalogPrice: 58000, subtotal: 464000, fulfillmentStatus: "PENDING" },
        { id: "oi-22", productId: "p-bawang", productName: "Bawang Merah Brebes Kupas", category: "Sayur", unit: "kg", qty: 12, catalogPrice: 46000, subtotal: 552000, fulfillmentStatus: "PENDING" },
      ],
      totalAmount: 1646000,
      notes: "Pengiriman jadwal besok pagi pukul 05.30 WIB",
      createdAt: `${today}T09:15:00.000Z`,
    },
  ];

  const payments = [
    { id: "pay-1", receiptNumber: `KWT-${ym}-001`, orderId: "ord-1", noPr: orders[0].noPr, noPo: orders[0].noPo, customerName: orders[0].customerName, paymentDate: d9, amount: 2060000, paymentMethod: "Transfer BCA", pic: "Admin Operasional", referenceNo: "BCA-TR-99101", notes: "Lunas penuh", createdAt: `${d9}T11:00:00.000Z` },
    { id: "pay-2", receiptNumber: `KWT-${ym}-002`, orderId: "ord-2", noPr: orders[1].noPr, noPo: orders[1].noPo, customerName: orders[1].customerName, paymentDate: d6, amount: 1042500, paymentMethod: "Transfer BCA", pic: "Admin Operasional", referenceNo: "BCA-TR-99145", notes: "Lunas penuh", createdAt: `${d6}T14:20:00.000Z` },
    { id: "pay-3", receiptNumber: `KWT-${ym}-003`, orderId: "ord-3", noPr: orders[2].noPr, noPo: orders[2].noPo, customerName: orders[2].customerName, paymentDate: d4, amount: 2198500, paymentMethod: "Transfer BCA", pic: "Admin Operasional", referenceNo: "BCA-TR-99210", notes: "Lunas penuh", createdAt: `${d4}T15:10:00.000Z` },
    { id: "pay-4", receiptNumber: `KWT-${ym}-004`, orderId: "ord-4", noPr: orders[3].noPr, noPo: orders[3].noPo, customerName: orders[3].customerName, paymentDate: d2, amount: 1200000, paymentMethod: "Transfer BCA", pic: "Admin Operasional", referenceNo: "BCA-TR-99288", notes: "Pembayaran sebagian tahap 1", createdAt: `${d2}T10:45:00.000Z` },
    { id: "pay-5", receiptNumber: `KWT-${ym}-005`, orderId: "ord-5", noPr: orders[4].noPr, noPo: orders[4].noPo, customerName: orders[4].customerName, paymentDate: d1, amount: 1488000, paymentMethod: "Kas Tunai", pic: "Bima", referenceNo: "TUNAI-005", notes: "Pelunasan tunai di outlet Senopati", createdAt: `${d1}T13:00:00.000Z` },
  ];

  const supplierPayments = [
    { id: "spay-1", voucherNumber: `VCH-${ym}-001`, purchaseId: "pur-1", invoiceNumber: purchases[0].invoiceNumber, supplierName: purchases[0].supplierName, paymentDate: d15, amount: 3765000, paymentMethod: "Transfer BCA", pic: "Rizky", referenceNo: "SUP-BCA-01", notes: "Bayar lunas saat bongkar", createdAt: `${d15}T08:00:00.000Z` },
    { id: "spay-2", voucherNumber: `VCH-${ym}-002`, purchaseId: "pur-2", invoiceNumber: purchases[1].invoiceNumber, supplierName: purchases[1].supplierName, paymentDate: d12, amount: 1760000, paymentMethod: "Transfer BCA", pic: "Rizky", referenceNo: "SUP-BCA-02", notes: "Lunas sayur Lembang", createdAt: `${d12}T09:00:00.000Z` },
    { id: "spay-3", voucherNumber: `VCH-${ym}-003`, purchaseId: "pur-3", invoiceNumber: purchases[2].invoiceNumber, supplierName: purchases[2].supplierName, paymentDate: d4, amount: 3000000, paymentMethod: "Transfer BCA", pic: "Rizky", referenceNo: "SUP-BCA-03", notes: "Cicilan 1 supplier buah", createdAt: `${d4}T11:30:00.000Z` },
    { id: "spay-4", voucherNumber: `VCH-${ym}-004`, purchaseId: "pur-4", invoiceNumber: purchases[3].invoiceNumber, supplierName: purchases[3].supplierName, paymentDate: d6, amount: 3460000, paymentMethod: "Kas Tunai", pic: "Rizky", referenceNo: "SUP-CASH-04", notes: "Tunai Pasar Induk", createdAt: `${d6}T05:30:00.000Z` },
  ];

  const expenses = [
    { id: "exp-1", voucherNumber: `BKK-${ym}-001`, expenseDate: d12, group: "operasional", category: "Transportasi, BBM & Ongkir", description: "BBM armada pick-up pengiriman hotel & resto minggu 1", amount: 485000, direction: "out", paymentMethod: "Kas Tunai", pic: "Andi", notes: "Pertalite + tol dalam kota", createdAt: `${d12}T16:00:00.000Z` },
    { id: "exp-2", voucherNumber: `BKK-${ym}-002`, expenseDate: d9, group: "operasional", category: "Kemasan, Plastik & Packing", description: "Plastik wrapping food-grade, keranjang krat & label timbang", amount: 360000, direction: "out", paymentMethod: "Kas Tunai", pic: "Rizky", notes: "Stok kemasan 2 minggu", createdAt: `${d9}T10:20:00.000Z` },
    { id: "exp-3", voucherNumber: `BKK-${ym}-003`, expenseDate: d6, group: "operasional", category: "Es Batu & Pendingin", description: "Es kristal & gel pack untuk pengiriman sayur daun", amount: 210000, direction: "out", paymentMethod: "Kas Tunai", pic: "Andi", notes: "Jaga kesegaran brokoli & bayam", createdAt: `${d6}T05:45:00.000Z` },
    { id: "exp-4", voucherNumber: `BKK-${ym}-004`, expenseDate: d4, group: "operasional", category: "Listrik, Air & Internet", description: "Tagihan listrik chiller & air cuci gudang sortasi", amount: 890000, direction: "out", paymentMethod: "Transfer BCA", pic: "Admin Operasional", notes: "Periode bulan berjalan", createdAt: `${d4}T14:00:00.000Z` },
    { id: "exp-5", voucherNumber: `BKK-${ym}-005`, expenseDate: d1, group: "operasional", category: "Gaji & Upah Karyawan", description: "Upah lembur tim sortir & pengemasan subuh", amount: 650000, direction: "out", paymentMethod: "Transfer BCA", pic: "Admin Operasional", notes: "4 orang helper gudang", createdAt: `${d1}T17:00:00.000Z` },
  ];

  return {
    profile: {
      storeName: "Bfor Parama Goods",
      tagline: "Supplier Sayur & Buah Segar HOREKA",
      logoUrl: "/store-logo-default.svg",
      address: "Pasar Induk Kramat Jati Blok C-14, Jakarta Timur",
      phone: "0812-8800-9911",
      email: "halo@bforparamagoods.id",
      bankInfo: "BCA 1234567890 a.n. Bfor Parama Goods",
      signerName: "Parama Goods",
      signerTitle: "Owner",
      initialCapital: 50000000,
      initialCapitalDate: d15,
    },
    users: [
      { id: "ps-user-master", username: "parama.owner", password: "paramademo26", fullName: "Master Bfor Parama Goods", role: "Master", isActive: true },
      { id: "ps-user-admin", username: "parama.staff", password: "sayurdemo26", fullName: "Admin Operasional", role: "Admin", isActive: true },
    ],
    units: [
      { id: "u-kg", name: "kg", description: "Kilogram" },
      { id: "u-ikat", name: "ikat", description: "Ikat sayur segar" },
      { id: "u-pack", name: "pack", description: "Kemasan pack" },
      { id: "u-pcs", name: "pcs", description: "Satuan buah" },
    ],
    products,
    departments: [
      { id: "dept-kitchen", name: "Main Kitchen", description: "Dapur utama hotel & restoran" },
      { id: "dept-pantry", name: "Pantry & Beverage", description: "Minuman, jus & buah potong" },
      { id: "dept-central", name: "Central Kitchen", description: "Dapur produksi katering" },
      { id: "dept-gizi", name: "Instalasi Gizi", description: "Dapur rumah sakit & klinik" },
    ],
    customers: [
      { id: "cust-hotel", name: "Hotel Grand Nusantara", defaultDepartment: "Main Kitchen", departments: ["Main Kitchen", "Pantry & Beverage"], phone: "021-5551200", address: "Jl. Sudirman No. 45, Jakarta Pusat" },
      { id: "cust-resto", name: "Resto Sari Rasa Kemang", defaultDepartment: "Main Kitchen", departments: ["Main Kitchen"], phone: "021-5559800", address: "Jl. Kemang Selatan No. 18, Jakarta Selatan" },
      { id: "cust-catering", name: "Catering Karya Boga", defaultDepartment: "Central Kitchen", departments: ["Central Kitchen"], phone: "021-8314520", address: "Jl. Tebet Raya No. 64, Jakarta Selatan" },
      { id: "cust-bistro", name: "Kopi & Bistro Senopati", defaultDepartment: "Pantry & Beverage", departments: ["Pantry & Beverage", "Main Kitchen"], phone: "021-7204411", address: "Jl. Senopati No. 72, Kebayoran Baru" },
      { id: "cust-rs", name: "RS Medika Permata", defaultDepartment: "Instalasi Gizi", departments: ["Instalasi Gizi"], phone: "021-7652290", address: "Jl. Arteri Pondok Indah No. 12, Jakarta Selatan" },
    ],
    customerPrices: [],
    suppliers: [
      { id: "sup-kramat", name: "Lapak Tani Kramat Jati", address: "Los C-14 Pasar Induk Kramat Jati", phone: "0813-2200-4455", contactPerson: "Pak Hendra" },
      { id: "sup-lembang", name: "CV Agro Segar Lembang", address: "Jl. Raya Lembang KM 11, Bandung Barat", phone: "0812-2090-1188", contactPerson: "Kang Dedi" },
      { id: "sup-buah", name: "UD Buah Nusantara Sentosa", address: "Pergudangan Sunter Agung Blok D-8, Jakarta Utara", phone: "0811-9881-3344", contactPerson: "Ibu Mei" },
    ],
    pics: [
      { id: "pic-1", name: "Rizky", role: "Belanja Pasar & QC", phone: "0812-3311-0099" },
      { id: "pic-2", name: "Andi", role: "Driver Pengiriman Utara-Pusat", phone: "0812-3311-0088" },
      { id: "pic-3", name: "Bima", role: "Driver Pengiriman Selatan", phone: "0813-4422-1177" },
    ],
    paymentMethods: [
      { id: "pm-kas", name: "Kas Tunai", type: "cash", openingBalance: 15000000, openingBalanceDate: d15 },
      { id: "pm-bca", name: "Transfer BCA", type: "bank", accountInfo: "BCA 1234567890", openingBalance: 35000000, openingBalanceDate: d15 },
    ],
    orders,
    payments,
    purchases,
    supplierPayments,
    expenses,
    opnames: [],
  };
}

let stateVersion = 1;

function loadState(): any {
  try {
    const seededV2 = window.localStorage.getItem(SEED_FLAG);
    const raw = window.localStorage.getItem(STATE_KEY);
    if (seededV2 && raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.profile && Array.isArray(parsed.users)) {
        for (const col of COLLECTIONS) {
          if (!Array.isArray(parsed[col])) parsed[col] = [];
        }
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  const initial = createDemoState();
  saveState(initial);
  try {
    window.localStorage.setItem(SEED_FLAG, "done");
  } catch {
    // ignore
  }
  return initial;
}

function saveState(state: any): void {
  stateVersion += 1;
  try {
    window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function loadTxLog(): any[] {
  try {
    const raw = window.localStorage.getItem(TX_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

function saveTxLog(list: any[]): void {
  try {
    window.localStorage.setItem(TX_KEY, JSON.stringify(list.slice(0, 120)));
  } catch {
    // ignore
  }
}

function recordTx(entry: {
  action: string;
  collection: string;
  entityId?: string;
  actor: string;
  summary: string;
  before?: any;
  after?: any;
}) {
  const txId = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const list = loadTxLog();
  const tx = {
    txId,
    timestamp: new Date().toISOString(),
    action: entry.action,
    collection: entry.collection,
    entityId: entry.entityId || "",
    actor: entry.actor || "system",
    summary: entry.summary,
    rolledBack: false,
    before: entry.before ?? null,
    after: entry.after ?? null,
  };
  list.unshift(tx);
  saveTxLog(list);
  return tx;
}

function maskStateUsers(state: any) {
  return {
    ...state,
    users: (state.users || []).map((u: any) => ({
      ...u,
      password: "",
      passwordMasked: "••••••••",
    })),
  };
}

function jsonResp(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ETag: `"ps-v${stateVersion}"`,
      "x-state-etag": `"ps-v${stateVersion}"`,
      ...extraHeaders,
    },
  });
}

function computeNextOrderInvoice(orders: any[]): { invoiceNumber: string; invoiceSeq: number } {
  const maxSeq = orders.reduce((m, o) => Math.max(m, Number(o.invoiceSeq) || 0), 0);
  const nextSeq = maxSeq + 1;
  const ym = todayISO().slice(0, 7).replace("-", "");
  return {
    invoiceSeq: nextSeq,
    invoiceNumber: `INV-${ym}-${String(nextSeq).padStart(4, "0")}`,
  };
}

function installPutriSayurLocalBridge() {
  if (typeof window === "undefined" || typeof window.fetch !== "function") return;
  const originalFetch = window.fetch.bind(window);
  loadState();

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl, window.location.origin);
    } catch {
      return originalFetch(input, init);
    }

    if (parsedUrl.origin !== window.location.origin || !parsedUrl.pathname.startsWith("/api/")) {
      return originalFetch(input, init);
    }

    const path = parsedUrl.pathname;
    const method = (
      init?.method ||
      (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET")
    ).toUpperCase();
    const headers = new Headers(
      init?.headers || (typeof input !== "string" && !(input instanceof URL) ? input.headers : undefined),
    );
    const actor = headers.get("x-actor") || "local";

    const readJsonBody = async () => {
      if (!init?.body) return {};
      if (typeof init.body === "string") {
        try {
          return JSON.parse(init.body);
        } catch {
          return {};
        }
      }
      return {};
    };

    try {
      // 1. Public store profile
      if (path === "/api/public/profile" && method === "GET") {
        const state = loadState();
        return jsonResp(state.profile, 200, { ETag: `"ps-v${stateVersion}-profile"` });
      }

      // 2. Login
      if (path === "/api/auth/login" && method === "POST") {
        const body = await readJsonBody();
        const username = String(body.username || "").trim().toLowerCase();
        const password = String(body.password || "");
        const state = loadState();
        const user = (state.users || []).find(
          (u: any) => String(u.username || "").trim().toLowerCase() === username,
        );
        if (!user || user.password !== password) {
          return jsonResp({ error: "Username atau password salah." }, 401);
        }
        if (user.isActive === false) {
          return jsonResp({ error: "Akun sedang dinonaktifkan." }, 403);
        }
        return jsonResp({
          ok: true,
          user: {
            id: user.id,
            username: user.username,
            fullName: user.fullName,
            role: user.role,
          },
          token: `local-token-${user.id}`,
        });
      }

      // 3. Full state
      if (path === "/api/state" && method === "GET") {
        const state = loadState();
        return jsonResp(maskStateUsers(state));
      }

      // 4. Update profile
      if (path === "/api/profile" && method === "PUT") {
        const body = await readJsonBody();
        const state = loadState();
        const before = { ...state.profile };
        state.profile = { ...state.profile, ...body };
        saveState(state);
        const tx = recordTx({
          action: "UPDATE",
          collection: "profile",
          actor,
          summary: `Update profil toko: ${state.profile.storeName || "Putri Sayur"}`,
          before,
          after: state.profile,
        });
        return jsonResp(state.profile, 200, { "x-tx-id": tx.txId });
      }

      // 5. Local image upload (already a Data URL from client)
      if (path === "/api/upload" && method === "POST") {
        const body = await readJsonBody();
        const url = String(body.dataUrl || "");
        return jsonResp({ url }, 200);
      }

      // 6. Reset database
      if (path === "/api/reset" && method === "POST") {
        const fresh = createDemoState();
        saveState(fresh);
        saveTxLog([]);
        return jsonResp(maskStateUsers(fresh));
      }

      // 7. Transactions log, rollback & backup
      if (path === "/api/transactions" && method === "GET") {
        let txs = loadTxLog();
        const actionFilter = parsedUrl.searchParams.get("action");
        const colFilter = parsedUrl.searchParams.get("collection");
        const limit = Number(parsedUrl.searchParams.get("limit") || 100);
        if (actionFilter) txs = txs.filter((t) => t.action === actionFilter);
        if (colFilter) txs = txs.filter((t) => t.collection === colFilter);
        return jsonResp({
          transactions: txs.slice(0, Number.isFinite(limit) ? limit : 100),
          status: {
            activeEntryCount: txs.length,
            storageMode: "local",
            backups: JSON.parse(window.localStorage.getItem(BACKUPS_KEY) || "[]"),
          },
        });
      }

      const rollbackMatch = path.match(/^\/api\/transactions\/([^/]+)\/rollback$/);
      if (rollbackMatch && method === "POST") {
        const txId = decodeURIComponent(rollbackMatch[1]);
        const txs = loadTxLog();
        const target = txs.find((t) => t.txId === txId);
        if (!target) return jsonResp({ error: "Transaksi tidak ditemukan." }, 404);
        const state = loadState();
        if (target.collection === "profile" && target.before) {
          state.profile = target.before;
        } else if (COLLECTIONS.has(target.collection)) {
          const list = state[target.collection] as any[];
          if (target.action === "CREATE" && target.entityId) {
            state[target.collection] = list.filter((i) => i.id !== target.entityId);
          } else if (target.action === "DELETE" && target.before) {
            list.push(target.before);
          } else if (target.action === "UPDATE" && target.before) {
            state[target.collection] = list.map((i) =>
              i.id === target.entityId ? target.before : i,
            );
          }
        }
        target.rolledBack = true;
        saveState(state);
        saveTxLog(txs);
        const rbTx = recordTx({
          action: "ROLLBACK",
          collection: target.collection,
          entityId: target.entityId,
          actor,
          summary: `Rollback ${target.summary}`,
        });
        return jsonResp({ ok: true, rollbackTx: rbTx, restored: target.before });
      }

      if (path === "/api/transactions/backup" && method === "POST") {
        const filename = `putri-sayur-backup-${todayISO()}-${Date.now()}.json`;
        const backups = JSON.parse(window.localStorage.getItem(BACKUPS_KEY) || "[]");
        const entry = {
          filename,
          createdAt: new Date().toISOString(),
          entryCount: loadTxLog().length,
          sizeBytes: JSON.stringify(loadState()).length,
        };
        backups.unshift(entry);
        window.localStorage.setItem(BACKUPS_KEY, JSON.stringify(backups.slice(0, 10)));
        return jsonResp({
          archived: true,
          reason: "Backup lokal berhasil dibuat",
          entryCount: entry.entryCount,
          remainingActiveCount: entry.entryCount,
          backup: entry,
        });
      }

      const backupDlMatch = path.match(/^\/api\/transactions\/backups\/([^/]+)$/);
      if (backupDlMatch && method === "GET") {
        const snapshot = JSON.stringify(
          { exportedAt: new Date().toISOString(), state: maskStateUsers(loadState()), transactions: loadTxLog() },
          null,
          2,
        );
        return new Response(snapshot, {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Content-Disposition": `attachment; filename="${decodeURIComponent(backupDlMatch[1])}"`,
          },
        });
      }

      // 8. Collection CRUD: /api/:collection and /api/:collection/:id
      const colMatch = path.match(/^\/api\/([a-zA-Z0-9_-]+)(?:\/([^/]+))?$/);
      if (colMatch && COLLECTIONS.has(colMatch[1])) {
        const collection = colMatch[1];
        const itemId = colMatch[2] ? decodeURIComponent(colMatch[2]) : null;
        const state = loadState();
        const list = (state[collection] || []) as any[];

        if (method === "GET") {
          return jsonResp(list);
        }

        if (method === "POST") {
          const body = await readJsonBody();
          const newItem: any = {
            ...body,
            id: body.id || uuid(),
          };
          if (collection === "orders" && !newItem.invoiceNumber) {
            const inv = computeNextOrderInvoice(list);
            newItem.invoiceNumber = inv.invoiceNumber;
            newItem.invoiceSeq = inv.invoiceSeq;
          }
          if (collection === "users") {
            const dup = list.some(
              (u) => String(u.username || "").toLowerCase() === String(newItem.username || "").toLowerCase(),
            );
            if (dup) return jsonResp({ error: "Username sudah digunakan." }, 409);
          }
          list.push(newItem);
          state[collection] = list;
          saveState(state);
          const tx = recordTx({
            action: "CREATE",
            collection,
            entityId: newItem.id,
            actor,
            summary: `Tambah ${collection}: ${newItem.name || newItem.invoiceNumber || newItem.username || newItem.id}`,
            after: newItem,
          });
          const out =
            collection === "users" ? { ...newItem, password: "", passwordMasked: "••••••••" } : newItem;
          return jsonResp(out, 201, { "x-tx-id": tx.txId });
        }

        if (method === "PUT" && itemId) {
          const body = await readJsonBody();
          const idx = list.findIndex((i) => String(i.id) === itemId);
          if (idx === -1) return jsonResp({ error: "Data tidak ditemukan." }, 404);
          const before = { ...list[idx] };
          const merged = { ...before, ...body, id: before.id };
          if (collection === "users" && !body.password) {
            merged.password = before.password;
          }
          list[idx] = merged;
          state[collection] = list;
          saveState(state);
          const tx = recordTx({
            action: "UPDATE",
            collection,
            entityId: itemId,
            actor,
            summary: `Ubah ${collection}: ${merged.name || merged.invoiceNumber || merged.username || itemId}`,
            before,
            after: merged,
          });
          const out =
            collection === "users" ? { ...merged, password: "", passwordMasked: "••••••••" } : merged;
          return jsonResp(out, 200, { "x-tx-id": tx.txId });
        }

        if (method === "DELETE" && itemId) {
          const idx = list.findIndex((i) => String(i.id) === itemId);
          if (idx === -1) return jsonResp({ error: "Data tidak ditemukan." }, 404);
          const before = list[idx];
          state[collection] = list.filter((i) => String(i.id) !== itemId);
          saveState(state);
          const tx = recordTx({
            action: "DELETE",
            collection,
            entityId: itemId,
            actor,
            summary: `Hapus ${collection}: ${before.name || before.invoiceNumber || before.username || itemId}`,
            before,
          });
          return jsonResp({ deleted: true, txId: tx.txId }, 200, { "x-tx-id": tx.txId });
        }
      }

      return jsonResp({ error: `Endpoint lokal tidak ditemukan: ${method} ${path}` }, 404);
    } catch (err) {
      return jsonResp({ error: err instanceof Error ? err.message : "Kesalahan internal lokal." }, 500);
    }
  };
}

installPutriSayurLocalBridge();
