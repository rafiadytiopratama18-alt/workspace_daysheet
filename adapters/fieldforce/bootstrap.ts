/**
 * FieldForce Hub — Pure-Local Bootstrap Adapter
 * Di-inject otomatis saat build oleh Daysheet Portofolio tanpa menyentuh source git upstream.
 * - Men-seed akun demo (7 role) & pengaturan awal ke database lokal (hanya saat kosong)
 * - Meng-intercept /api/media/* agar penyimpanan foto/dokumen tetap 100% lokal (IndexedDB) tanpa error jaringan
 */

const DB_PREFIX = "daysheet_localdb__fieldforce_hub__";
const SEED_FLAG = "daysheet_localdb__fieldforce_hub____seeded_v1";

function seedFieldForceLocalDb() {
  if (typeof window === "undefined" || !window.localStorage) return;
  if (localStorage.getItem(SEED_FLAG)) return;

  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  const profilesKey = `${DB_PREFIX}profiles`;
  if (!localStorage.getItem(profilesKey)) {
    const defaultProfiles = [
      {
        id: "11111111-1111-4111-8111-111111111101",
        user_code: "master.all",
        username: "administrator",
        password: "123",
        full_name: "Administrator",
        account_level: "master",
        operational_role: "FC",
        division_code: "FC",
        area_code: "Nasional",
        position: "Administrator",
        phone: "0812-3456-7890",
        gender: "Laki-laki",
        address: "Head Office Daysheet — Nasional",
        maps_url: "https://maps.google.com/?q=-7.2575,112.7521",
        join_date: "01/01/2025",
        active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "11111111-1111-4111-8111-111111111102",
        user_code: "field.coordinator",
        username: "fc",
        password: "123",
        full_name: "Siti Firdaus",
        account_level: "user",
        operational_role: "FC",
        division_code: "FC",
        area_code: "East Java Bali Nusra",
        position: "Field Coordinator",
        phone: "0812-1000-2002",
        gender: "Perempuan",
        address: "Surabaya, Jawa Timur",
        maps_url: "https://maps.google.com/?q=-7.2575,112.7521",
        join_date: "15/02/2025",
        active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "11111111-1111-4111-8111-111111111103",
        user_code: "GSKMD320",
        username: "md",
        password: "123",
        full_name: "Muhamad Faizal Kako Djata",
        account_level: "user",
        operational_role: "MD",
        division_code: "MD",
        area_code: "Denpasar",
        position: "Merchandiser",
        phone: "0812-1000-2003",
        gender: "Laki-laki",
        address: "Denpasar, Bali",
        maps_url: "https://maps.google.com/?q=-8.6705,115.2126",
        join_date: "10/03/2025",
        active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "11111111-1111-4111-8111-111111111104",
        user_code: "GSKMD342",
        username: "mdps",
        password: "123",
        full_name: "Sindy Ayu Rahmawati",
        account_level: "user",
        operational_role: "MDPS",
        division_code: "MDPS",
        area_code: "Surabaya",
        position: "MD Product Specialist",
        phone: "0812-1000-2004",
        gender: "Perempuan",
        address: "Surabaya, Jawa Timur",
        maps_url: "https://maps.google.com/?q=-7.2658,112.7341",
        join_date: "12/03/2025",
        active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "11111111-1111-4111-8111-111111111105",
        user_code: "34Q4001",
        username: "salesman",
        password: "123",
        full_name: "Mochamad Hanif Aziz",
        account_level: "user",
        operational_role: "Salesman",
        division_code: "SALES",
        area_code: "Surabaya",
        position: "Sales Representative",
        phone: "0812-1000-2005",
        gender: "Laki-laki",
        address: "Surabaya, Jawa Timur",
        maps_url: "https://maps.google.com/?q=-7.2892,112.7185",
        join_date: "01/04/2025",
        active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "11111111-1111-4111-8111-111111111106",
        user_code: "TS1",
        username: "ts",
        password: "123",
        full_name: "TS Surabaya & Sekitar",
        account_level: "user",
        operational_role: "TS",
        division_code: "TS",
        area_code: "Surabaya",
        position: "Territory Sales",
        phone: "0812-1000-2006",
        gender: "Laki-laki",
        address: "Surabaya, Jawa Timur",
        maps_url: "https://maps.google.com/?q=-7.2504,112.7688",
        join_date: "05/04/2025",
        active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "11111111-1111-4111-8111-111111111107",
        user_code: "KAM1",
        username: "kam",
        password: "123",
        full_name: "Bayu Maki (NAM)",
        account_level: "user",
        operational_role: "KAM",
        division_code: "KAM",
        area_code: "Nasional",
        position: "Key Account Manager",
        phone: "0812-1000-2007",
        gender: "Laki-laki",
        address: "Jakarta / Nasional",
        maps_url: "https://maps.google.com/?q=-6.2088,106.8456",
        join_date: "01/05/2025",
        active: true,
        created_at: now,
        updated_at: now,
      },
    ];
    localStorage.setItem(profilesKey, JSON.stringify(defaultProfiles));
  }

  const settingsKey = `${DB_PREFIX}attendance_settings`;
  if (!localStorage.getItem(settingsKey)) {
    localStorage.setItem(
      settingsKey,
      JSON.stringify([
        {
          setting_key: "default",
          setting_name: "Aturan Presensi Standar (Lokal)",
          work_start_time: "08:00:00",
          safe_grace_minutes: 5,
          alert_threshold_minutes: 15,
          warning_threshold_minutes: 30,
          is_active: true,
          description: "Mode Pure-Local Daysheet Portofolio",
          updated_by: "Administrator",
          updated_at: now,
        },
      ]),
    );
  }

  const attendanceKey = `${DB_PREFIX}attendance_records`;
  if (!localStorage.getItem(attendanceKey)) {
    localStorage.setItem(
      attendanceKey,
      JSON.stringify([
        {
          id: "22222222-2222-4222-8222-222222222201",
          user_id: "11111111-1111-4111-8111-111111111103",
          user_code: "GSKMD320",
          user_name: "Muhamad Faizal Kako Djata",
          work_date: today,
          check_in_at: `${today}T07:52:00+07:00`,
          latitude: -8.6705,
          longitude: 115.2126,
          status: "great",
          notes: "Check-in toko modern outlet Denpasar (Demo Lokal)",
          division_code: "MD",
          area_code: "Denpasar",
          created_at: now,
          updated_at: now,
        },
        {
          id: "22222222-2222-4222-8222-222222222202",
          user_id: "11111111-1111-4111-8111-111111111104",
          user_code: "GSKMD342",
          user_name: "Sindy Ayu Rahmawati",
          work_date: today,
          check_in_at: `${today}T08:01:00+07:00`,
          latitude: -7.2658,
          longitude: 112.7341,
          status: "safe",
          notes: "Display produk & edukasi SPG Surabaya (Demo Lokal)",
          division_code: "MDPS",
          area_code: "Surabaya",
          created_at: now,
          updated_at: now,
        },
        {
          id: "22222222-2222-4222-8222-222222222203",
          user_id: "11111111-1111-4111-8111-111111111105",
          user_code: "34Q4001",
          user_name: "Mochamad Hanif Aziz",
          work_date: today,
          check_in_at: `${today}T07:58:00+07:00`,
          latitude: -7.2892,
          longitude: 112.7185,
          status: "great",
          notes: "Kunjungan rute salesman Surabaya Barat (Demo Lokal)",
          division_code: "SALES",
          area_code: "Surabaya",
          created_at: now,
          updated_at: now,
        },
      ]),
    );
  }

  localStorage.setItem(SEED_FLAG, "done");
}

function installLocalMediaFetchInterceptor() {
  if (typeof window === "undefined" || typeof window.fetch !== "function") return;
  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    let pathname = "";
    try {
      pathname = new URL(rawUrl, window.location.origin).pathname;
    } catch {
      pathname = rawUrl;
    }

    // Intercept Cloudflare R2 /api/media/* calls so FieldForceHub falls back cleanly to local IndexedDB
    if (pathname.startsWith("/api/media/")) {
      if (pathname === "/api/media/health") {
        return new Response(JSON.stringify({ ok: true, mode: "pure-local-indexeddb" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      const method = (init?.method || (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET")).toUpperCase();
      if (method === "DELETE") {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      // Return 503 silently so uploadMediaToR2 cleanly returns null and keeps local media:// key in IndexedDB
      return new Response(JSON.stringify({ ok: false, mode: "pure-local" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    }

    return originalFetch(input, init);
  };
}

seedFieldForceLocalDb();
installLocalMediaFetchInterceptor();
