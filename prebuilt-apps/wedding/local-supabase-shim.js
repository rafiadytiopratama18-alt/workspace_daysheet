/**
 * 1.7 One Decoration (wedding) — Pure-Local Supabase Shim + Realistic Demo Seed
 * Drop-in replacement untuk window.supabase berbasis localStorage (tanpa koneksi server Supabase).
 */
(function initWeddingLocalSupabase(global) {
  "use strict";

  var PREFIX = "daysheet_localdb__wedding__";
  var FILE_PREFIX = "daysheet_localdb__wedding__file__";
  var SEED_FLAG = "daysheet_localdb__wedding____seeded_v2";
  var memTables = Object.create(null);
  var memFiles = Object.create(null);

  function readTable(table) {
    try {
      var raw = global.localStorage && global.localStorage.getItem(PREFIX + table);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {}
    return Array.isArray(memTables[table]) ? memTables[table].slice() : [];
  }

  function writeTable(table, rows) {
    var safeRows = Array.isArray(rows) ? rows : [];
    memTables[table] = safeRows;
    try {
      if (global.localStorage) {
        global.localStorage.setItem(PREFIX + table, JSON.stringify(safeRows));
      }
    } catch (_) {}
  }

  function dateOffset(offsetDays) {
    return new Date(Date.now() + offsetDays * 86400000).toISOString().slice(0, 10);
  }

  function seedWeddingDemoData() {
    try {
      if (global.localStorage && global.localStorage.getItem(SEED_FLAG)) return;
    } catch (_) {}

    var now = new Date().toISOString();
    var dPast25 = dateOffset(-25);
    var dPast14 = dateOffset(-14);
    var dPast7 = dateOffset(-7);
    var dPast3 = dateOffset(-3);
    var dToday = dateOffset(0);
    var dNext8 = dateOffset(8);
    var dNext18 = dateOffset(18);
    var dNext32 = dateOffset(32);
    var dNext48 = dateOffset(48);
    var dNext65 = dateOffset(65);
    var ym = dToday.slice(0, 7).replace("-", "");

    writeTable("document_settings", [
      {
        id: "default",
        address: "Jl. Raya Merr Kalijudan No. 48, Surabaya, Jawa Timur",
        phone: "0812-3400-1701",
        email: "hello@17onedecoration.id",
        signer_name: "Raka Pratama",
        footer_note: "Pembayaran resmi hanya melalui rekening terdaftar 1.7 One Decoration. Terima kasih atas kepercayaan Anda.",
        signature_path: "",
        signature_name: "",
        signature_mime_type: "",
        signature_size: 0,
        created_at: now,
        updated_at: now,
      },
    ]);

    writeTable("bank_accounts", [
      { id: "BANK-01", bank_name: "BCA", account_number: "0882345678", account_holder: "CV Satu Tujuh Dekorasi", active: true, created_at: now, updated_at: now },
      { id: "BANK-02", bank_name: "Mandiri", account_number: "1420098765432", account_holder: "CV Satu Tujuh Dekorasi", active: true, created_at: now, updated_at: now },
    ]);

    writeTable("expense_categories", [
      { id: "EXPCAT-01", name: "Bunga Segar & Foliage", active: true, created_at: now, updated_at: now },
      { id: "EXPCAT-02", name: "Crew & Instalasi Lapangan", active: true, created_at: now, updated_at: now },
      { id: "EXPCAT-03", name: "Transportasi & Sewa Truk", active: true, created_at: now, updated_at: now },
      { id: "EXPCAT-04", name: "Lighting & Properti Tambahan", active: true, created_at: now, updated_at: now },
    ]);

    writeTable("packages", [
      {
        id: "PKG-01",
        name: "All-In Ballroom Royal 500 Pax",
        package_type: "all_inclusive",
        price_mode: "fixed",
        base_price: 85000000,
        catering_portions: 500,
        venue_mode: "none",
        venue_shared_price: 0,
        category_mode: "none",
        description: "Paket lengkap resepsi ballroom hotel bintang 4/5 dengan dekorasi pelaminan 12 meter dan katering buffet.",
        exclusions: "Charge lembur venue di atas jam 22.00 WIB",
        active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "PKG-02",
        name: "Intimate Garden Wedding 200 Pax",
        package_type: "all_inclusive",
        price_mode: "fixed",
        base_price: 48000000,
        catering_portions: 200,
        venue_mode: "none",
        venue_shared_price: 0,
        category_mode: "none",
        description: "Konsep rustic garden outdoor lengkap dengan fairy light, pergola akad, dan 3 stall makanan.",
        exclusions: "Tenda cadangan hujan ber-AC",
        active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "PKG-03",
        name: "Akad & Resepsi Gedung 350 Pax",
        package_type: "all_inclusive",
        price_mode: "fixed",
        base_price: 62000000,
        catering_portions: 350,
        venue_mode: "none",
        venue_shared_price: 0,
        category_mode: "none",
        description: "Paket dekorasi gedung serbaguna, rias pengantin, dokumentasi foto video, dan MC profesional.",
        exclusions: "Biaya kebersihan gedung",
        active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "PKG-04",
        name: "Engagement & Lamaran Eksklusif",
        package_type: "decoration_only",
        price_mode: "fixed",
        base_price: 12500000,
        catering_portions: 0,
        venue_mode: "none",
        venue_shared_price: 0,
        category_mode: "none",
        description: "Backdrop lamaran custom 4 meter, bunga segar mix artificial premium, karpet, dan pencahayaan hangat.",
        exclusions: "Meja konsumsi tamu",
        active: true,
        created_at: now,
        updated_at: now,
      },
    ]);
    writeTable("package_venues", []);
    writeTable("package_categories", []);
    writeTable("package_services", [
      { id: "PKGS-PKG-01-0", package_id: "PKG-01", service_name: "Dekorasi Pelaminan 12m + Fresh Flower Full", position: 0 },
      { id: "PKGS-PKG-01-1", package_id: "PKG-01", service_name: "Katering Buffet 500 Porsi + 4 Gubukan", position: 1 },
      { id: "PKGS-PKG-01-2", package_id: "PKG-01", service_name: "MUA & Busana Pengantin + 2 Pasang Orang Tua", position: 2 },
      { id: "PKGS-PKG-02-0", package_id: "PKG-02", service_name: "Pergola Akad Outdoor + Kursi Tiffany 100 Unit", position: 0 },
      { id: "PKGS-PKG-02-1", package_id: "PKG-02", service_name: "Fairy Light Canopy & Ambient Lighting", position: 1 },
      { id: "PKGS-PKG-03-0", package_id: "PKG-03", service_name: "Pelaminan Modern Classic 8m + Lorong Masuk", position: 0 },
      { id: "PKGS-PKG-03-1", package_id: "PKG-03", service_name: "Dokumentasi Foto & Cinematic Highlight", position: 1 },
      { id: "PKGS-PKG-04-0", package_id: "PKG-04", service_name: "Backdrop Custom 4m + Welcome Sign Akrilik", position: 0 },
    ]);

    writeTable("decorations", [
      { id: "DEC-01", name: "Classic Ivory & Sage Ballroom", price: 32000000, width: "12 Meter", description: "Nuansa putih gading dan hijau sage dengan fresh rose import.", active: true, created_at: now, updated_at: now },
      { id: "DEC-02", name: "Modern Javanese Gebyok Gold", price: 28000000, width: "10 Meter", description: "Perpaduan gebyok ukir modern warna champagne dan melati ronce.", active: true, created_at: now, updated_at: now },
      { id: "DEC-03", name: "Rustic Botanical Garden", price: 19500000, width: "8 Meter", description: "Elemen kayu natural, pampas, dan rangkaian bunga pastel.", active: true, created_at: now, updated_at: now },
      { id: "DEC-04", name: "Minimalist Pastel Engagement", price: 8500000, width: "4 Meter", description: "Arch panel melengkung dengan lampu neon inisial nama.", active: true, created_at: now, updated_at: now },
    ]);
    writeTable("decoration_items", [
      { id: "DECI-DEC-01-0", decoration_id: "DEC-01", item_name: "Panggung Pelaminan 12x3m + Melamin Putih", position: 0 },
      { id: "DECI-DEC-01-1", decoration_id: "DEC-01", item_name: "6 Standing Flower Lorong + Gazebo Entrance", position: 1 },
      { id: "DECI-DEC-02-0", decoration_id: "DEC-02", item_name: "Gebyok Modern 10m + Kursi Pengantin Ukir", position: 0 },
      { id: "DECI-DEC-03-0", decoration_id: "DEC-03", item_name: "Pergola Kayu + Photo Gallery 12 Frame", position: 0 },
      { id: "DECI-DEC-04-0", decoration_id: "DEC-04", item_name: "Panel Arch 3 Layer + Karpet Permadani", position: 0 },
    ]);

    writeTable("additional_catalog", [
      { id: "ADD-01", name: "Photobooth 360 & Backdrop", category: "Hiburan", price: 3500000, unit: "paket", notes: "Durasi 3 jam unlimited video", active: true, created_at: now, updated_at: now },
      { id: "ADD-02", name: "Upgrade Full Fresh Flower", category: "Dekorasi", price: 6500000, unit: "paket", notes: "Mawar Ekuador, baby breath, hydrangea", active: true, created_at: now, updated_at: now },
      { id: "ADD-03", name: "Lighting ParLED & Fresnel", category: "Lighting", price: 2800000, unit: "set", notes: "16 unit ParLED + 4 Fresnel + operator", active: true, created_at: now, updated_at: now },
      { id: "ADD-04", name: "Kursi Tiffany Gold + Bantal", category: "Furnitur", price: 45000, unit: "unit", notes: "Minimal order 50 unit", active: true, created_at: now, updated_at: now },
      { id: "ADD-05", name: "Karpet Melamin Runway", category: "Dekorasi", price: 250000, unit: "meter", notes: "Finishing glossy putih / mirror", active: true, created_at: now, updated_at: now },
    ]);

    writeTable("vendor_catalog", [
      { id: "VNDM-01", name: "Floria Fresh Wholesale Florist", contact: "0812-3311-9001 (Bu Ratna)", active: true, created_at: now, updated_at: now },
      { id: "VNDM-02", name: "Lumina Stage & Lighting Pro", contact: "0813-5500-2211 (Pak Hendra)", active: true, created_at: now, updated_at: now },
      { id: "VNDM-03", name: "Rasa Nusantara Catering", contact: "0811-3400-8877 (Chef Arman)", active: true, created_at: now, updated_at: now },
      { id: "VNDM-04", name: "Lensa Cerita Photography", contact: "0822-4411-6655 (Dimas)", active: true, created_at: now, updated_at: now },
      { id: "VNDM-05", name: "Harmoni Acoustic Band", contact: "0857-9900-1122 (Fajar)", active: true, created_at: now, updated_at: now },
    ]);

    // 7 Realistic Clients
    writeTable("clients", [
      { id: "CLI-01", name: "Nadia Kartika & Fajar Nugroho", phone: "0812-3451-8890", email: "nadia.fajar@gmail.com", address: "Perum Citraland Cluster Taman Puspa, Surabaya", created_at: dPast25 + "T09:00:00.000Z", updated_at: now },
      { id: "CLI-02", name: "Clarissa Wijaya & Kevin Santoso", phone: "0811-3209-4412", email: "clarissa.wijaya@gmail.com", address: "Pakuwon Indah Villa Bukit Regency, Surabaya", created_at: dPast14 + "T10:30:00.000Z", updated_at: now },
      { id: "CLI-03", name: "Aulia Rahmawati & Reza Mahendra", phone: "0813-5780-1123", email: "aulia.reza@gmail.com", address: "Jl. Raya Jemursari No. 92, Surabaya", created_at: dPast14 + "T14:00:00.000Z", updated_at: now },
      { id: "CLI-04", name: "Dewi Lestari & Bagas Pratama", phone: "0857-3344-5566", email: "dewi.bagas@gmail.com", address: "Taman Pinang Indah Blok B-11, Sidoarjo", created_at: dPast7 + "T11:15:00.000Z", updated_at: now },
      { id: "CLI-05", name: "Salsabila Putri & Aldino Ramadhan", phone: "0822-4567-8910", email: "salsa.aldino@gmail.com", address: "Jl. Ijen Nirwana Residence, Malang", created_at: dPast7 + "T15:20:00.000Z", updated_at: now },
      { id: "CLI-06", name: "Meutia Zahra & Farhan Hakim", phone: "0819-8877-3344", email: "meutia.farhan@gmail.com", address: "Graha Famili Blok M-09, Surabaya Barat", created_at: dPast3 + "T10:00:00.000Z", updated_at: now },
      { id: "CLI-07", name: "Putri Ayuningtyas & Yoga Saputra", phone: "0812-9901-5520", email: "putri.yoga@gmail.com", address: "Jl. Dharmahusada Indah Timur, Surabaya", created_at: dToday + "T09:15:00.000Z", updated_at: now },
    ]);

    // 6 Projects (mix of selesai & aktif)
    writeTable("projects", [
      {
        id: "PRJ-01",
        client_id: "CLI-01",
        name: "Wedding Nadia & Fajar",
        event_name: "Akad & Resepsi Ballroom",
        event_date: dPast7,
        location: "Shangri-La Hotel Ballroom Surabaya",
        location_latitude: -7.2889,
        location_longitude: 112.7197,
        location_place_id: "",
        location_maps_url: "https://maps.google.com/?q=-7.2889,112.7197",
        event_status: "selesai",
        cancellation_mode: "",
        client_refund_amount: 0,
        client_refund_date: "",
        discount: 2000000,
        total_amount: 92300000,
        package_includes: "All-In Ballroom Royal 500 Pax",
        decoration_includes: "Classic Ivory & Sage Ballroom 12m",
        additional_includes: "Upgrade Full Fresh Flower + Lighting ParLED",
        notes: "Acara berjalan lancar, pelunasan selesai H-3.",
        created_at: dPast25 + "T09:30:00.000Z",
        updated_at: now,
      },
      {
        id: "PRJ-02",
        client_id: "CLI-02",
        name: "Wedding Clarissa & Kevin",
        event_name: "Holy Matrimony & Gala Dinner",
        event_date: dNext8,
        location: "The Westin Surabaya Grand Ballroom",
        location_latitude: -7.2896,
        location_longitude: 112.6754,
        location_place_id: "",
        location_maps_url: "https://maps.google.com/?q=-7.2896,112.6754",
        event_status: "aktif",
        cancellation_mode: "",
        client_refund_amount: 0,
        client_refund_date: "",
        discount: 0,
        total_amount: 88500000,
        package_includes: "All-In Ballroom Royal 500 Pax",
        decoration_includes: "Classic Ivory & Sage Ballroom 12m",
        additional_includes: "Photobooth 360 & Backdrop",
        notes: "Technical meeting final H-4 bersama pihak hotel.",
        created_at: dPast14 + "T11:00:00.000Z",
        updated_at: now,
      },
      {
        id: "PRJ-03",
        client_id: "CLI-03",
        name: "Wedding Aulia & Reza",
        event_name: "Akad & Resepsi Gedung",
        event_date: dNext18,
        location: "Dyandra Convention Center Surabaya",
        location_latitude: -7.2665,
        location_longitude: 112.7418,
        location_place_id: "",
        location_maps_url: "https://maps.google.com/?q=-7.2665,112.7418",
        event_status: "aktif",
        cancellation_mode: "",
        client_refund_amount: 0,
        client_refund_date: "",
        discount: 1500000,
        total_amount: 63300000,
        package_includes: "Akad & Resepsi Gedung 350 Pax",
        decoration_includes: "Modern Javanese Gebyok Gold 10m",
        additional_includes: "Lighting ParLED & Fresnel",
        notes: "Tema adat Jawa modern champagne gold.",
        created_at: dPast14 + "T15:00:00.000Z",
        updated_at: now,
      },
      {
        id: "PRJ-04",
        client_id: "CLI-04",
        name: "Garden Wedding Dewi & Bagas",
        event_name: "Intimate Outdoor Reception",
        event_date: dNext32,
        location: "Taman Dayu Golf Club & Resort Pasuruan",
        location_latitude: -7.6745,
        location_longitude: 112.6812,
        location_place_id: "",
        location_maps_url: "https://maps.google.com/?q=-7.6745,112.6812",
        event_status: "aktif",
        cancellation_mode: "",
        client_refund_amount: 0,
        client_refund_date: "",
        discount: 0,
        total_amount: 50250000,
        package_includes: "Intimate Garden Wedding 200 Pax",
        decoration_includes: "Rustic Botanical Garden 8m",
        additional_includes: "50 Unit Kursi Tiffany Gold",
        notes: "Loading dekorasi mulai H-1 pukul 18.00 WIB.",
        created_at: dPast7 + "T12:00:00.000Z",
        updated_at: now,
      },
      {
        id: "PRJ-05",
        client_id: "CLI-05",
        name: "Lamaran Salsabila & Aldino",
        event_name: "Engagement Ceremony",
        event_date: dNext48,
        location: "Grand Mercure Malang Mirama",
        location_latitude: -7.9472,
        location_longitude: 112.6403,
        location_place_id: "",
        location_maps_url: "https://maps.google.com/?q=-7.9472,112.6403",
        event_status: "aktif",
        cancellation_mode: "",
        client_refund_amount: 0,
        client_refund_date: "",
        discount: 0,
        total_amount: 12500000,
        package_includes: "Engagement & Lamaran Eksklusif",
        decoration_includes: "Minimalist Pastel Engagement 4m",
        additional_includes: "",
        notes: "Warna dominan dusty pink & ivory.",
        created_at: dPast7 + "T16:00:00.000Z",
        updated_at: now,
      },
      {
        id: "PRJ-06",
        client_id: "CLI-06",
        name: "Wedding Meutia & Farhan",
        event_name: "Akad & Resepsi Hotel",
        event_date: dNext65,
        location: "JW Marriott Hotel Surabaya",
        location_latitude: -7.2636,
        location_longitude: 112.7351,
        location_place_id: "",
        location_maps_url: "https://maps.google.com/?q=-7.2636,112.7351",
        event_status: "aktif",
        cancellation_mode: "",
        client_refund_amount: 0,
        client_refund_date: "",
        discount: 1000000,
        total_amount: 61000000,
        package_includes: "Akad & Resepsi Gedung 350 Pax",
        decoration_includes: "Classic Ivory & Sage Ballroom",
        additional_includes: "",
        notes: "Booking baru, jadwal survey venue minggu depan.",
        created_at: dPast3 + "T10:30:00.000Z",
        updated_at: now,
      },
    ]);

    writeTable("project_packages", [
      { id: "PPKG-01", project_id: "PRJ-01", package_id: "PKG-01", package_name: "All-In Ballroom Royal 500 Pax", package_type: "all_inclusive", option_type: "", option_name: "", venue_name: "", category_name: "", catering_portions: 500, price: 85000000, position: 0 },
      { id: "PPKG-02", project_id: "PRJ-02", package_id: "PKG-01", package_name: "All-In Ballroom Royal 500 Pax", package_type: "all_inclusive", option_type: "", option_name: "", venue_name: "", category_name: "", catering_portions: 500, price: 85000000, position: 0 },
      { id: "PPKG-03", project_id: "PRJ-03", package_id: "PKG-03", package_name: "Akad & Resepsi Gedung 350 Pax", package_type: "all_inclusive", option_type: "", option_name: "", venue_name: "", category_name: "", catering_portions: 350, price: 62000000, position: 0 },
      { id: "PPKG-04", project_id: "PRJ-04", package_id: "PKG-02", package_name: "Intimate Garden Wedding 200 Pax", package_type: "all_inclusive", option_type: "", option_name: "", venue_name: "", category_name: "", catering_portions: 200, price: 48000000, position: 0 },
      { id: "PPKG-05", project_id: "PRJ-05", package_id: "PKG-04", package_name: "Engagement & Lamaran Eksklusif", package_type: "decoration_only", option_type: "", option_name: "", venue_name: "", category_name: "", catering_portions: 0, price: 12500000, position: 0 },
      { id: "PPKG-06", project_id: "PRJ-06", package_id: "PKG-03", package_name: "Akad & Resepsi Gedung 350 Pax", package_type: "all_inclusive", option_type: "", option_name: "", venue_name: "", category_name: "", catering_portions: 350, price: 62000000, position: 0 },
    ]);

    writeTable("project_decorations", [
      { id: "PDEC-01", project_id: "PRJ-01", decoration_id: "DEC-01", decoration_name: "Classic Ivory & Sage Ballroom", width: "12 Meter", price: 0, position: 0 },
      { id: "PDEC-02", project_id: "PRJ-02", decoration_id: "DEC-01", decoration_name: "Classic Ivory & Sage Ballroom", width: "12 Meter", price: 0, position: 0 },
      { id: "PDEC-03", project_id: "PRJ-03", decoration_id: "DEC-02", decoration_name: "Modern Javanese Gebyok Gold", width: "10 Meter", price: 0, position: 0 },
      { id: "PDEC-04", project_id: "PRJ-04", decoration_id: "DEC-03", decoration_name: "Rustic Botanical Garden", width: "8 Meter", price: 0, position: 0 },
      { id: "PDEC-05", project_id: "PRJ-05", decoration_id: "DEC-04", decoration_name: "Minimalist Pastel Engagement", width: "4 Meter", price: 0, position: 0 },
    ]);
    writeTable("project_decoration_items", []);

    writeTable("project_additionals", [
      { id: "PADD-01", project_id: "PRJ-01", catalog_id: "ADD-02", source: "catalog", name: "Upgrade Full Fresh Flower", category: "Dekorasi", quantity: 1, unit: "paket", unit_price: 6500000, amount: 6500000, description: "Mawar import & hydrangea", position: 0 },
      { id: "PADD-02", project_id: "PRJ-01", catalog_id: "ADD-03", source: "catalog", name: "Lighting ParLED & Fresnel", category: "Lighting", quantity: 1, unit: "set", unit_price: 2800000, amount: 2800000, description: "Full ambient lighting", position: 1 },
      { id: "PADD-03", project_id: "PRJ-02", catalog_id: "ADD-01", source: "catalog", name: "Photobooth 360 & Backdrop", category: "Hiburan", quantity: 1, unit: "paket", unit_price: 3500000, amount: 3500000, description: "3 jam resepsi", position: 0 },
      { id: "PADD-04", project_id: "PRJ-03", catalog_id: "ADD-03", source: "catalog", name: "Lighting ParLED & Fresnel", category: "Lighting", quantity: 1, unit: "set", unit_price: 2800000, amount: 2800000, description: "Spot pelaminan", position: 0 },
      { id: "PADD-05", project_id: "PRJ-04", catalog_id: "ADD-04", source: "catalog", name: "Kursi Tiffany Gold + Bantal", category: "Furnitur", quantity: 50, unit: "unit", unit_price: 45000, amount: 2250000, description: "Tambahan kursi tamu VIP", position: 0 },
    ]);

    // 8 Client Payments
    writeTable("client_payments", [
      { id: "PAY-01", project_id: "PRJ-01", payment_date: dPast25, payment_type: "DP", amount: 35000000, payment_method: "Transfer BCA", notes: "DP Booking tanggal", created_at: now, updated_at: now },
      { id: "PAY-02", project_id: "PRJ-01", payment_date: dPast14, payment_type: "Pelunasan", amount: 57300000, payment_method: "Transfer BCA", notes: "Pelunasan H-7 lunas", created_at: now, updated_at: now },
      { id: "PAY-03", project_id: "PRJ-02", payment_date: dPast14, payment_type: "DP", amount: 30000000, payment_method: "Transfer BCA", notes: "DP 1 lock tanggal Westin", created_at: now, updated_at: now },
      { id: "PAY-04", project_id: "PRJ-02", payment_date: dPast3, payment_type: "Termin", amount: 35000000, payment_method: "Transfer Mandiri", notes: "Termin 2 persiapan bunga & properti", created_at: now, updated_at: now },
      { id: "PAY-05", project_id: "PRJ-03", payment_date: dPast14, payment_type: "DP", amount: 25000000, payment_method: "Transfer BCA", notes: "DP awal Dyandra", created_at: now, updated_at: now },
      { id: "PAY-06", project_id: "PRJ-04", payment_date: dPast7, payment_type: "DP", amount: 20000000, payment_method: "Transfer Mandiri", notes: "DP Garden Wedding Taman Dayu", created_at: now, updated_at: now },
      { id: "PAY-07", project_id: "PRJ-05", payment_date: dPast7, payment_type: "DP", amount: 6500000, payment_method: "Transfer BCA", notes: "DP 50% Lamaran Malang", created_at: now, updated_at: now },
      { id: "PAY-08", project_id: "PRJ-06", payment_date: dPast3, payment_type: "DP", amount: 15000000, payment_method: "Transfer BCA", notes: "Booking fee JW Marriott", created_at: now, updated_at: now },
    ]);

    // 5 Invoices
    writeTable("invoices", [
      { id: "INV-01", project_id: "PRJ-01", invoice_number: "INV/17ONE/" + ym + "/001", due_date: dPast14, notes: "Lunas penuh", created_at: dPast25 + "T10:00:00.000Z", updated_at: now },
      { id: "INV-02", project_id: "PRJ-02", invoice_number: "INV/17ONE/" + ym + "/002", due_date: dateOffset(3), notes: "Sisa pelunasan H-5 sebelum acara", created_at: dPast14 + "T11:30:00.000Z", updated_at: now },
      { id: "INV-03", project_id: "PRJ-03", invoice_number: "INV/17ONE/" + ym + "/003", due_date: dateOffset(10), notes: "Termin 2 jatuh tempo H-10", created_at: dPast14 + "T15:30:00.000Z", updated_at: now },
      { id: "INV-04", project_id: "PRJ-04", invoice_number: "INV/17ONE/" + ym + "/004", due_date: dateOffset(20), notes: "Termin 2 sebelum final technical meeting", created_at: dPast7 + "T12:30:00.000Z", updated_at: now },
      { id: "INV-05", project_id: "PRJ-05", invoice_number: "INV/17ONE/" + ym + "/005", due_date: dateOffset(35), notes: "Pelunasan sebelum loading venue", created_at: dPast7 + "T16:30:00.000Z", updated_at: now },
    ]);

    // Project Vendors & Payments
    writeTable("project_vendors", [
      { id: "PVND-01", project_id: "PRJ-01", vendor_id: "VNDM-01", vendor_name: "Floria Fresh Wholesale Florist", discount: 0, total_cost: 14500000, cancellation_mode: "", cancellation_amount: 0, cancellation_date: "", notes: "Bunga import mawar & hydrangea", created_at: now, updated_at: now },
      { id: "PVND-02", project_id: "PRJ-01", vendor_id: "VNDM-03", vendor_name: "Rasa Nusantara Catering", discount: 1000000, total_cost: 34000000, cancellation_mode: "", cancellation_amount: 0, cancellation_date: "", notes: "500 pax + 4 gubukan", created_at: now, updated_at: now },
      { id: "PVND-03", project_id: "PRJ-02", vendor_id: "VNDM-02", vendor_name: "Lumina Stage & Lighting Pro", discount: 0, total_cost: 7500000, cancellation_mode: "", cancellation_amount: 0, cancellation_date: "", notes: "Rigging & lighting ballroom Westin", created_at: now, updated_at: now },
      { id: "PVND-04", project_id: "PRJ-03", vendor_id: "VNDM-04", vendor_name: "Lensa Cerita Photography", discount: 0, total_cost: 9500000, cancellation_mode: "", cancellation_amount: 0, cancellation_date: "", notes: "Full day foto + cinematic video", created_at: now, updated_at: now },
    ]);
    writeTable("vendor_items", [
      { id: "VNDI-01", project_vendor_id: "PVND-01", item_name: "Paket Fresh Flower Ballroom 12m", unit: "paket", quantity: 1, unit_price: 14500000, position: 0 },
      { id: "VNDI-02", project_vendor_id: "PVND-02", item_name: "Buffet Wedding 500 Pax", unit: "pax", quantity: 500, unit_price: 70000, position: 0 },
      { id: "VNDI-03", project_vendor_id: "PVND-03", item_name: "Full Ballroom Lighting & Truss", unit: "set", quantity: 1, unit_price: 7500000, position: 0 },
      { id: "VNDI-04", project_vendor_id: "PVND-04", item_name: "Dokumentasi Wedding 2 Fotografer 2 Videografer", unit: "paket", quantity: 1, unit_price: 9500000, position: 0 },
    ]);
    writeTable("vendor_payments", [
      { id: "VPAY-01", project_vendor_id: "PVND-01", payment_date: dPast14, payment_type: "Pelunasan", amount: 14500000, payment_method: "Transfer BCA", notes: "Lunas florist Shangri-La", created_at: now, updated_at: now },
      { id: "VPAY-02", project_vendor_id: "PVND-02", payment_date: dPast14, payment_type: "Pelunasan", amount: 34000000, payment_method: "Transfer BCA", notes: "Lunas katering 500 pax", created_at: now, updated_at: now },
      { id: "VPAY-03", project_vendor_id: "PVND-03", payment_date: dPast3, payment_type: "DP", amount: 3500000, payment_method: "Transfer Mandiri", notes: "DP 50% lighting Westin", created_at: now, updated_at: now },
    ]);

    // 5 Operational Expenses
    writeTable("expenses", [
      { id: "EXP-01", batch_id: "", expense_date: dPast7, project_id: "PRJ-01", category_id: "EXPCAT-02", category_name: "Crew & Instalasi Lapangan", category_source: "master", description: "Upah 10 crew loading & bongkar dekorasi Shangri-La", notes: "Shift malam + konsumsi", amount: 4200000, created_at: now, updated_at: now },
      { id: "EXP-02", batch_id: "", expense_date: dPast7, project_id: "PRJ-01", category_id: "EXPCAT-03", category_name: "Transportasi & Sewa Truk", category_source: "master", description: "Sewa 2 unit truk engkel PP gudang - venue", notes: "Include BBM & tol", amount: 1850000, created_at: now, updated_at: now },
      { id: "EXP-03", batch_id: "", expense_date: dPast3, project_id: "PRJ-02", category_id: "EXPCAT-01", category_name: "Bunga Segar & Foliage", category_source: "master", description: "DP pemesanan bunga mawar putih & eucalyptus Batu", notes: "Pengiriman H-1 pagi", amount: 3200000, created_at: now, updated_at: now },
      { id: "EXP-04", batch_id: "", expense_date: dPast3, project_id: "", category_id: "EXPCAT-04", category_name: "Lighting & Properti Tambahan", category_source: "master", description: "Pembelian kain backdrop satin & oasis foam stok gudang", notes: "Stok bulanan workshop", amount: 2450000, created_at: now, updated_at: now },
      { id: "EXP-05", batch_id: "", expense_date: dToday, project_id: "PRJ-03", category_id: "EXPCAT-04", category_name: "Lighting & Properti Tambahan", category_source: "master", description: "Finishing cat ulang panel gebyok champagne gold", notes: "Persiapan acara Dyandra", amount: 1600000, created_at: now, updated_at: now },
    ]);

    // 6 Schedules
    writeTable("schedules", [
      { id: "SCH-01", project_id: "PRJ-01", title: "Bongkar & Cek Inventory Dekorasi Nadia & Fajar", schedule_date: dPast7, category: "Loading", location: "Shangri-La Hotel Surabaya", notes: "Selesai tepat waktu", completed: true, completed_at: dPast7 + "T23:30:00.000Z", location_latitude: -7.2889, location_longitude: 112.7197, location_place_id: "", location_maps_url: "", created_at: now, updated_at: now },
      { id: "SCH-02", project_id: "PRJ-02", title: "Technical Meeting Final Wedding Clarissa & Kevin", schedule_date: dateOffset(3), category: "Meeting", location: "The Westin Surabaya", notes: "Konfirmasi layout meja VIP & rundown loading", completed: false, completed_at: "", location_latitude: -7.2896, location_longitude: 112.6754, location_place_id: "", location_maps_url: "", created_at: now, updated_at: now },
      { id: "SCH-03", project_id: "PRJ-02", title: "Loading Dekorasi Ballroom Clarissa & Kevin", schedule_date: dateOffset(7), category: "Loading", location: "The Westin Surabaya Grand Ballroom", notes: "Mulai pukul 22.00 WIB dengan 12 crew", completed: false, completed_at: "", location_latitude: -7.2896, location_longitude: 112.6754, location_place_id: "", location_maps_url: "", created_at: now, updated_at: now },
      { id: "SCH-04", project_id: "PRJ-03", title: "Survey Teknis & Pengukuran Panggung Dyandra", schedule_date: dateOffset(5), category: "Survey", location: "Dyandra Convention Center", notes: "Cek titik listrik lighting & akses truk", completed: false, completed_at: "", location_latitude: -7.2665, location_longitude: 112.7418, location_place_id: "", location_maps_url: "", created_at: now, updated_at: now },
      { id: "SCH-05", project_id: "PRJ-04", title: "Fitting Warna Kain & Mockup Bunga Dewi & Bagas", schedule_date: dateOffset(12), category: "Meeting", location: "Workshop 1.7 One Decoration Merr", notes: "Review moodboard rustic garden", completed: false, completed_at: "", location_latitude: -7.2755, location_longitude: 112.7821, location_place_id: "", location_maps_url: "", created_at: now, updated_at: now },
      { id: "SCH-06", project_id: "PRJ-06", title: "Survey Ballroom & Pertemuan Awal Meutia & Farhan", schedule_date: dateOffset(6), category: "Survey", location: "JW Marriott Hotel Surabaya", notes: "Diskusi kebutuhan pelaminan & lorong masuk", completed: false, completed_at: "", location_latitude: -7.2636, location_longitude: 112.7351, location_place_id: "", location_maps_url: "", created_at: now, updated_at: now },
    ]);

    try {
      if (global.localStorage) global.localStorage.setItem(SEED_FLAG, "done");
    } catch (_) {}
  }

  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        resolve(String(reader.result || ""));
      };
      reader.onerror = function () {
        reject(reader.error || new Error("Gagal membaca file"));
      };
      reader.readAsDataURL(blob);
    });
  }

  function readFileUrl(path) {
    if (memFiles[path]) return memFiles[path];
    try {
      var raw = global.localStorage && global.localStorage.getItem(FILE_PREFIX + path);
      if (raw) {
        memFiles[path] = raw;
        return raw;
      }
    } catch (_) {}
    return "";
  }

  function writeFileUrl(path, dataUrl) {
    memFiles[path] = dataUrl;
    try {
      if (global.localStorage) {
        global.localStorage.setItem(FILE_PREFIX + path, dataUrl);
      }
    } catch (_) {}
  }

  function createQuery(table) {
    var filters = [];
    var qb = {
      select: function () {
        return qb;
      },
      eq: function (col, val) {
        filters.push(function (r) {
          return r && String(r[col]) === String(val);
        });
        return qb;
      },
      order: function () {
        return qb;
      },
      then: function (resolve, reject) {
        return Promise.resolve()
          .then(function () {
            var rows = readTable(table);
            if (filters.length) {
              rows = rows.filter(function (r) {
                return filters.every(function (fn) {
                  return fn(r);
                });
              });
            }
            return { data: rows, error: null };
          })
          .then(resolve, reject);
      },
    };
    return qb;
  }

  function handleSyncCollection(collection, payload) {
    var p = payload || {};
    if (collection === "packages") {
      writeTable("packages", p.parents || []);
      writeTable("package_venues", p.venues || []);
      writeTable("package_categories", p.categories || []);
      writeTable("package_services", p.services || []);
    } else if (collection === "decorations") {
      writeTable("decorations", p.parents || []);
      writeTable("decoration_items", p.items || []);
    } else if (collection === "projects") {
      writeTable("projects", p.parents || []);
      writeTable("project_packages", p.packages || []);
      writeTable("project_decorations", p.decorations || []);
      writeTable("project_decoration_items", p.decoration_items || []);
      writeTable("project_additionals", p.additionals || []);
    } else if (collection === "project_vendors") {
      writeTable("project_vendors", p.parents || []);
      writeTable("vendor_items", p.items || []);
    } else if (collection === "expense_categories_with_expenses") {
      writeTable("expense_categories", p.categories || []);
      writeTable("expenses", p.expenses || []);
    } else {
      writeTable(collection, p.rows || p.parents || []);
    }
    return { data: { ok: true }, error: null };
  }

  seedWeddingDemoData();

  global.DAYSheetSupabaseConfig = Object.freeze({
    url: "https://local-demo.supabase.co",
    publishableKey: "sb_publishable_daysheet_local_demo_only",
  });

  global.supabase = {
    createClient: function () {
      return {
        from: function (table) {
          return createQuery(table);
        },
        rpc: function (fnName, params) {
          return Promise.resolve().then(function () {
            if (fnName === "daysheet_sync_collection") {
              return handleSyncCollection(params && params.p_collection, params && params.p_payload);
            }
            return { data: null, error: null };
          });
        },
        storage: {
          from: function () {
            return {
              upload: function (path, blob) {
                return blobToDataUrl(blob)
                  .then(function (dataUrl) {
                    writeFileUrl(path, dataUrl);
                    return { data: { path: path }, error: null };
                  })
                  .catch(function (err) {
                    return { data: null, error: err };
                  });
              },
              createSignedUrl: function (path) {
                return Promise.resolve({
                  data: { signedUrl: readFileUrl(path) },
                  error: null,
                });
              },
              createSignedUrls: function (paths) {
                var list = (Array.isArray(paths) ? paths : []).map(function (p) {
                  return { path: p, signedUrl: readFileUrl(p) };
                });
                return Promise.resolve({ data: list, error: null });
              },
              remove: function (paths) {
                (Array.isArray(paths) ? paths : []).forEach(function (p) {
                  delete memFiles[p];
                  try {
                    if (global.localStorage) global.localStorage.removeItem(FILE_PREFIX + p);
                  } catch (_) {}
                });
                return Promise.resolve({ data: [], error: null });
              },
            };
          },
        },
      };
    },
  };
})(window);
