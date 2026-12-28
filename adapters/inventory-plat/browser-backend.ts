/**
 * StokRuang (inventory_plat) — Pure-Local In-Browser Hono Backend Bridge
 * Menjalankan Hono API (`src/server/index.ts`) langsung di browser tanpa server eksternal
 * dan tanpa Supabase (semua data disimpan di localStorage via LocalSupabaseEngine).
 */

import app from "@inventory-server/index";

const DB_PREFIX = "daysheet_localdb__inventory_plat__";
const SEED_FLAG = "daysheet_localdb__inventory_plat____seeded_v5";
const TOKEN_STORAGE_KEY = "daysheet_inv_session_jwt";

const LOCAL_ENV: any = {
  SUPABASE_URL: "https://local.daysheet.invalid/inventory-plat",
  SUPABASE_SERVICE_ROLE_KEY: "daysheet-pure-local-service-role-key",
  SUPABASE_ANON_KEY: "",
  JWT_SECRET: "daysheet-portofolio-pure-local-jwt-secret-2026-stokruang",
};

function getStoredToken(): string {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function setStoredToken(value: string) {
  try {
    if (value) window.sessionStorage.setItem(TOKEN_STORAGE_KEY, value);
    else window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function syncTokenFromResponse(res: Response) {
  const clearFlag = res.headers.get("x-daysheet-clear-cookie");
  if (clearFlag === "1") {
    setStoredToken("");
    return;
  }

  const customToken = res.headers.get("x-daysheet-set-cookie");
  if (customToken) {
    setStoredToken(customToken);
    return;
  }

  const setCookieHeader = res.headers.get("set-cookie");
  if (!setCookieHeader) return;

  if (/stokruang_session=;\s*/i.test(setCookieHeader) || /Max-Age=0/i.test(setCookieHeader)) {
    setStoredToken("");
    return;
  }

  const match = setCookieHeader.match(/stokruang_session=([^;]+)/);
  if (match && match[1]) {
    setStoredToken(match[1]);
  }
}

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("Gagal membaca file"));
    reader.readAsDataURL(file);
  });
}

