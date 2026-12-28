/**
 * Inventaris APD & Aset (inventory_ria) — Pure-Local In-Browser Hono Backend Bridge
 * Menjalankan Hono API (`apps/api/src/index.ts`) langsung di browser menggunakan
 * virtual R2Bucket berbasis localStorage + LocalInventoryService (0% Supabase).
 */

import app from "@inventory-ria-api/index";

const R2_PREFIX = "daysheet_localdb__inventory_ria__r2__";
const SEED_FLAG = "daysheet_localdb__inventory_ria____seeded_v3";
const INVENTORY_STATE_KEY = "__local_inventory_db_clean_v1.json";

interface StoredR2Entry {
  kind: "text" | "base64";
  data: string;
  contentType: string;
  etag: string;
}

const memoryR2 = new Map<string, StoredR2Entry>();

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function readValueToBytes(value: any): Promise<{ kind: "text" | "base64"; data: string }> {
  if (typeof value === "string") {
    return { kind: "text", data: value };
  }
  if (value instanceof ArrayBuffer) {
    return { kind: "base64", data: uint8ToBase64(new Uint8Array(value)) };
  }
  if (ArrayBuffer.isView(value)) {
    return {
      kind: "base64",
      data: uint8ToBase64(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)),
    };
  }
  if (value && typeof value.getReader === "function") {
    const reader = value.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value: chunk } = await reader.read();
      if (done) break;
      if (chunk) {
        const u8 = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
        chunks.push(u8);
        total += u8.length;
      }
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }
    return { kind: "base64", data: uint8ToBase64(merged) };
  }
  return { kind: "text", data: JSON.stringify(value ?? "") };
}

function readR2Entry(key: string): StoredR2Entry | null {
  try {
    const raw = window.localStorage.getItem(`${R2_PREFIX}${key}`);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredR2Entry;
      memoryR2.set(key, parsed);
      return parsed;
    }
  } catch {
    // ignore
  }
  return memoryR2.get(key) ?? null;
}

