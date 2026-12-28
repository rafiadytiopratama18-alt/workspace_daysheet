import type { PortfolioProject } from "../types";

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: "fieldforce-hub",
    name: "FieldForce Hub",
    description:
      "Aplikasi manajemen operasional tim lapangan - mencakup presensi, peta sebaran personel, pengajuan cuti, pelacakan program toko, klaim biaya, hingga laporan PDF dan Excel.",
    cover: "/covers/fieldforce-hub.svg",
    appPath: "/apps/fieldforce-hub/index.html",
    accent: "#2563eb",
    storagePrefix: "daysheet_localdb__fieldforce_hub__",
    extraStoragePrefixes: ["fieldforce:", "ff_media:"],
    indexedDbNames: ["fieldforce_hub_media", "daysheet_local_media_fieldforce"],
    demoAccounts: [
      { role: "Administrator", username: "ff.admin", password: "ffdemo26" },
      { role: "Field Coordinator", username: "ff.koordinator", password: "ffdemo26" },
      { role: "Merchandiser", username: "ff.merchandiser", password: "ffdemo26" },
      { role: "MD Product Specialist", username: "ff.spesialis", password: "ffdemo26" },
      { role: "Sales Representative", username: "ff.sales", password: "ffdemo26" },
      { role: "Territory Sales", username: "ff.teritori", password: "ffdemo26" },
      { role: "Key Account Manager", username: "ff.manager", password: "ffdemo26" },
    ],
  },
  {
    id: "inventory-plat",
    name: "StokRuang",
    description:
      "Sistem inventori gudang dan pengelolaan pesanan - mendukung pencatatan barang masuk dan keluar, pesanan pembelian (PO), surat jalan, faktur penjualan, pembayaran, retur, dan stok opname.",
    cover: "/covers/stokruang.svg",
    appPath: "/apps/inventory-plat/index.html",
    accent: "#0d9488",
    storagePrefix: "daysheet_localdb__inventory_plat__",
    extraStoragePrefixes: ["stokruang_", "daysheet_inv_"],
    indexedDbNames: ["daysheet_local_media_inventory"],
    demoAccounts: [
      { role: "Master", username: "demo.owner@ruangstok.local", password: "stokdemo26" },
      { role: "Administrator", username: "demo.gudang@ruangstok.local", password: "gudangdemo26" },
    ],
  },
  {
    id: "wedding",
    name: "1.7 One Decoration",
    description:
      "Aplikasi manajemen studio dekorasi dan proyek pernikahan - mengelola data klien, paket dekorasi, jadwal acara, vendor, pembayaran, pengeluaran, invoice, dan laporan arus kas.",
    cover: "/covers/wedding.svg",
    appPath: "/apps/wedding/index.html",
    accent: "#d97706",
    storagePrefix: "daysheet_localdb__wedding__",
    extraStoragePrefixes: [],
    indexedDbNames: [],
    demoAccounts: [],
  },
  {
    id: "azura-mua",
    name: "Azura MUA",
    description:
      "Sistem CRM dan operasional studio makeup wedding - mengelola booking klien, form fitting busana, katalog layanan, penugasan tim, pembayaran, inventori, dan cetak invoice.",
    cover: "/covers/azura-mua.svg",
    appPath: "/apps/azura-mua/index.html",
    accent: "#db2777",
    storagePrefix: "daysheet_localdb__azura_mua__",
    extraStoragePrefixes: ["azura-mua-"],
    indexedDbNames: [],
    demoAccounts: [],
  },
  {
    id: "inventory-ria",
    name: "Inventaris APD & Aset",
    description:
      "Aplikasi pengelolaan stok alat pelindung diri (APD) dan register aset perusahaan - mencatat pengadaan, penerimaan, pengeluaran karyawan, pengembalian, serta audit stok opname.",
    cover: "/covers/inventory-ria.svg",
    appPath: "/apps/inventory-ria/index.html",
    accent: "#ea580c",
    storagePrefix: "daysheet_localdb__inventory_ria__",
    extraStoragePrefixes: ["inventaris_"],
    indexedDbNames: [],
    demoAccounts: [
      { role: "Master", username: "demo.hse@apdaset.local", password: "apddemo26" },
      { role: "Petugas Gudang", username: "demo.logistik@apdaset.local", password: "logdemo26" },
    ],
  },
  {
    id: "putri-sayur",
    name: "Bfor Parama Goods",
    description:
      "Sistem distribusi sayur, buah, dan bahan segar - mengatur pesanan harian pelanggan, harga khusus per pelanggan, belanja pasar, pengiriman, penagihan, pengeluaran, dan laporan keuangan.",
    cover: "/covers/putri-sayur.svg",
    appPath: "/apps/putri-sayur/index.html",
    accent: "#059669",
    storagePrefix: "daysheet_localdb__putri_sayur__",
    extraStoragePrefixes: ["segarledger_"],
    indexedDbNames: [],
    demoAccounts: [
      { role: "Master", username: "parama.owner", password: "paramademo26" },
      { role: "Admin", username: "parama.staff", password: "sayurdemo26" },
    ],
  },
  {
    id: "dakar-andi",
    name: "One BSM HRIS & PKWT",
    description:
      "Sistem informasi manajemen SDM dan kontrak kerja (PKWT) - dilengkapi peta sebaran kantor cabang, pemantauan masa kontrak, riwayat karyawan, dan generator dokumen kontrak otomatis.",
    cover: "/covers/dakar-andi.svg",
    appPath: "/apps/dakar-andi/index.html",
    accent: "#0284c7",
    storagePrefix: "daysheet_localdb__dakar_andi__",
    extraStoragePrefixes: ["bsm_"],
    indexedDbNames: [],
    demoAccounts: [
      { role: "Master", username: "hris.demo", password: "hrisdemo26" },
    ],
  },
  {
    id: "inv-nando",
    name: "iStock",
    description:
      "Aplikasi manajemen inventori dan pembukuan toko ponsel - melacak unit berbasis IMEI, transaksi penjualan dan tukar tambah, pencairan platform, workspace reseller, hingga laporan neraca.",
    cover: "/covers/inv-nando.svg",
    appPath: "/apps/inv-nando/index.html",
    accent: "#4f46e5",
    storagePrefix: "daysheet_localdb__inv_nando__",
    extraStoragePrefixes: ["istock_"],
    indexedDbNames: [],
    demoAccounts: [
      { role: "Master", username: "demo.owner@ponsel.local", password: "istockdemo26" },
      { role: "Admin Jaksel", username: "demo.jaksel@ponsel.local", password: "cabangdemo26" },
      { role: "Admin Bandung", username: "demo.bandung@ponsel.local", password: "cabangdemo26" },
    ],
  },
  {
    id: "system-daysheet",
    name: "DayWorkspace",
    description:
      "Ruang kerja terpadu untuk kalender tugas, pelacakan proyek, manajemen pelanggan, penerbitan invoice dan kwitansi PDF, papan tulis tugas, hingga manajemen produk digital.",
    cover: "/covers/system-daysheet.svg",
    appPath: "/apps/system-daysheet/index.html",
    accent: "#0284c7",
    storagePrefix: "daysheet_localdb__system_daysheet__",
    extraStoragePrefixes: ["daysheet_sb_", "daysheet_auth_"],
    indexedDbNames: [],
    demoAccounts: [
      { role: "Master", username: "ws.owner", password: "wsdemo26" },
      { role: "Developer", username: "ws.dev", password: "devdemo26" },
      { role: "Content Creator", username: "ws.konten", password: "kontendemo26" },
    ],
  },
  {
    id: "order-daysheet",
    name: "Order Daysheet",
    description:
      "Platform etalase produk digital dan pemesanan online - dilengkapi tampilan storefront mobile, keranjang belanja, checkout, serta panel admin pengatur blok, tampilan, pesanan, dan statistik.",
    cover: "/covers/order-daysheet.svg",
    appPath: "/apps/order-daysheet/index.html",
    accent: "#0891b2",
    storagePrefix: "daysheet_localdb__order_daysheet__",
    extraStoragePrefixes: ["daysheet_order_", "daysheet_admin_session"],
    indexedDbNames: [],
    demoAccounts: [
      { role: "Admin (Mode Admin)", username: "order.demo", password: "orderdemo26" },
    ],
  },
];
