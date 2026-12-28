/**
 * One BSM HRIS & PKWT (dakar-andi) — Pure-Local In-Browser Hono Backend Bridge
 * Menjalankan Hono API (`cloudflare/app.js`) langsung di browser tanpa Supabase.
 */

import { createApp } from "@dakar-cf/app.js";

const app = createApp();

const DB_PREFIX = "daysheet_localdb__dakar_andi__";
const SEED_FLAG = "daysheet_localdb__dakar_andi____seeded_v3";

const LOCAL_ENV: any = {
  SUPABASE_URL: "https://local.daysheet.invalid/dakar-andi",
  SUPABASE_SECRET_KEY: "daysheet-pure-local-dakar-key",
  INITIAL_MASTER_USER: "hris.demo",
  INITIAL_MASTER_PASS: "hrisdemo26",
};

function dateOffset(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

function seedDakarLocalDb() {
  if (typeof window === "undefined" || !window.localStorage) return;
  if (window.localStorage.getItem(SEED_FLAG)) return;

  // Reset old auth users & sessions so the new demo master account is seeded cleanly
  window.localStorage.removeItem(`${DB_PREFIX}users`);
  window.localStorage.removeItem(`${DB_PREFIX}sessions`);

  const now = new Date().toISOString();
  const year = now.slice(0, 4);

  // Master Positions & Religions
  window.localStorage.setItem(
    `${DB_PREFIX}positions`,
    JSON.stringify([
      { id: 1, nama_jabatan: "AO Kredit", departemen: "Operasional", created_at: now },
      { id: 2, nama_jabatan: "AO Dana", departemen: "Operasional", created_at: now },
      { id: 3, nama_jabatan: "AO Remidial", departemen: "Operasional", created_at: now },
      { id: 4, nama_jabatan: "Analis Kredit", departemen: "Operasional", created_at: now },
      { id: 5, nama_jabatan: "Customer Service", departemen: "Layanan", created_at: now },
      { id: 6, nama_jabatan: "Teller", departemen: "Layanan", created_at: now },
    ]),
  );

  window.localStorage.setItem(
    `${DB_PREFIX}religions`,
    JSON.stringify([
      { id: 1, nama_agama: "Islam", created_at: now },
      { id: 2, nama_agama: "Kristen Protestan", created_at: now },
      { id: 3, nama_agama: "Katholik", created_at: now },
      { id: 4, nama_agama: "Hindu", created_at: now },
      { id: 5, nama_agama: "Budha", created_at: now },
    ]),
  );

  // 6 Realistic Branch Offices across Central & East Java
  const offices = [
    {
      id: 1,
      kode_kantor: "BSM-SMG",
      nama_area: "Semarang Pusat",
      nama_kantor: "KC Semarang Pandanaran",
      nama_user: "PT BPR Mitra Sejahtera",
      alamat_user: "Jl. Pandanaran No. 62, Kota Semarang",
      nama_jalan: "Jl. Pandanaran",
      nomor_jalan: "No. 62",
      desa: "Pekunden",
      kecamatan: "Semarang Tengah",
      kab_kota: "Kota Semarang",
      kode_pos: "50134",
      nama_pimpinan: "Bambang Setiadi",
      no_telp_kacab: "0812-2801-1101",
      latitude: -6.9884,
      longitude: 110.4151,
      min_manpower: 4,
      created_at: now,
      updated_at: now,
    },
    {
      id: 2,
      kode_kantor: "BSM-SLO",
      nama_area: "Solo Raya",
      nama_kantor: "KC Surakarta Slamet Riyadi",
      nama_user: "PT BPR Mitra Sejahtera",
      alamat_user: "Jl. Slamet Riyadi No. 214, Surakarta",
      nama_jalan: "Jl. Slamet Riyadi",
      nomor_jalan: "No. 214",
      desa: "Sriwedari",
      kecamatan: "Laweyan",
      kab_kota: "Kota Surakarta",
      kode_pos: "57141",
      nama_pimpinan: "Ratna Dewi Kartika",
      no_telp_kacab: "0812-2801-1102",
      latitude: -7.5681,
      longitude: 110.8124,
      min_manpower: 3,
      created_at: now,
      updated_at: now,
    },
    {
      id: 3,
      kode_kantor: "BSM-YGY",
      nama_area: "Yogyakarta",
      nama_kantor: "KC Yogyakarta Gejayan",
      nama_user: "PT BPR Mitra Sejahtera",
      alamat_user: "Jl. Affandi No. 41, Sleman, Yogyakarta",
      nama_jalan: "Jl. Affandi",
      nomor_jalan: "No. 41",
      desa: "Caturtunggal",
      kecamatan: "Depok",
      kab_kota: "Kab. Sleman",
      kode_pos: "55281",
      nama_pimpinan: "Agus Hermawan",
      no_telp_kacab: "0812-2801-1103",
      latitude: -7.7685,
      longitude: 110.3892,
      min_manpower: 3,
      created_at: now,
      updated_at: now,
    },
    {
      id: 4,
      kode_kantor: "BSM-SBY",
      nama_area: "Surabaya Raya",
      nama_kantor: "KC Surabaya Basuki Rahmat",
      nama_user: "PT BPR Mitra Sejahtera",
      alamat_user: "Jl. Basuki Rahmat No. 88, Surabaya",
      nama_jalan: "Jl. Basuki Rahmat",
      nomor_jalan: "No. 88",
      desa: "Embong Kaliasin",
      kecamatan: "Genteng",
      kab_kota: "Kota Surabaya",
      kode_pos: "60271",
      nama_pimpinan: "Hendra Gunawan",
      no_telp_kacab: "0812-2801-1104",
      latitude: -7.2658,
      longitude: 112.7425,
      min_manpower: 4,
      created_at: now,
      updated_at: now,
    },
    {
      id: 5,
      kode_kantor: "BSM-MLG",
      nama_area: "Malang Raya",
      nama_kantor: "KC Malang Ijen",
      nama_user: "PT BPR Mitra Sejahtera",
      alamat_user: "Jl. Besar Ijen No. 19, Kota Malang",
      nama_jalan: "Jl. Besar Ijen",
      nomor_jalan: "No. 19",
      desa: "Oro-oro Dowo",
      kecamatan: "Klojen",
      kab_kota: "Kota Malang",
      kode_pos: "65119",
      nama_pimpinan: "Dina Puspitasari",
      no_telp_kacab: "0812-2801-1105",
      latitude: -7.9733,
      longitude: 112.6248,
      min_manpower: 3,
      created_at: now,
      updated_at: now,
    },
    {
      id: 6,
      kode_kantor: "BSM-PWT",
      nama_area: "Purwokerto",
      nama_kantor: "KC Purwokerto Sudirman",
      nama_user: "PT BPR Mitra Sejahtera",
      alamat_user: "Jl. Jend. Sudirman No. 118, Purwokerto",
      nama_jalan: "Jl. Jend. Sudirman",
      nomor_jalan: "No. 118",
      desa: "Sokanegara",
      kecamatan: "Purwokerto Timur",
      kab_kota: "Kab. Banyumas",
      kode_pos: "53115",
      nama_pimpinan: "Tri Wahyudi",
      no_telp_kacab: "0812-2801-1106",
      latitude: -7.4243,
      longitude: 109.2396,
      min_manpower: 2,
      created_at: now,
      updated_at: now,
    },
  ];
  window.localStorage.setItem(`${DB_PREFIX}offices`, JSON.stringify(offices));

  // 16 Employees (14 active across green/yellow/red contract buckets + 2 resigned)
  const employees = [
    { id: 1, office_id: 1, nama_karyawan: "Rizky Pratama Wijaya", jabatan: "AO Kredit", nib: "20250401.0101", no_ktp: "3374011205970001", tempat_lahir: "Semarang", tanggal_lahir: "1997-05-12", alamat: "Jl. Pedurungan Tengah IV No. 14, Semarang", no_hp: "0812-2510-1001", jenis_kelamin: "Laki-laki", agama: "Islam", status_pernikahan: "Menikah", bank: "BRI", no_rekening: "008301045210501", rekening_pribadi: "Rizky Pratama Wijaya", note: "BSM", no_kpk_bpjstk: "25019882101", no_jkn_bpjs_kes: "0001889201101", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 2, office_id: 1, nama_karyawan: "Nadia Putri Rahmawati", jabatan: "Customer Service", nib: "20250510.0102", no_ktp: "3374066208990002", tempat_lahir: "Demak", tanggal_lahir: "1999-08-22", alamat: "Perum Bukit Kencana Jaya Blok C-8, Semarang", no_hp: "0813-2510-1002", jenis_kelamin: "Perempuan", agama: "Islam", status_pernikahan: "Belum Menikah", bank: "BCA", no_rekening: "0095421102", rekening_pribadi: "Nadia Putri Rahmawati", note: "BSM", no_kpk_bpjstk: "25019882102", no_jkn_bpjs_kes: "0001889201102", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 3, office_id: 1, nama_karyawan: "Fajar Nugroho", jabatan: "Analis Kredit", nib: "20250615.0103", no_ktp: "3374110403960003", tempat_lahir: "Kendal", tanggal_lahir: "1996-03-04", alamat: "Jl. Ngaliyan Indah No. 27, Semarang", no_hp: "0857-2510-1003", jenis_kelamin: "Laki-laki", agama: "Islam", status_pernikahan: "Menikah", bank: "Mandiri", no_rekening: "1360018892103", rekening_pribadi: "Fajar Nugroho", note: "Handover", no_kpk_bpjstk: "25019882103", no_jkn_bpjs_kes: "0001889201103", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 4, office_id: 1, nama_karyawan: "Dewi Anggraini", jabatan: "Teller", nib: "20250901.0104", no_ktp: "3374085511000004", tempat_lahir: "Semarang", tanggal_lahir: "2000-11-15", alamat: "Jl. Majapahit No. 112, Semarang", no_hp: "0822-2510-1004", jenis_kelamin: "Perempuan", agama: "Kristen Protestan", status_pernikahan: "Belum Menikah", bank: "BCA", no_rekening: "0095421104", rekening_pribadi: "Dewi Anggraini", note: "BSM", no_kpk_bpjstk: "25019882104", no_jkn_bpjs_kes: "0001889201104", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 5, office_id: 2, nama_karyawan: "Bagus Saputra", jabatan: "AO Kredit", nib: "20250312.0201", no_ktp: "3372011907950005", tempat_lahir: "Surakarta", tanggal_lahir: "1995-07-19", alamat: "Jl. Adi Sucipto No. 48, Colomadu, Karanganyar", no_hp: "0812-2610-2001", jenis_kelamin: "Laki-laki", agama: "Islam", status_pernikahan: "Menikah", bank: "BRI", no_rekening: "009701045210505", rekening_pribadi: "Bagus Saputra", note: "BSM", no_kpk_bpjstk: "25019882105", no_jkn_bpjs_kes: "0001889201105", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 6, office_id: 2, nama_karyawan: "Ayu Lestari", jabatan: "AO Dana", nib: "20250720.0202", no_ktp: "3372054909980006", tempat_lahir: "Sukoharjo", tanggal_lahir: "1998-09-09", alamat: "Perum Solo Baru Sektor 9, Sukoharjo", no_hp: "0813-2610-2002", jenis_kelamin: "Perempuan", agama: "Islam", status_pernikahan: "Belum Menikah", bank: "BNI", no_rekening: "0882311206", rekening_pribadi: "Ayu Lestari", note: "BSM", no_kpk_bpjstk: "25019882106", no_jkn_bpjs_kes: "0001889201106", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 7, office_id: 2, nama_karyawan: "Wahyu Setiawan", jabatan: "AO Remidial", nib: "20250805.0203", no_ktp: "3311082401940007", tempat_lahir: "Klaten", tanggal_lahir: "1994-01-24", alamat: "Jl. Raya Delanggu No. 31, Klaten", no_hp: "0856-2610-2003", jenis_kelamin: "Laki-laki", agama: "Katholik", status_pernikahan: "Menikah", bank: "BRI", no_rekening: "009701045210507", rekening_pribadi: "Wahyu Setiawan", note: "Handover", no_kpk_bpjstk: "25019882107", no_jkn_bpjs_kes: "0001889201107", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 8, office_id: 3, nama_karyawan: "Putri Kusumawardhani", jabatan: "Customer Service", nib: "20250601.0301", no_ktp: "3404075104990008", tempat_lahir: "Sleman", tanggal_lahir: "1999-04-11", alamat: "Jl. Kaliurang KM 7, Sleman, Yogyakarta", no_hp: "0812-2710-3001", jenis_kelamin: "Perempuan", agama: "Islam", status_pernikahan: "Belum Menikah", bank: "Mandiri", no_rekening: "1370018892301", rekening_pribadi: "Putri Kusumawardhani", note: "BSM", no_kpk_bpjstk: "25019882108", no_jkn_bpjs_kes: "0001889201108", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 9, office_id: 3, nama_karyawan: "Dimas Aditya Pratama", jabatan: "AO Kredit", nib: "20251015.0302", no_ktp: "3471081506970009", tempat_lahir: "Yogyakarta", tanggal_lahir: "1997-06-15", alamat: "Jl. Bantul KM 5, Kasihan, Bantul", no_hp: "0813-2710-3002", jenis_kelamin: "Laki-laki", agama: "Islam", status_pernikahan: "Belum Menikah", bank: "BCA", no_rekening: "0375421302", rekening_pribadi: "Dimas Aditya Pratama", note: "BSM", no_kpk_bpjstk: "25019882109", no_jkn_bpjs_kes: "0001889201109", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 10, office_id: 4, nama_karyawan: "Mochamad Arifin", jabatan: "AO Kredit", nib: "20250420.0401", no_ktp: "3578042102960010", tempat_lahir: "Surabaya", tanggal_lahir: "1996-02-21", alamat: "Jl. Rungkut Asri Timur VIII No. 9, Surabaya", no_hp: "0812-3410-4001", jenis_kelamin: "Laki-laki", agama: "Islam", status_pernikahan: "Menikah", bank: "BCA", no_rekening: "0885421401", rekening_pribadi: "Mochamad Arifin", note: "BSM", no_kpk_bpjstk: "25019882110", no_jkn_bpjs_kes: "0001889201110", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 11, office_id: 4, nama_karyawan: "Siti Nurhaliza", jabatan: "Teller", nib: "20250910.0402", no_ktp: "3515086812000011", tempat_lahir: "Sidoarjo", tanggal_lahir: "2000-12-28", alamat: "Perum Kahuripan Nirwana Blok A-12, Sidoarjo", no_hp: "0857-3410-4002", jenis_kelamin: "Perempuan", agama: "Islam", status_pernikahan: "Belum Menikah", bank: "Mandiri", no_rekening: "1420018892402", rekening_pribadi: "Siti Nurhaliza", note: "BSM", no_kpk_bpjstk: "25019882111", no_jkn_bpjs_kes: "0001889201111", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 12, office_id: 4, nama_karyawan: "Kevin Chandra", jabatan: "Analis Kredit", nib: "20251101.0403", no_ktp: "3578091010950012", tempat_lahir: "Surabaya", tanggal_lahir: "1995-10-10", alamat: "Jl. Darmo Harapan III No. 22, Surabaya", no_hp: "0811-3410-4003", jenis_kelamin: "Laki-laki", agama: "Budha", status_pernikahan: "Menikah", bank: "BCA", no_rekening: "0885421403", rekening_pribadi: "Kevin Chandra", note: "Handover", no_kpk_bpjstk: "25019882112", no_jkn_bpjs_kes: "0001889201112", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 13, office_id: 5, nama_karyawan: "Eka Pratiwi", jabatan: "AO Dana", nib: "20250818.0501", no_ktp: "3573025703980013", tempat_lahir: "Malang", tanggal_lahir: "1998-03-17", alamat: "Jl. Danau Bratan Raya, Sawojajar, Malang", no_hp: "0822-3510-5001", jenis_kelamin: "Perempuan", agama: "Islam", status_pernikahan: "Belum Menikah", bank: "BRI", no_rekening: "005101045210513", rekening_pribadi: "Eka Pratiwi", note: "BSM", no_kpk_bpjstk: "25019882113", no_jkn_bpjs_kes: "0001889201113", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 14, office_id: 6, nama_karyawan: "Hafiz Ramadhan", jabatan: "AO Kredit", nib: "20251001.0601", no_ktp: "3302240808970014", tempat_lahir: "Purwokerto", tanggal_lahir: "1997-08-08", alamat: "Jl. HR Bunyamin No. 55, Purwokerto Utara", no_hp: "0813-2910-6001", jenis_kelamin: "Laki-laki", agama: "Islam", status_pernikahan: "Belum Menikah", bank: "BRI", no_rekening: "007701045210514", rekening_pribadi: "Hafiz Ramadhan", note: "BSM", no_kpk_bpjstk: "25019882114", no_jkn_bpjs_kes: "0001889201114", status_karyawan: "aktif", created_at: now, updated_at: now },
    { id: 15, office_id: 5, nama_karyawan: "Rendra Wijaya", jabatan: "AO Kredit", nib: "20241101.0502", no_ktp: "3573041409960015", tempat_lahir: "Blitar", tanggal_lahir: "1996-09-14", alamat: "Jl. Sulfat Agung No. 12, Malang", no_hp: "0812-3510-5002", jenis_kelamin: "Laki-laki", agama: "Islam", status_pernikahan: "Menikah", bank: "BCA", no_rekening: "0115421502", rekening_pribadi: "Rendra Wijaya", note: "BSM", no_kpk_bpjstk: "25019882115", no_jkn_bpjs_kes: "0001889201115", status_karyawan: "keluar", created_at: now, updated_at: now },
    { id: 16, office_id: 3, nama_karyawan: "Tania Febriani", jabatan: "Teller", nib: "20250115.0303", no_ktp: "3404124502000016", tempat_lahir: "Magelang", tanggal_lahir: "2000-02-05", alamat: "Jl. Magelang KM 6, Sleman", no_hp: "0857-2710-3003", jenis_kelamin: "Perempuan", agama: "Kristen Protestan", status_pernikahan: "Belum Menikah", bank: "Mandiri", no_rekening: "1370018892303", rekening_pribadi: "Tania Febriani", note: "BSM", no_kpk_bpjstk: "25019882116", no_jkn_bpjs_kes: "0001889201116", status_karyawan: "keluar", created_at: now, updated_at: now },
  ];
  window.localStorage.setItem(`${DB_PREFIX}employees`, JSON.stringify(employees));

  // 16 PKWT Contracts with realistic expiry mix (critical <7d, warning 8-30d, healthy >30d)
  const pkwtContracts = [
    { id: 1, employee_id: 1, pkwt_ke: 2, nomor_surat: `1501/KOTA.SEMARANG/SHRD-SPKWT/MITRA/IV/${year}`, tanggal_mulai: dateOffset(-176), durasi_bulan: 6, tanggal_selesai: dateOffset(4), upah_pokok: 3650000, uang_makan: 30000, keterangan: "Perpanjangan PKWT 2 - Segera evaluasi", created_at: now, updated_at: now },
    { id: 2, employee_id: 2, pkwt_ke: 1, nomor_surat: `1502/KOTA.SEMARANG/SHRD-SPKWT/MITRA/V/${year}`, tanggal_mulai: dateOffset(-162), durasi_bulan: 6, tanggal_selesai: dateOffset(18), upah_pokok: 3450000, uang_makan: 25000, keterangan: "Kontrak Awal PKWT 1", created_at: now, updated_at: now },
    { id: 3, employee_id: 3, pkwt_ke: 2, nomor_surat: `1503/KOTA.SEMARANG/SHRD-SPKWT/MITRA/VI/${year}`, tanggal_mulai: dateOffset(-90), durasi_bulan: 6, tanggal_selesai: dateOffset(90), upah_pokok: 4200000, uang_makan: 30000, keterangan: "PKWT 2 Analis Kredit", created_at: now, updated_at: now },
    { id: 4, employee_id: 4, pkwt_ke: 1, nomor_surat: `1504/KOTA.SEMARANG/SHRD-SPKWT/MITRA/IX/${year}`, tanggal_mulai: dateOffset(-45), durasi_bulan: 6, tanggal_selesai: dateOffset(135), upah_pokok: 3350000, uang_makan: 25000, keterangan: "Kontrak Awal PKWT 1", created_at: now, updated_at: now },
    { id: 5, employee_id: 5, pkwt_ke: 2, nomor_surat: `1505/KOTA.SURAKARTA/SHRD-SPKWT/MITRA/III/${year}`, tanggal_mulai: dateOffset(-175), durasi_bulan: 6, tanggal_selesai: dateOffset(5), upah_pokok: 3400000, uang_makan: 25000, keterangan: "Perlu persetujuan perpanjangan PKWT 3", created_at: now, updated_at: now },
    { id: 6, employee_id: 6, pkwt_ke: 1, nomor_surat: `1506/KOTA.SURAKARTA/SHRD-SPKWT/MITRA/VII/${year}`, tanggal_mulai: dateOffset(-156), durasi_bulan: 6, tanggal_selesai: dateOffset(24), upah_pokok: 3250000, uang_makan: 25000, keterangan: "Kontrak Awal PKWT 1", created_at: now, updated_at: now },
    { id: 7, employee_id: 7, pkwt_ke: 2, nomor_surat: `1507/KOTA.SURAKARTA/SHRD-SPKWT/MITRA/VIII/${year}`, tanggal_mulai: dateOffset(-75), durasi_bulan: 6, tanggal_selesai: dateOffset(105), upah_pokok: 3600000, uang_makan: 30000, keterangan: "PKWT 2 Remidial Solo Raya", created_at: now, updated_at: now },
    { id: 8, employee_id: 8, pkwt_ke: 1, nomor_surat: `1508/KAB.SLEMAN/SHRD-SPKWT/MITRA/VI/${year}`, tanggal_mulai: dateOffset(-168), durasi_bulan: 6, tanggal_selesai: dateOffset(12), upah_pokok: 3200000, uang_makan: 25000, keterangan: "Mendekati akhir kontrak bulan ini", created_at: now, updated_at: now },
    { id: 9, employee_id: 9, pkwt_ke: 1, nomor_surat: `1509/KAB.SLEMAN/SHRD-SPKWT/MITRA/X/${year}`, tanggal_mulai: dateOffset(-60), durasi_bulan: 6, tanggal_selesai: dateOffset(120), upah_pokok: 3300000, uang_makan: 25000, keterangan: "Kontrak Awal PKWT 1", created_at: now, updated_at: now },
    { id: 10, employee_id: 10, pkwt_ke: 2, nomor_surat: `1510/KOTA.SURABAYA/SHRD-SPKWT/MITRA/IV/${year}`, tanggal_mulai: dateOffset(-178), durasi_bulan: 6, tanggal_selesai: dateOffset(2), upah_pokok: 4850000, uang_makan: 35000, keterangan: "Kritis H-2 - draft PKWT 3 siap cetak", created_at: now, updated_at: now },
    { id: 11, employee_id: 11, pkwt_ke: 1, nomor_surat: `1511/KOTA.SURABAYA/SHRD-SPKWT/MITRA/IX/${year}`, tanggal_mulai: dateOffset(-85), durasi_bulan: 6, tanggal_selesai: dateOffset(95), upah_pokok: 4750000, uang_makan: 30000, keterangan: "Kontrak Awal PKWT 1", created_at: now, updated_at: now },
    { id: 12, employee_id: 12, pkwt_ke: 1, nomor_surat: `1512/KOTA.SURABAYA/SHRD-SPKWT/MITRA/XI/${year}`, tanggal_mulai: dateOffset(-35), durasi_bulan: 6, tanggal_selesai: dateOffset(145), upah_pokok: 5100000, uang_makan: 35000, keterangan: "PKWT 1 Analis Kredit Surabaya", created_at: now, updated_at: now },
    { id: 13, employee_id: 13, pkwt_ke: 1, nomor_surat: `1513/KOTA.MALANG/SHRD-SPKWT/MITRA/VIII/${year}`, tanggal_mulai: dateOffset(-154), durasi_bulan: 6, tanggal_selesai: dateOffset(26), upah_pokok: 3550000, uang_makan: 25000, keterangan: "Evaluasi kinerja cabang Malang", created_at: now, updated_at: now },
    { id: 14, employee_id: 14, pkwt_ke: 1, nomor_surat: `1514/KAB.BANYUMAS/SHRD-SPKWT/MITRA/X/${year}`, tanggal_mulai: dateOffset(-50), durasi_bulan: 6, tanggal_selesai: dateOffset(130), upah_pokok: 3150000, uang_makan: 25000, keterangan: "Kontrak Awal PKWT 1", created_at: now, updated_at: now },
    { id: 15, employee_id: 15, pkwt_ke: 1, nomor_surat: `1515/KOTA.MALANG/SHRD-SPKWT/MITRA/XI/${year}`, tanggal_mulai: dateOffset(-240), durasi_bulan: 6, tanggal_selesai: dateOffset(-60), upah_pokok: 3500000, uang_makan: 25000, keterangan: "Arsip karyawan keluar", created_at: now, updated_at: now },
    { id: 16, employee_id: 16, pkwt_ke: 1, nomor_surat: `1516/KAB.SLEMAN/SHRD-SPKWT/MITRA/I/${year}`, tanggal_mulai: dateOffset(-210), durasi_bulan: 6, tanggal_selesai: dateOffset(-30), upah_pokok: 3150000, uang_makan: 25000, keterangan: "Arsip karyawan resign", created_at: now, updated_at: now },
  ];
  window.localStorage.setItem(`${DB_PREFIX}pkwt_contracts`, JSON.stringify(pkwtContracts));

  // 2 Resignations & History
  const resignations = [
    { id: 1, employee_id: 15, kategori_keluar: "Resign", tanggal_resign: dateOffset(-25), alasan: "Pindah domisili mengikuti keluarga", keterangan_tambahan: "Exit clearance & serah terima berkas selesai", diproses_oleh: "HR Admin", created_at: now },
    { id: 2, employee_id: 16, kategori_keluar: "Habis Kontrak", tanggal_resign: dateOffset(-12), alasan: "Melanjutkan studi pascasarjana", keterangan_tambahan: "Paklaring sudah diterbitkan", diproses_oleh: "HR Admin", created_at: now },
  ];
  window.localStorage.setItem(`${DB_PREFIX}resignations`, JSON.stringify(resignations));
  window.localStorage.setItem(
    `${DB_PREFIX}resignation_history`,
    JSON.stringify(resignations.map((r) => ({ ...r, status_riwayat: "aktif_keluar" }))),
  );

  // 6 Activity Logs
  window.localStorage.setItem(
    `${DB_PREFIX}activity_logs`,
    JSON.stringify([
      { id: 1, event_type: "employee_created", entity_type: "employee", entity_id: 12, employee_name: "Kevin Chandra", employee_nib: "20251101.0403", actor: "Developer Master", summary: "Menambahkan karyawan baru KC Surabaya: Kevin Chandra (Analis Kredit)", details: "PKWT 1 - 6 bulan", created_at: now },
      { id: 2, event_type: "pkwt_renewed", entity_type: "pkwt", entity_id: 3, employee_name: "Fajar Nugroho", employee_nib: "20250615.0103", actor: "Developer Master", summary: "Perpanjangan PKWT 2 untuk Fajar Nugroho (Semarang Pusat)", details: "Durasi 6 bulan", created_at: now },
      { id: 3, event_type: "employee_resigned", entity_type: "resignation", entity_id: 16, employee_name: "Tania Febriani", employee_nib: "20250115.0303", actor: "Developer Master", summary: "Proses keluar (Habis Kontrak): Tania Febriani", details: "Paklaring diterbitkan", created_at: now },
      { id: 4, event_type: "office_updated", entity_type: "office", entity_id: 4, employee_name: "Surabaya Raya", employee_nib: "BSM-SBY", actor: "Developer Master", summary: "Target minimal manpower KC Surabaya diperbarui menjadi 4 orang", details: "Pimpinan: Hendra Gunawan", created_at: now },
      { id: 5, event_type: "employee_created", entity_type: "employee", entity_id: 14, employee_name: "Hafiz Ramadhan", employee_nib: "20251001.0601", actor: "Developer Master", summary: "Menambahkan karyawan baru KC Purwokerto: Hafiz Ramadhan", details: "AO Kredit", created_at: now },
      { id: 6, event_type: "employee_resigned", entity_type: "resignation", entity_id: 15, employee_name: "Rendra Wijaya", employee_nib: "20241101.0502", actor: "Developer Master", summary: "Proses keluar (Resign): Rendra Wijaya", details: "Exit clearance selesai", created_at: now },
    ]),
  );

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
