/**
 * One BSM HRIS & PKWT (dakar-andi) — Pure-Local Supabase Client Adapter
 * Drop-in replacement untuk `cloudflare/supabase-client.js` berbasis localStorage
 * (menjalankan seluruh Hono API `cloudflare/app.js` 100% lokal di browser tanpa Supabase).
 */

const PREFIX = "daysheet_localdb__dakar_andi__";

export const SUPABASE_TABLES = [
  "app_settings",
  "positions",
  "religions",
  "offices",
  "employees",
  "pkwt_contracts",
  "resignations",
  "resignation_history",
  "users",
  "sessions",
  "activity_logs",
  "db_transactions",
  "sync_state",
];

export const SUPABASE_SETUP_SQL = "";

const TABLE_PK: Record<string, string> = {
  app_settings: "setting_key",
  sessions: "token",
};

const AUTO_INC_TABLES = new Set([
  "positions",
  "religions",
  "offices",
  "employees",
  "pkwt_contracts",
  "resignations",
  "resignation_history",
  "users",
  "activity_logs",
  "db_transactions",
  "sync_state",
]);

const memStore = new Map<string, any[]>();

function readTable(table: string): any[] {
  try {
    const raw = window.localStorage.getItem(`${PREFIX}${table}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memStore.set(table, parsed);
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return memStore.get(table) ? [...memStore.get(table)!] : [];
}

function writeTable(table: string, rows: any[]): void {
  memStore.set(table, rows);
  try {
    window.localStorage.setItem(`${PREFIX}${table}`, JSON.stringify(rows));
  } catch {
    // ignore
  }
}

function clone<T>(v: T): T {
  try {
    return structuredClone(v);
  } catch {
    return JSON.parse(JSON.stringify(v));
  }
}

export class SupabaseApiError extends Error {
  status: number;
  pgCode: string;
  details: string;
  constructor(message: string, { status = 500, pgCode = "", details = "" } = {}) {
    super(message);
    this.name = "SupabaseApiError";
    this.status = status;
    this.pgCode = pgCode;
    this.details = details;
  }
}

export function getSupabaseConfig(_env = {}) {
  return {
    configured: true,
    url: "https://local.daysheet.invalid/dakar-andi",
    secretKey: "local-secret",
    publishableKey: "",
    maskedPublishable: "",
    maskedSecret: "local••••mode",
  };
}

export function buildSupabaseHeaders(_cfg: any, extra = {}) {
  return { "Content-Type": "application/json", ...extra };
}

export function isUniqueViolation(err: any): boolean {
  if (!err) return false;
  if (err.pgCode === "23505") return true;
  return /duplicate key|unique constraint|UNIQUE/i.test(String(err.message || ""));
}

export function isMissingTableError(_err: any): boolean {
  return false;
}

export function isMissingColumnError(_err: any): boolean {
  return false;
}

function matchFilterExpr(val: any, expr: string): boolean {
  const s = String(expr);
  const dot = s.indexOf(".");
  if (dot === -1) return String(val) === s;
  const op = s.slice(0, dot);
  const raw = s.slice(dot + 1);

  if (op === "eq") return val !== null && val !== undefined && String(val) === raw;
  if (op === "neq") return val === null || val === undefined || String(val) !== raw;
  if (op === "gt") return Number(val) > Number(raw) || String(val) > raw;
  if (op === "gte") return Number(val) >= Number(raw) || String(val) >= raw;
  if (op === "lt") return Number(val) < Number(raw) || String(val) < raw;
  if (op === "lte") return Number(val) <= Number(raw) || String(val) <= raw;
  if (op === "is") {
    if (raw === "null") return val === null || val === undefined;
    if (raw === "true") return val === true;
    if (raw === "false") return val === false;
    return val === raw;
  }
  if (op === "ilike") {
    const escaped = raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".");
    return new RegExp(`^${escaped}$`, "i").test(String(val ?? ""));
  }
  if (op === "like") {
    const escaped = raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".");
    return new RegExp(`^${escaped}$`).test(String(val ?? ""));
  }
  if (op === "in") {
    const inner = raw.startsWith("(") && raw.endsWith(")") ? raw.slice(1, -1) : raw;
    const items = inner.split(",").map((x) => x.trim().replace(/^"|"$/g, ""));
    return items.some((item) => String(val) === item);
  }
  if (op === "not") {
    return !matchFilterExpr(val, raw);
  }
  return true;
}

function applyQuery(rows: any[], query: Record<string, any> = {}): any[] {
  let result = [...rows];
  for (const [key, val] of Object.entries(query)) {
    if (val === undefined || val === null) continue;
    if (key === "select" || key === "order" || key === "limit" || key === "offset" || key === "on_conflict") {
      continue;
    }
    if (key === "or") {
      const inner = String(val).replace(/^\(|\)$/g, "");
      const clauses = inner.split(",").map((c) => c.trim()).filter(Boolean);
      result = result.filter((row) =>
        clauses.some((clause) => {
          const d = clause.indexOf(".");
          if (d === -1) return true;
          return matchFilterExpr(row[clause.slice(0, d)], clause.slice(d + 1));
        }),
      );
      continue;
    }
    result = result.filter((row) => matchFilterExpr(row[key], String(val)));
  }

  if (query.order) {
    const specs = String(query.order)
      .split(",")
      .map((part) => {
        const [col, dir] = part.trim().split(".");
        return { col, asc: dir !== "desc" };
      });
    result.sort((a, b) => {
      for (const s of specs) {
        const av = a[s.col];
        const bv = b[s.col];
        if (av === bv) continue;
        if (av === null || av === undefined) return 1;
        if (bv === null || bv === undefined) return -1;
        const cmp =
          typeof av === "number" && typeof bv === "number"
            ? av - bv
            : String(av).localeCompare(String(bv));
        if (cmp !== 0) return s.asc ? cmp : -cmp;
      }
      return 0;
    });
  }

  if (query.offset !== undefined) {
    result = result.slice(Number(query.offset) || 0);
  }
  if (query.limit !== undefined) {
    result = result.slice(0, Number(query.limit));
  }

  return result.map((r) => clone(r));
}

export async function sbSelect(_env: any, table: string, query: Record<string, any> = {}) {
  return applyQuery(readTable(table), query);
}

export async function sbSelectOne(env: any, table: string, query: Record<string, any> = {}) {
  const rows = await sbSelect(env, table, { ...query, limit: 1 });
  return rows[0] || null;
}

export async function sbCount(_env: any, table: string, query: Record<string, any> = {}) {
  const cleanQuery = { ...query };
  delete cleanQuery.limit;
  delete cleanQuery.offset;
  return applyQuery(readTable(table), cleanQuery).length;
}

function prepareRow(table: string, item: any, existing: any[]) {
  const now = new Date().toISOString();
  const row = clone(item || {});
  const pk = TABLE_PK[table] || "id";

  if (pk === "id" && (row.id === undefined || row.id === null || row.id === "")) {
    if (AUTO_INC_TABLES.has(table)) {
      const maxId = existing.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0);
      row.id = maxId + 1;
    } else {
      row.id = crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}`;
    }
  }
  if (row.created_at === undefined) row.created_at = now;
  if (row.updated_at === undefined) row.updated_at = now;
  return row;
}

