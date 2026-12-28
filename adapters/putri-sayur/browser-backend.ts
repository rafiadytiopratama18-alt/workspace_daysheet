/**
 * Putri Sayur (Segar ERP) — Pure-Local In-Browser API Bridge
 * Menggantikan server Express/Cloudflare Pages Functions + Supabase dengan
 * penyimpanan 100% lokal di browser (localStorage).
 */

const STATE_KEY = "daysheet_localdb__putri_sayur__state";
const TX_KEY = "daysheet_localdb__putri_sayur__tx";
const BACKUPS_KEY = "daysheet_localdb__putri_sayur__backups";

const COLLECTIONS = new Set([
  "units",
  "products",
  "departments",
  "customers",
  "customerPrices",
  "suppliers",
  "users",
  "pics",
  "paymentMethods",
  "orders",
  "payments",
  "purchases",
  "supplierPayments",
  "expenses",
  "opnames",
]);

function uuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function createDemoState() {
  const today = todayISO();
  return {
    profile: {
      storeName: "Bfor Parama Goods",
      tagline: "Supplier Sayur & Buah Segar",
      logoUrl: "/store-logo-default.svg",
      address: "Pasar Induk Kramat Jati, Jakarta Timur",
      phone: "0812-8800-9911",
      email: "halo@bforparamagoods.id",
      bankInfo: "BCA 1234567890 a.n. Bfor Parama Goods",
      signerName: "Parama Goods",
      signerTitle: "Owner",
      initialCapital: 50000000,
      initialCapitalDate: today,
    },
    users: [
      {
        id: "ps-user-master",
        username: "master",
        password: "master123",
        fullName: "Master Bfor Parama Goods",
        role: "Master",
        isActive: true,
      },
      {
        id: "ps-user-admin",
        username: "admin",
        password: "admin123",
        fullName: "Admin Operasional",
        role: "Admin",
        isActive: true,
      },
    ],
    units: [
      { id: "u-kg", name: "kg", description: "Kilogram" },
      { id: "u-ikat", name: "ikat", description: "Ikat sayur" },
      { id: "u-pack", name: "pack", description: "Kemasan pack" },
      { id: "u-pcs", name: "pcs", description: "Satuan buah" },
    ],
    products: [
      {
        id: "p-bayam",
        code: "SYR-001",
        name: "Bayam Hijau Segar",
        category: "Sayur",
        unit: "ikat",
        catalogPrice: 4500,
        referenceBuyPrice: 3000,
        minStock: 20,
      },
      {
        id: "p-wortel",
        code: "SYR-002",
        name: "Wortel Brastagi",
        category: "Sayur",
        unit: "kg",
        catalogPrice: 16000,
        referenceBuyPrice: 12000,
        minStock: 15,
      },
      {
        id: "p-tomat",
        code: "SYR-003",
        name: "Tomat Merah Super",
        category: "Sayur",
        unit: "kg",
        catalogPrice: 18000,
        referenceBuyPrice: 13500,
        minStock: 15,
      },
      {
        id: "p-cabai",
        code: "SYR-004",
        name: "Cabai Rawit Merah",
        category: "Sayur",
        unit: "kg",
        catalogPrice: 58000,
        referenceBuyPrice: 47000,
        minStock: 5,
      },
      {
        id: "p-jeruk",
        code: "BH-001",
        name: "Jeruk Santang Madu",
        category: "Buah",
        unit: "kg",
        catalogPrice: 34000,
        referenceBuyPrice: 26000,
        minStock: 10,
      },
    ],
    departments: [
      { id: "dept-kitchen", name: "Main Kitchen", description: "Dapur utama" },
      { id: "dept-pantry", name: "Pantry & Beverage", description: "Minuman & buah" },
    ],
    customers: [
      {
        id: "cust-hotel",
        name: "Hotel Grand Nusantara",
        defaultDepartment: "Main Kitchen",
        departments: ["Main Kitchen", "Pantry & Beverage"],
        phone: "021-5551200",
        address: "Jl. Sudirman No. 45, Jakarta",
      },
      {
        id: "cust-resto",
        name: "Resto Sari Rasa",
        defaultDepartment: "Main Kitchen",
        departments: ["Main Kitchen"],
        phone: "021-5559800",
        address: "Jl. Kemang Selatan No. 18, Jakarta",
      },
    ],
    customerPrices: [],
    suppliers: [
      {
        id: "sup-kramat",
        name: "Lapak Tani Kramat Jati",
        address: "Los C-14 Pasar Induk Kramat Jati",
        phone: "0813-2200-4455",
        contactPerson: "Pak Hendra",
      },
    ],
    pics: [
      { id: "pic-1", name: "Rizky", role: "Belanja Pasar", phone: "0812-3311-0099" },
      { id: "pic-2", name: "Andi", role: "Driver Pengiriman", phone: "0812-3311-0088" },
    ],
    paymentMethods: [
      {
        id: "pm-kas",
        name: "Kas Tunai",
        type: "cash",
        openingBalance: 15000000,
        openingBalanceDate: today,
      },
      {
        id: "pm-bca",
        name: "Transfer BCA",
        type: "bank",
        accountInfo: "BCA 1234567890",
        openingBalance: 35000000,
        openingBalanceDate: today,
      },
    ],
    orders: [],
    payments: [],
    purchases: [],
    supplierPayments: [],
    expenses: [],
    opnames: [],
  };
}

