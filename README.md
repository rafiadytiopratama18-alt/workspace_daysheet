# Daysheet Portofolio

Web portofolio terpadu **Daysheet Portofolio** yang menampung aplikasi **FieldForce Hub** dan **StokRuang** dalam mode lokal tanpa Supabase, dengan sinkronisasi otomatis terhadap commit terbaru saat build.

## Menjalankan Secara Lokal

```bash
npm install
npm run sync
npm run dev
```

Buka `http://localhost:5173`.

## Build Produksi

```bash
npm run build
```

Perintah `npm run build` otomatis menarik commit terbaru dari repository project, membangun masing-masing aplikasi dalam mode lokal, lalu membangun web portofolio ke folder `dist/`.

## Sinkronisasi Otomatis (GitHub Actions)

Workflow `.github/workflows/sync-and-deploy.yml` otomatis menarik pembaruan terbaru setiap 30 menit (atau saat dipicu manual melalui tab Actions) dan melakukan deploy ulang ke GitHub Pages.