export async function sbInsert(_env: any, table: string, payload: any) {
  const isBatch = Array.isArray(payload);
  const items = isBatch ? payload : [payload];
  const rows = readTable(table);
  const inserted: any[] = [];

  for (const item of items) {
    const prepared = prepareRow(table, item, rows);
    rows.push(prepared);
    inserted.push(clone(prepared));
  }
  writeTable(table, rows);
  return isBatch ? inserted : inserted[0] || null;
}

export async function sbUpsert(_env: any, table: string, payload: any, onConflict?: string) {
  const isBatch = Array.isArray(payload);
  const items = isBatch ? payload : [payload];
  const conflictCols = (onConflict || TABLE_PK[table] || "id")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);

  const rows = readTable(table);
  const affected: any[] = [];
  const now = new Date().toISOString();

  for (const item of items) {
    const incoming = clone(item || {});
    const idx = rows.findIndex((existing) =>
      conflictCols.every((col) => incoming[col] !== undefined && String(existing[col]) === String(incoming[col])),
    );
    if (idx >= 0) {
      const merged = { ...rows[idx], ...incoming, updated_at: incoming.updated_at ?? now };
      rows[idx] = merged;
      affected.push(clone(merged));
    } else {
      const prepared = prepareRow(table, incoming, rows);
      rows.push(prepared);
      affected.push(clone(prepared));
    }
  }
  writeTable(table, rows);
  return isBatch ? affected : affected[0] || null;
}

export async function sbUpdate(_env: any, table: string, query: Record<string, any>, patch: any) {
  const rows = readTable(table);
  const matched = new Set(applyQuery(rows, query).map((r) => JSON.stringify(r)));
  const updated: any[] = [];
  const now = new Date().toISOString();

  const next = rows.map((row) => {
    if (matched.has(JSON.stringify(row))) {
      const merged = { ...row, ...clone(patch || {}), updated_at: patch?.updated_at ?? now };
      updated.push(clone(merged));
      return merged;
    }
    return row;
  });

  writeTable(table, next);
  return updated;
}

export async function sbDelete(_env: any, table: string, query: Record<string, any>) {
  const rows = readTable(table);
  const matched = new Set(applyQuery(rows, query).map((r) => JSON.stringify(r)));
  const deleted: any[] = [];
  const kept: any[] = [];

  for (const row of rows) {
    if (matched.has(JSON.stringify(row))) deleted.push(clone(row));
    else kept.push(row);
  }
  writeTable(table, kept);
  return deleted;
}

export async function getSupabaseStatus(_env: any) {
  return {
    configured: true,
    connected: true,
    ready: true,
    url: "local",
    maskedPublishable: "",
    maskedSecret: "",
    tables: SUPABASE_TABLES.map((name) => ({
      name,
      status: "ready",
      count: readTable(name).length,
    })),
    needsGrant: false,
    missingTables: [],
    setupSql: "",
    message: "Mode penyimpanan lokal aktif.",
  };
}

export async function getSupabaseSyncState(_env: any) {
  const rows = readTable("sync_state");
  if (rows[0]) return rows[0];
  return { version: 1, last_table: "init", updated_at: new Date().toISOString() };
}

export async function broadcastSupabaseChange(_env: any, _payload = {}) {
  return;
}