let stateVersion = 1;

function loadState(): any {
  try {
    const raw = window.localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.profile && Array.isArray(parsed.users)) {
        for (const col of COLLECTIONS) {
          if (!Array.isArray(parsed[col])) parsed[col] = [];
        }
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  const initial = createDemoState();
  saveState(initial);
  return initial;
}

function saveState(state: any): void {
  stateVersion += 1;
  try {
    window.localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function loadTxLog(): any[] {
  try {
    const raw = window.localStorage.getItem(TX_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

function saveTxLog(list: any[]): void {
  try {
    window.localStorage.setItem(TX_KEY, JSON.stringify(list.slice(0, 120)));
  } catch {
    // ignore
  }
}

function recordTx(entry: {
  action: string;
  collection: string;
  entityId?: string;
  actor: string;
  summary: string;
  before?: any;
  after?: any;
}) {
  const txId = `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const list = loadTxLog();
  const tx = {
    txId,
    timestamp: new Date().toISOString(),
    action: entry.action,
    collection: entry.collection,
    entityId: entry.entityId || "",
    actor: entry.actor || "system",
    summary: entry.summary,
    rolledBack: false,
    before: entry.before ?? null,
    after: entry.after ?? null,
  };
  list.unshift(tx);
  saveTxLog(list);
  return tx;
}

function maskStateUsers(state: any) {
  return {
    ...state,
    users: (state.users || []).map((u: any) => ({
      ...u,
      password: "",
      passwordMasked: "••••••••",
    })),
  };
}

function jsonResp(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ETag: `"ps-v${stateVersion}"`,
      "x-state-etag": `"ps-v${stateVersion}"`,
      ...extraHeaders,
    },
  });
}

function computeNextOrderInvoice(orders: any[]): { invoiceNumber: string; invoiceSeq: number } {
  const maxSeq = orders.reduce((m, o) => Math.max(m, Number(o.invoiceSeq) || 0), 0);
  const nextSeq = maxSeq + 1;
  const ym = todayISO().slice(0, 7).replace("-", "");
  return {
    invoiceSeq: nextSeq,
    invoiceNumber: `INV-${ym}-${String(nextSeq).padStart(4, "0")}`,
  };
}

function installPutriSayurLocalBridge() {
  if (typeof window === "undefined" || typeof window.fetch !== "function") return;
  const originalFetch = window.fetch.bind(window);
  loadState();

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

    const path = parsedUrl.pathname;
    const method = (
      init?.method ||
      (typeof input !== "string" && !(input instanceof URL) ? input.method : "GET")
    ).toUpperCase();
    const headers = new Headers(
      init?.headers || (typeof input !== "string" && !(input instanceof URL) ? input.headers : undefined),
    );
    const actor = headers.get("x-actor") || "local";

    const readJsonBody = async () => {
      if (!init?.body) return {};
      if (typeof init.body === "string") {
        try {
          return JSON.parse(init.body);
        } catch {
          return {};
        }
      }
      return {};
    };

    try {
      // 1. Public store profile
      if (path === "/api/public/profile" && method === "GET") {
        const state = loadState();
        return jsonResp(state.profile, 200, { ETag: `"ps-v${stateVersion}-profile"` });
      }

      // 2. Login
      if (path === "/api/auth/login" && method === "POST") {
        const body = await readJsonBody();
        const username = String(body.username || "").trim().toLowerCase();
        const password = String(body.password || "");
        const state = loadState();
        const user = (state.users || []).find(
          (u: any) => String(u.username || "").trim().toLowerCase() === username,
        );
        if (!user || user.password !== password) {
          return jsonResp({ error: "Username atau password salah." }, 401);
        }
        if (user.isActive === false) {
          return jsonResp({ error: "Akun sedang dinonaktifkan." }, 403);
        }
        return jsonResp({
          ok: true,
          user: {
            id: user.id,
            username: user.username,
            fullName: user.fullName,
            role: user.role,
          },
          token: `local-token-${user.id}`,
        });
      }

      // 3. Full state
      if (path === "/api/state" && method === "GET") {
        const state = loadState();
        return jsonResp(maskStateUsers(state));
      }

      // 4. Update profile
      if (path === "/api/profile" && method === "PUT") {
        const body = await readJsonBody();
        const state = loadState();
        const before = { ...state.profile };
        state.profile = { ...state.profile, ...body };
        saveState(state);
        const tx = recordTx({
          action: "UPDATE",
          collection: "profile",
          actor,
          summary: `Update profil toko: ${state.profile.storeName || "Putri Sayur"}`,
          before,
          after: state.profile,
        });
        return jsonResp(state.profile, 200, { "x-tx-id": tx.txId });
      }

      // 5. Local image upload (already a Data URL from client)
      if (path === "/api/upload" && method === "POST") {
        const body = await readJsonBody();
        const url = String(body.dataUrl || "");
        return jsonResp({ url }, 200);
      }

      // 6. Reset database
      if (path === "/api/reset" && method === "POST") {
        const fresh = createDemoState();
        saveState(fresh);
        saveTxLog([]);
        return jsonResp(maskStateUsers(fresh));
      }

      // 7. Transactions log, rollback & backup
      if (path === "/api/transactions" && method === "GET") {
        let txs = loadTxLog();
        const actionFilter = parsedUrl.searchParams.get("action");
        const colFilter = parsedUrl.searchParams.get("collection");
        const limit = Number(parsedUrl.searchParams.get("limit") || 100);
        if (actionFilter) txs = txs.filter((t) => t.action === actionFilter);
        if (colFilter) txs = txs.filter((t) => t.collection === colFilter);
        return jsonResp({
          transactions: txs.slice(0, Number.isFinite(limit) ? limit : 100),
          status: {
            activeEntryCount: txs.length,
            storageMode: "local",
            backups: JSON.parse(window.localStorage.getItem(BACKUPS_KEY) || "[]"),
          },
        });
      }

      const rollbackMatch = path.match(/^\/api\/transactions\/([^/]+)\/rollback$/);
      if (rollbackMatch && method === "POST") {
        const txId = decodeURIComponent(rollbackMatch[1]);
        const txs = loadTxLog();
        const target = txs.find((t) => t.txId === txId);
        if (!target) return jsonResp({ error: "Transaksi tidak ditemukan." }, 404);
        const state = loadState();
        if (target.collection === "profile" && target.before) {
          state.profile = target.before;
        } else if (COLLECTIONS.has(target.collection)) {
          const list = state[target.collection] as any[];
          if (target.action === "CREATE" && target.entityId) {
            state[target.collection] = list.filter((i) => i.id !== target.entityId);
          } else if (target.action === "DELETE" && target.before) {
            list.push(target.before);
          } else if (target.action === "UPDATE" && target.before) {
            state[target.collection] = list.map((i) =>
              i.id === target.entityId ? target.before : i,
            );
          }
        }
        target.rolledBack = true;
        saveState(state);
        saveTxLog(txs);
        const rbTx = recordTx({
          action: "ROLLBACK",
          collection: target.collection,
          entityId: target.entityId,
          actor,
          summary: `Rollback ${target.summary}`,
        });
        return jsonResp({ ok: true, rollbackTx: rbTx, restored: target.before });
      }

      if (path === "/api/transactions/backup" && method === "POST") {
        const filename = `putri-sayur-backup-${todayISO()}-${Date.now()}.json`;
        const backups = JSON.parse(window.localStorage.getItem(BACKUPS_KEY) || "[]");
        const entry = {
          filename,
          createdAt: new Date().toISOString(),
          entryCount: loadTxLog().length,
          sizeBytes: JSON.stringify(loadState()).length,
        };
        backups.unshift(entry);
        window.localStorage.setItem(BACKUPS_KEY, JSON.stringify(backups.slice(0, 10)));
        return jsonResp({
          archived: true,
          reason: "Backup lokal berhasil dibuat",
          entryCount: entry.entryCount,
          remainingActiveCount: entry.entryCount,
          backup: entry,
        });
      }

      const backupDlMatch = path.match(/^\/api\/transactions\/backups\/([^/]+)$/);
      if (backupDlMatch && method === "GET") {
        const snapshot = JSON.stringify(
          { exportedAt: new Date().toISOString(), state: maskStateUsers(loadState()), transactions: loadTxLog() },
          null,
          2,
        );
        return new Response(snapshot, {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Content-Disposition": `attachment; filename="${decodeURIComponent(backupDlMatch[1])}"`,
          },
        });
      }

      // 8. Collection CRUD: /api/:collection and /api/:collection/:id
      const colMatch = path.match(/^\/api\/([a-zA-Z0-9_-]+)(?:\/([^/]+))?$/);
      if (colMatch && COLLECTIONS.has(colMatch[1])) {
        const collection = colMatch[1];
        const itemId = colMatch[2] ? decodeURIComponent(colMatch[2]) : null;
        const state = loadState();
        const list = (state[collection] || []) as any[];

        if (method === "GET") {
          return jsonResp(list);
        }

        if (method === "POST") {
          const body = await readJsonBody();
          const newItem: any = {
            ...body,
            id: body.id || uuid(),
          };
          if (collection === "orders" && !newItem.invoiceNumber) {
            const inv = computeNextOrderInvoice(list);
            newItem.invoiceNumber = inv.invoiceNumber;
            newItem.invoiceSeq = inv.invoiceSeq;
          }
          if (collection === "users") {
            const dup = list.some(
              (u) => String(u.username || "").toLowerCase() === String(newItem.username || "").toLowerCase(),
            );
            if (dup) return jsonResp({ error: "Username sudah digunakan." }, 409);
          }
          list.push(newItem);
          state[collection] = list;
          saveState(state);
          const tx = recordTx({
            action: "CREATE",
            collection,
            entityId: newItem.id,
            actor,
            summary: `Tambah ${collection}: ${newItem.name || newItem.invoiceNumber || newItem.username || newItem.id}`,
            after: newItem,
          });
          const out =
            collection === "users" ? { ...newItem, password: "", passwordMasked: "••••••••" } : newItem;
          return jsonResp(out, 201, { "x-tx-id": tx.txId });
        }

        if (method === "PUT" && itemId) {
          const body = await readJsonBody();
          const idx = list.findIndex((i) => String(i.id) === itemId);
          if (idx === -1) return jsonResp({ error: "Data tidak ditemukan." }, 404);
          const before = { ...list[idx] };
          const merged = { ...before, ...body, id: before.id };
          if (collection === "users" && !body.password) {
            merged.password = before.password;
          }
          list[idx] = merged;
          state[collection] = list;
          saveState(state);
          const tx = recordTx({
            action: "UPDATE",
            collection,
            entityId: itemId,
            actor,
            summary: `Ubah ${collection}: ${merged.name || merged.invoiceNumber || merged.username || itemId}`,
            before,
            after: merged,
          });
          const out =
            collection === "users" ? { ...merged, password: "", passwordMasked: "••••••••" } : merged;
          return jsonResp(out, 200, { "x-tx-id": tx.txId });
        }

        if (method === "DELETE" && itemId) {
          const idx = list.findIndex((i) => String(i.id) === itemId);
          if (idx === -1) return jsonResp({ error: "Data tidak ditemukan." }, 404);
          const before = list[idx];
          state[collection] = list.filter((i) => String(i.id) !== itemId);
          saveState(state);
          const tx = recordTx({
            action: "DELETE",
            collection,
            entityId: itemId,
            actor,
            summary: `Hapus ${collection}: ${before.name || before.invoiceNumber || before.username || itemId}`,
            before,
          });
          return jsonResp({ deleted: true, txId: tx.txId }, 200, { "x-tx-id": tx.txId });
        }
      }

      return jsonResp({ error: `Endpoint lokal tidak ditemukan: ${method} ${path}` }, 404);
    } catch (err) {
      return jsonResp({ error: err instanceof Error ? err.message : "Kesalahan internal lokal." }, 500);
    }
  };
}

installPutriSayurLocalBridge();
