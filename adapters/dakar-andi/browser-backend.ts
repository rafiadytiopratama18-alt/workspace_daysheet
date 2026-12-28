/**
 * One BSM HRIS & PKWT (dakar-andi) — Pure-Local In-Browser Hono Backend Bridge
 * Menjalankan Hono API (`cloudflare/app.js`) langsung di browser tanpa Supabase.
 */

import { createApp } from "@dakar-cf/app.js";

const app = createApp();

const DB_PREFIX = "daysheet_localdb__dakar_andi__";
const SEED_FLAG = "daysheet_localdb__dakar_andi____seeded_v1";

const LOCAL_ENV: any = {
  SUPABASE_URL: "https://local.daysheet.invalid/dakar-andi",
  SUPABASE_SECRET_KEY: "daysheet-pure-local-dakar-key",
  INITIAL_MASTER_USER: "developer",
  INITIAL_MASTER_PASS: "developer",
};

function seedDakarLocalDb() {
  if (typeof window === "undefined" || !window.localStorage) return;
  if (window.localStorage.getItem(SEED_FLAG)) return;

  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  if (!window.localStorage.getItem(`${DB_PREFIX}offices`)) {
    window.localStorage.setItem(
      `${DB_PREFIX}offices`,
      JSON.stringify([
        {
          id: 1,
          kode_kantor: "BSM-SBY",
          nama_kantor: "Kantor Cabang Surabaya",
          nama_jalan: "Jl. Basuki Rahmat",
          nomor_jalan: "No. 88",
          desa: "Embong Kaliasin",
          kecamatan: "Genteng",
          kab_kota: "Kota Surabaya",
          provinsi: "Jawa Timur",
          kode_pos: "60271",
          latitude: -7.2658,
          longitude: 112.7425,
          min_manpower: 5,
          created_at: now,
          updated_at: now,
        },
        {
          id: 2,
          kode_kantor: "BSM-SDA",
          nama_kantor: "Kantor Cabang Sidoarjo",
          nama_jalan: "Jl. Ahmad Yani",
          nomor_jalan: "No. 14",
          desa: "Sidokumpul",
          kecamatan: "Sidoarjo",
          kab_kota: "Kab. Sidoarjo",
          provinsi: "Jawa Timur",
          kode_pos: "61212",
          latitude: -7.4478,
          longitude: 112.7183,
          min_manpower: 4,
          created_at: now,
          updated_at: now,
        },
      ]),
    );
  }

  if (!window.localStorage.getItem(`${DB_PREFIX}employees`)) {
    const endDate = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    window.localStorage.setItem(
      `${DB_PREFIX}employees`,
      JSON.stringify([
        {
          id: 1,
          nik: "3578011205980001",
          nama_lengkap: "Rizky Pratama",
          jenis_kelamin: "Laki-laki",
          tempat_lahir: "Surabaya",
          tanggal_lahir: "1998-05-12",
          agama: "Islam",
          status_perkawinan: "Belum Menikah",
          alamat_ktp: "Jl. Gubeng Kertajaya No. 12, Surabaya",
          no_hp: "0812-3300-1122",
          jabatan: "AO Kredit",
          office_id: 1,
          tanggal_masuk: today,
          status_aktif: "Aktif",
          created_at: now,
          updated_at: now,
        },
        {
          id: 2,
          nik: "3515082208990002",
          nama_lengkap: "Nadia Putri Rahma",
          jenis_kelamin: "Perempuan",
          tempat_lahir: "Sidoarjo",
          tanggal_lahir: "1999-08-22",
          agama: "Islam",
          status_perkawinan: "Menikah",
          alamat_ktp: "Perum Taman Pinang Indah Blok C-4, Sidoarjo",
          no_hp: "0813-4400-5566",
          jabatan: "Customer Service",
          office_id: 2,
          tanggal_masuk: today,
          status_aktif: "Aktif",
          created_at: now,
          updated_at: now,
        },
      ]),
    );

    if (!window.localStorage.getItem(`${DB_PREFIX}pkwt_contracts`)) {
      window.localStorage.setItem(
        `${DB_PREFIX}pkwt_contracts`,
        JSON.stringify([
          {
            id: 1,
            employee_id: 1,
            pkwt_ke: 1,
            nomor_surat: "001/SHRD-SPKWT/XII/2026",
            tanggal_mulai: today,
            tanggal_selesai: endDate,
            durasi_bulan: 3,
            upah_pokok: 3500000,
            uang_makan: 25000,
            status: "Aktif",
            created_at: now,
            updated_at: now,
          },
          {
            id: 2,
            employee_id: 2,
            pkwt_ke: 1,
            nomor_surat: "002/SHRD-SPKWT/XII/2026",
            tanggal_mulai: today,
            tanggal_selesai: endDate,
            durasi_bulan: 3,
            upah_pokok: 3250000,
            uang_makan: 25000,
            status: "Aktif",
            created_at: now,
            updated_at: now,
          },
        ]),
      );
    }
  }

  window.localStorage.setItem(SEED_FLAG, "done");
}

function installDakarHonoBridge() {
  if (typeof window === "undefined" || typeof window.fetch !== "function") return;
  const originalFetch = window.fetch.bind(window);
  seedDakarLocalDb();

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
      console.error("[One BSM Local Bridge]", err);
      return new Response(
        JSON.stringify({ error: err instanceof Error ? err.message : "Kesalahan internal lokal." }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      );
    }
  };
}

installDakarHonoBridge();