function dateOffset(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

function seedInventoryLocalDb() {
  if (typeof window === "undefined" || !window.localStorage) return;
  if (localStorage.getItem(SEED_FLAG)) return;

  // Clear old auth users & session so new demo credentials are seeded automatically
  localStorage.removeItem(`${DB_PREFIX}users`);
  setStoredToken("");

  const now = new Date().toISOString();
  const today = dateOffset(0);
  const d1 = dateOffset(-1);
  const d3 = dateOffset(-3);
  const d5 = dateOffset(-5);
  const d8 = dateOffset(-8);
  const d12 = dateOffset(-12);
  const d16 = dateOffset(-16);
  const d20 = dateOffset(-20);
  const ym = today.slice(0, 7).replace("-", "");

  localStorage.setItem(
    `${DB_PREFIX}app_settings`,
    JSON.stringify([
      {
        id: 1,
        store_name: "StokRuang Medika Nusantara",
        store_tagline: "Distribusi Implan & Instrumen Ortopedi",
        store_logo: "/daysheet-logo.png",
        store_address: "Jl. Margomulyo Permai Blok C-18, Surabaya",
        store_phone: "031-7491280",
        low_stock_threshold: 10,
        latitude: -7.2575,
        longitude: 112.7521,
        size_options: ["2.7mm", "3.5mm", "4.5mm", "5.0mm", "Standard", "Small", "Large"],
        unit_options: ["pcs", "box", "set", "pack", "unit"],
        item_name_options: [],
        item_name_photos: {
          __store_logo__: "/daysheet-logo.png",
          __store_tagline__: "Distribusi Implan & Instrumen Ortopedi",
          __jrcare_v4__: JSON.stringify({
            customers: [
              { id: "cust-rs-1", name: "RSUD Dr. Soetomo Surabaya", address: "Jl. Mayjen Prof. Dr. Moestopo No. 6-8, Surabaya", phone: "031-5501078", email: "farmasi@rsuddrsoetomo.jatimprov.go.id", nib: "1289001122001", npwp: "01.100.200.3-606.000", notes: "Rumah sakit rujukan utama Jawa Timur", is_active: true, created_at: now, updated_at: now },
              { id: "cust-rs-2", name: "RS Premier Surabaya", address: "Jl. Nginden Intan Barat Blok B, Surabaya", phone: "031-5993211", email: "procurement@rspremiersurabaya.com", nib: "1289001122002", npwp: "01.200.300.4-606.000", notes: "Konsinyasi bulanan implan trauma", is_active: true, created_at: now, updated_at: now },
              { id: "cust-rs-3", name: "RS Siloam Hospitals Surabaya", address: "Jl. Raya Gubeng No. 70, Surabaya", phone: "031-99206900", email: "logistik.sby@siloamhospitals.com", nib: "1289001122003", npwp: "01.300.400.5-606.000", notes: "Pengadaan rutin bedah ortopedi", is_active: true, created_at: now, updated_at: now },
              { id: "cust-rs-4", name: "RS Lavalette Malang", address: "Jl. WR. Supratman No. 10, Klojen, Malang", phone: "0341-470805", email: "alkes@rslavalette.id", nib: "1289001122004", npwp: "01.400.500.6-623.000", notes: "Area Malang Raya", is_active: true, created_at: now, updated_at: now },
              { id: "cust-rs-5", name: "RS Delta Surya Sidoarjo", address: "Jl. Pahlawan No. 9, Sidoarjo", phone: "031-8962531", email: "farmasi@rsdeltasurya.com", nib: "1289001122005", npwp: "01.500.600.7-617.000", notes: "Pengiriman steril harian", is_active: true, created_at: now, updated_at: now },
              { id: "cust-rs-6", name: "RS Husada Utama Surabaya", address: "Jl. Prof. Dr. Moestopo No. 31-35, Surabaya", phone: "031-5018335", email: "pengadaan@rshusadautama.com", nib: "1289001122006", npwp: "01.600.700.8-606.000", notes: "Klien prioritas", is_active: true, created_at: now, updated_at: now },
            ],
          }),
        },
        updated_at: now,
      },
    ]),
  );

  // 14 realistic orthopedic & medical warehouse items (including 3 low-stock items)
  const demoItems = [
    {
      id: "33333333-3333-4333-8333-333333333301",
      kode: "PLT-LCP-45N",
      code_jr_care: "JRC-101",
      nama: "Locking Compression Plate Narrow 6H",
      spesifikasi: "Titanium Grade 5, 6 Hole, Low Profile",
      ukuran: "4.5mm",
      satuan: "pcs",
      harga: 1450000,
      foto: "/demo-media/plat-lcp-narrow.webp",
      stok_awal: 30,
      stok: 34,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333302",
      kode: "PLT-LCP-45B",
      code_jr_care: "JRC-102",
      nama: "Locking Compression Plate Broad 8H",
      spesifikasi: "Titanium Grade 5, 8 Hole, Femur",
      ukuran: "4.5mm",
      satuan: "pcs",
      harga: 1850000,
      foto: "/demo-media/plat-lcp-broad.webp",
      stok_awal: 20,
      stok: 22,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333303",
      kode: "PLT-DST-RAD",
      code_jr_care: "JRC-103",
      nama: "Distal Radius Volar Locking Plate",
      spesifikasi: "Titanium Anodized, Right/Left Standard",
      ukuran: "2.7mm",
      satuan: "pcs",
      harga: 1620000,
      foto: "/demo-media/plat-distal-radius.webp",
      stok_awal: 18,
      stok: 14,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333304",
      kode: "PLT-CLV-SH",
      code_jr_care: "JRC-104",
      nama: "Clavicle S-Shaped Locking Plate 7H",
      spesifikasi: "Titanium Alloy, Superior Anterior",
      ukuran: "3.5mm",
      satuan: "pcs",
      harga: 1580000,
      foto: "/demo-media/plat-clavicle.webp",
      stok_awal: 15,
      stok: 9,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333305",
      kode: "PLT-PROX-TIB",
      code_jr_care: "JRC-105",
      nama: "Proximal Tibia Lateral Plate 9H",
      spesifikasi: "Titanium Grade 5, Anatomical Contoured",
      ukuran: "4.5mm",
      satuan: "pcs",
      harga: 2250000,
      foto: "/demo-media/plat-lcp-broad.webp",
      stok_awal: 12,
      stok: 11,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333306",
      kode: "SCR-CRT-35",
      code_jr_care: "JRC-201",
      nama: "Cortical Screw Self-Tapping 28mm",
      spesifikasi: "Stainless Steel 316L, Hex Head",
      ukuran: "3.5mm",
      satuan: "pcs",
      harga: 185000,
      foto: "/demo-media/plat-screw-cortical.webp",
      stok_awal: 140,
      stok: 126,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333307",
      kode: "SCR-LCK-35",
      code_jr_care: "JRC-202",
      nama: "Locking Head Screw StarDrive 32mm",
      spesifikasi: "Titanium Alloy, Self-Tapping",
      ukuran: "3.5mm",
      satuan: "pcs",
      harga: 240000,
      foto: "/demo-media/plat-screw-locking.webp",
      stok_awal: 80,
      stok: 7,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333308",
      kode: "SCR-LCK-50",
      code_jr_care: "JRC-203",
      nama: "Locking Screw Large Fragment 44mm",
      spesifikasi: "Titanium Alloy, Full Thread",
      ukuran: "5.0mm",
      satuan: "pcs",
      harga: 295000,
      foto: "/demo-media/plat-screw-locking.webp",
      stok_awal: 90,
      stok: 82,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333309",
      kode: "SCR-CAN-40",
      code_jr_care: "JRC-204",
      nama: "Cannulated Cancellous Screw 45mm",
      spesifikasi: "Titanium Grade 5, Partial Thread 16mm",
      ukuran: "4.5mm",
      satuan: "pcs",
      harga: 375000,
      foto: "/demo-media/plat-screw-cortical.webp",
      stok_awal: 50,
      stok: 46,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333310",
      kode: "NAIL-PFN-01",
      code_jr_care: "JRC-301",
      nama: "Proximal Femoral Nail Antirotation",
      spesifikasi: "Titanium 10x240mm + Helical Blade",
      ukuran: "Large",
      satuan: "set",
      harga: 4850000,
      foto: "/demo-media/plat-nail-femoral.webp",
      stok_awal: 10,
      stok: 8,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333311",
      kode: "NAIL-TIB-01",
      code_jr_care: "JRC-302",
      nama: "Interlocking Tibial Nail 9x315mm",
      spesifikasi: "Titanium Cannulated + 4 Locking Bolts",
      ukuran: "Standard",
      satuan: "set",
      harga: 4200000,
      foto: "/demo-media/plat-nail-femoral.webp",
      stok_awal: 14,
      stok: 12,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333312",
      kode: "KIT-INS-01",
      code_jr_care: "JRC-401",
      nama: "Basic Orthopedic Instrument Set",
      spesifikasi: "Full Sterilizable Stainless Tray Set",
      ukuran: "Standard",
      satuan: "set",
      harga: 6500000,
      foto: "/demo-media/plat-instrument-set.webp",
      stok_awal: 6,
      stok: 6,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333313",
      kode: "KWR-STR-16",
      code_jr_care: "JRC-402",
      nama: "Kirschner Wire Trocar Tip 1.6mm",
      spesifikasi: "Stainless Steel 316L, Panjang 250mm (10 pcs/pack)",
      ukuran: "Small",
      satuan: "pack",
      harga: 310000,
      foto: "/demo-media/plat-drill-kwire.webp",
      stok_awal: 40,
      stok: 35,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
    {
      id: "33333333-3333-4333-8333-333333333314",
      kode: "DRL-BIT-28",
      code_jr_care: "JRC-403",
      nama: "Quick Coupling Drill Bit 2.8mm",
      spesifikasi: "Hardened Surgical Steel, 165mm",
      ukuran: "Small",
      satuan: "pcs",
      harga: 425000,
      foto: "/demo-media/plat-drill-kwire.webp",
      stok_awal: 25,
      stok: 19,
      is_active: true,
      created_at: now,
      updated_at: now,
    },
  ];
  localStorage.setItem(`${DB_PREFIX}items`, JSON.stringify(demoItems));

  // 8 stock_in records
  localStorage.setItem(
    `${DB_PREFIX}stock_in`,
    JSON.stringify([
      {
        id: "44444444-4444-4444-8444-444444444401",
        batch_code: `IN-${ym}-001`,
        tanggal: d20,
        item_id: demoItems[0].id,
        kode_barang: demoItems[0].kode,
        nama_barang: demoItems[0].nama,
        ukuran: demoItems[0].ukuran,
        satuan: demoItems[0].satuan,
        jumlah: 20,
        catatan: "Penerimaan batch impor PT Medika Utama Jakarta",
        created_at: now,
      },
      {
        id: "44444444-4444-4444-8444-444444444402",
        batch_code: `IN-${ym}-001`,
        tanggal: d20,
        item_id: demoItems[5].id,
        kode_barang: demoItems[5].kode,
        nama_barang: demoItems[5].nama,
        ukuran: demoItems[5].ukuran,
        satuan: demoItems[5].satuan,
        jumlah: 80,
        catatan: "Restok sekrup kortikal gudang utama",
        created_at: now,
      },
      {
        id: "44444444-4444-4444-8444-444444444403",
        batch_code: `IN-${ym}-002`,
        tanggal: d16,
        item_id: demoItems[1].id,
        kode_barang: demoItems[1].kode,
        nama_barang: demoItems[1].nama,
        ukuran: demoItems[1].ukuran,
        satuan: demoItems[1].satuan,
        jumlah: 12,
        catatan: "Restok plate femur broad 8 hole",
        created_at: now,
      },
      {
        id: "44444444-4444-4444-8444-444444444404",
        batch_code: `IN-${ym}-003`,
        tanggal: d12,
        item_id: demoItems[9].id,
        kode_barang: demoItems[9].kode,
        nama_barang: demoItems[9].nama,
        ukuran: demoItems[9].ukuran,
        satuan: demoItems[9].satuan,
        jumlah: 6,
        catatan: "Pengadaan rutin PFNA set rumah sakit rujukan",
        created_at: now,
      },
      {
        id: "44444444-4444-4444-8444-444444444405",
        batch_code: `IN-${ym}-004`,
        tanggal: d8,
        item_id: demoItems[7].id,
        kode_barang: demoItems[7].kode,
        nama_barang: demoItems[7].nama,
        ukuran: demoItems[7].ukuran,
        satuan: demoItems[7].satuan,
        jumlah: 40,
        catatan: "Batch baru locking screw 5.0mm",
        created_at: now,
      },
      {
        id: "44444444-4444-4444-8444-444444444406",
        batch_code: `IN-${ym}-005`,
        tanggal: d5,
        item_id: demoItems[12].id,
        kode_barang: demoItems[12].kode,
        nama_barang: demoItems[12].nama,
        ukuran: demoItems[12].ukuran,
        satuan: demoItems[12].satuan,
        jumlah: 25,
        catatan: "Penerimaan K-Wire 1.6mm steril",
        created_at: now,
      },
      {
        id: "44444444-4444-4444-8444-444444444407",
        batch_code: `IN-${ym}-006`,
        tanggal: d3,
        item_id: demoItems[2].id,
        kode_barang: demoItems[2].kode,
        nama_barang: demoItems[2].nama,
        ukuran: demoItems[2].ukuran,
        satuan: demoItems[2].satuan,
        jumlah: 10,
        catatan: "Restok distal radius volar plate",
        created_at: now,
      },
      {
        id: "44444444-4444-4444-8444-444444444408",
        batch_code: `IN-${ym}-007`,
        tanggal: d1,
        item_id: demoItems[13].id,
        kode_barang: demoItems[13].kode,
        nama_barang: demoItems[13].nama,
        ukuran: demoItems[13].ukuran,
        satuan: demoItems[13].satuan,
        jumlah: 15,
        catatan: "Penerimaan mata bor ortopedi 2.8mm",
        created_at: now,
      },
    ]),
  );

  // 6 Hospital Purchase Orders + Invoices + Items + Payments + Stock Out (exact 0001_init_stokruang.sql columns)
  const poList = [
    {
      id: "55555555-5555-4555-8555-555555555501",
      po_number: `PO-${ym}-001`,
      order_date: d16,
      customer_name: "RSUD Dr. Soetomo Surabaya",
      delivery_address: "Jl. Mayjen Prof. Dr. Moestopo No. 6-8, Surabaya",
      delivery_lat: -7.2682,
      delivery_lng: 112.7581,
      notes: "Pengiriman darurat ruang operasi bedah tulang",
      created_at: now,
    },
    {
      id: "55555555-5555-4555-8555-555555555502",
      po_number: `PO-${ym}-002`,
      order_date: d12,
      customer_name: "RS Premier Surabaya",
      delivery_address: "Jl. Nginden Intan Barat Blok B, Surabaya",
      delivery_lat: -7.3046,
      delivery_lng: 112.7652,
      notes: "Konsinyasi bulanan implan trauma",
      created_at: now,
    },
    {
      id: "55555555-5555-4555-8555-555555555503",
      po_number: `PO-${ym}-003`,
      order_date: d8,
      customer_name: "RS Siloam Hospitals Surabaya",
      delivery_address: "Jl. Raya Gubeng No. 70, Surabaya",
      delivery_lat: -7.2741,
      delivery_lng: 112.7463,
      notes: "Sertakan sertifikat sterilisasi batch",
      created_at: now,
    },
    {
      id: "55555555-5555-4555-8555-555555555504",
      po_number: `PO-${ym}-004`,
      order_date: d5,
      customer_name: "RS Lavalette Malang",
      delivery_address: "Jl. WR. Supratman No. 10, Klojen, Malang",
      delivery_lat: -7.9659,
      delivery_lng: 112.6377,
      notes: "Kirim via kurir sterile box pagi hari",
      created_at: now,
    },
    {
      id: "55555555-5555-4555-8555-555555555505",
      po_number: `PO-${ym}-005`,
      order_date: d1,
      customer_name: "RS Delta Surya Sidoarjo",
      delivery_address: "Jl. Pahlawan No. 9, Sidoarjo",
      delivery_lat: -7.4465,
      delivery_lng: 112.7042,
      notes: "Verifikasi surat jalan & jadwal kurir",
      created_at: now,
    },
    {
      id: "55555555-5555-4555-8555-555555555506",
      po_number: `PO-${ym}-006`,
      order_date: today,
      customer_name: "RS Husada Utama Surabaya",
      delivery_address: "Jl. Prof. Dr. Moestopo No. 31-35, Surabaya",
      delivery_lat: -7.2654,
      delivery_lng: 112.7565,
      notes: "Order baru untuk jadwal operasi minggu depan",
      created_at: now,
    },
  ];
  localStorage.setItem(`${DB_PREFIX}purchase_orders`, JSON.stringify(poList));

  const poInvoices = [
    { id: "56565656-5656-4656-8656-565656565601", po_id: poList[0].id, invoice_number: `INV-PO-${ym}-001`, sequence_no: 1, created_at: now },
    { id: "56565656-5656-4656-8656-565656565602", po_id: poList[1].id, invoice_number: `INV-PO-${ym}-002`, sequence_no: 1, created_at: now },
    { id: "56565656-5656-4656-8656-565656565603", po_id: poList[2].id, invoice_number: `INV-PO-${ym}-003`, sequence_no: 1, created_at: now },
    { id: "56565656-5656-4656-8656-565656565604", po_id: poList[3].id, invoice_number: `INV-PO-${ym}-004`, sequence_no: 1, created_at: now },
    { id: "56565656-5656-4656-8656-565656565605", po_id: poList[4].id, invoice_number: `INV-PO-${ym}-005`, sequence_no: 1, created_at: now },
    { id: "56565656-5656-4656-8656-565656565606", po_id: poList[5].id, invoice_number: `INV-PO-${ym}-006`, sequence_no: 1, created_at: now },
  ];
  localStorage.setItem(`${DB_PREFIX}po_invoices`, JSON.stringify(poInvoices));

  const poItems = [
    { id: "57575757-5757-4757-8757-575757575701", po_id: poList[0].id, invoice_id: poInvoices[0].id, item_id: demoItems[0].id, order_date: d16, kode_barang: demoItems[0].kode, nama_barang: demoItems[0].nama, ukuran: demoItems[0].ukuran, satuan: demoItems[0].satuan, qty: 6, unit_price: 1450000, subtotal: 8700000, created_at: now },
    { id: "57575757-5757-4757-8757-575757575702", po_id: poList[0].id, invoice_id: poInvoices[0].id, item_id: demoItems[5].id, order_date: d16, kode_barang: demoItems[5].kode, nama_barang: demoItems[5].nama, ukuran: demoItems[5].ukuran, satuan: demoItems[5].satuan, qty: 14, unit_price: 185000, subtotal: 2590000, created_at: now },
    { id: "57575757-5757-4757-8757-575757575703", po_id: poList[1].id, invoice_id: poInvoices[1].id, item_id: demoItems[9].id, order_date: d12, kode_barang: demoItems[9].kode, nama_barang: demoItems[9].nama, ukuran: demoItems[9].ukuran, satuan: demoItems[9].satuan, qty: 2, unit_price: 4850000, subtotal: 9700000, created_at: now },
    { id: "57575757-5757-4757-8757-575757575704", po_id: poList[1].id, invoice_id: poInvoices[1].id, item_id: demoItems[1].id, order_date: d12, kode_barang: demoItems[1].kode, nama_barang: demoItems[1].nama, ukuran: demoItems[1].ukuran, satuan: demoItems[1].satuan, qty: 2, unit_price: 1850000, subtotal: 3700000, created_at: now },
    { id: "57575757-5757-4757-8757-575757575705", po_id: poList[2].id, invoice_id: poInvoices[2].id, item_id: demoItems[10].id, order_date: d8, kode_barang: demoItems[10].kode, nama_barang: demoItems[10].nama, ukuran: demoItems[10].ukuran, satuan: demoItems[10].satuan, qty: 2, unit_price: 4200000, subtotal: 8400000, created_at: now },
    { id: "57575757-5757-4757-8757-575757575706", po_id: poList[2].id, invoice_id: poInvoices[2].id, item_id: demoItems[6].id, order_date: d8, kode_barang: demoItems[6].kode, nama_barang: demoItems[6].nama, ukuran: demoItems[6].ukuran, satuan: demoItems[6].satuan, qty: 15, unit_price: 240000, subtotal: 3600000, created_at: now },
    { id: "57575757-5757-4757-8757-575757575707", po_id: poList[3].id, invoice_id: poInvoices[3].id, item_id: demoItems[3].id, order_date: d5, kode_barang: demoItems[3].kode, nama_barang: demoItems[3].nama, ukuran: demoItems[3].ukuran, satuan: demoItems[3].satuan, qty: 4, unit_price: 1580000, subtotal: 6320000, created_at: now },
    { id: "57575757-5757-4757-8757-575757575708", po_id: poList[3].id, invoice_id: poInvoices[3].id, item_id: demoItems[12].id, order_date: d5, kode_barang: demoItems[12].kode, nama_barang: demoItems[12].nama, ukuran: demoItems[12].ukuran, satuan: demoItems[12].satuan, qty: 5, unit_price: 310000, subtotal: 1550000, created_at: now },
    { id: "57575757-5757-4757-8757-575757575709", po_id: poList[4].id, invoice_id: poInvoices[4].id, item_id: demoItems[4].id, order_date: d1, kode_barang: demoItems[4].kode, nama_barang: demoItems[4].nama, ukuran: demoItems[4].ukuran, satuan: demoItems[4].satuan, qty: 3, unit_price: 2250000, subtotal: 6750000, created_at: now },
    { id: "57575757-5757-4757-8757-575757575710", po_id: poList[4].id, invoice_id: poInvoices[4].id, item_id: demoItems[13].id, order_date: d1, kode_barang: demoItems[13].kode, nama_barang: demoItems[13].nama, ukuran: demoItems[13].ukuran, satuan: demoItems[13].satuan, qty: 4, unit_price: 425000, subtotal: 1700000, created_at: now },
    { id: "57575757-5757-4757-8757-575757575711", po_id: poList[5].id, invoice_id: poInvoices[5].id, item_id: demoItems[2].id, order_date: today, kode_barang: demoItems[2].kode, nama_barang: demoItems[2].nama, ukuran: demoItems[2].ukuran, satuan: demoItems[2].satuan, qty: 4, unit_price: 1620000, subtotal: 6480000, created_at: now },
    { id: "57575757-5757-4757-8757-575757575712", po_id: poList[5].id, invoice_id: poInvoices[5].id, item_id: demoItems[13].id, order_date: today, kode_barang: demoItems[13].kode, nama_barang: demoItems[13].nama, ukuran: demoItems[13].ukuran, satuan: demoItems[13].satuan, qty: 2, unit_price: 425000, subtotal: 850000, created_at: now },
  ];
  localStorage.setItem(`${DB_PREFIX}po_items`, JSON.stringify(poItems));

  localStorage.setItem(
    `${DB_PREFIX}po_payments`,
    JSON.stringify([
      { id: "58585858-5858-4858-8858-585858585801", receipt_number: `KWT-${ym}-001`, po_id: poList[0].id, invoice_id: poInvoices[0].id, payment_date: d12, amount: 11290000, remaining_after: 0, notes: "Pelunasan via Bank Jatim RSUD Dr. Soetomo", created_at: now },
      { id: "58585858-5858-4858-8858-585858585802", receipt_number: `KWT-${ym}-002`, po_id: poList[1].id, invoice_id: poInvoices[1].id, payment_date: d8, amount: 13400000, remaining_after: 0, notes: "Pelunasan penuh via BCA Corporate", created_at: now },
      { id: "58585858-5858-4858-8858-585858585803", receipt_number: `KWT-${ym}-003`, po_id: poList[2].id, invoice_id: poInvoices[2].id, payment_date: d5, amount: 6000000, remaining_after: 6000000, notes: "DP 50% Siloam Surabaya", created_at: now },
      { id: "58585858-5858-4858-8858-585858585804", receipt_number: `KWT-${ym}-004`, po_id: poList[3].id, invoice_id: poInvoices[3].id, payment_date: d3, amount: 4000000, remaining_after: 3870000, notes: "Pembayaran termin 1 RS Lavalette Malang", created_at: now },
    ]),
  );

  // 6 stock_out records (exact 0001_init_stokruang.sql columns)
  localStorage.setItem(
    `${DB_PREFIX}stock_out`,
    JSON.stringify([
      { id: "59595959-5959-4959-8959-595959595901", tanggal: d16, item_id: demoItems[0].id, kode_barang: demoItems[0].kode, nama_barang: demoItems[0].nama, ukuran: demoItems[0].ukuran, satuan: demoItems[0].satuan, jumlah: 6, source: "po", po_id: poList[0].id, po_number: poList[0].po_number, invoice_number: poInvoices[0].invoice_number, customer_name: poList[0].customer_name, catatan: "Realisasi PO RSUD Dr. Soetomo", created_at: now },
      { id: "59595959-5959-4959-8959-595959595902", tanggal: d16, item_id: demoItems[5].id, kode_barang: demoItems[5].kode, nama_barang: demoItems[5].nama, ukuran: demoItems[5].ukuran, satuan: demoItems[5].satuan, jumlah: 14, source: "po", po_id: poList[0].id, po_number: poList[0].po_number, invoice_number: poInvoices[0].invoice_number, customer_name: poList[0].customer_name, catatan: "Realisasi PO RSUD Dr. Soetomo", created_at: now },
      { id: "59595959-5959-4959-8959-595959595903", tanggal: d12, item_id: demoItems[9].id, kode_barang: demoItems[9].kode, nama_barang: demoItems[9].nama, ukuran: demoItems[9].ukuran, satuan: demoItems[9].satuan, jumlah: 2, source: "po", po_id: poList[1].id, po_number: poList[1].po_number, invoice_number: poInvoices[1].invoice_number, customer_name: poList[1].customer_name, catatan: "Pengiriman RS Premier Surabaya", created_at: now },
      { id: "59595959-5959-4959-8959-595959595904", tanggal: d8, item_id: demoItems[10].id, kode_barang: demoItems[10].kode, nama_barang: demoItems[10].nama, ukuran: demoItems[10].ukuran, satuan: demoItems[10].satuan, jumlah: 2, source: "po", po_id: poList[2].id, po_number: poList[2].po_number, invoice_number: poInvoices[2].invoice_number, customer_name: poList[2].customer_name, catatan: "Pengiriman RS Siloam Surabaya", created_at: now },
      { id: "59595959-5959-4959-8959-595959595905", tanggal: d5, item_id: demoItems[3].id, kode_barang: demoItems[3].kode, nama_barang: demoItems[3].nama, ukuran: demoItems[3].ukuran, satuan: demoItems[3].satuan, jumlah: 4, source: "po", po_id: poList[3].id, po_number: poList[3].po_number, invoice_number: poInvoices[3].invoice_number, customer_name: poList[3].customer_name, catatan: "Pengiriman RS Lavalette Malang", created_at: now },
      { id: "59595959-5959-4959-8959-595959595906", tanggal: d3, item_id: demoItems[8].id, kode_barang: demoItems[8].kode, nama_barang: demoItems[8].nama, ukuran: demoItems[8].ukuran, satuan: demoItems[8].satuan, jumlah: 4, source: "manual", po_id: null, po_number: null, invoice_number: null, customer_name: "Workshop Dokter Ortopedi", catatan: "Penggunaan internal edukasi produk", created_at: now },
    ]),
  );

  // 4 stock_opnames
  localStorage.setItem(
    `${DB_PREFIX}stock_opnames`,
    JSON.stringify([
      { id: "5a5a5a5a-5a5a-4a5a-8a5a-5a5a5a5a5a01", tanggal: d8, item_id: demoItems[0].id, kode_barang: demoItems[0].kode, nama_barang: demoItems[0].nama, ukuran: demoItems[0].ukuran, satuan: demoItems[0].satuan, stok_sistem: 34, stok_fisik: 34, selisih: 0, catatan: "Audit berkala rak A1 - sesuai", created_at: now },
      { id: "5a5a5a5a-5a5a-4a5a-8a5a-5a5a5a5a5a02", tanggal: d8, item_id: demoItems[5].id, kode_barang: demoItems[5].kode, nama_barang: demoItems[5].nama, ukuran: demoItems[5].ukuran, satuan: demoItems[5].satuan, stok_sistem: 128, stok_fisik: 126, selisih: -2, catatan: "2 pcs cacat kemasan steril dipindah ke karantina", created_at: now },
      { id: "5a5a5a5a-5a5a-4a5a-8a5a-5a5a5a5a5a03", tanggal: d3, item_id: demoItems[6].id, kode_barang: demoItems[6].kode, nama_barang: demoItems[6].nama, ukuran: demoItems[6].ukuran, satuan: demoItems[6].satuan, stok_sistem: 7, stok_fisik: 7, selisih: 0, catatan: "Stok menipis, perlu restok segera", created_at: now },
      { id: "5a5a5a5a-5a5a-4a5a-8a5a-5a5a5a5a5a04", tanggal: d1, item_id: demoItems[12].id, kode_barang: demoItems[12].kode, nama_barang: demoItems[12].nama, ukuran: demoItems[12].ukuran, satuan: demoItems[12].satuan, stok_sistem: 35, stok_fisik: 35, selisih: 0, catatan: "Pengecekan batch K-Wire sebelum distribusi", created_at: now },
    ]),
  );

  // 6 activity_logs
  localStorage.setItem(
    `${DB_PREFIX}activity_logs`,
    JSON.stringify([
      { id: "5b5b5b5b-5b5b-4b5b-8b5b-5b5b5b5b5b01", actor_name: "Master Atasan", actor_role: "master", action: "PO Baru", description: `Membuat ${poList[5].po_number} untuk ${poList[5].customer_name}`, created_at: now },
      { id: "5b5b5b5b-5b5b-4b5b-8b5b-5b5b5b5b5b02", actor_name: "Administrator Gudang", actor_role: "administrator", action: "Stok Masuk", description: `Input batch IN-${ym}-007: Quick Coupling Drill Bit 2.8mm (+15 pcs)`, created_at: now },
      { id: "5b5b5b5b-5b5b-4b5b-8b5b-5b5b5b5b5b03", actor_name: "Master Atasan", actor_role: "master", action: "Pembayaran PO", description: "Mencatat termin 1 Rp 4.000.000 dari RS Lavalette Malang", created_at: now },
      { id: "5b5b5b5b-5b5b-4b5b-8b5b-5b5b5b5b5b04", actor_name: "Administrator Gudang", actor_role: "administrator", action: "Stok Opname", description: "Finalisasi opname rak A1-B3 dengan 1 temuan penyesuaian", created_at: now },
      { id: "5b5b5b5b-5b5b-4b5b-8b5b-5b5b5b5b5b05", actor_name: "Master Atasan", actor_role: "master", action: "Pelunasan", description: "Invoice RS Premier Surabaya dinyatakan lunas penuh", created_at: now },
      { id: "5b5b5b5b-5b5b-4b5b-8b5b-5b5b5b5b5b06", actor_name: "Administrator Gudang", actor_role: "administrator", action: "Pengiriman", description: "Realisasi pengiriman implan trauma ke RS Siloam Surabaya", created_at: now },
    ]),
  );

  localStorage.setItem(SEED_FLAG, "done");
}

function installInBrowserHonoBridge() {
  if (typeof window === "undefined" || typeof window.fetch !== "function") return;
  const originalFetch = window.fetch.bind(window);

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

    const method = (
      init?.method ||
      (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET")
    ).toUpperCase();

    if (parsedUrl.pathname === "/api/media/upload" && method === "POST") {
      try {
        const token = getStoredToken();
        if (!token) {
          return new Response(JSON.stringify({ error: "Sesi login tidak ditemukan." }), {
            status: 401,
            headers: { "Content-Type": "application/json" },
          });
        }
        const body = init?.body;
        if (body instanceof FormData) {
          const file = body.get("file");
          if (file instanceof Blob) {
            const dataUrl = await fileToDataUrl(file);
            const key = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            return new Response(
              JSON.stringify({ url: dataUrl, key, storage: "pure-local-dataurl" }),
              {
                status: 201,
                headers: { "Content-Type": "application/json" },
              },
            );
          }
        }
        return new Response(JSON.stringify({ error: "File tidak ditemukan." }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      } catch (err) {
        return new Response(
          JSON.stringify({ error: err instanceof Error ? err.message : "Gagal memproses file lokal." }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
    }

    try {
      const headers = new Headers(
        init?.headers || (typeof input !== "string" && !(input instanceof URL) ? input.headers : undefined),
      );
      const storedToken = getStoredToken();
      if (storedToken && !headers.has("X-Daysheet-Local-Cookie")) {
        headers.set("X-Daysheet-Local-Cookie", storedToken);
      }

      const requestInit: RequestInit = {
        method,
        headers,
      };
      if (method !== "GET" && method !== "HEAD" && init?.body !== undefined) {
        requestInit.body = init.body;
      }

      const req = new Request(parsedUrl.toString(), requestInit);
      const res = await app.fetch(req, LOCAL_ENV);
      syncTokenFromResponse(res);
      return res;
    } catch (err) {
      console.error("[Daysheet Pure-Local Hono Bridge]", err);
      return new Response(
        JSON.stringify({ error: err instanceof Error ? err.message : "Kesalahan internal mode lokal." }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
  };
}

seedInventoryLocalDb();
installInBrowserHonoBridge();
