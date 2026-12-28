/**
 * System_Daysheet (DayWorkspace) — Pure-Local Supabase Client with PostgREST Joins & RPCs
 * Berjalan 100% lokal di browser menggunakan localStorage (tanpa server Supabase).
 */

type Row = Record<string, any>;

const PREFIX = "daysheet_localdb__system_daysheet__";
const FILE_PREFIX = "daysheet_localdb__system_daysheet__file__";
const SEED_FLAG = "daysheet_localdb__system_daysheet____seeded_v4";

const memTables = new Map<string, Row[]>();
const memFiles = new Map<string, { dataUrl: string; mime: string }>();

const MANY_TO_ONE_FK: Record<string, string> = {
  categories: "category_id",
  projects: "project_id",
  customers: "customer_id",
  invoices: "invoice_id",
  payments: "payment_id",
  tasks: "task_id",
  profiles: "owner_id",
};

const ONE_TO_MANY_FK: Record<string, Record<string, string>> = {
  tasks: { task_photos: "task_id", task_activity: "task_id", task_rollovers: "task_id" },
  invoices: { invoice_items: "invoice_id", payments: "invoice_id" },
  payments: { receipts: "payment_id" },
  projects: { invoices: "project_id", tasks: "project_id" },
};

function genUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function clone<T>(v: T): T {
  if (v === null || v === undefined) return v;
  try {
    return structuredClone(v);
  } catch {
    return JSON.parse(JSON.stringify(v));
  }
}

