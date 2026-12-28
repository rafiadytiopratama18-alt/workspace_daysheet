/**
 * Azura MUA — Pure-Local Bootstrap Adapter + Rich Demo Seed
 * - Men-seed data demo CRM & studio rias realistis (~48 data) ke localStorage sebelum store Pinia aktif
 * - Memastikan upload gambar langsung menggunakan fallback lokal tanpa request eksternal
 */

const STORAGE_KEY = "azura-mua-demo-v1";
const SEED_FLAG = "daysheet_localdb__azura_mua____seeded_v3";

function dateOffset(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

function seedAzuraMuaLocalDb() {
  if (typeof window === "undefined" || !window.localStorage) return;
  if (window.localStorage.getItem(SEED_FLAG)) return;

  const dPast22 = dateOffset(-22);
  const dPast14 = dateOffset(-14);
  const dPast8 = dateOffset(-8);
  const dPast3 = dateOffset(-3);
  const today = dateOffset(0);
  const dNext5 = dateOffset(5);
  const dNext12 = dateOffset(12);
  const dNext19 = dateOffset(19);
  const dNext28 = dateOffset(28);
  const dNext40 = dateOffset(40);
  const yr = today.slice(0, 4);

  const customers = [
    { id: "c-1", name: "Nadya Prameswari", phone: "0812 3421 9088" },
    { id: "c-2", name: "Alya Rahman", phone: "0857 9012 1120" },
    { id: "c-3", name: "Putri Maheswari", phone: "0813 7788 1200" },
    { id: "c-4", name: "Salsa Azzahra", phone: "0822 4331 2209" },
    { id: "c-5", name: "Clarissa Wijaya", phone: "0811 8890 4412" },
    { id: "c-6", name: "Nabila Khairunnisa", phone: "0812 7701 3345" },
    { id: "c-7", name: "Dewi Anggraini", phone: "0813 6620 9811" },
    { id: "c-8", name: "Keisha Larasati", phone: "0819 5510 2278" },
    { id: "c-9", name: "Rania Putri Utami", phone: "0856 4401 7760" },
    { id: "c-10", name: "Tiara Kusuma", phone: "0812 9944 1020" },
  ];

  const bookings = [
    { id: "b-1", poNumber: `PO-${yr}-0001`, customerId: "c-1", location: "The Langham Jakarta", eventDate: dPast14, eventTime: "05:30", stylingType: "Hijabdo", status: "Selesai", createdAt: dPast22 },
    { id: "b-2", poNumber: `PO-${yr}-0002`, customerId: "c-2", location: "InterContinental Bandung", eventDate: dPast8, eventTime: "06:00", stylingType: "Hairdo", status: "Selesai", createdAt: dPast22 },
    { id: "b-3", poNumber: `PO-${yr}-0003`, customerId: "c-3", location: "Gedung Smesco Jakarta", eventDate: dNext5, eventTime: "05:00", stylingType: "Hijabdo", status: "Terkonfirmasi", createdAt: dPast14 },
    { id: "b-4", poNumber: `PO-${yr}-0004`, customerId: "c-4", location: "Royal Tulip Gunung Geulis Bogor", eventDate: dNext12, eventTime: "05:30", stylingType: "Hairdo", status: "Terkonfirmasi", createdAt: dPast14 },
    { id: "b-5", poNumber: `PO-${yr}-0005`, customerId: "c-5", location: "Hotel Mulia Senayan Jakarta", eventDate: dNext19, eventTime: "06:00", stylingType: "Hairdo", status: "Terkonfirmasi", createdAt: dPast8 },
    { id: "b-6", poNumber: `PO-${yr}-0006`, customerId: "c-6", location: "Balai Kartini Jakarta Selatan", eventDate: dNext28, eventTime: "07:00", stylingType: "Hijabdo", status: "Terkonfirmasi", createdAt: dPast8 },
    { id: "b-7", poNumber: `PO-${yr}-0007`, customerId: "c-7", location: "Plataran Dharmawangsa Jakarta", eventDate: dNext40, eventTime: "08:00", stylingType: "Hijabdo", status: "Draft", createdAt: dPast3 },
    { id: "b-8", poNumber: `PO-${yr}-0008`, customerId: "c-8", location: "Hotel Raffles Kuningan Jakarta", eventDate: dPast3, eventTime: "06:30", stylingType: "Hairdo", status: "Selesai", createdAt: dPast14 },
    { id: "b-9", poNumber: `PO-${yr}-0009`, customerId: "c-9", location: "Glass House Kemang", eventDate: dNext12, eventTime: "09:00", stylingType: "Hijabdo", status: "Terkonfirmasi", createdAt: dPast3 },
    { id: "b-10", poNumber: `PO-${yr}-0010`, customerId: "c-10", location: "Fairmont Jakarta Ballroom", eventDate: dNext40, eventTime: "05:00", stylingType: "Hairdo", status: "Draft", createdAt: today },
  ];

  const catalog = [
    { id: "cat-1", code: "CAT-0001", name: "Makeup Wedding Akad & Resepsi", type: "Inti", description: "Complete bridal makeup tahan lama + retouch resepsi.", price: 4500000, unit: "orang", active: true },
    { id: "cat-2", code: "CAT-0002", name: "Makeup Engagement / Lamaran", type: "Inti", description: "Soft glam elegan untuk acara lamaran & sangjit.", price: 1850000, unit: "orang", active: true },
    { id: "cat-3", code: "CAT-0003", name: "Makeup Graduation / Wisuda", type: "Inti", description: "Fresh natural flawless makeup untuk wisuda.", price: 850000, unit: "orang", active: true },
    { id: "cat-4", code: "CAT-0004", name: "Makeup Ibu & Keluarga Pengantin", type: "Additional", description: "Makeup natural elegan untuk orang tua & saudara.", price: 650000, unit: "orang", active: true },
    { id: "cat-5", code: "CAT-0005", name: "Hairdo & Sanggul Modern", type: "Additional", description: "Penataan rambut klasik, modern, atau paes.", price: 450000, unit: "orang", active: true },
    { id: "cat-6", code: "CAT-0006", name: "Hijabdo & Melati Ronce", type: "Additional", description: "Styling hijab pengantin premium + roncean melati segar.", price: 550000, unit: "sesi", active: true },
    { id: "cat-7", code: "CAT-0007", name: "Standby Touch Up Resepsi", type: "Additional", description: "Pendampingan penuh selama acara hingga selesai.", price: 950000, unit: "sesi", active: true },
    { id: "cat-8", code: "CAT-0008", name: "Sewa Kebaya & Beskap Pengantin", type: "Additional", description: "1 pasang busana akad/resepsi koleksi eksklusif Azura.", price: 3200000, unit: "set", active: true },
  ];

  const mkInv = (idx: number, bookingId: string, issuedAt: string, dueDate: string, items: any[]) => ({
    id: `inv-${idx}`,
    invoiceNumber: `INV-${yr}-${String(idx).padStart(4, "0")}`,
    bookingId,
    kind: "Utama",
    issuedAt,
    dueDate,
    groups: [{ id: `og-${idx}`, kind: "Awal", orderDate: issuedAt, createdAt: `${issuedAt}T09:00:00.000Z`, items }],
    items,
  });

  const invoices = [
    mkInv(1, "b-1", dPast22, dPast14, [
      { id: "ii-1", catalogItemId: "cat-1", serviceType: "Inti", name: "Makeup Wedding Akad & Resepsi", quantity: 1, catalogPrice: 4500000, unitPrice: 4500000, unit: "orang" },
      { id: "ii-2", catalogItemId: "cat-4", serviceType: "Additional", name: "Makeup Ibu & Keluarga Pengantin", quantity: 2, catalogPrice: 650000, unitPrice: 600000, unit: "orang" },
      { id: "ii-3", catalogItemId: "cat-6", serviceType: "Additional", name: "Hijabdo & Melati Ronce", quantity: 1, catalogPrice: 550000, unitPrice: 550000, unit: "sesi" },
    ]),
    mkInv(2, "b-2", dPast22, dPast8, [
      { id: "ii-4", catalogItemId: "cat-1", serviceType: "Inti", name: "Makeup Wedding Akad & Resepsi", quantity: 1, catalogPrice: 4500000, unitPrice: 4500000, unit: "orang" },
      { id: "ii-5", catalogItemId: "cat-5", serviceType: "Additional", name: "Hairdo & Sanggul Modern", quantity: 1, catalogPrice: 450000, unitPrice: 450000, unit: "orang" },
      { id: "ii-6", catalogItemId: "cat-7", serviceType: "Additional", name: "Standby Touch Up Resepsi", quantity: 1, catalogPrice: 950000, unitPrice: 950000, unit: "sesi" },
    ]),
    mkInv(3, "b-3", dPast14, dNext5, [
      { id: "ii-7", catalogItemId: "cat-1", serviceType: "Inti", name: "Makeup Wedding Akad & Resepsi", quantity: 1, catalogPrice: 4500000, unitPrice: 4300000, unit: "orang" },
      { id: "ii-8", catalogItemId: "cat-8", serviceType: "Additional", name: "Sewa Kebaya & Beskap Pengantin", quantity: 1, catalogPrice: 3200000, unitPrice: 3000000, unit: "set" },
    ]),
    mkInv(4, "b-4", dPast14, dNext12, [
      { id: "ii-9", catalogItemId: "cat-1", serviceType: "Inti", name: "Makeup Wedding Akad & Resepsi", quantity: 1, catalogPrice: 4500000, unitPrice: 4500000, unit: "orang" },
      { id: "ii-10", catalogItemId: "cat-4", serviceType: "Additional", name: "Makeup Ibu & Keluarga Pengantin", quantity: 3, catalogPrice: 650000, unitPrice: 650000, unit: "orang" },
    ]),
    mkInv(5, "b-5", dPast8, dNext19, [
      { id: "ii-11", catalogItemId: "cat-1", serviceType: "Inti", name: "Makeup Wedding Akad & Resepsi", quantity: 1, catalogPrice: 4500000, unitPrice: 4500000, unit: "orang" },
      { id: "ii-12", catalogItemId: "cat-7", serviceType: "Additional", name: "Standby Touch Up Resepsi", quantity: 1, catalogPrice: 950000, unitPrice: 950000, unit: "sesi" },
    ]),
    mkInv(6, "b-6", dPast8, dNext28, [
      { id: "ii-13", catalogItemId: "cat-2", serviceType: "Inti", name: "Makeup Engagement / Lamaran", quantity: 1, catalogPrice: 1850000, unitPrice: 1850000, unit: "orang" },
      { id: "ii-14", catalogItemId: "cat-6", serviceType: "Additional", name: "Hijabdo & Melati Ronce", quantity: 1, catalogPrice: 550000, unitPrice: 550000, unit: "sesi" },
    ]),
    mkInv(7, "b-8", dPast14, dPast3, [
      { id: "ii-15", catalogItemId: "cat-2", serviceType: "Inti", name: "Makeup Engagement / Lamaran", quantity: 1, catalogPrice: 1850000, unitPrice: 1850000, unit: "orang" },
      { id: "ii-16", catalogItemId: "cat-5", serviceType: "Additional", name: "Hairdo & Sanggul Modern", quantity: 1, catalogPrice: 450000, unitPrice: 450000, unit: "orang" },
    ]),
    mkInv(8, "b-9", dPast3, dNext12, [
      { id: "ii-17", catalogItemId: "cat-3", serviceType: "Inti", name: "Makeup Graduation / Wisuda", quantity: 2, catalogPrice: 850000, unitPrice: 800000, unit: "orang" },
    ]),
  ];

  const payments = [
    { id: "pay-1", receiptNumber: `KWT-${yr}-0001`, bookingId: "b-1", paidAt: dPast22, method: "Transfer", amount: 2500000, notes: "DP Lock Tanggal Langham" },
    { id: "pay-2", receiptNumber: `KWT-${yr}-0002`, bookingId: "b-1", paidAt: dPast14, method: "Transfer", amount: 3750000, notes: "Pelunasan penuh" },
    { id: "pay-3", receiptNumber: `KWT-${yr}-0003`, bookingId: "b-2", paidAt: dPast14, method: "Transfer", amount: 5900000, notes: "Pelunasan Bandung" },
    { id: "pay-4", receiptNumber: `KWT-${yr}-0004`, bookingId: "b-3", paidAt: dPast14, method: "Transfer", amount: 3500000, notes: "DP 1 Wedding Smesco" },
    { id: "pay-5", receiptNumber: `KWT-${yr}-0005`, bookingId: "b-4", paidAt: dPast8, method: "QRIS", amount: 3000000, notes: "DP Royal Tulip Bogor" },
    { id: "pay-6", receiptNumber: `KWT-${yr}-0006`, bookingId: "b-5", paidAt: dPast8, method: "Transfer", amount: 2500000, notes: "DP Hotel Mulia" },
    { id: "pay-7", receiptNumber: `KWT-${yr}-0007`, bookingId: "b-8", paidAt: dPast3, method: "QRIS", amount: 2300000, notes: "Pelunasan Engagement Raffles" },
    { id: "pay-8", receiptNumber: `KWT-${yr}-0008`, bookingId: "b-9", paidAt: today, method: "Transfer", amount: 800000, notes: "DP 50% Wisuda Kemang" },
  ];

  const inventory = [
    { id: "stock-1", code: "BRG-0001", name: "Foundation HD Luminous", category: "Complexion", unit: "botol", initialStock: 8, stockIn: 6, stockOut: 5, stockAdjustment: 0, minimumStock: 4, location: "Drawer A1", active: true },
    { id: "stock-2", code: "BRG-0002", name: "Setting Spray Longwear", category: "Finishing", unit: "botol", initialStock: 4, stockIn: 4, stockOut: 5, stockAdjustment: 0, minimumStock: 4, location: "Drawer A2", active: true },
    { id: "stock-3", code: "BRG-0003", name: "False Lashes 3D Silk", category: "Aksesoris Mata", unit: "pasang", initialStock: 18, stockIn: 24, stockOut: 16, stockAdjustment: 0, minimumStock: 10, location: "Box B1", active: true },
    { id: "stock-4", code: "BRG-0004", name: "Cleansing Balm Botanical", category: "Skin Prep", unit: "jar", initialStock: 3, stockIn: 3, stockOut: 4, stockAdjustment: 0, minimumStock: 3, location: "Drawer A3", active: true },
    { id: "stock-5", code: "BRG-0005", name: "Beauty Sponge Pro Velvet", category: "Tools", unit: "pcs", initialStock: 14, stockIn: 12, stockOut: 9, stockAdjustment: 0, minimumStock: 6, location: "Box B2", active: true },
    { id: "stock-6", code: "BRG-0006", name: "Loose Setting Powder Translucent", category: "Complexion", unit: "jar", initialStock: 6, stockIn: 4, stockOut: 3, stockAdjustment: 0, minimumStock: 3, location: "Drawer A1", active: true },
    { id: "stock-7", code: "BRG-0007", name: "Hair Spray Extra Hold", category: "Hair Styling", unit: "botol", initialStock: 5, stockIn: 6, stockOut: 4, stockAdjustment: 0, minimumStock: 4, location: "Rak C1", active: true },
    { id: "stock-8", code: "BRG-0008", name: "Ciput Ninja Premium & Jarum Pentul", category: "Hijab Styling", unit: "pack", initialStock: 15, stockIn: 10, stockOut: 8, stockAdjustment: 0, minimumStock: 6, location: "Rak C2", active: true },
  ];

  const movements = [
    { id: "mov-1", batchId: "batch-1", itemId: "stock-1", type: "Keluar", quantity: 2, date: dPast14, pic: "Aura Rahma", notes: "Bridal kit The Langham" },
    { id: "mov-2", batchId: "batch-2", itemId: "stock-3", type: "Masuk", quantity: 12, date: dPast8, pic: "Rani Putri", notes: "Restock supplier bulu mata" },
    { id: "mov-3", batchId: "batch-3", itemId: "stock-2", type: "Keluar", quantity: 2, date: dPast8, pic: "Sinta Dewi", notes: "Wedding InterContinental Bandung" },
    { id: "mov-4", batchId: "batch-4", itemId: "stock-5", type: "Keluar", quantity: 4, date: dPast3, pic: "Dina Kartika", notes: "Sesi engagement Raffles" },
    { id: "mov-5", batchId: "batch-5", itemId: "stock-7", type: "Masuk", quantity: 6, date: dPast3, pic: "Rani Putri", notes: "Pembelian hair spray studio" },
  ];

  const expenses = [
    { id: "exp-1", date: dPast14, category: "Transportasi", description: "Transport & tol venue The Langham Jakarta", amount: 350000, bookingId: "b-1", method: "Transfer" },
    { id: "exp-2", date: dPast8, category: "Akomodasi", description: "Hotel tim & BBM luar kota InterContinental Bandung", amount: 1150000, bookingId: "b-2", method: "Transfer" },
    { id: "exp-3", date: dPast8, category: "Honor Tim", description: "Honor asisten MUA & hairdo wedding Bandung", amount: 900000, bookingId: "b-2", method: "Transfer" },
    { id: "exp-4", date: dPast3, category: "Operasional", description: "Internet, listrik & laundry handuk studio bulanan", amount: 750000, method: "Transfer" },
    { id: "exp-5", date: dPast3, category: "Perlengkapan", description: "Restock bunga melati ronce & hair spray", amount: 480000, bookingId: "b-8", method: "Tunai" },
    { id: "exp-6", date: today, category: "Honor Tim", description: "Uang muka stylist hijabdo untuk wedding Smesco", amount: 500000, bookingId: "b-3", method: "Transfer" },
  ];

  const activities = [
    { id: "act-1", at: `${today}T10:15:00+07:00`, title: "Pembayaran diterima", detail: `DP PO-${yr}-0009 sebesar Rp 800.000`, tone: "green" },
    { id: "act-2", at: `${dPast3}T16:40:00+07:00`, title: "Acara selesai", detail: `PO-${yr}-0008 Keisha Larasati lunas & selesai`, tone: "blue" },
    { id: "act-3", at: `${dPast3}T11:20:00+07:00`, title: "Stok diperbarui", detail: "Restock Hair Spray Extra Hold (+6 botol)", tone: "blue" },
    { id: "act-4", at: `${dPast8}T14:05:00+07:00`, title: "Booking terkonfirmasi", detail: `PO-${yr}-0005 Hotel Mulia Senayan`, tone: "amber" },
  ];

  const weddingAttire = [
    { id: "attire-1", code: "BTR-0001", name: "Kebaya Sekar Arum Ivory", category: "Bride", size: "M", status: "Tersedia", imageUrl: "/demo-media/mua-kebaya-ivory.webp" },
    { id: "attire-2", code: "BTR-0002", name: "Kebaya Ayu Ratih Champagne", category: "Bride", size: "L", status: "Terpakai", imageUrl: "/demo-media/mua-kebaya-champagne.webp" },
    { id: "attire-3", code: "BTR-0003", name: "Paes Ageng Velvet Maroon", category: "Bride", size: "S", status: "Laundry", imageUrl: "/demo-media/mua-kebaya-maroon.webp" },
    { id: "attire-4", code: "BTR-0004", name: "Kebaya Modern Sage Pearl", category: "Bride", size: "M", status: "Tersedia", imageUrl: "/demo-media/mua-kebaya-sage.webp" },
    { id: "attire-5", code: "BTR-0005", name: "Beskap Gading Payet Gold", category: "Groom", size: "L", status: "Tersedia", imageUrl: "/demo-media/mua-beskap-gading.webp" },
    { id: "attire-6", code: "BTR-0006", name: "Beskap Surjan Navy Royal", category: "Groom", size: "XL", status: "Tersedia", imageUrl: "/demo-media/mua-beskap-navy.webp" },
    { id: "attire-7", code: "BTR-0007", name: "Beskap Klasik Hitam Beludru", category: "Groom", size: "M", status: "Laundry", imageUrl: "/demo-media/mua-beskap-hitam.webp" },
    { id: "attire-8", code: "BTR-0008", name: "Beskap Sunda Broken White", category: "Groom", size: "L", status: "Terpakai", imageUrl: "/demo-media/mua-beskap-sunda.webp" },
  ];

  const employees = [
    { id: "emp-1", name: "Aura Rahma", role: "Owner / Lead MUA", email: "aura@azuramakeup.id", phone: "0812 9000 2026", active: true, lastLogin: "Hari ini, 09:22" },
    { id: "emp-2", name: "Nisa Amalia", role: "Finance & Admin", email: "nisa@azuramakeup.id", phone: "0812 8811 2201", active: true, lastLogin: "Hari ini, 08:40" },
    { id: "emp-3", name: "Rani Putri", role: "Wardrobe & Inventory", email: "rani@azuramakeup.id", phone: "0813 7711 9022", active: true, lastLogin: "Kemarin, 17:15" },
    { id: "emp-4", name: "Sinta Dewi", role: "MUA & Hairdo", email: "sinta@azuramakeup.id", phone: "0857 2241 8810", active: true, lastLogin: "Hari ini, 07:50" },
    { id: "emp-5", name: "Dina Kartika", role: "Hijabdo Stylist", email: "dina@azuramakeup.id", phone: "0821 6640 3190", active: true, lastLogin: "Kemarin, 16:30" },
  ];

  const jobAssignments = [
    { bookingId: "b-1", employeeIds: ["emp-1", "emp-5"], notes: "Resepsi pagi di The Langham", updatedAt: `${dPast14}T08:00:00.000Z` },
    { bookingId: "b-2", employeeIds: ["emp-1", "emp-4"], notes: "Full day wedding Bandung", updatedAt: `${dPast8}T08:00:00.000Z` },
    { bookingId: "b-3", employeeIds: ["emp-1", "emp-5", "emp-3"], notes: "Bawa 1 set kebaya & beskap ivory", updatedAt: `${today}T08:00:00.000Z` },
    { bookingId: "b-4", employeeIds: ["emp-1", "emp-4"], notes: "Standby 04.30 WIB Royal Tulip", updatedAt: `${today}T08:15:00.000Z` },
    { bookingId: "b-5", employeeIds: ["emp-1", "emp-4"], notes: "Ballroom Hotel Mulia Senayan", updatedAt: `${today}T08:30:00.000Z` },
    { bookingId: "b-9", employeeIds: ["emp-5"], notes: "Sesi wisuda 2 orang Glass House", updatedAt: `${today}T09:00:00.000Z` },
  ];

  const payload = {
    customers,
    bookings,
    catalog,
    invoices,
    payments,
    refunds: [],
    inventory,
    movements,
    stockOpnames: [],
    expenses,
    activities,
    weddingAttire,
    weddingForms: [],
    employees,
    jobAssignments,
    businessProfile: {
      name: "AZURA",
      tagline: "MAKEUP ARTIST",
      phone: "0812 9000 2026",
      email: "hello@azuramakeup.id",
      address: "Jl. Kemang Timur No. 28, Jakarta Selatan",
      invoiceNote: "Terima kasih telah mempercayakan momen spesial Anda kepada Azura Makeup Studio.",
      logoUrl: "",
    },
    paymentMethods: ["Tunai", "Transfer", "QRIS", "Lainnya"],
    poExpenseCategories: ["Transportasi", "Honor Tim", "Akomodasi", "Perlengkapan", "Operasional"],
    generalExpenseCategories: ["Operasional", "Perlengkapan", "Akomodasi", "Transportasi", "Honor Tim"],
    stylingTypes: ["Hijabdo", "Hairdo"],
    inventoryCategories: ["Complexion", "Finishing", "Aksesoris Mata", "Skin Prep", "Tools", "Hair Styling", "Hijab Styling", "Softlens Care"],
    units: ["paket", "orang", "sesi", "set", "botol", "pcs", "pasang", "jar", "kotak", "pack"],
  };

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    window.localStorage.setItem(SEED_FLAG, "done");
  } catch {
    // ignore quota
  }
}

seedAzuraMuaLocalDb();

if (typeof window !== "undefined" && typeof window.fetch === "function") {
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    let pathname = "";
    try {
      pathname = new URL(rawUrl, window.location.origin).pathname;
    } catch {
      pathname = rawUrl;
    }
    if (pathname === "/api/files" || pathname.startsWith("/api/files/")) {
      return new Response(JSON.stringify({ ok: false, mode: "local" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    }
    return originalFetch(input, init);
  };
}
