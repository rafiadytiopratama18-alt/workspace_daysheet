/* =========================================================
   DAYSHEET - DIRECT SUPABASE DATABASE
   ---------------------------------------------------------
   Seluruh data dibaca dan ditulis langsung ke tabel Supabase
   serta bucket daysheet-files.
========================================================= */

(function initializeDaysheetDatabase(global) {
    "use strict";

    const config = global.DAYSheetSupabaseConfig || {};
    const SUPABASE_URL = String(config.url || "").trim();
    const SUPABASE_PUBLISHABLE_KEY = String(config.publishableKey || "").trim();
    const FILE_BUCKET = "daysheet-files";
    const databaseData = {
        clients: [], projects: [], vendors: [], payments: [], vendorPayments: [],
        schedules: [], invoices: [], checklists: [], packages: [], decorations: [],
        additionalCatalog: [], bankAccounts: [], expenseCategories: [], expenses: [], vendorCatalog: [],
        documentSettings: null
    };

    let supabaseClient = null;
    let databaseReady = false;
    let databaseError = null;
    let seedSettings = false;
    let writeQueue = Promise.resolve();
    let pendingWrites = 0;
    let queuedWriteError = null;

    function validateConfiguration() {
        if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) throw new Error("URL dan publishable key Supabase belum diisi di supabase-config.js.");
        if (/your[-_ ]?supabase|your[-_ ]?(anon|publishable)|ganti/i.test(`${SUPABASE_URL} ${SUPABASE_PUBLISHABLE_KEY}`)) throw new Error("Konfigurasi Supabase masih berupa nilai contoh.");
        if (!/^https:\/\/.+\.supabase\.co\/?$/i.test(SUPABASE_URL)) throw new Error("URL Supabase tidak valid.");
        if (/^(sb_secret_|eyJ)/i.test(SUPABASE_PUBLISHABLE_KEY) && !/^sb_publishable_/i.test(SUPABASE_PUBLISHABLE_KEY)) throw new Error("Gunakan publishable key untuk browser, bukan secret/service-role key.");
    }

    function createClient() {
        validateConfiguration();
        if (!global.supabase?.createClient) throw new Error("Library Supabase belum termuat dari CDN.");
        supabaseClient = global.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
            auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false }
        });
        global.daysheetSupabase = supabaseClient;
        return supabaseClient;
    }

    function emit(name, detail = {}) { document.dispatchEvent(new CustomEvent(name, { detail })); }
    function showDatabaseError(error) {
        let banner = document.getElementById("databaseStatusBanner");
        if (!banner) {
            banner = document.createElement("div");
            banner.id = "databaseStatusBanner";
            banner.setAttribute("role", "alert");
            document.body.prepend(banner);
        }
        banner.className = "database-status-banner error";
        banner.textContent = `Database belum tersambung: ${error?.message || "Kesalahan tidak diketahui"}`;
    }
    function clearDatabaseError() { document.getElementById("databaseStatusBanner")?.remove(); }
    function describeDatabaseError(error) {
        const code = String(error?.code || "");
        const raw = [error?.message, error?.details, error?.hint].filter(Boolean).join(" ");
        if (code === "23505") {
            if (/packages_name_normalized_unique_idx/i.test(raw)) return "Nama paket tersebut sudah digunakan.";
            if (/projects_name_normalized_unique_idx/i.test(raw)) return "Nama proyek tersebut sudah digunakan.";
            if (/bank_accounts.*account_number|bank_accounts_account_number_key/i.test(raw)) return "Nomor rekening tersebut sudah digunakan.";
            if (/invoices_project_id_key/i.test(raw)) return "Proyek tersebut sudah mempunyai invoice.";
            if (/invoices_invoice_number_key/i.test(raw)) return "Nomor invoice tersebut sudah digunakan.";
            return "Data yang sama sudah tersimpan. Periksa kembali nilai yang harus unik.";
        }
        if (code === "23503") return "Data terkait tidak ditemukan atau masih dipakai oleh data lain.";
        if (code === "23514") return "Ada nilai yang tidak sesuai dengan aturan database. Periksa status, nominal, jumlah, dan tanggalnya.";
        if (code === "23502") return "Ada kolom wajib yang belum terisi.";
        if (["22007", "22008"].includes(code)) return "Format tanggal tidak valid.";
        if (code === "22P02") return "Format salah satu nilai tidak valid.";
        if (code === "42501") return "Akses database ditolak. Periksa policy RLS dan izin fungsi transaksi.";
        return String(error?.message || "Kesalahan database tidak diketahui.");
    }
    function assertResult(result, context) {
        if (result?.error) {
            const error = result.error;
            error.originalMessage = error.message;
            error.message = `${context}: ${describeDatabaseError(error)}`;
            throw error;
        }
        return result?.data || [];
    }
    function number(value) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : 0; }
    function nullable(value) { const text = String(value ?? "").trim(); return text || null; }
    function timestamp(value) {
        const parsed = value ? new Date(value) : new Date();
        return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
    }
    function childId(prefix, parentId, index) { return `${prefix}-${parentId}-${index + 1}`.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, 180); }
    function groupBy(rows, key) {
        const grouped = new Map();
        for (const row of rows || []) {
            const value = row[key];
            if (!grouped.has(value)) grouped.set(value, []);
            grouped.get(value).push(row);
        }
        return grouped;
    }
    function sorted(rows) { return [...(rows || [])].sort((a, b) => number(a.position) - number(b.position)); }
    async function selectTable(table) { return assertResult(await supabaseClient.from(table).select("*"), `Gagal membaca tabel ${table}`); }

    function isTransientDatabaseError(error) {
        const code = String(error?.code || "");
        const message = String(error?.message || "");
        return /failed to fetch|network|load failed|timeout|timed out|connection|502|503|504/i.test(message)
            || /^(08|53|57P01|PGRST000)/i.test(code);
    }
    async function callAtomicSync(collection, payload) {
        let lastError = null;
        for (let attempt = 0; attempt < 3; attempt += 1) {
            try {
                const result = await supabaseClient.rpc("daysheet_sync_collection", {
                    p_collection: collection,
                    p_payload: payload
                });
                if (!result?.error || !isTransientDatabaseError(result.error) || attempt === 2) return result;
                lastError = result.error;
            } catch (error) {
                lastError = error;
                if (!isTransientDatabaseError(error) || attempt === 2) throw error;
            }
            await new Promise(resolve => global.setTimeout(resolve, 250 * (attempt + 1)));
        }
        throw lastError || new Error("Koneksi database terputus.");
    }
    async function syncCollection(collection, payload) {
        let result;
        try {
            result = await callAtomicSync(collection, payload);
        } catch (error) {
            error.originalMessage ||= error.message;
            error.message = `Gagal menyimpan koleksi ${collection}: ${describeDatabaseError(error)}`;
            throw error;
        }
        if (result?.error && ["PGRST202", "42883"].includes(String(result.error.code || ""))) {
            result.error.message = "Fungsi transaksi database belum terpasang. Jalankan supabase/crud-integrity-fix.sql sekali di Supabase SQL Editor.";
        }
        assertResult(result, `Gagal menyimpan koleksi ${collection}`);
        return true;
    }
    async function syncTable(table, rows) {
        const currentRows = Array.isArray(rows) ? rows : [];
        return syncCollection(table, { rows: currentRows });
    }

    function enqueueWrite(label, operation) {
        if (pendingWrites === 0) queuedWriteError = null;
        pendingWrites += 1;
        emit("databaseWriteStart", { collection: label, pendingWrites });
        const task = writeQueue.catch(() => undefined).then(operation).then(result => {
            databaseError = null;
            emit("databaseSaved", { collection: label });
            return result;
        }).catch(error => {
            databaseError = error;
            queuedWriteError ||= error;
            emit("databaseError", { action: "save", collection: label, error });
            throw error;
        }).finally(() => {
            pendingWrites = Math.max(0, pendingWrites - 1);
            emit("databaseWriteEnd", { collection: label, pendingWrites });
        });
        writeQueue = task;
        task.catch(() => undefined);
        return task;
    }
    async function flushDatabaseWrites() {
        await writeQueue.catch(() => undefined);
        const error = queuedWriteError;
        queuedWriteError = null;
        if (error) throw error;
        return pendingWrites === 0;
    }

    function safeFileName(value) {
        return String(value || "file").normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-").slice(0, 100);
    }
    async function createProofUrlMap(rows) {
        const paths = [...new Set((rows || []).map(row => row?.proof_path).filter(Boolean))];
        const urls = new Map();
        if (!paths.length) return urls;
        const result = await supabaseClient.storage.from(FILE_BUCKET).createSignedUrls(paths, 3600);
        if (result.error) {
            console.warn("Gagal membuat URL bukti:", result.error);
            return urls;
        }
        (result.data || []).forEach((item, index) => {
            const path = item.path || paths[index];
            if (path && item.signedUrl) urls.set(path, item.signedUrl);
        });
        return urls;
    }
    function proofFromRow(row, proofUrls) {
        if (!row?.proof_path) return null;
        return {
            name: row.proof_name || "Bukti",
            data: proofUrls.get(row.proof_path) || "",
            path: row.proof_path,
            mimeType: row.proof_mime_type || "",
            size: number(row.proof_size)
        };
    }
    async function persistProof(record, folder) {
        const proof = record?.proof;
        if (!proof) return { proof_path: null, proof_name: null, proof_mime_type: null, proof_size: null };
        let path = nullable(proof.path);
        let mimeType = nullable(proof.mimeType);
        let size = number(proof.size) || null;
        if (/^data:/i.test(String(proof.data || ""))) {
            const blob = await fetch(proof.data).then(response => response.blob());
            mimeType = blob.type || mimeType || "application/octet-stream";
            size = blob.size;
            path = path || `${folder}/${safeFileName(record.id)}/${safeFileName(proof.name)}`;
            const upload = await supabaseClient.storage.from(FILE_BUCKET).upload(path, blob, { upsert: true, contentType: mimeType });
            if (upload.error) throw upload.error;
            const preview = await supabaseClient.storage.from(FILE_BUCKET).createSignedUrl(path, 3600);
            record.proof = { ...proof, path, data: preview.error ? "" : preview.data.signedUrl, mimeType, size };
        }
        return { proof_path: path, proof_name: nullable(proof.name), proof_mime_type: mimeType, proof_size: size };
    }

    async function loadDatabase() {
        databaseReady = false;
        databaseError = null;
        try {
            if (!supabaseClient) createClient();
            const names = [
                "clients", "packages", "package_venues", "package_categories", "package_services", "decorations", "decoration_items",
                "additional_catalog", "vendor_catalog", "bank_accounts", "document_settings", "expense_categories", "projects", "project_packages",
                "project_decorations", "project_decoration_items", "project_additionals", "client_payments", "invoices",
                "project_vendors", "vendor_items", "vendor_payments", "expenses", "schedules"
            ];
            const values = await Promise.all(names.map(selectTable));
            const tables = Object.fromEntries(names.map((name, index) => [name, values[index]]));
            const proofUrls = await createProofUrlMap([
                ...tables.client_payments,
                ...tables.vendor_payments,
                ...tables.expenses,
                ...tables.document_settings.map(row => ({ ...row, proof_path: row.signature_path }))
            ]);

            const packageVenues = groupBy(tables.package_venues, "package_id");
            const packageCategories = groupBy(tables.package_categories, "package_id");
            const packageServices = groupBy(tables.package_services, "package_id");
            databaseData.packages = tables.packages.map(row => ({
                id: row.id, name: row.name, type: row.package_type, price: number(row.base_price), priceMode: row.price_mode,
                cateringPortions: number(row.catering_portions), venueMode: row.venue_mode, venueSharedPrice: number(row.venue_shared_price),
                venues: sorted(packageVenues.get(row.id)).map(item => ({ name: item.name, price: number(item.price) })),
                categoryMode: row.category_mode,
                packageCategories: sorted(packageCategories.get(row.id)).map(item => ({ name: item.name, price: number(item.price) })),
                description: row.description || "", services: sorted(packageServices.get(row.id)).map(item => item.service_name),
                exclusions: row.exclusions || "", active: row.active !== false, createdAt: row.created_at, updatedAt: row.updated_at
            }));

            const decorationItems = groupBy(tables.decoration_items, "decoration_id");
            databaseData.decorations = tables.decorations.map(row => ({
                id: row.id, name: row.name, price: number(row.price), width: row.width || "", description: row.description || "",
                items: sorted(decorationItems.get(row.id)).map(item => item.item_name), active: row.active !== false,
                createdAt: row.created_at, updatedAt: row.updated_at
            }));
            databaseData.additionalCatalog = tables.additional_catalog.map(row => ({
                id: row.id, name: row.name, category: row.category, pricing: "per_unit", price: number(row.price), unit: row.unit === "m" ? "meter" : row.unit,
                notes: row.notes || "", active: row.active !== false, createdAt: row.created_at, updatedAt: row.updated_at
            }));
            databaseData.vendorCatalog = tables.vendor_catalog.map(row => ({
                id: row.id, name: row.name, contact: row.contact || "", active: row.active !== false,
                createdAt: row.created_at, updatedAt: row.updated_at
            }));
            databaseData.bankAccounts = tables.bank_accounts.map(row => ({
                id: row.id, bankName: row.bank_name, accountNumber: row.account_number, accountHolder: row.account_holder,
                active: row.active !== false, createdAt: row.created_at, updatedAt: row.updated_at
            }));
            const documentRow = tables.document_settings[0] || null;
            databaseData.documentSettings = documentRow ? {
                id: "default",
                address: documentRow.address || "",
                phone: documentRow.phone || "",
                email: documentRow.email || "",
                signerName: documentRow.signer_name || "",
                footerNote: documentRow.footer_note || "",
                signature: documentRow.signature_path ? {
                    name: documentRow.signature_name || "Tanda tangan",
                    data: proofUrls.get(documentRow.signature_path) || "",
                    path: documentRow.signature_path,
                    mimeType: documentRow.signature_mime_type || "",
                    size: number(documentRow.signature_size)
                } : null,
                createdAt: documentRow.created_at,
                updatedAt: documentRow.updated_at
            } : null;
            databaseData.expenseCategories = tables.expense_categories.map(row => ({
                id: row.id, name: row.name, active: row.active !== false, createdAt: row.created_at, updatedAt: row.updated_at
            }));
            databaseData.clients = tables.clients.map(row => ({
                id: row.id, name: row.name, phone: row.phone, email: row.email || "", address: row.address || "",
                status: "aktif", createdAt: row.created_at, updatedAt: row.updated_at
            }));

            const projectPackages = groupBy(tables.project_packages, "project_id");
            const projectDecorations = groupBy(tables.project_decorations, "project_id");
            const projectDecorationItems = groupBy(tables.project_decoration_items, "project_decoration_id");
            const projectAdditionals = groupBy(tables.project_additionals, "project_id");
            databaseData.projects = tables.projects.map(row => {
                const packages = sorted(projectPackages.get(row.id)).map(item => ({
                    packageId: item.package_id || "", name: item.package_name, type: item.package_type || "legacy", optionType: item.option_type || "",
                    optionName: item.option_name || "", venueName: item.venue_name || "", categoryName: item.category_name || "",
                    cateringPortions: number(item.catering_portions), price: number(item.price)
                }));
                const decorations = sorted(projectDecorations.get(row.id)).map(item => ({
                    decorationId: item.decoration_id || "", name: item.decoration_name, width: item.width || "", price: number(item.price),
                    items: sorted(projectDecorationItems.get(item.id)).map(detail => detail.item_name)
                }));
                const additionals = sorted(projectAdditionals.get(row.id)).map(item => ({
                    catalogId: item.catalog_id || "", source: item.source, name: item.name, category: item.category || "",
                    quantity: number(item.quantity), qty: number(item.quantity), unit: item.unit, pricing: "per_unit",
                    unitPrice: number(item.unit_price), amount: number(item.amount),
                    description: item.description == null ? null : String(item.description)
                }));
                return {
                    id: row.id, clientId: row.client_id, name: row.name, event: row.event_name || "", eventDate: row.event_date || "",
                    location: row.location || "", locationLatitude: row.location_latitude == null ? null : number(row.location_latitude),
                    locationLongitude: row.location_longitude == null ? null : number(row.location_longitude),
                    locationPlaceId: row.location_place_id || "", locationMapsUrl: row.location_maps_url || "",
                    eventStatus: row.event_status,
                    cancellation: row.event_status === "cancel" ? { mode: row.cancellation_mode || "none", refundAmount: number(row.client_refund_amount), refundDate: row.client_refund_date || "" } : null,
                    packages, package: packages.map(item => item.name).join(", "), packagePrice: packages.reduce((total, item) => total + number(item.price), 0),
                    decorations, decorationPrice: decorations.reduce((total, item) => total + number(item.price), 0), additionals,
                    discount: number(row.discount), total: number(row.total_amount), packageIncludes: row.package_includes || "",
                    decorationIncludes: row.decoration_includes || "", additionalIncludes: row.additional_includes || "",
                    includes: [row.package_includes, row.decoration_includes, row.additional_includes].filter(Boolean).join("\n\n"),
                    notes: row.notes || "", createdAt: row.created_at, updatedAt: row.updated_at
                };
            });
            for (const client of databaseData.clients) {
                const linked = databaseData.projects.find(project => project.clientId === client.id);
                client.status = linked?.eventStatus || "aktif";
            }

            databaseData.payments = tables.client_payments.map(row => ({
                id: row.id, projectId: row.project_id, date: row.payment_date, type: row.payment_type, amount: number(row.amount),
                method: row.payment_method || "", notes: row.notes || "", proof: proofFromRow(row, proofUrls), createdAt: row.created_at, updatedAt: row.updated_at
            }));
            databaseData.invoices = tables.invoices.map(row => ({
                id: row.id, projectId: row.project_id, number: row.invoice_number, date: String(row.created_at || "").slice(0, 10),
                dueDate: row.due_date || "", notes: row.notes || "", createdAt: row.created_at, updatedAt: row.updated_at
            }));

            const vendorItems = groupBy(tables.vendor_items, "project_vendor_id");
            databaseData.vendors = tables.project_vendors.map(row => ({
                id: row.id, projectId: row.project_id, vendorMasterId: row.vendor_id || "", name: row.vendor_name,
                items: sorted(vendorItems.get(row.id)).map(item => ({ name: item.item_name, unit: item.unit, qty: number(item.quantity), unitPrice: number(item.unit_price) })),
                discount: number(row.discount), cost: number(row.total_cost),
                cancellation: row.cancellation_mode ? { mode: row.cancellation_mode, amount: number(row.cancellation_amount), date: row.cancellation_date || "" } : null,
                notes: row.notes || "", createdAt: row.created_at, updatedAt: row.updated_at
            }));
            databaseData.vendorPayments = tables.vendor_payments.map(row => ({
                id: row.id, vendorId: row.project_vendor_id, date: row.payment_date, type: row.payment_type, amount: number(row.amount),
                method: row.payment_method || "", notes: row.notes || "", proof: proofFromRow(row, proofUrls), createdAt: row.created_at, updatedAt: row.updated_at
            }));
            databaseData.expenses = tables.expenses.map(row => ({
                id: row.id, batchId: row.batch_id || "", date: row.expense_date, projectId: row.project_id || "",
                categoryId: row.category_id || "", categoryName: row.category_name || "", categorySource: row.category_source || "",
                description: row.description, notes: row.notes || "", amount: number(row.amount), proof: proofFromRow(row, proofUrls),
                createdAt: row.created_at, updatedAt: row.updated_at
            }));
            databaseData.schedules = tables.schedules.map(row => ({
                id: row.id, projectId: row.project_id || "", title: row.title, date: row.schedule_date, time: "",
                category: row.category || "", location: row.location || "", notes: row.notes || "", completed: row.completed === true,
                locationLatitude: row.location_latitude === null ? null : number(row.location_latitude),
                locationLongitude: row.location_longitude === null ? null : number(row.location_longitude),
                locationPlaceId: row.location_place_id || "", locationMapsUrl: row.location_maps_url || "",
                completedAt: row.completed_at || "", createdAt: row.created_at, updatedAt: row.updated_at
            }));
            databaseData.checklists = [];

            seedSettings = !databaseData.packages.length && !databaseData.decorations.length && !databaseData.additionalCatalog.length;
            databaseReady = true;
            clearDatabaseError();
            emit("databaseReady", { data: databaseData });
            console.info("[DATABASE] Seluruh tabel Supabase siap digunakan.");
            return databaseData;
        } catch (error) {
            databaseReady = false;
            databaseError = error;
            console.error("[DATABASE] Gagal memuat Supabase:", error);
            showDatabaseError(error);
            emit("databaseError", { action: "load", error });
            throw error;
        }
    }

    function saveClients(items) {
        return enqueueWrite("clients", () => syncTable("clients", items.map(item => ({
            id: item.id, name: item.name, phone: item.phone, email: nullable(item.email), address: nullable(item.address),
            created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
        }))));
    }
    function savePackages(items) {
        return enqueueWrite("packages", async () => {
            const rows = items.map(item => ({
                id: item.id, name: item.name, package_type: item.type || "all_inclusive", price_mode: item.priceMode || "fixed",
                base_price: number(item.price), catering_portions: number(item.cateringPortions), venue_mode: item.venueMode || "none",
                venue_shared_price: number(item.venueSharedPrice), category_mode: item.categoryMode || "none",
                description: nullable(item.description), exclusions: nullable(item.exclusions), active: item.active !== false,
                created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
            }));
            const venueRows = items.flatMap(item => (item.venues || []).map((venue, index) => ({
                id: childId("PKGV", item.id, index), package_id: item.id, name: venue.name, price: number(venue.price) || null, position: index
            })));
            const categoryRows = items.flatMap(item => (item.packageCategories || []).map((category, index) => ({
                id: childId("PKGC", item.id, index), package_id: item.id, name: category.name, price: number(category.price), position: index
            })));
            const serviceRows = items.flatMap(item => (item.services || []).map((service, index) => ({
                id: childId("PKGS", item.id, index), package_id: item.id, service_name: service, position: index
            })));
            return syncCollection("packages", {
                parents: rows,
                venues: venueRows,
                categories: categoryRows,
                services: serviceRows
            });
        });
    }
    function saveDecorations(items) {
        return enqueueWrite("decorations", async () => {
            const rows = items.map(item => ({
                id: item.id, name: item.name, price: number(item.price), width: nullable(item.width), description: nullable(item.description),
                active: item.active !== false, created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
            }));
            const itemRows = items.flatMap(item => (item.items || []).map((name, index) => ({
                id: childId("DECI", item.id, index), decoration_id: item.id, item_name: name, position: index
            })));
            return syncCollection("decorations", { parents: rows, items: itemRows });
        });
    }
    function saveAdditionalCatalog(items) {
        return enqueueWrite("additionalCatalog", () => syncTable("additional_catalog", items.map(item => ({
            id: item.id, name: item.name, category: item.category || "Lainnya", pricing: "per_unit",
            price: number(item.price), unit: item.unit || "pcs", notes: nullable(item.notes), active: item.active !== false,
            created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
        }))));
    }
    function saveVendorCatalog(items) {
        return enqueueWrite("vendorCatalog", () => syncTable("vendor_catalog", items.map(item => ({
            id: item.id, name: item.name, contact: nullable(item.contact), active: item.active !== false,
            created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
        }))));
    }
    function saveBankAccounts(items) {
        return enqueueWrite("bankAccounts", () => syncTable("bank_accounts", items.map(item => ({
            id: item.id, bank_name: item.bankName, account_number: item.accountNumber, account_holder: item.accountHolder,
            active: item.active !== false, created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
        }))));
    }
    function saveDocumentSettings(settings) {
        return enqueueWrite("documentSettings", async () => {
            const record = { id: "default", proof: settings?.signature || null };
            const signature = await persistProof(record, "document-settings");
            if (settings && record.proof) settings.signature = record.proof;
            return syncTable("document_settings", [{
                id: "default",
                address: nullable(settings?.address),
                phone: nullable(settings?.phone),
                email: nullable(settings?.email),
                signer_name: nullable(settings?.signerName),
                footer_note: nullable(settings?.footerNote),
                signature_path: signature.proof_path,
                signature_name: signature.proof_name,
                signature_mime_type: signature.proof_mime_type,
                signature_size: signature.proof_size,
                created_at: timestamp(settings?.createdAt),
                updated_at: timestamp(settings?.updatedAt)
            }]);
        });
    }
    function saveExpenseCategories(items) {
        return enqueueWrite("expenseCategories", () => syncTable("expense_categories", items.map(item => ({
            id: item.id, name: item.name, active: item.active !== false, created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
        }))));
    }

    async function mapExpenseRows(items) {
        const rows = [];
        for (const item of items) rows.push({
            id: item.id, batch_id: nullable(item.batchId), expense_date: item.date, project_id: nullable(item.projectId),
            category_id: nullable(item.categoryId), category_name: nullable(item.categoryName), category_source: nullable(item.categorySource),
            description: item.description, notes: nullable(item.notes), amount: number(item.amount),
            ...(await persistProof(item, "expenses")), created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
        });
        return rows;
    }

    function saveExpenseCategoriesWithExpenses(categories, expenses) {
        return enqueueWrite("expenseCategories", async () => {
            const categoryRows = categories.map(item => ({
                id: item.id, name: item.name, active: item.active !== false,
                created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
            }));
            const expenseRows = await mapExpenseRows(expenses);
            return syncCollection("expense_categories_with_expenses", {
                categories: categoryRows,
                expenses: expenseRows
            });
        });
    }

    function saveProjects(items) {
        return enqueueWrite("projects", async () => {
            const masterPackageIds = new Set(databaseData.packages.map(item => item.id));
            const masterDecorationIds = new Set(databaseData.decorations.map(item => item.id));
            const masterAdditionalIds = new Set(databaseData.additionalCatalog.map(item => item.id));
            const rows = items.map(item => {
                const canceled = item.eventStatus === "cancel";
                return {
                    id: item.id, client_id: item.clientId, name: item.name, event_name: nullable(item.event), event_date: nullable(item.eventDate),
                    location: nullable(item.location), location_latitude: item.locationLatitude == null ? null : number(item.locationLatitude),
                    location_longitude: item.locationLongitude == null ? null : number(item.locationLongitude),
                    location_place_id: nullable(item.locationPlaceId), location_maps_url: nullable(item.locationMapsUrl),
                    event_status: item.eventStatus || "aktif", discount: number(item.discount), total_amount: number(item.total),
                    package_includes: nullable(item.packageIncludes), decoration_includes: nullable(item.decorationIncludes),
                    additional_includes: nullable(item.additionalIncludes), notes: nullable(item.notes),
                    cancellation_mode: canceled ? (item.cancellation?.mode || "none") : null,
                    client_refund_amount: canceled ? number(item.cancellation?.refundAmount) : 0,
                    client_refund_date: canceled ? nullable(item.cancellation?.refundDate) : null,
                    created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
                };
            });
            const packageRows = items.flatMap(project => (project.packages || []).map((item, index) => ({
                id: childId("PRJP", project.id, index), project_id: project.id,
                package_id: masterPackageIds.has(item.packageId) ? item.packageId : null,
                package_name: item.name, package_type: nullable(item.type), option_type: nullable(item.optionType),
                option_name: nullable(item.optionName), venue_name: nullable(item.venueName), category_name: nullable(item.categoryName),
                catering_portions: number(item.cateringPortions), price: number(item.price), position: index
            })));
            const decorationRows = [];
            const decorationItemRows = [];
            for (const project of items) {
                (project.decorations || []).forEach((item, index) => {
                    const id = childId("PRJD", project.id, index);
                    decorationRows.push({
                        id, project_id: project.id, decoration_id: masterDecorationIds.has(item.decorationId) ? item.decorationId : null,
                        decoration_name: item.name, width: nullable(item.width), price: number(item.price), position: index
                    });
                    (item.items || []).forEach((name, detailIndex) => decorationItemRows.push({
                        id: childId("PRJDI", id, detailIndex), project_decoration_id: id, item_name: name, position: detailIndex
                    }));
                });
            }
            const additionalRows = items.flatMap(project => (project.additionals || []).map((item, index) => ({
                id: childId("PRJA", project.id, index), project_id: project.id,
                catalog_id: masterAdditionalIds.has(item.catalogId) ? item.catalogId : null,
                source: item.source === "catalog" ? "catalog" : "custom", name: item.name, category: nullable(item.category),
                quantity: number(item.quantity || item.qty) || 1, unit: item.unit || "unit", pricing: "per_unit",
                unit_price: number(item.unitPrice || item.amount), amount: number(item.amount),
                description: item.description == null ? null : String(item.description), position: index
            })));
            return syncCollection("projects", {
                parents: rows,
                packages: packageRows,
                decorations: decorationRows,
                decoration_items: decorationItemRows,
                additionals: additionalRows
            });
        });
    }

    function savePayments(items) {
        return enqueueWrite("payments", async () => {
            const rows = [];
            for (const item of items) rows.push({
                id: item.id, project_id: item.projectId, payment_date: item.date, payment_type: item.type,
                amount: number(item.amount), payment_method: nullable(item.method), notes: nullable(item.notes),
                ...(await persistProof(item, "client-payments")), created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
            });
            return syncTable("client_payments", rows);
        });
    }
    function saveInvoices(items) {
        return enqueueWrite("invoices", () => syncTable("invoices", items.map(item => ({
            id: item.id, project_id: item.projectId, invoice_number: item.number, due_date: nullable(item.dueDate), notes: nullable(item.notes),
            created_at: timestamp(item.createdAt || item.date), updated_at: timestamp(item.updatedAt)
        }))));
    }
    function saveVendors(items) {
        return enqueueWrite("vendors", async () => {
            const masterIds = new Set(databaseData.vendorCatalog.map(item => item.id));
            const rows = items.map(item => ({
                id: item.id, project_id: item.projectId, vendor_id: masterIds.has(item.vendorMasterId) ? item.vendorMasterId : null,
                vendor_name: item.name, discount: number(item.discount), total_cost: number(item.cost),
                cancellation_mode: nullable(item.cancellation?.mode), cancellation_amount: number(item.cancellation?.amount),
                cancellation_date: nullable(item.cancellation?.date), notes: nullable(item.notes),
                created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
            }));
            const itemRows = items.flatMap(vendor => (vendor.items || []).map((item, index) => ({
                id: childId("VITEM", vendor.id, index), project_vendor_id: vendor.id, item_name: item.name,
                unit: item.unit, quantity: number(item.qty), unit_price: number(item.unitPrice), position: index
            })));
            return syncCollection("project_vendors", { parents: rows, items: itemRows });
        });
    }
    function saveVendorPayments(items) {
        return enqueueWrite("vendorPayments", async () => {
            const rows = [];
            for (const item of items) rows.push({
                id: item.id, project_vendor_id: item.vendorId, payment_date: item.date, payment_type: item.type,
                amount: number(item.amount), payment_method: nullable(item.method), notes: nullable(item.notes),
                ...(await persistProof(item, "vendor-payments")), created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
            });
            return syncTable("vendor_payments", rows);
        });
    }
    function saveExpenses(items) {
        return enqueueWrite("expenses", async () => {
            const rows = await mapExpenseRows(items);
            return syncTable("expenses", rows);
        });
    }
    function saveSchedules(items) {
        return enqueueWrite("schedules", () => syncTable("schedules", items.map(item => ({
            id: item.id, project_id: nullable(item.projectId), title: item.title, schedule_date: item.date,
            category: nullable(item.category), location: nullable(item.location), notes: nullable(item.notes),
            location_latitude: item.locationLatitude ?? null, location_longitude: item.locationLongitude ?? null,
            location_place_id: nullable(item.locationPlaceId), location_maps_url: nullable(item.locationMapsUrl),
            completed: item.completed === true, completed_at: item.completed ? timestamp(item.completedAt) : null,
            created_at: timestamp(item.createdAt), updated_at: timestamp(item.updatedAt)
        }))));
    }

    async function saveDatabase(data = databaseData) {
        await saveClients(data.clients);
        await savePackages(data.packages);
        await saveDecorations(data.decorations);
        await saveAdditionalCatalog(data.additionalCatalog);
        await saveVendorCatalog(data.vendorCatalog);
        await saveBankAccounts(data.bankAccounts);
        await saveDocumentSettings(data.documentSettings || {});
        await saveExpenseCategories(data.expenseCategories);
        await saveProjects(data.projects);
        await savePayments(data.payments);
        await saveInvoices(data.invoices);
        await saveVendors(data.vendors);
        await saveVendorPayments(data.vendorPayments);
        await saveExpenses(data.expenses);
        await saveSchedules(data.schedules);
        return true;
    }

    function getDatabaseData() { return databaseData; }
    function isDatabaseReady() { return databaseReady; }
    async function waitForDatabaseReady() { return databaseReady ? databaseData : global.databaseReadyPromise; }
    function shouldSeedSettingsCatalogs() { return seedSettings; }
    function markSettingsCatalogsSeeded() { seedSettings = false; }

    Object.assign(global, {
        getDatabaseData, loadDatabase, refreshDatabase: loadDatabase, saveDatabase, simpanDatabase: saveDatabase,
        simpanData: saveDatabase, saveClients, saveProjects, saveVendors, savePayments, saveVendorPayments,
        saveSchedules, saveInvoices, savePackages, saveDecorations, saveAdditionalCatalog,
        persistAdditionalCatalog: saveAdditionalCatalog, saveBankAccounts,
        persistDocumentSettings: saveDocumentSettings,
        saveExpenseCategories, saveExpenseCategoriesWithExpenses, saveExpenses, saveVendorCatalog, flushDatabaseWrites, isDatabaseReady,
        waitForDatabaseReady, tungguDatabaseReady: waitForDatabaseReady, shouldSeedSettingsCatalogs,
        markSettingsCatalogsSeeded, getDatabaseError: () => databaseError
    });
    global.databaseReadyPromise = loadDatabase();
    global.databaseReadyPromise.catch(() => undefined);
})(window);