function readTable(table: string): Row[] {
  try {
    const raw = window.localStorage.getItem(`${PREFIX}${table}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memTables.set(table, parsed);
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return memTables.get(table) ? [...memTables.get(table)!] : [];
}

function writeTable(table: string, rows: Row[]): void {
  memTables.set(table, rows);
  try {
    window.localStorage.setItem(`${PREFIX}${table}`, JSON.stringify(rows));
  } catch {
    // ignore quota
  }
}

function todayWib(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function dateOffsetWib(offsetDays: number): string {
  return new Date(Date.now() + 7 * 3600 * 1000 + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

function seedSystemDaysheetIfEmpty() {
  if (typeof window === "undefined" || !window.localStorage) return;
  if (window.localStorage.getItem(SEED_FLAG)) return;

  const now = new Date().toISOString();
  const today = dateOffsetWib(0);
  const dPast20 = dateOffsetWib(-20);
  const dPast14 = dateOffsetWib(-14);
  const dPast10 = dateOffsetWib(-10);
  const dPast6 = dateOffsetWib(-6);
  const dPast3 = dateOffsetWib(-3);
  const dPast1 = dateOffsetWib(-1);
  const dNext2 = dateOffsetWib(2);
  const dNext5 = dateOffsetWib(5);
  const dNext10 = dateOffsetWib(10);
  const dNext18 = dateOffsetWib(18);
  const dNext25 = dateOffsetWib(25);
  const ym = today.slice(0, 7).replace("-", "");

  const masterId = "99999999-9999-4999-8999-999999999901";
  const devId = "99999999-9999-4999-8999-999999999902";
  const creatorId = "99999999-9999-4999-8999-999999999903";

  try {
    window.localStorage.removeItem("daysheet_sb_user");
    window.localStorage.removeItem("daysheet_auth_token");
  } catch {
    // ignore
  }

  writeTable("app_users", [
    { id: masterId, username: "ws.owner", email: "owner@dayworkspace.local", display_name: "Master Daysheet", role: "master", password_plain: "wsdemo26", created_at: now, updated_at: now },
    { id: devId, username: "ws.dev", email: "dev@dayworkspace.local", display_name: "Tim Developer", role: "developer", password_plain: "devdemo26", created_at: now, updated_at: now },
    { id: creatorId, username: "ws.konten", email: "konten@dayworkspace.local", display_name: "Tim Content Creator", role: "content_creator", password_plain: "kontendemo26", created_at: now, updated_at: now },
  ]);

  writeTable("profiles", [
    { id: masterId, user_id: masterId, username: "ws.owner", email: "owner@dayworkspace.local", display_name: "Master Daysheet", role: "master", timezone: "Asia/Jakarta", created_at: now, updated_at: now },
    { id: devId, user_id: devId, username: "ws.dev", email: "dev@dayworkspace.local", display_name: "Tim Developer", role: "developer", timezone: "Asia/Jakarta", created_at: now, updated_at: now },
    { id: creatorId, user_id: creatorId, username: "ws.konten", email: "konten@dayworkspace.local", display_name: "Tim Content Creator", role: "content_creator", timezone: "Asia/Jakarta", created_at: now, updated_at: now },
  ]);

  const bizSetting = {
    id: "90000000-0000-4000-8000-000000000001",
    owner_id: masterId,
    business_name: "daysheet.id",
    tagline: "Digital System & Workspace Solutions",
    logo_path: "/logo-daysheet.png",
    address: "Jl. Raya Merr No. 28, Surabaya, Jawa Timur",
    phone: "+62 812-3400-8800",
    email: "halo@daysheet.id",
    website: "https://daysheet.id",
    bank_details: [
      { bank_name: "BCA", account_number: "0882345611", account_holder: "PT Daysheet Digital Nusantara" },
      { bank_name: "Mandiri", account_number: "1420012349876", account_holder: "PT Daysheet Digital Nusantara" },
    ],
    signature_path: null,
    signer_name: "Rafi Adytio",
    signer_title: "Founder & Lead Engineer",
    invoice_prefix: "INV",
    receipt_prefix: "KWT",
    order_prefix: "ORD",
    default_payment_terms_days: 14,
    created_at: now,
    updated_at: now,
  };
  writeTable("business_settings", [bizSetting]);

  // Categories (strictly type in 'task' | 'project')
  const catProjWeb = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01";
  const catProjSheet = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02";
  const catProjErp = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa03";
  const catTaskDev = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa04";
  const catTaskDesign = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa05";

  writeTable("categories", [
    { id: catProjWeb, owner_id: masterId, name: "Web Application", color: "#2563eb", type: "project", workspace: "daysheet", created_at: now },
    { id: catProjSheet, owner_id: masterId, name: "Custom Spreadsheet", color: "#10b981", type: "project", workspace: "daysheet", created_at: now },
    { id: catProjErp, owner_id: masterId, name: "ERP & Inventory", color: "#7c3aed", type: "project", workspace: "daysheet", created_at: now },
    { id: catTaskDev, owner_id: masterId, name: "Engineering", color: "#0ea5e9", type: "task", workspace: "daysheet", created_at: now },
    { id: catTaskDesign, owner_id: masterId, name: "Konten & UI", color: "#f59e0b", type: "task", workspace: "daysheet", created_at: now },
  ]);

  // 6 Realistic Customers
  const customers = [
    { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01", owner_id: masterId, name: "Budi Santoso", company: "PT Nusantara Logistik Prima", phone: "0812-3000-4501", email: "budi@nusantaralogistik.id", address: "Jl. Sudirman Kav. 21, Jakarta Selatan", notes: "Klien langganan modul gudang", is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02", owner_id: masterId, name: "Rina Kusuma", company: "CV Harmoni Katering Boga", phone: "0813-5520-8812", email: "rina@harmonikatering.id", address: "Jl. Darmo Permai No. 14, Surabaya", notes: "Order sistem POS & laporan stok dapur", is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03", owner_id: masterId, name: "Hendra Wijaya", company: "Klinik Medika Sentosa", phone: "0811-3409-2213", email: "hendra@medikasentosa.co.id", address: "Jl. Diponegoro No. 88, Bandung", notes: "Sistem rekap pasien & farmasi", is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb04", owner_id: masterId, name: "Nadia Putri", company: "Atelier Dekorasi Kreasi", phone: "0857-8812-3314", email: "nadia@atelierkreasi.id", address: "Jl. Kemang Raya No. 45, Jakarta Selatan", notes: "Custom dashboard proyek event", is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb05", owner_id: masterId, name: "Faisal Rahman", company: "PT Karya Teknik Mandiri", phone: "0822-4500-9915", email: "faisal@karyateknik.id", address: "Kawasan Industri Rungkut, Surabaya", notes: "Audit aset & spreadsheet payroll", is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb06", owner_id: masterId, name: "Clarissa Tan", company: "Lumina Coffee Roastery", phone: "0819-3300-7716", email: "clarissa@luminaroastery.id", address: "Jl. Cendana No. 9, Malang", notes: "Template HPP kopi & arus kas multi-outlet", is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
  ];
  writeTable("customers", customers);

  // 6 Realistic Projects
  const projects = [
    {
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccc01",
      owner_id: masterId,
      customer_id: customers[0].id,
      category_id: catProjErp,
      order_number: `ORD-${ym}-0001`,
      name: "Sistem Manajemen Gudang & Surat Jalan",
      order_date: dPast20,
      start_date: dPast20,
      due_date: dNext5,
      completed_date: null,
      contract_value: 14500000,
      status: "In Progress",
      priority: "High",
      progress: 75,
      requirements: "Modul stok masuk/keluar, cetak surat jalan PDF, dashboard stok menipis, dan multi-role admin.",
      notes: "Revisi minor format cetak invoice & integrasi export Excel.",
      is_archived: false,
      workspace: "daysheet",
      created_at: now,
      updated_at: now,
    },
    {
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccc02",
      owner_id: masterId,
      customer_id: customers[1].id,
      category_id: catProjWeb,
      order_number: `ORD-${ym}-0002`,
      name: "Web Order Katering & Invoice Otomatis",
      order_date: dPast14,
      start_date: dPast14,
      due_date: dNext10,
      completed_date: null,
      contract_value: 9800000,
      status: "Review",
      priority: "High",
      progress: 90,
      requirements: "Katalog menu paket katering, kalkulator porsi, dan pengiriman kwitansi otomatis.",
      notes: "Menunggu approval tampilan final dari owner.",
      is_archived: false,
      workspace: "daysheet",
      created_at: now,
      updated_at: now,
    },
    {
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccc03",
      owner_id: masterId,
      customer_id: customers[2].id,
      category_id: catProjErp,
      order_number: `ORD-${ym}-0003`,
      name: "Dashboard Inventaris Farmasi & Alkes",
      order_date: dPast20,
      start_date: dPast20,
      due_date: dPast3,
      completed_date: dPast3,
      contract_value: 12000000,
      status: "Completed",
      priority: "Medium",
      progress: 100,
      requirements: "Tracking expired date obat, stok opname bulanan, dan kartu stok FIFO.",
      notes: "Sudah serah terima & training tim klinik.",
      is_archived: false,
      workspace: "daysheet",
      created_at: now,
      updated_at: now,
    },
    {
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccc04",
      owner_id: masterId,
      customer_id: customers[3].id,
      category_id: catProjWeb,
      order_number: `ORD-${ym}-0004`,
      name: "Portal Tracking Proyek Event & Vendor",
      order_date: dPast10,
      start_date: dPast10,
      due_date: dNext18,
      completed_date: null,
      contract_value: 11500000,
      status: "In Progress",
      priority: "Medium",
      progress: 55,
      requirements: "Jadwal loading venue, manajemen vendor, pembayaran termin klien, dan laporan laba proyek.",
      notes: "Modul jadwal dan pembayaran sudah berjalan.",
      is_archived: false,
      workspace: "daysheet",
      created_at: now,
      updated_at: now,
    },
    {
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccc05",
      owner_id: masterId,
      customer_id: customers[4].id,
      category_id: catProjSheet,
      order_number: `ORD-${ym}-0005`,
      name: "Custom Spreadsheet Payroll & Lembur Pabrik",
      order_date: dPast6,
      start_date: dPast6,
      due_date: dNext2,
      completed_date: null,
      contract_value: 4500000,
      status: "Revision",
      priority: "Urgent",
      progress: 80,
      requirements: "Perhitungan shift malam, potongan BPJS otomatis, dan generator slip gaji PDF.",
      notes: "Penyesuaian rumus lembur hari libur nasional.",
      is_archived: false,
      workspace: "daysheet",
      created_at: now,
      updated_at: now,
    },
    {
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccc06",
      owner_id: masterId,
      customer_id: customers[5].id,
      category_id: catProjSheet,
      order_number: `ORD-${ym}-0006`,
      name: "Template HPP Roastery & Arus Kas 4 Cabang",
      order_date: dPast1,
      start_date: today,
      due_date: dNext25,
      completed_date: null,
      contract_value: 3800000,
      status: "Pending",
      priority: "Low",
      progress: 15,
      requirements: "Kalkulasi susut roasting biji kopi, konsolidasi omzet harian, dan grafik margin.",
      notes: "Kick-off meeting pengumpulan data bahan baku besok.",
      is_archived: false,
      workspace: "daysheet",
      created_at: now,
      updated_at: now,
    },
  ];
  writeTable("projects", projects);

  // 10 Realistic Tasks across yesterday, today, and upcoming days
  writeTable("tasks", [
    { id: "dddddddd-dddd-4ddd-8ddd-dddddddddd01", owner_id: masterId, project_id: projects[0].id, category_id: catTaskDev, title: "Finalisasi cetak PDF Surat Jalan & Invoice Gudang", description: "Pastikan margin halaman A4 dan tabel item panjang tidak terpotong.", original_date: today, scheduled_date: today, start_time: "09:00", end_time: "11:30", priority: "High", status: "In Progress", assigned_division: "developer", notes: "Prioritas kirim preview siang ini", completed_at: null, rollover_count: 0, is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "dddddddd-dddd-4ddd-8ddd-dddddddddd02", owner_id: masterId, project_id: projects[4].id, category_id: catTaskDev, title: "Revisi rumus lembur shift 3 & hari libur nasional", description: "Sesuaikan multiplier 2x dan 3x sesuai regulasi Disnaker.", original_date: dPast1, scheduled_date: today, start_time: "13:00", end_time: "15:00", priority: "Urgent", status: "Pending", assigned_division: "developer", notes: "Auto-rollover dari kemarin", completed_at: null, rollover_count: 1, is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "dddddddd-dddd-4ddd-8ddd-dddddddddd03", owner_id: masterId, project_id: projects[1].id, category_id: catTaskDesign, title: "Demo review tampilan halaman order bersama CV Harmoni", description: "Sesi Zoom 30 menit dengan Bu Rina untuk konfirmasi final.", original_date: today, scheduled_date: today, start_time: "15:30", end_time: "16:30", priority: "High", status: "Pending", assigned_division: "content_creator", notes: "Siapkan link staging terbaru", completed_at: null, rollover_count: 0, is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "dddddddd-dddd-4ddd-8ddd-dddddddddd04", owner_id: masterId, project_id: projects[2].id, category_id: catTaskDesign, title: "Kirim video panduan penggunaan modul stok opname", description: "Rekam tutorial 5 menit untuk staf farmasi Klinik Medika.", original_date: dPast3, scheduled_date: dPast3, start_time: "10:00", end_time: "11:00", priority: "Medium", status: "Completed", assigned_division: "content_creator", notes: "Sudah dikirim via WhatsApp & Email", completed_at: `${dPast3}T11:15:00+07:00`, rollover_count: 0, is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "dddddddd-dddd-4ddd-8ddd-dddddddddd05", owner_id: masterId, project_id: projects[3].id, category_id: catTaskDev, title: "Bangun kalender jadwal loading venue & filter status", description: "Tambahkan indikator warna per kategori jadwal.", original_date: dNext2, scheduled_date: dNext2, start_time: "09:30", end_time: "12:00", priority: "Medium", status: "Pending", assigned_division: "developer", notes: "", completed_at: null, rollover_count: 0, is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "dddddddd-dddd-4ddd-8ddd-dddddddddd06", owner_id: masterId, project_id: projects[5].id, category_id: catTaskDesign, title: "Kick-off meeting pengumpulan resep & HPP Lumina Roastery", description: "Diskusi struktur SKU biji kopi dan 4 cabang outlet.", original_date: dNext2, scheduled_date: dNext2, start_time: "14:00", end_time: "15:00", priority: "Medium", status: "Pending", assigned_division: "content_creator", notes: "", completed_at: null, rollover_count: 0, is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "dddddddd-dddd-4ddd-8ddd-dddddddddd07", owner_id: masterId, project_id: projects[0].id, category_id: catTaskDev, title: "Uji ekspor Excel laporan mutasi stok bulanan", description: "Verifikasi kesesuaian total saldo akhir di semua gudang.", original_date: dNext5, scheduled_date: dNext5, start_time: "10:00", end_time: "12:00", priority: "High", status: "Pending", assigned_division: "developer", notes: "", completed_at: null, rollover_count: 0, is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "dddddddd-dddd-4ddd-8ddd-dddddddddd08", owner_id: masterId, project_id: null, category_id: catTaskDesign, title: "Update konten etalase portofolio & thumbnail produk baru", description: "Rapikan screenshot dashboard untuk presentasi klien korporat.", original_date: today, scheduled_date: today, start_time: "16:30", end_time: "17:30", priority: "Low", status: "Completed", assigned_division: "content_creator", notes: "Selesai diunggah", completed_at: now, rollover_count: 0, is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "dddddddd-dddd-4ddd-8ddd-dddddddddd09", owner_id: masterId, project_id: projects[3].id, category_id: catTaskDev, title: "Integrasi ringkasan pembayaran vendor per proyek", description: "Hitung otomatis margin bersih setelah biaya vendor.", original_date: dPast1, scheduled_date: dPast1, start_time: "10:00", end_time: "14:00", priority: "Medium", status: "Completed", assigned_division: "developer", notes: "Verified", completed_at: `${dPast1}T14:20:00+07:00`, rollover_count: 0, is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
    { id: "dddddddd-dddd-4ddd-8ddd-dddddddddd10", owner_id: masterId, project_id: projects[1].id, category_id: catTaskDev, title: "Setup domain custom & sertifikat SSL produksi", description: "Konfigurasi DNS CNAME dan verifikasi HTTPS aktif.", original_date: dNext5, scheduled_date: dNext5, start_time: "14:00", end_time: "15:30", priority: "High", status: "Pending", assigned_division: "developer", notes: "", completed_at: null, rollover_count: 0, is_archived: false, workspace: "daysheet", created_at: now, updated_at: now },
  ]);

  // 5 Invoices + Items + 4 Payments + 4 Receipts
  const invoices = [
    {
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01",
      owner_id: masterId,
      project_id: projects[2].id,
      invoice_number: `INV-${ym}-0001`,
      term: "Pelunasan",
      issue_date: dPast20,
      due_date: dPast6,
      status: "Paid",
      subtotal: 12000000,
      discount: 0,
      tax: 0,
      total: 12000000,
      customer_snapshot: customers[2],
      business_snapshot: bizSetting,
      project_snapshot: { order_number: projects[2].order_number, name: projects[2].name, contract_value: projects[2].contract_value },
      payment_info: "BCA 0882345611 a.n. PT Daysheet Digital Nusantara",
      notes: "Lunas penuh - terima kasih atas kerja samanya.",
      issued_at: `${dPast20}T10:00:00+07:00`,
      workspace: "daysheet",
      created_at: now,
      updated_at: now,
    },
    {
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02",
      owner_id: masterId,
      project_id: projects[0].id,
      invoice_number: `INV-${ym}-0002`,
      term: "Termin 1 (DP 50%)",
      issue_date: dPast14,
      due_date: dNext5,
      status: "Partially Paid",
      subtotal: 14500000,
      discount: 0,
      tax: 0,
      total: 14500000,
      customer_snapshot: customers[0],
      business_snapshot: bizSetting,
      project_snapshot: { order_number: projects[0].order_number, name: projects[0].name, contract_value: projects[0].contract_value },
      payment_info: "BCA 0882345611 a.n. PT Daysheet Digital Nusantara",
      notes: "DP 50% diterima, sisa pelunasan setelah UAT selesai.",
      issued_at: `${dPast14}T09:30:00+07:00`,
      workspace: "daysheet",
      created_at: now,
      updated_at: now,
    },
    {
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeee03",
      owner_id: masterId,
      project_id: projects[1].id,
      invoice_number: `INV-${ym}-0003`,
      term: "Termin 1",
      issue_date: dPast10,
      due_date: dNext10,
      status: "Partially Paid",
      subtotal: 9800000,
      discount: 0,
      tax: 0,
      total: 9800000,
      customer_snapshot: customers[1],
      business_snapshot: bizSetting,
      project_snapshot: { order_number: projects[1].order_number, name: projects[1].name, contract_value: projects[1].contract_value },
      payment_info: "BCA 0882345611 a.n. PT Daysheet Digital Nusantara",
      notes: "DP 50% lunas, sisa termin pelunasan pasca review.",
      issued_at: `${dPast10}T11:00:00+07:00`,
      workspace: "daysheet",
      created_at: now,
      updated_at: now,
    },
    {
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeee04",
      owner_id: masterId,
      project_id: projects[3].id,
      invoice_number: `INV-${ym}-0004`,
      term: "Termin 1 (DP)",
      issue_date: dPast6,
      due_date: dNext10,
      status: "Issued",
      subtotal: 5750000,
      discount: 0,
      tax: 0,
      total: 5750000,
      customer_snapshot: customers[3],
      business_snapshot: bizSetting,
      project_snapshot: { order_number: projects[3].order_number, name: projects[3].name, contract_value: projects[3].contract_value },
      payment_info: "Mandiri 1420012349876 a.n. PT Daysheet Digital Nusantara",
      notes: "Tagihan DP 50% pengembangan portal event.",
      issued_at: `${dPast6}T14:00:00+07:00`,
      workspace: "daysheet",
      created_at: now,
      updated_at: now,
    },
    {
      id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeee05",
      owner_id: masterId,
      project_id: projects[4].id,
      invoice_number: `INV-${ym}-0005`,
      term: "Pelunasan",
      issue_date: dPast3,
      due_date: dNext2,
      status: "Paid",
      subtotal: 4500000,
      discount: 0,
      tax: 0,
      total: 4500000,
      customer_snapshot: customers[4],
      business_snapshot: bizSetting,
      project_snapshot: { order_number: projects[4].order_number, name: projects[4].name, contract_value: projects[4].contract_value },
      payment_info: "BCA 0882345611 a.n. PT Daysheet Digital Nusantara",
      notes: "Sudah dibayar lunas di muka.",
      issued_at: `${dPast3}T10:15:00+07:00`,
      workspace: "daysheet",
      created_at: now,
      updated_at: now,
    },
  ];
  writeTable("invoices", invoices);

  writeTable("invoice_items", [
    { id: "ef000000-0000-4000-8000-000000000001", owner_id: masterId, invoice_id: invoices[0].id, sort_order: 0, description: "Pengembangan Dashboard Inventaris Farmasi & Alkes", quantity: 1, unit: "Paket", unit_price: 12000000, line_total: 12000000, created_at: now },
    { id: "ef000000-0000-4000-8000-000000000002", owner_id: masterId, invoice_id: invoices[1].id, sort_order: 0, description: "Sistem Manajemen Gudang, PO & Surat Jalan Multi-Role", quantity: 1, unit: "Paket", unit_price: 14500000, line_total: 14500000, created_at: now },
    { id: "ef000000-0000-4000-8000-000000000003", owner_id: masterId, invoice_id: invoices[2].id, sort_order: 0, description: "Web Order Katering & Generator Invoice Otomatis", quantity: 1, unit: "Paket", unit_price: 9800000, line_total: 9800000, created_at: now },
    { id: "ef000000-0000-4000-8000-000000000004", owner_id: masterId, invoice_id: invoices[3].id, sort_order: 0, description: "DP 50% Portal Tracking Proyek Event & Vendor", quantity: 1, unit: "Termin", unit_price: 5750000, line_total: 5750000, created_at: now },
    { id: "ef000000-0000-4000-8000-000000000005", owner_id: masterId, invoice_id: invoices[4].id, sort_order: 0, description: "Custom Spreadsheet Payroll & Otomasi Slip Gaji", quantity: 1, unit: "Paket", unit_price: 4500000, line_total: 4500000, created_at: now },
  ]);

  const payments = [
    { id: "f1000000-0000-4000-8000-000000000001", owner_id: masterId, invoice_id: invoices[0].id, payment_date: dPast6, amount: 12000000, method: "Transfer Bank", reference: "BCA-990123", proof_path: null, notes: "Pelunasan Klinik Medika Sentosa", status: "Valid", idempotency_key: "seed-pay-1", workspace: "daysheet", created_at: now, updated_at: now },
    { id: "f1000000-0000-4000-8000-000000000002", owner_id: masterId, invoice_id: invoices[1].id, payment_date: dPast14, amount: 7250000, method: "Transfer Bank", reference: "BCA-990455", proof_path: null, notes: "DP 50% PT Nusantara Logistik", status: "Valid", idempotency_key: "seed-pay-2", workspace: "daysheet", created_at: now, updated_at: now },
    { id: "f1000000-0000-4000-8000-000000000003", owner_id: masterId, invoice_id: invoices[2].id, payment_date: dPast10, amount: 4900000, method: "Transfer Bank", reference: "BCA-990712", proof_path: null, notes: "DP 50% CV Harmoni Katering", status: "Valid", idempotency_key: "seed-pay-3", workspace: "daysheet", created_at: now, updated_at: now },
    { id: "f1000000-0000-4000-8000-000000000004", owner_id: masterId, invoice_id: invoices[4].id, payment_date: dPast3, amount: 4500000, method: "Transfer Bank", reference: "MDR-881204", proof_path: null, notes: "Pelunasan penuh PT Karya Teknik Mandiri", status: "Valid", idempotency_key: "seed-pay-4", workspace: "daysheet", created_at: now, updated_at: now },
  ];
  writeTable("payments", payments);

  writeTable("receipts", [
    { id: "f2000000-0000-4000-8000-000000000001", owner_id: masterId, payment_id: payments[0].id, receipt_number: `KWT-${ym}-0001`, issued_at: `${dPast6}T11:00:00+07:00`, status: "Valid", workspace: "daysheet", document_snapshot: { receipt_number: `KWT-${ym}-0001`, payment_date: dPast6, amount: 12000000, method: "Transfer Bank", reference: "BCA-990123", invoice_number: invoices[0].invoice_number }, created_at: now, updated_at: now },
    { id: "f2000000-0000-4000-8000-000000000002", owner_id: masterId, payment_id: payments[1].id, receipt_number: `KWT-${ym}-0002`, issued_at: `${dPast14}T13:00:00+07:00`, status: "Valid", workspace: "daysheet", document_snapshot: { receipt_number: `KWT-${ym}-0002`, payment_date: dPast14, amount: 7250000, method: "Transfer Bank", reference: "BCA-990455", invoice_number: invoices[1].invoice_number }, created_at: now, updated_at: now },
    { id: "f2000000-0000-4000-8000-000000000003", owner_id: masterId, payment_id: payments[2].id, receipt_number: `KWT-${ym}-0003`, issued_at: `${dPast10}T15:00:00+07:00`, status: "Valid", workspace: "daysheet", document_snapshot: { receipt_number: `KWT-${ym}-0003`, payment_date: dPast10, amount: 4900000, method: "Transfer Bank", reference: "BCA-990712", invoice_number: invoices[2].invoice_number }, created_at: now, updated_at: now },
    { id: "f2000000-0000-4000-8000-000000000004", owner_id: masterId, payment_id: payments[3].id, receipt_number: `KWT-${ym}-0004`, issued_at: `${dPast3}T16:00:00+07:00`, status: "Valid", workspace: "daysheet", document_snapshot: { receipt_number: `KWT-${ym}-0004`, payment_date: dPast3, amount: 4500000, method: "Transfer Bank", reference: "MDR-881204", invoice_number: invoices[4].invoice_number }, created_at: now, updated_at: now },
  ]);

  writeTable("document_sequences", [
    { id: "f3000000-0000-4000-8000-000000000001", owner_id: masterId, document_type: "ORD", period: ym, last_number: 6 },
    { id: "f3000000-0000-4000-8000-000000000002", owner_id: masterId, document_type: "INV", period: ym, last_number: 5 },
    { id: "f3000000-0000-4000-8000-000000000003", owner_id: masterId, document_type: "KWT", period: ym, last_number: 4 },
  ]);

  window.localStorage.setItem(SEED_FLAG, "done");
}

function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = [];
  let cur = "";
  let depth = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function projectWithRelations(parentTable: string, row: Row, selectExpr?: string): Row {
  if (!selectExpr || selectExpr.trim() === "*") return clone(row);

  const tokens = splitTopLevelCommas(selectExpr);
  const includeAll = tokens.includes("*");
  const out: Row = includeAll ? clone(row) : {};

  for (const tok of tokens) {
    if (tok === "*") continue;
    const parenIdx = tok.indexOf("(");
    if (parenIdx !== -1 && tok.endsWith(")")) {
      const head = tok.slice(0, parenIdx).trim();
      const inner = tok.slice(parenIdx + 1, -1).trim();
      let alias = head;
      let relTable = head;
      if (head.includes(":")) {
        const [a, t] = head.split(":").map((s) => s.trim());
        alias = a;
        relTable = t;
      }
      relTable = relTable.replace(/!.*$/, "");

      const o2mFk = ONE_TO_MANY_FK[parentTable]?.[relTable];
      if (o2mFk) {
        const children = readTable(relTable).filter((r) => String(r[o2mFk]) === String(row.id));
        out[alias] = children.map((c) => projectWithRelations(relTable, c, inner));
      } else {
        const m2oFk = MANY_TO_ONE_FK[relTable] || `${relTable.replace(/s$/, "")}_id`;
        const fkVal = row[m2oFk];
        if (fkVal !== undefined && fkVal !== null) {
          const match = readTable(relTable).find((r) => String(r.id) === String(fkVal));
          out[alias] = match ? projectWithRelations(relTable, match, inner) : null;
        } else {
          out[alias] = null;
        }
      }
    } else if (tok.includes(":")) {
      const [alias, realCol] = tok.split(":").map((s) => s.trim());
      out[alias] = row[realCol] !== undefined ? clone(row[realCol]) : null;
    } else if (!includeAll) {
      out[tok] = row[tok] !== undefined ? clone(row[tok]) : null;
    }
  }
  return out;
}

function compareValues(a: any, b: any): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b));
}

function likeRegex(pattern: string, ci: boolean): RegExp {
  const esc = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("^" + esc.replace(/%/g, ".*").replace(/_/g, ".") + "$", ci ? "i" : "");
}

function matchOp(val: any, op: string, target: any): boolean {
  switch (op) {
    case "eq":
      return val === target || (val !== null && val !== undefined && String(val) === String(target));
    case "neq":
      return !(val === target || (val !== null && val !== undefined && String(val) === String(target)));
    case "gt":
      return val !== null && val !== undefined && compareValues(val, target) > 0;
    case "gte":
      return val !== null && val !== undefined && compareValues(val, target) >= 0;
    case "lt":
      return val !== null && val !== undefined && compareValues(val, target) < 0;
    case "lte":
      return val !== null && val !== undefined && compareValues(val, target) <= 0;
    case "like":
      return val !== null && val !== undefined && likeRegex(String(target), false).test(String(val));
    case "ilike":
      return val !== null && val !== undefined && likeRegex(String(target), true).test(String(val));
    case "is":
      if (target === null || target === "null") return val === null || val === undefined;
      return val === target;
    case "in":
      return Array.isArray(target) && target.some((t) => String(t) === String(val));
    default:
      return true;
  }
}

class QueryBuilder implements PromiseLike<any> {
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private sel = "*";
  private selOpts: { count?: string; head?: boolean } = {};
  private returnAfterWrite = false;
  private payload: any = null;
  private upsertOpts: { onConflict?: string } = {};
  private filters: Array<(r: Row) => boolean> = [];
  private orders: Array<{ col: string; asc: boolean }> = [];
  private limitVal: number | null = null;
  private rangeVal: { from: number; to: number } | null = null;
  private singleMode: "none" | "single" | "maybeSingle" = "none";

  constructor(private readonly table: string) {}

  select(columns = "*", opts?: { count?: string; head?: boolean }) {
    if (this.op !== "select") this.returnAfterWrite = true;
    this.sel = columns;
    if (opts) this.selOpts = opts;
    return this;
  }
  insert(v: Row | Row[]) { this.op = "insert"; this.payload = v; return this; }
  update(v: Row) { this.op = "update"; this.payload = v; return this; }
  upsert(v: Row | Row[], opts?: { onConflict?: string }) {
    this.op = "upsert";
    this.payload = v;
    this.upsertOpts = opts || {};
    return this;
  }
  delete() { this.op = "delete"; return this; }

  eq(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "eq", v)); return this; }
  neq(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "neq", v)); return this; }
  gt(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "gt", v)); return this; }
  gte(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "gte", v)); return this; }
  lt(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "lt", v)); return this; }
  lte(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "lte", v)); return this; }
  like(c: string, v: string) { this.filters.push((r) => matchOp(r[c], "like", v)); return this; }
  ilike(c: string, v: string) { this.filters.push((r) => matchOp(r[c], "ilike", v)); return this; }
  is(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "is", v)); return this; }
  in(c: string, v: any[]) { this.filters.push((r) => matchOp(r[c], "in", v)); return this; }
  not(c: string, op: string, v: any) { this.filters.push((r) => !matchOp(r[c], op, v)); return this; }
  or(expr: string) {
    const parts = splitTopLevelCommas(expr);
    this.filters.push((r) =>
      parts.some((p) => {
        const d1 = p.indexOf(".");
        if (d1 === -1) return true;
        const col = p.slice(0, d1);
        const rest = p.slice(d1 + 1);
        const d2 = rest.indexOf(".");
        if (d2 === -1) return true;
        return matchOp(r[col], rest.slice(0, d2), rest.slice(d2 + 1));
      }),
    );
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, asc: opts?.ascending !== false });
    return this;
  }
  limit(n: number) { this.limitVal = n; return this; }
  range(from: number, to: number) { this.rangeVal = { from, to }; return this; }
  single() { this.singleMode = "single"; return this; }
  maybeSingle() { this.singleMode = "maybeSingle"; return this; }

  private finalize(rows: Row[], count?: number) {
    if (this.selOpts.head) return { data: null, error: null, count: count ?? rows.length };
    const projected = rows.map((r) => projectWithRelations(this.table, r, this.sel));
    if (this.singleMode === "single") {
      if (projected.length === 0) {
        return { data: null, error: { message: "Row not found", code: "PGRST116" }, count: 0 };
      }
      return { data: projected[0], error: null, count: count ?? projected.length };
    }
    if (this.singleMode === "maybeSingle") {
      return { data: projected[0] ?? null, error: null, count: count ?? projected.length };
    }
    return { data: projected, error: null, count: count ?? projected.length };
  }

  private exec() {
    const all = readTable(this.table);
    const now = new Date().toISOString();

    if (this.op === "select") {
      let rows = all.filter((r) => this.filters.every((fn) => fn(r)));
      const total = rows.length;
      if (this.orders.length) {
        rows = [...rows].sort((a, b) => {
          for (const o of this.orders) {
            const cmp = compareValues(a[o.col], b[o.col]);
            if (cmp !== 0) return o.asc ? cmp : -cmp;
          }
          return 0;
        });
      }
      if (this.rangeVal) rows = rows.slice(this.rangeVal.from, this.rangeVal.to + 1);
      if (this.limitVal !== null) rows = rows.slice(0, this.limitVal);
      return this.finalize(rows, total);
    }

    if (this.op === "insert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      const next = [...all];
      const inserted: Row[] = [];
      for (const raw of items) {
        const row = clone(raw || {});
        if (!row.id) row.id = genUuid();
        if (!row.created_at) row.created_at = now;
        if (!row.updated_at) row.updated_at = now;
        next.push(row);
        inserted.push(row);
      }
      writeTable(this.table, next);
      return this.returnAfterWrite || this.singleMode !== "none"
        ? this.finalize(inserted, inserted.length)
        : { data: null, error: null };
    }

    if (this.op === "upsert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      const conflictCols = (this.upsertOpts.onConflict || "id")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
      const next = [...all];
      const affected: Row[] = [];
      for (const raw of items) {
        const incoming = clone(raw || {});
        const idx = next.findIndex((r) =>
          conflictCols.every((c) => incoming[c] !== undefined && String(r[c]) === String(incoming[c])),
        );
        if (idx >= 0) {
          next[idx] = { ...next[idx], ...incoming, updated_at: now };
          affected.push(next[idx]);
        } else {
          if (!incoming.id) incoming.id = genUuid();
          if (!incoming.created_at) incoming.created_at = now;
          if (!incoming.updated_at) incoming.updated_at = now;
          next.push(incoming);
          affected.push(incoming);
        }
      }
      writeTable(this.table, next);
      return this.returnAfterWrite || this.singleMode !== "none"
        ? this.finalize(affected, affected.length)
        : { data: null, error: null };
    }

    if (this.op === "update") {
      const patch = clone(this.payload || {});
      const updated: Row[] = [];
      const next = all.map((r) => {
        if (this.filters.every((fn) => fn(r))) {
          const m = { ...r, ...patch, updated_at: now };
          updated.push(m);
          return m;
        }
        return r;
      });
      writeTable(this.table, next);
      return this.returnAfterWrite || this.singleMode !== "none"
        ? this.finalize(updated, updated.length)
        : { data: null, error: null };
    }

    if (this.op === "delete") {
      const deleted: Row[] = [];
      const kept: Row[] = [];
      for (const r of all) {
        if (this.filters.every((fn) => fn(r))) deleted.push(r);
        else kept.push(r);
      }
      writeTable(this.table, kept);
      return this.returnAfterWrite || this.singleMode !== "none"
        ? this.finalize(deleted, deleted.length)
        : { data: null, error: null };
    }

    return { data: [], error: null };
  }

  then<T1 = any, T2 = never>(
    onfulfilled?: ((value: any) => T1 | PromiseLike<T1>) | null,
    onrejected?: ((reason: any) => T2 | PromiseLike<T2>) | null,
  ): Promise<T1 | T2> {
    return Promise.resolve().then(() => this.exec()).then(onfulfilled, onrejected);
  }
}

function nextDocNumber(ownerId: string, docType: string, refDate?: string): string {
  const dateStr = (refDate || todayWib()).slice(0, 10);
  const period = dateStr.slice(0, 7).replace("-", "");
  const seqs = readTable("document_sequences");
  const idx = seqs.findIndex(
    (s) => s.owner_id === ownerId && s.document_type === docType && s.period === period,
  );
  let nextNum = 1;
  if (idx >= 0) {
    nextNum = (Number(seqs[idx].last_number) || 0) + 1;
    seqs[idx] = { ...seqs[idx], last_number: nextNum };
  } else {
    seqs.push({ id: genUuid(), owner_id: ownerId, document_type: docType, period, last_number: 1 });
  }
  writeTable("document_sequences", seqs);
  return `${docType}-${period}-${String(nextNum).padStart(4, "0")}`;
}

async function handleRpc(fnName: string, params: Record<string, any> = {}) {
  const now = new Date().toISOString();

  if (fnName === "app_register") {
    const username = String(params.p_username || "").trim().toLowerCase();
    const password = String(params.p_password || "");
    const displayName = String(params.p_display_name || username).trim();
    const role = params.p_role || "master";
    const email = params.p_email ? String(params.p_email).trim().toLowerCase() : `${username}@daysheet.local`;

    if (!username || !password) return { data: null, error: { message: "Username dan password wajib diisi" } };
    const users = readTable("app_users");
    if (users.some((u) => String(u.username).toLowerCase() === username)) {
      return { data: null, error: { message: "Username sudah terdaftar" } };
    }

    const id = genUuid();
    const user = { id, username, email, display_name: displayName, role, password_plain: password, created_at: now, updated_at: now };
    users.push(user);
    writeTable("app_users", users);

    const profiles = readTable("profiles");
    profiles.push({ id, username, email, display_name: displayName, role, created_at: now, updated_at: now });
    writeTable("profiles", profiles);

    return { data: { id, username, email, display_name: displayName, role }, error: null };
  }

  if (fnName === "app_login") {
    const identifier = String(params.p_identifier || "").trim().toLowerCase();
    const password = String(params.p_password || "");
    const users = readTable("app_users");
    const found = users.find(
      (u) =>
        String(u.username || "").toLowerCase() === identifier ||
        String(u.email || "").toLowerCase() === identifier,
    );
    if (!found || found.password_plain !== password) {
      return { data: null, error: { message: "Username atau kata sandi salah" } };
    }
    return {
      data: {
        id: found.id,
        username: found.username,
        email: found.email,
        display_name: found.display_name,
        role: found.role,
      },
      error: null,
    };
  }

  if (fnName === "app_change_password") {
    const users = readTable("app_users");
    const idx = users.findIndex((u) => u.id === params.p_user_id);
    if (idx === -1) return { data: null, error: { message: "Akun tidak ditemukan" } };
    users[idx] = { ...users[idx], password_plain: String(params.p_new_password || ""), updated_at: now };
    writeTable("app_users", users);
    return { data: { ok: true }, error: null };
  }

  if (fnName === "next_document_number") {
    const num = nextDocNumber(params.p_owner_id || "default", params.p_doc_type || "DOC", params.p_ref_date);
    return { data: num, error: null };
  }

  if (fnName === "issue_invoice") {
    const invoices = readTable("invoices");
    const idx = invoices.findIndex((i) => i.id === params.p_invoice_id);
    if (idx === -1) return { data: null, error: { message: "Invoice tidak ditemukan" } };
    const inv = invoices[idx];
    const proj = readTable("projects").find((p) => p.id === inv.project_id);
    const cust = proj ? readTable("customers").find((c) => c.id === proj.customer_id) : null;
    const biz = readTable("business_settings").find((b) => b.owner_id === inv.owner_id) || null;
    const status = inv.due_date && inv.due_date < todayWib() ? "Overdue" : "Issued";

    const updated = {
      ...inv,
      status,
      issued_at: now,
      customer_snapshot: cust || inv.customer_snapshot || null,
      business_snapshot: biz || inv.business_snapshot || null,
      project_snapshot: proj ? { order_number: proj.order_number, name: proj.name, contract_value: proj.contract_value } : null,
      updated_at: now,
    };
    invoices[idx] = updated;
    writeTable("invoices", invoices);
    return { data: updated, error: null };
  }

  if (fnName === "record_payment_atomic") {
    const invoices = readTable("invoices");
    const invIdx = invoices.findIndex((i) => i.id === params.p_invoice_id);
    if (invIdx === -1) return { data: null, error: { message: "Invoice tidak ditemukan" } };
    const inv = invoices[invIdx];
    const payments = readTable("payments");
    const amount = Number(params.p_amount || 0);
    if (amount <= 0) return { data: null, error: { message: "Nominal pembayaran harus lebih dari 0" } };

    const paidBefore = payments
      .filter((p) => p.invoice_id === inv.id && p.status === "Valid")
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const remaining = Number(inv.total || 0) - paidBefore;
    if (amount > remaining) {
      return { data: null, error: { message: "Nominal pembayaran melebihi sisa tagihan invoice" } };
    }

    const newPayment = {
      id: genUuid(),
      owner_id: params.p_owner_id || inv.owner_id,
      invoice_id: inv.id,
      payment_date: params.p_payment_date || todayWib(),
      amount,
      method: params.p_method || "Transfer Bank",
      reference: params.p_reference || null,
      proof_path: params.p_proof_path || null,
      notes: params.p_notes || null,
      status: "Valid",
      idempotency_key: params.p_idempotency_key || genUuid(),
      created_at: now,
      updated_at: now,
    };
    payments.push(newPayment);
    writeTable("payments", payments);

    const receiptNo = nextDocNumber(newPayment.owner_id, "KWT", newPayment.payment_date);
    const receipts = readTable("receipts");
    const newReceipt = {
      id: genUuid(),
      owner_id: newPayment.owner_id,
      payment_id: newPayment.id,
      receipt_number: receiptNo,
      issued_at: now,
      status: "Valid",
      document_snapshot: {
        receipt_number: receiptNo,
        payment_date: newPayment.payment_date,
        amount,
        method: newPayment.method,
        reference: newPayment.reference,
        invoice_number: inv.invoice_number,
      },
      created_at: now,
      updated_at: now,
    };
    receipts.push(newReceipt);
    writeTable("receipts", receipts);

    const nextPaid = paidBefore + amount;
    const nextStatus = nextPaid >= Number(inv.total || 0) ? "Paid" : "Partially Paid";
    invoices[invIdx] = { ...inv, status: nextStatus, updated_at: now };
    writeTable("invoices", invoices);

    return { data: { payment: newPayment, receipt: newReceipt }, error: null };
  }

  if (fnName === "reverse_payment") {
    const payments = readTable("payments");
    const pIdx = payments.findIndex((p) => p.id === params.p_payment_id);
    if (pIdx === -1) return { data: null, error: { message: "Pembayaran tidak ditemukan" } };
    const pay = payments[pIdx];
    payments[pIdx] = { ...pay, status: "Reversed", reverse_reason: params.p_reason || "", updated_at: now };
    writeTable("payments", payments);

    const receipts = readTable("receipts").map((r) =>
      r.payment_id === pay.id ? { ...r, status: "Void", updated_at: now } : r,
    );
    writeTable("receipts", receipts);

    const invoices = readTable("invoices");
    const iIdx = invoices.findIndex((i) => i.id === pay.invoice_id);
    if (iIdx >= 0) {
      const inv = invoices[iIdx];
      const validPaid = payments
        .filter((p) => p.invoice_id === inv.id && p.status === "Valid")
        .reduce((s, p) => s + Number(p.amount || 0), 0);
      const nextStatus = validPaid <= 0 ? "Issued" : validPaid >= Number(inv.total || 0) ? "Paid" : "Partially Paid";
      invoices[iIdx] = { ...inv, status: nextStatus, updated_at: now };
      writeTable("invoices", invoices);
    }
    return { data: payments[pIdx], error: null };
  }

  return { data: null, error: null };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ""));
    r.onerror = () => reject(r.error || new Error("Gagal membaca file"));
    r.readAsDataURL(blob);
  });
}

function readStoredFile(bucket: string, path: string): { dataUrl: string; mime: string } | null {
  const key = `${bucket}/${path}`;
  if (memFiles.has(key)) return memFiles.get(key)!;
  try {
    const raw = window.localStorage.getItem(`${FILE_PREFIX}${key}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      memFiles.set(key, parsed);
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeStoredFile(bucket: string, path: string, entry: { dataUrl: string; mime: string }) {
  const key = `${bucket}/${path}`;
  memFiles.set(key, entry);
  try {
    window.localStorage.setItem(`${FILE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // ignore
  }
}

export class LocalSystemSupabaseClient {
  constructor() {
    seedSystemDaysheetIfEmpty();
  }

  from(table: string) {
    return new QueryBuilder(table);
  }

  rpc(fnName: string, params?: Record<string, any>) {
    return handleRpc(fnName, params);
  }

  channel(_name: string) {
    const ch = {
      on: () => ch,
      subscribe: (cb?: (s: string) => void) => {
        setTimeout(() => cb?.("SUBSCRIBED"), 15);
        return ch;
      },
      send: async () => "ok",
      unsubscribe: async () => "ok",
    };
    return ch;
  }

  removeChannel() {
    return Promise.resolve("ok");
  }

  auth = {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    signOut: async () => ({ error: null }),
  };

  storage = {
    from: (bucket: string) => ({
      upload: async (path: string, body: Blob | string, opts?: { contentType?: string }) => {
        const blob = body instanceof Blob ? body : new Blob([body], { type: opts?.contentType || "application/json" });
        const dataUrl = await blobToDataUrl(blob);
        writeStoredFile(bucket, path, { dataUrl, mime: opts?.contentType || blob.type || "application/octet-stream" });
        return { data: { path }, error: null };
      },
      download: async (path: string) => {
        const hit = readStoredFile(bucket, path);
        if (!hit) return { data: null, error: { message: "Not found" } };
        const res = await fetch(hit.dataUrl);
        return { data: await res.blob(), error: null };
      },
      createSignedUrl: async (path: string) => {
        const hit = readStoredFile(bucket, path);
        return { data: { signedUrl: hit?.dataUrl || "" }, error: null };
      },
      createSignedUrls: async (paths: string[]) => {
        const list = (paths || []).map((p) => ({
          path: p,
          signedUrl: readStoredFile(bucket, p)?.dataUrl || "",
        }));
        return { data: list, error: null };
      },
      getPublicUrl: (path: string) => ({
        data: { publicUrl: readStoredFile(bucket, path)?.dataUrl || "" },
      }),
      remove: async (paths: string[]) => {
        for (const p of paths || []) {
          const key = `${bucket}/${p}`;
          memFiles.delete(key);
          try {
            window.localStorage.removeItem(`${FILE_PREFIX}${key}`);
          } catch {
            // ignore
          }
        }
        return { data: [], error: null };
      },
    }),
  };
}

export type SupabaseClient = LocalSystemSupabaseClient;

export function createClient(): LocalSystemSupabaseClient {
  return new LocalSystemSupabaseClient();
}

export default { createClient };