function writeR2Entry(key: string, entry: StoredR2Entry): void {
  memoryR2.set(key, entry);
  try {
    window.localStorage.setItem(`${R2_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // keep in memory fallback if quota exceeded
  }
}

function createLocalR2Bucket() {
  return {
    async get(key: string) {
      const entry = readR2Entry(key);
      if (!entry) return null;
      const bytes =
        entry.kind === "base64"
          ? base64ToUint8(entry.data)
          : new TextEncoder().encode(entry.data);
      const textStr =
        entry.kind === "text" ? entry.data : new TextDecoder().decode(bytes);
      return {
        key,
        size: bytes.byteLength,
        httpEtag: entry.etag,
        etag: entry.etag,
        httpMetadata: { contentType: entry.contentType },
        writeHttpMetadata(headers: Headers) {
          headers.set("Content-Type", entry.contentType);
        },
        body: new Blob([bytes as BlobPart], { type: entry.contentType }).stream(),
        async text() {
          return textStr;
        },
        async json() {
          return JSON.parse(textStr);
        },
        async arrayBuffer() {
          return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        },
      };
    },
    async put(key: string, value: any, options?: { httpMetadata?: { contentType?: string } }) {
      const encoded = await readValueToBytes(value);
      const contentType =
        options?.httpMetadata?.contentType ||
        (encoded.kind === "text" ? "application/json" : "application/octet-stream");
      const entry: StoredR2Entry = {
        kind: encoded.kind,
        data: encoded.data,
        contentType,
        etag: `"local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}"`,
      };
      writeR2Entry(key, entry);
      return { key, etag: entry.etag };
    },
    async delete(key: string | string[]) {
      const keys = Array.isArray(key) ? key : [key];
      for (const k of keys) {
        memoryR2.delete(k);
        try {
          window.localStorage.removeItem(`${R2_PREFIX}${k}`);
        } catch {
          // ignore
        }
      }
    },
    async list(options?: { prefix?: string }) {
      const prefix = options?.prefix || "";
      const objects: Array<{ key: string }> = [];
      try {
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (!k || !k.startsWith(R2_PREFIX)) continue;
          const realKey = k.slice(R2_PREFIX.length);
          if (!prefix || realKey.startsWith(prefix)) {
            objects.push({ key: realKey });
          }
        }
      } catch {
        // ignore
      }
      return { objects, truncated: false };
    },
  };
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function dateOffset(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

function buildDemoInventoryState() {
  const now = new Date().toISOString();
  const d30 = dateOffset(-30);
  const d18 = dateOffset(-18);
  const d12 = dateOffset(-12);
  const d8 = dateOffset(-8);
  const d5 = dateOffset(-5);
  const d2 = dateOffset(-2);
  const today = dateOffset(0);
  const ym = today.slice(0, 7).replace("-", "");

  const categories = [
    { id: "cat-apd-1", code: "HEAD", name: "Pelindung Kepala & Mata", created_at: now },
    { id: "cat-apd-2", code: "BODY", name: "Rompi & Wearpack", created_at: now },
    { id: "cat-apd-3", code: "FOOT", name: "Sepatu Safety", created_at: now },
    { id: "cat-apd-4", code: "HAND", name: "Sarung Tangan & Harness", created_at: now },
  ];

  const departments = [
    { id: "dept-1", code: "OPS", name: "Operasional Produksi", active: true, created_at: now },
    { id: "dept-2", code: "HSE", name: "K3 & Keselamatan Kerja", active: true, created_at: now },
    { id: "dept-3", code: "MTC", name: "Maintenance & Teknik", active: true, created_at: now },
    { id: "dept-4", code: "LOG", name: "Logistik & Gudang", active: true, created_at: now },
    { id: "dept-5", code: "ENG", name: "Engineering & Proyek", active: true, created_at: now },
  ];

  const suppliers = [
    { id: "sup-1", code: "SUP-01", name: "PT Krisbow Safety Indonesia", vendor_type: "supplier", contact_name: "Budi Hartono", phone: "021-5828282", address: "Kawan Lama Building, Jakarta Barat", active: true, created_at: now },
    { id: "sup-2", code: "SUP-02", name: "CV Mitra K3 Nusantara", vendor_type: "supplier", contact_name: "Dewi Anggraini", phone: "031-8432100", address: "Jl. Rungkut Industri III No. 14, Surabaya", active: true, created_at: now },
    { id: "sup-3", code: "SUP-03", name: "PT Karya Pelindung Prima", vendor_type: "supplier", contact_name: "Hendra Wijaya", phone: "021-89104422", address: "Kawasan Industri Jababeka, Cikarang", active: true, created_at: now },
    { id: "sup-4", code: "OL-01", name: "Tokopedia Safety Official", vendor_type: "online_shop", contact_name: "CS Official", phone: null, address: "https://www.tokopedia.com", active: true, created_at: now },
  ];

  const funders = [
    { id: "fnd-1", name: "Kas Operasional Perusahaan", phone: "021-5001122", notes: "Dana utama pembelian APD & aset", active: true, created_at: now },
    { id: "fnd-2", name: "Ria Kusuma (Talangan HSE)", phone: "0812-8800-3322", notes: "Reimbursement pembelian mendesak", active: true, created_at: now },
  ];

  const officers = [
    { id: "off-1", name: "Ria Kusuma", role_label: "Supervisor HSE & Gudang", active: true, created_at: now },
    { id: "off-2", name: "Fajar Pratama", role_label: "Admin Logistik APD", active: true, created_at: now },
    { id: "off-3", name: "Dian Purnama", role_label: "Staff General Affairs", active: true, created_at: now },
  ];

  const employees = [
    { id: "emp-1", nik: "EMP-2025-001", name: "Agus Supriyanto", position: "Teknisi Mekanik", department_id: "dept-3", contract_status: "Tetap", created_at: now },
    { id: "emp-2", nik: "EMP-2025-002", name: "Wahyu Hidayat", position: "Operator Forklift", department_id: "dept-4", contract_status: "Tetap", created_at: now },
    { id: "emp-3", nik: "EMP-2025-003", name: "Rizki Ramadhan", position: "Safety Inspector", department_id: "dept-2", contract_status: "Tetap", created_at: now },
    { id: "emp-4", nik: "EMP-2025-004", name: "Slamet Riyadi", position: "Operator Produksi", department_id: "dept-1", contract_status: "Kontrak", created_at: now },
    { id: "emp-5", nik: "EMP-2025-005", name: "Eko Prasetyo", position: "Teknisi Listrik", department_id: "dept-3", contract_status: "Tetap", created_at: now },
    { id: "emp-6", nik: "EMP-2025-006", name: "Bambang Sutrisno", position: "Site Engineer", department_id: "dept-5", contract_status: "Tetap", created_at: now },
    { id: "emp-7", nik: "EMP-2025-007", name: "Novi Wulandari", position: "Admin Gudang", department_id: "dept-4", contract_status: "Kontrak", created_at: now },
    { id: "emp-8", nik: "EMP-2025-008", name: "Teguh Santoso", position: "Welder Lapangan", department_id: "dept-5", contract_status: "Kontrak", created_at: now },
  ];

  const items = [
    { id: "itm-1", code: "APD-HLM-01", name: "Helm Proyek MSA V-Gard", category_id: "cat-apd-1", specification: "HDPE SNI + Fas-Trac Ratchet Suspension", unit: "pcs", minimum_stock: 10, photo_key: "/demo-media/ria-helm.webp", return_required: true, active: true, created_at: now },
    { id: "itm-2", code: "APD-GGL-01", name: "Kacamata Safety Clear Anti-Fog", category_id: "cat-apd-1", specification: "Polycarbonate ANSI Z87.1", unit: "pcs", minimum_stock: 15, photo_key: "/demo-media/ria-goggles.webp", return_required: false, active: true, created_at: now },
    { id: "itm-3", code: "APD-VST-01", name: "Rompi Safety Reflektif Scotchlite", category_id: "cat-apd-2", specification: "Polyester Neon Lime + 4 Kantong", unit: "pcs", minimum_stock: 12, photo_key: "/demo-media/ria-vest.webp", return_required: true, active: true, created_at: now },
    { id: "itm-4", code: "APD-WRP-01", name: "Wearpack Coverall Flame Retardant", category_id: "cat-apd-2", specification: "Katun Drill 100% + Reflektor 3M", unit: "pcs", minimum_stock: 8, photo_key: "/demo-media/ria-wearpack.webp", return_required: true, active: true, created_at: now },
    { id: "itm-5", code: "APD-SHO-01", name: "Sepatu Safety Steel Toe Cheetah", category_id: "cat-apd-3", specification: "Kulit Sapi Asli, Oil & Slip Resistant", unit: "pasang", minimum_stock: 8, photo_key: "/demo-media/ria-boots.webp", return_required: true, active: true, created_at: now },
    { id: "itm-6", code: "APD-GLV-01", name: "Sarung Tangan Kulit Las Argon", category_id: "cat-apd-4", specification: "Heat Resistant Split Leather 14 inch", unit: "pasang", minimum_stock: 15, photo_key: "/demo-media/ria-gloves.webp", return_required: false, active: true, created_at: now },
    { id: "itm-7", code: "APD-HRN-01", name: "Full Body Harness Double Lanyard", category_id: "cat-apd-4", specification: "Big Hook + Shock Absorber EN361", unit: "set", minimum_stock: 5, photo_key: "/demo-media/ria-harness.webp", return_required: true, active: true, created_at: now },
    { id: "itm-8", code: "APD-EAR-01", name: "Ear Muff Peredam Bising 30dB", category_id: "cat-apd-1", specification: "NRR 30dB Padded Headband", unit: "pcs", minimum_stock: 10, photo_key: "/demo-media/ria-earmuff.webp", return_required: true, active: true, created_at: now },
  ];

  const item_variants = [
    { id: "var-1", item_id: "itm-1", size: "All Size", active: true, created_at: now },
    { id: "var-2", item_id: "itm-2", size: "All Size", active: true, created_at: now },
    { id: "var-3", item_id: "itm-3", size: "L", active: true, created_at: now },
    { id: "var-4", item_id: "itm-4", size: "XL", active: true, created_at: now },
    { id: "var-5", item_id: "itm-5", size: "42", active: true, created_at: now },
    { id: "var-6", item_id: "itm-6", size: "All Size", active: true, created_at: now },
    { id: "var-7", item_id: "itm-7", size: "All Size", active: true, created_at: now },
    { id: "var-8", item_id: "itm-8", size: "All Size", active: true, created_at: now },
  ];

  const stock_balances = [
    { variant_id: "var-1", condition: "new", quantity: 26, updated_at: now },
    { variant_id: "var-1", condition: "used_good", quantity: 4, updated_at: now },
    { variant_id: "var-2", condition: "new", quantity: 38, updated_at: now },
    { variant_id: "var-3", condition: "new", quantity: 22, updated_at: now },
    { variant_id: "var-4", condition: "new", quantity: 14, updated_at: now },
    { variant_id: "var-5", condition: "new", quantity: 11, updated_at: now },
    { variant_id: "var-6", condition: "new", quantity: 24, updated_at: now },
    { variant_id: "var-7", condition: "new", quantity: 4, updated_at: now },
    { variant_id: "var-8", condition: "new", quantity: 16, updated_at: now },
  ];

  const stock_movements = [
    { id: 1, variant_id: "var-1", condition: "new", quantity_delta: 30, balance_after: 30, movement_type: "opening_stock", reference_type: "opening_stock", reference_id: "opn-1", notes: "Saldo awal gudang APD", occurred_at: d30 + "T08:30:00.000Z", created_by: "Ria Kusuma" },
    { id: 2, variant_id: "var-3", condition: "new", quantity_delta: 25, balance_after: 25, movement_type: "opening_stock", reference_type: "opening_stock", reference_id: "opn-1", notes: "Saldo awal rompi safety", occurred_at: d30 + "T08:30:00.000Z", created_by: "Ria Kusuma" },
    { id: 3, variant_id: "var-5", condition: "new", quantity_delta: 14, balance_after: 14, movement_type: "purchase", reference_type: "purchase", reference_id: "pur-1", notes: "Pengadaan sepatu safety Cheetah", occurred_at: d18 + "T10:15:00.000Z", created_by: "Fajar Pratama" },
    { id: 4, variant_id: "var-1", condition: "new", quantity_delta: -4, balance_after: 26, movement_type: "issuance", reference_type: "issuance", reference_id: "iss-1", notes: "Distribusi tim Maintenance & Proyek", occurred_at: d12 + "T09:00:00.000Z", created_by: "Ria Kusuma" },
    { id: 5, variant_id: "var-3", condition: "new", quantity_delta: -3, balance_after: 22, movement_type: "issuance", reference_type: "issuance", reference_id: "iss-2", notes: "Distribusi tim Gudang & Forklift", occurred_at: d8 + "T13:20:00.000Z", created_by: "Fajar Pratama" },
    { id: 6, variant_id: "var-5", condition: "new", quantity_delta: -3, balance_after: 11, movement_type: "issuance", reference_type: "issuance", reference_id: "iss-3", notes: "Distribusi karyawan lapangan baru", occurred_at: d5 + "T10:45:00.000Z", created_by: "Ria Kusuma" },
  ];

  const opening_stocks = [
    {
      id: "opn-1",
      transaction_no: `OPN-${ym}-001`,
      recorded_at: d30 + "T08:30:00.000Z",
      officer_name: "Ria Kusuma",
      notes: "Stok awal hasil inventarisasi awal bulan",
      created_at: d30 + "T08:30:00.000Z",
      items: [
        { id: "opni-1", variant_id: "var-1", condition: "new", quantity: 30, notes: "Helm MSA V-Gard putih & kuning" },
        { id: "opni-2", variant_id: "var-3", condition: "new", quantity: 25, notes: "Rompi Scotchlite L" },
      ],
    },
  ];

  const procurements = [
    {
      id: "proc-1",
      procurement_no: `PR-${ym}-001`,
      procurement_date: d18,
      expected_date: d12,
      pr_number: `PR/HSE/${ym}/01`,
      po_number: `PO/HSE/${ym}/01`,
      department_id: "dept-2",
      supplier_id: "sup-1",
      reason: "Restok sepatu safety & full body harness kuartal berjalan",
      funding_source: "company",
      payment_method: "transfer",
      funder_id: "fnd-1",
      total_amount: 11250000,
      paid_amount: 11250000,
      payment_status: "paid",
      reimbursement_status: null,
      status: "completed",
      document_key: null,
      notes: "Barang sudah diterima lengkap",
      created_at: d18 + "T09:00:00.000Z",
      items: [
        { id: "proci-1", procurement_id: "proc-1", variant_id: "var-5", ordered_quantity: 14, received_quantity: 14, unit_price: 525000, notes: "Size 42" },
        { id: "proci-2", procurement_id: "proc-1", variant_id: "var-7", ordered_quantity: 6, received_quantity: 6, unit_price: 650000, notes: "Double lanyard" },
      ],
    },
    {
      id: "proc-2",
      procurement_no: `PR-${ym}-002`,
      procurement_date: d5,
      expected_date: dateOffset(4),
      pr_number: `PR/HSE/${ym}/02`,
      po_number: `PO/HSE/${ym}/02`,
      department_id: "dept-3",
      supplier_id: "sup-2",
      reason: "Pengadaan wearpack flame retardant & sarung tangan las",
      funding_source: "company",
      payment_method: "transfer",
      funder_id: "fnd-1",
      total_amount: 6450000,
      paid_amount: 3000000,
      payment_status: "partial",
      reimbursement_status: null,
      status: "ordered",
      document_key: null,
      notes: "DP 50% sudah ditransfer, estimasi tiba 4 hari",
      created_at: d5 + "T11:00:00.000Z",
      items: [
        { id: "proci-3", procurement_id: "proc-2", variant_id: "var-4", ordered_quantity: 10, received_quantity: 0, unit_price: 425000, notes: "Wearpack XL" },
        { id: "proci-4", procurement_id: "proc-2", variant_id: "var-6", ordered_quantity: 20, received_quantity: 0, unit_price: 110000, notes: "Sarung tangan las" },
      ],
    },
  ];

  const procurement_payments = [
    { id: "ppay-1", procurement_id: "proc-1", paid_at: d18 + "T14:00:00.000Z", amount: 11250000, payment_method: "transfer", payment_type: "full", reference_no: "TRF-BCA-882101", proof_key: null, notes: "Pelunasan PT Krisbow Safety", created_at: now },
    { id: "ppay-2", procurement_id: "proc-2", paid_at: d5 + "T15:30:00.000Z", amount: 3000000, payment_method: "transfer", payment_type: "dp", reference_no: "TRF-BCA-882490", proof_key: null, notes: "DP pengadaan wearpack", created_at: now },
  ];

  const purchases = [
    {
      id: "pur-1",
      transaction_no: `RCV-${ym}-001`,
      procurement_id: "proc-1",
      purchase_date: d18,
      received_date: d12,
      pr_number: `PR/HSE/${ym}/01`,
      request_number: `REQ-${ym}-001`,
      po_number: `PO/HSE/${ym}/01`,
      delivery_note_number: `SJ-KRISBOW-4412`,
      invoice_number: `INV-KRISBOW-9012`,
      reason: "Penerimaan PO Sepatu Safety & Harness",
      supplier_id: "sup-1",
      billing_proof_key: null,
      payment_proof_key: null,
      total_paid: 11250000,
      funding_source: "company",
      payment_method: "transfer",
      funder_id: "fnd-1",
      reimbursement_status: null,
      created_at: d12 + "T10:15:00.000Z",
      items: [
        { id: "puri-1", procurement_item_id: "proci-1", variant_id: "var-5", quantity: 14, condition: "new", serial_number: null, receiver_name: "Fajar Pratama", receipt_proof_key: null, notes: "Kondisi baik, lengkap dus" },
      ],
    },
  ];

  const issuances = [
    {
      id: "iss-1",
      transaction_no: `OUT-${ym}-001`,
      issued_at: d12 + "T09:00:00.000Z",
      employee_id: "emp-1",
      officer_name: "Ria Kusuma",
      ba_key: null,
      handover_proof_key: null,
      notes: "Serah terima APD teknisi mekanik",
      created_at: d12 + "T09:00:00.000Z",
      items: [
        { id: "issi-1", issuance_id: "iss-1", variant_id: "var-1", condition: "new", quantity: 2, returned_quantity: 0, resolved_lost_quantity: 0, purpose: "Pekerjaan pemeliharaan mesin line 2", notes: null },
        { id: "issi-2", issuance_id: "iss-1", variant_id: "var-2", condition: "new", quantity: 2, returned_quantity: 0, resolved_lost_quantity: 0, purpose: "Pelindung mata gerinda", notes: null },
      ],
    },
    {
      id: "iss-2",
      transaction_no: `OUT-${ym}-002`,
      issued_at: d8 + "T13:20:00.000Z",
      employee_id: "emp-2",
      officer_name: "Fajar Pratama",
      ba_key: null,
      handover_proof_key: null,
      notes: "Serah terima APD operator gudang",
      created_at: d8 + "T13:20:00.000Z",
      items: [
        { id: "issi-3", issuance_id: "iss-2", variant_id: "var-3", condition: "new", quantity: 3, returned_quantity: 0, resolved_lost_quantity: 0, purpose: "Operasional forklift area bongkar muat", notes: null },
      ],
    },
    {
      id: "iss-3",
      transaction_no: `OUT-${ym}-003`,
      issued_at: d5 + "T10:45:00.000Z",
      employee_id: "emp-6",
      officer_name: "Ria Kusuma",
      ba_key: null,
      handover_proof_key: null,
      notes: "Perlengkapan proyek lapangan instalasi panel",
      created_at: d5 + "T10:45:00.000Z",
      items: [
        { id: "issi-4", issuance_id: "iss-3", variant_id: "var-5", condition: "new", quantity: 3, returned_quantity: 0, resolved_lost_quantity: 0, purpose: "Inspeksi site proyek luar kota", notes: null },
        { id: "issi-5", issuance_id: "iss-3", variant_id: "var-7", condition: "new", quantity: 2, returned_quantity: 0, resolved_lost_quantity: 0, purpose: "Pekerjaan ketinggian scaffolding", notes: null },
      ],
    },
    {
      id: "iss-4",
      transaction_no: `OUT-${ym}-004`,
      issued_at: d2 + "T08:40:00.000Z",
      employee_id: "emp-8",
      officer_name: "Fajar Pratama",
      ba_key: null,
      handover_proof_key: null,
      notes: "APD pengelasan workshop",
      created_at: d2 + "T08:40:00.000Z",
      items: [
        { id: "issi-6", issuance_id: "iss-4", variant_id: "var-6", condition: "new", quantity: 4, returned_quantity: 0, resolved_lost_quantity: 0, purpose: "Fabrikasi rangka baja ringan", notes: null },
      ],
    },
  ];

  // Asset Management Master Data + 10 Company Assets
  const asset_categories = [
    { id: "acat-a", prefix: "A", name: "Elektronik", active: true, created_at: now, updated_at: now },
    { id: "acat-b", prefix: "B", name: "IT & Komputer", active: true, created_at: now, updated_at: now },
    { id: "acat-c", prefix: "C", name: "Furnitur & Kantor", active: true, created_at: now, updated_at: now },
    { id: "acat-d", prefix: "D", name: "Mesin & Peralatan", active: true, created_at: now, updated_at: now },
    { id: "acat-e", prefix: "E", name: "Kendaraan", active: true, created_at: now, updated_at: now },
  ];

  const asset_locations = [
    { id: "aloc-1", name: "Kantor Pusat", active: true, created_at: now, updated_at: now },
    { id: "aloc-2", name: "Gudang Utama", active: true, created_at: now, updated_at: now },
    { id: "aloc-3", name: "Ruang Meeting", active: true, created_at: now, updated_at: now },
    { id: "aloc-4", name: "Workshop / Lapangan", active: true, created_at: now, updated_at: now },
    { id: "aloc-5", name: "Pos Security", active: true, created_at: now, updated_at: now },
  ];

  const asset_pics = [
    { id: "apic-1", name: "General Affairs (GA)", active: true, created_at: now, updated_at: now },
    { id: "apic-2", name: "IT Support", active: true, created_at: now, updated_at: now },
    { id: "apic-3", name: "Kepala Gudang", active: true, created_at: now, updated_at: now },
    { id: "apic-4", name: "Tim Operasional", active: true, created_at: now, updated_at: now },
    { id: "apic-5", name: "HSE / K3", active: true, created_at: now, updated_at: now },
  ];

  const asset_departments = departments.map((d) => ({ ...d, updated_at: now }));

  const asset_suppliers = [
    { id: "asup-1", code: "ASUP-01", name: "PT Graha Teknologi Nusantara", vendor_type: "supplier", contact_name: "Andi Pratama", phone: "0812-3000-1100", address: "Jakarta Pusat", active: true, created_at: now, updated_at: now },
    { id: "asup-2", code: "ASUP-02", name: "CV Sentosa Furnitur & Kantor", vendor_type: "supplier", contact_name: "Siti Rahma", phone: "0813-4000-2200", address: "Bekasi Barat", active: true, created_at: now, updated_at: now },
    { id: "asup-3", code: "ASUP-03", name: "PT Armada Niaga Sejahtera", vendor_type: "supplier", contact_name: "Hendra Kusuma", phone: "0811-5000-3300", address: "Jakarta Utara", active: true, created_at: now, updated_at: now },
  ];

  const asset_item_names = [
    { id: "ain-1", category_id: "acat-a", name: "AC Split", active: true, created_at: now, updated_at: now },
    { id: "ain-2", category_id: "acat-a", name: "Smart TV Presentasi", active: true, created_at: now, updated_at: now },
    { id: "ain-3", category_id: "acat-b", name: "Laptop Kerja", active: true, created_at: now, updated_at: now },
    { id: "ain-4", category_id: "acat-b", name: "Printer Laser", active: true, created_at: now, updated_at: now },
    { id: "ain-5", category_id: "acat-c", name: "Meja Kerja Modular", active: true, created_at: now, updated_at: now },
    { id: "ain-6", category_id: "acat-d", name: "Hand Pallet Hydraulic", active: true, created_at: now, updated_at: now },
    { id: "ain-7", category_id: "acat-e", name: "Mobil Operasional", active: true, created_at: now, updated_at: now },
  ];

  const assets = [
    { id: "ast-01", category_id: "acat-b", code: "B-001", sequence_no: 1, name: "Laptop ThinkPad T14 Gen 4", brand_type: "Lenovo i7 / 16GB / 512GB", pic: "IT Support", location: "Kantor Pusat", entry_date: "2025-06-15", purchase_value: 18500000, photo_key: "/demo-media/aset-laptop-thinkpad.webp", notes: "Digunakan Supervisor HSE", status: "active", supplier_name: "PT Graha Teknologi Nusantara", acquisition_source: "direct", audit_status: "good", last_audited_at: d8, exit_date: null, exit_type: null, exit_destination: null, exit_value: 0, exit_notes: null, created_at: now, updated_at: now },
    { id: "ast-02", category_id: "acat-b", code: "B-002", sequence_no: 2, name: "Laptop Dell Latitude 5440", brand_type: "Dell i5 / 16GB / 512GB", pic: "IT Support", location: "Kantor Pusat", entry_date: "2025-07-02", purchase_value: 15200000, photo_key: "/demo-media/aset-laptop-dell.webp", notes: "Digunakan Admin Logistik", status: "active", supplier_name: "PT Graha Teknologi Nusantara", acquisition_source: "direct", audit_status: "good", last_audited_at: d8, exit_date: null, exit_type: null, exit_destination: null, exit_value: 0, exit_notes: null, created_at: now, updated_at: now },
    { id: "ast-03", category_id: "acat-b", code: "B-003", sequence_no: 3, name: "Printer Barcode & Label Zebra", brand_type: "Zebra ZD230 Thermal", pic: "Kepala Gudang", location: "Gudang Utama", entry_date: "2025-08-10", purchase_value: 4650000, photo_key: "/demo-media/aset-printer-zebra.webp", notes: "Cetak label kode rak & APD", status: "active", supplier_name: "PT Graha Teknologi Nusantara", acquisition_source: "direct", audit_status: "good", last_audited_at: d8, exit_date: null, exit_type: null, exit_destination: null, exit_value: 0, exit_notes: null, created_at: now, updated_at: now },
    { id: "ast-04", category_id: "acat-a", code: "A-001", sequence_no: 1, name: "Smart TV 65 Inch Presentasi", brand_type: "LG 4K UHD Commercial", pic: "General Affairs (GA)", location: "Ruang Meeting", entry_date: "2025-05-20", purchase_value: 11800000, photo_key: "/demo-media/aset-smart-tv.webp", notes: "Terpasang bracket dinding", status: "active", supplier_name: "PT Graha Teknologi Nusantara", acquisition_source: "direct", audit_status: "good", last_audited_at: d8, exit_date: null, exit_type: null, exit_destination: null, exit_value: 0, exit_notes: null, created_at: now, updated_at: now },
    { id: "ast-05", category_id: "acat-a", code: "A-002", sequence_no: 2, name: "AC Split Inverter 2 PK", brand_type: "Daikin FTKQ50UVM4", pic: "General Affairs (GA)", location: "Ruang Meeting", entry_date: "2025-05-22", purchase_value: 9400000, photo_key: "/demo-media/aset-ac-split.webp", notes: "Jadwal cuci AC per 3 bulan", status: "active", supplier_name: "PT Graha Teknologi Nusantara", acquisition_source: "direct", audit_status: "good", last_audited_at: d8, exit_date: null, exit_type: null, exit_destination: null, exit_value: 0, exit_notes: null, created_at: now, updated_at: now },
    { id: "ast-06", category_id: "acat-c", code: "C-001", sequence_no: 1, name: "Meja Meeting 10 Kursi", brand_type: "Informa Modular Oak 3.2m", pic: "General Affairs (GA)", location: "Ruang Meeting", entry_date: "2025-04-12", purchase_value: 12500000, photo_key: "/demo-media/aset-meja-meeting.webp", notes: "Lengkap power grommet tengah", status: "active", supplier_name: "CV Sentosa Furnitur & Kantor", acquisition_source: "direct", audit_status: "good", last_audited_at: d8, exit_date: null, exit_type: null, exit_destination: null, exit_value: 0, exit_notes: null, created_at: now, updated_at: now },
    { id: "ast-07", category_id: "acat-c", code: "C-002", sequence_no: 2, name: "Rak Heavy Duty Gudang 4 Susun", brand_type: "Krisbow 2000kg Capacity", pic: "Kepala Gudang", location: "Gudang Utama", entry_date: "2025-04-18", purchase_value: 8700000, photo_key: "/demo-media/aset-rak-gudang.webp", notes: "Area penyimpanan helm & sepatu safety", status: "active", supplier_name: "CV Sentosa Furnitur & Kantor", acquisition_source: "direct", audit_status: "good", last_audited_at: d8, exit_date: null, exit_type: null, exit_destination: null, exit_value: 0, exit_notes: null, created_at: now, updated_at: now },
    { id: "ast-08", category_id: "acat-d", code: "D-001", sequence_no: 1, name: "Hand Pallet Hydraulic 3 Ton", brand_type: "Krisbow KW0500376", pic: "Kepala Gudang", location: "Gudang Utama", entry_date: "2025-09-04", purchase_value: 6200000, photo_key: "/demo-media/aset-hand-pallet.webp", notes: "Roda polyurethane, kondisi prima", status: "active", supplier_name: "PT Armada Niaga Sejahtera", acquisition_source: "direct", audit_status: "good", last_audited_at: d8, exit_date: null, exit_type: null, exit_destination: null, exit_value: 0, exit_notes: null, created_at: now, updated_at: now },
    { id: "ast-09", category_id: "acat-d", code: "D-002", sequence_no: 2, name: "Mesin Las Inverter 200A", brand_type: "Lakoni Falcon 205e", pic: "Tim Operasional", location: "Workshop / Lapangan", entry_date: "2025-10-11", purchase_value: 3450000, photo_key: "/demo-media/aset-las.webp", notes: "Perlu pengecekan kabel massa rutin", status: "maintenance", supplier_name: "PT Armada Niaga Sejahtera", acquisition_source: "direct", audit_status: "minor_damage", last_audited_at: d2, exit_date: null, exit_type: null, exit_destination: null, exit_value: 0, exit_notes: null, created_at: now, updated_at: now },
    { id: "ast-10", category_id: "acat-e", code: "E-001", sequence_no: 1, name: "Mobil Blind Van Operasional", brand_type: "Daihatsu Gran Max 1.5 AC", pic: "General Affairs (GA)", location: "Kantor Pusat", entry_date: "2025-03-10", purchase_value: 178000000, photo_key: "/demo-media/aset-blind-van.webp", notes: "Nopol L 8421 DS, servis rutin tiap 10.000 km", status: "active", supplier_name: "PT Armada Niaga Sejahtera", acquisition_source: "direct", audit_status: "good", last_audited_at: d8, exit_date: null, exit_type: null, exit_destination: null, exit_value: 0, exit_notes: null, created_at: now, updated_at: now },
  ];

  return {
    seq: {
      opening: 1,
      procurement: 2,
      po: 2,
      purchase: 1,
      issuance: 4,
      return: 0,
      stocktake: 0,
      movement: 6,
      assetProcurement: 0,
      assetPo: 0,
      assetReceipt: 0,
      assetPayment: 0,
      assetStocktake: 0,
    },
    idempotency: {},
    categories,
    departments,
    suppliers,
    funders,
    officers,
    employees,
    items,
    item_variants,
    stock_balances,
    stock_movements,
    opening_stocks,
    procurements,
    procurement_payments,
    purchases,
    issuances,
    returns: [],
    stocktakes: [],
    asset_categories,
    asset_locations,
    asset_pics,
    asset_item_names,
    asset_departments,
    asset_suppliers,
    assets,
    asset_code_archives: [],
    asset_procurements: [],
    asset_receipts: [],
    asset_payments: [],
    asset_stocktakes: [],
  };
}

const localBucket = createLocalR2Bucket();
const LOCAL_ENV: any = {
  ATTACHMENTS: localBucket,
  ALLOWED_ORIGIN: "*",
  SUPABASE_URL: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
  SUPABASE_SECRET_KEY: "",
};

let seedReadyPromise: Promise<void> | null = null;

async function ensureSeeded(): Promise<void> {
  if (typeof window === "undefined" || !window.localStorage) return;
  if (window.localStorage.getItem(SEED_FLAG)) return;

  const existingAuth = readR2Entry("_auth/users.json");
  if (!existingAuth) {
    const now = new Date().toISOString();
    const adminSalt = "daysheet_admin_salt_v1";
    const staffSalt = "daysheet_staff_salt_v1";
    const [adminHash, staffHash] = await Promise.all([
      sha256Hex(`${adminSalt}:admin123`),
      sha256Hex(`${staffSalt}:staff123`),
    ]);

    const authStore = {
      users: [
        {
          id: "77777777-7777-4777-8777-777777777701",
          email: "admin@inventaris.id",
          full_name: "Master Inventaris",
          role: "admin",
          avatar_url: null,
          password_salt: adminSalt,
          password_hash: adminHash,
          active: true,
          approval_status: "approved",
          can_view_inventory: true,
          can_view_assets: true,
          approved_at: now,
          created_at: now,
          updated_at: now,
        },
        {
          id: "77777777-7777-4777-8777-777777777702",
          email: "staff@inventaris.id",
          full_name: "Petugas Gudang APD",
          role: "officer",
          avatar_url: null,
          password_salt: staffSalt,
          password_hash: staffHash,
          active: true,
          approval_status: "approved",
          can_view_inventory: true,
          can_view_assets: true,
          approved_at: now,
          created_at: now,
          updated_at: now,
        },
      ],
      sessions: {},
    };

    await localBucket.put("_auth/users.json", JSON.stringify(authStore), {
      httpMetadata: { contentType: "application/json" },
    });
  }

  // Seed rich APD inventory & company assets into virtual R2 state
  const demoInventoryState = buildDemoInventoryState();
  await localBucket.put(INVENTORY_STATE_KEY, JSON.stringify(demoInventoryState), {
    httpMetadata: { contentType: "application/json" },
  });

  window.localStorage.setItem(SEED_FLAG, "done");
}

function installInBrowserHonoBridge() {
  if (typeof window === "undefined" || typeof window.fetch !== "function") return;
  const originalFetch = window.fetch.bind(window);
  seedReadyPromise = ensureSeeded();

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl, window.location.origin);
    } catch {
      return originalFetch(input, init);
    }

    const isLocalApi =
      parsedUrl.origin === window.location.origin &&
      (parsedUrl.pathname.startsWith("/api/") || parsedUrl.pathname === "/health");

    if (!isLocalApi) {
      return originalFetch(input, init);
    }

    await seedReadyPromise;

    try {
      const method = (
        init?.method ||
        (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET")
      ).toUpperCase();
      const headers = new Headers(
        init?.headers || (typeof input !== "string" && !(input instanceof URL) ? input.headers : undefined),
      );
      const reqInit: RequestInit = { method, headers };
      if (method !== "GET" && method !== "HEAD" && init?.body !== undefined) {
        reqInit.body = init.body;
      }
      const req = new Request(parsedUrl.toString(), reqInit);
      return await app.fetch(req, LOCAL_ENV);
    } catch (err) {
      console.error("[Inventaris APD Local Bridge]", err);
      return new Response(
        JSON.stringify({ message: err instanceof Error ? err.message : "Kesalahan internal lokal." }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
  };
}

installInBrowserHonoBridge();
