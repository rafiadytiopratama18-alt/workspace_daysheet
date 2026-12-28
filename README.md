# Daysheet Portofolio

Web portofolio terpadu **Daysheet Portofolio** yang menampung seluruh aplikasi dalam mode lokal tanpa Supabase.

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
