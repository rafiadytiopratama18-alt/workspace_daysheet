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
      { role: "Administrator", username: "administrator", password: "123" },
      { role: "Field Coordinator", username: "fc", password: "123" },
      { role: "Merchandiser", username: "md", password: "123" },
      { role: "MD Product Specialist", username: "mdps", password: "123" },
      { role: "Sales Representative", username: "salesman", password: "123" },
      { role: "Territory Sales", username: "ts", password: "123" },
      { role: "Key Account Manager", username: "kam", password: "123" },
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
      { role: "Master", username: "master@stokruang.id", password: "master123" },
      { role: "Administrator", username: "admin@stokruang.id", password: "admin123" },
    ],
  },
];
