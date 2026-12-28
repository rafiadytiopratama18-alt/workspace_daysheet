/**
 * System_Daysheet (DayWorkspace) — Pure-Local Supabase Client with PostgREST Joins & RPCs
 * Berjalan 100% lokal di browser menggunakan localStorage (tanpa server Supabase).
 */

type Row = Record<string, any>;

const PREFIX = "daysheet_localdb__system_daysheet__";
const FILE_PREFIX = "daysheet_localdb__system_daysheet__file__";
const SEED_FLAG = "daysheet_localdb__system_daysheet____seeded_v1";

const memTables = new Map<string, Row[]>();
const memFiles = new Map<string, { dataUrl: string; mime: string }>();

const MANY_TO_ONE_FK: Record<string, string> = {
  categories: "category_id",
  projects: "project_id",
  customers: "customer_id",
  invoices: "invoice_id",
  payments: "payment_id",
  tasks: "task_id",
  profiles: "owner_id",
};

const ONE_TO_MANY_FK: Record<string, Record<string, string>> = {
  tasks: { task_photos: "task_id", task_activity: "task_id", task_rollovers: "task_id" },
  invoices: { invoice_items: "invoice_id", payments: "invoice_id" },
  payments: { receipts: "payment_id" },
  projects: { invoices: "project_id", tasks: "project_id" },
};

function genUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function clone<T>(v: T): T {
  if (v === null || v === undefined) return v;
  try {
    return structuredClone(v);
  } catch {
    return JSON.parse(JSON.stringify(v));
  }
}

function readTable(table: string): Row[] {
  try {
    const raw = window.localStorage.getItem(`${PREFIX}${table}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memTables.set(table, parsed);
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return memTables.get(table) ? [...memTables.get(table)!] : [];
}

function writeTable(table: string, rows: Row[]): void {
  memTables.set(table, rows);
  try {
    window.localStorage.setItem(`${PREFIX}${table}`, JSON.stringify(rows));
  } catch {
    // ignore quota
  }
}

function todayWib(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function seedSystemDaysheetIfEmpty() {
  if (typeof window === "undefined" || !window.localStorage) return;
  if (window.localStorage.getItem(SEED_FLAG)) return;

  const now = new Date().toISOString();
  const today = todayWib();
  const masterId = "99999999-9999-4999-8999-999999999901";
  const devId = "99999999-9999-4999-8999-999999999902";
  const creatorId = "99999999-9999-4999-8999-999999999903";

  if (readTable("app_users").length === 0) {
    writeTable("app_users", [
      {
        id: masterId,
        username: "master",
        email: "master@daysheet.id",
        display_name: "Master Daysheet",
        role: "master",
        password_plain: "master123",
        created_at: now,
        updated_at: now,
      },
      {
        id: devId,
        username: "developer",
        email: "dev@daysheet.id",
        display_name: "Tim Developer",
        role: "developer",
        password_plain: "dev123",
        created_at: now,
        updated_at: now,
      },
      {
        id: creatorId,
        username: "creator",
        email: "creator@daysheet.id",
        display_name: "Tim Content Creator",
        role: "content_creator",
        password_plain: "creator123",
        created_at: now,
        updated_at: now,
      },
    ]);
  }

  if (readTable("profiles").length === 0) {
    writeTable("profiles", [
      {
        id: masterId,
        username: "master",
        email: "master@daysheet.id",
        display_name: "Master Daysheet",
        role: "master",
        created_at: now,
        updated_at: now,
      },
      {
        id: devId,
        username: "developer",
        email: "dev@daysheet.id",
        display_name: "Tim Developer",
        role: "developer",
        created_at: now,
        updated_at: now,
      },
      {
        id: creatorId,
        username: "creator",
        email: "creator@daysheet.id",
        display_name: "Tim Content Creator",
        role: "content_creator",
        created_at: now,
        updated_at: now,
      },
    ]);
  }

  const catDevId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01";
  const catContentId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02";
  if (readTable("categories").length === 0) {
    writeTable("categories", [
      {
        id: catDevId,
        owner_id: masterId,
        name: "Development",
        color: "#2563eb",
        type: "both",
        workspace: "daysheet",
        created_at: now,
        updated_at: now,
      },
      {
        id: catContentId,
        owner_id: masterId,
        name: "Konten & Desain",
        color: "#0d9488",
        type: "both",
        workspace: "daysheet",
        created_at: now,
        updated_at: now,
      },
    ]);
  }

  const custId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01";
  if (readTable("customers").length === 0) {
    writeTable("customers", [
      {
        id: custId,
        owner_id: masterId,
        name: "PT Nusantara Digital",
        company: "Nusantara Digital",
        phone: "0812-3000-4500",
        email: "finance@nusantaradigital.id",
        address: "Jl. Sudirman Kav. 21, Jakarta",
        workspace: "daysheet",
        created_at: now,
        updated_at: now,
      },
    ]);
  }

  const projId = "cccccccc-cccc-4ccc-8ccc-cccccccccc01";
  if (readTable("projects").length === 0) {
    writeTable("projects", [
      {
        id: projId,
        owner_id: masterId,
        customer_id: custId,
        category_id: catDevId,
        order_number: `ORD-${today.slice(0, 7).replace("-", "")}-0001`,
        name: "Pembuatan Dashboard Operasional & Template",
        status: "In Progress",
        contract_value: 12500000,
        start_date: today,
        deadline: today,
        is_archived: false,
        workspace: "daysheet",
        created_at: now,
        updated_at: now,
      },
    ]);
  }

  if (readTable("tasks").length === 0) {
    writeTable("tasks", [
      {
        id: "dddddddd-dddd-4ddd-8ddd-dddddddddd01",
        owner_id: masterId,
        project_id: projId,
        category_id: catDevId,
        title: "Finalisasi modul laporan keuangan & ekspor PDF",
        description: "Review tampilan ringkasan bulanan dan uji cetak kwitansi.",
        scheduled_date: today,
        due_date: today,
        priority: "High",
        status: "In Progress",
        assigned_division: "developer",
        rollover_count: 0,
        is_archived: false,
        workspace: "daysheet",
        created_at: now,
        updated_at: now,
      },
      {
        id: "dddddddd-dddd-4ddd-8ddd-dddddddddd02",
        owner_id: masterId,
        project_id: projId,
        category_id: catContentId,
        title: "Siapkan aset visual & panduan penggunaan klien",
        description: "Buat dokumentasi ringkas dan materi presentasi.",
        scheduled_date: today,
        due_date: today,
        priority: "Medium",
        status: "Pending",
        assigned_division: "content_creator",
        rollover_count: 0,
        is_archived: false,
        workspace: "daysheet",
        created_at: now,
        updated_at: now,
      },
    ]);
  }

  window.localStorage.setItem(SEED_FLAG, "done");
}

function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = [];
  let cur = "";
  let depth = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function projectWithRelations(parentTable: string, row: Row, selectExpr?: string): Row {
  if (!selectExpr || selectExpr.trim() === "*") return clone(row);

  const tokens = splitTopLevelCommas(selectExpr);
  const includeAll = tokens.includes("*");
  const out: Row = includeAll ? clone(row) : {};

  for (const tok of tokens) {
    if (tok === "*") continue;
    const parenIdx = tok.indexOf("(");
    if (parenIdx !== -1 && tok.endsWith(")")) {
      const head = tok.slice(0, parenIdx).trim();
      const inner = tok.slice(parenIdx + 1, -1).trim();
      let alias = head;
      let relTable = head;
      if (head.includes(":")) {
        const [a, t] = head.split(":").map((s) => s.trim());
        alias = a;
        relTable = t;
      }
      relTable = relTable.replace(/!.*$/, "");

      const o2mFk = ONE_TO_MANY_FK[parentTable]?.[relTable];
      if (o2mFk) {
        const children = readTable(relTable).filter((r) => String(r[o2mFk]) === String(row.id));
        out[alias] = children.map((c) => projectWithRelations(relTable, c, inner));
      } else {
        const m2oFk = MANY_TO_ONE_FK[relTable] || `${relTable.replace(/s$/, "")}_id`;
        const fkVal = row[m2oFk];
        if (fkVal !== undefined && fkVal !== null) {
          const match = readTable(relTable).find((r) => String(r.id) === String(fkVal));
          out[alias] = match ? projectWithRelations(relTable, match, inner) : null;
        } else {
          out[alias] = null;
        }
      }
    } else if (tok.includes(":")) {
      const [alias, realCol] = tok.split(":").map((s) => s.trim());
      out[alias] = row[realCol] !== undefined ? clone(row[realCol]) : null;
    } else if (!includeAll) {
      out[tok] = row[tok] !== undefined ? clone(row[tok]) : null;
    }
  }
  return out;
}

function compareValues(a: any, b: any): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b));
}

function likeRegex(pattern: string, ci: boolean): RegExp {
  const esc = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("^" + esc.replace(/%/g, ".*").replace(/_/g, ".") + "$", ci ? "i" : "");
}

function matchOp(val: any, op: string, target: any): boolean {
  switch (op) {
    case "eq":
      return val === target || (val !== null && val !== undefined && String(val) === String(target));
    case "neq":
      return !(val === target || (val !== null && val !== undefined && String(val) === String(target)));
    case "gt":
      return val !== null && val !== undefined && compareValues(val, target) > 0;
    case "gte":
      return val !== null && val !== undefined && compareValues(val, target) >= 0;
    case "lt":
      return val !== null && val !== undefined && compareValues(val, target) < 0;
    case "lte":
      return val !== null && val !== undefined && compareValues(val, target) <= 0;
    case "like":
      return val !== null && val !== undefined && likeRegex(String(target), false).test(String(val));
    case "ilike":
      return val !== null && val !== undefined && likeRegex(String(target), true).test(String(val));
    case "is":
      if (target === null || target === "null") return val === null || val === undefined;
      return val === target;
    case "in":
      return Array.isArray(target) && target.some((t) => String(t) === String(val));
    default:
      return true;
  }
}

class QueryBuilder implements PromiseLike<any> {
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private sel = "*";
  private selOpts: { count?: string; head?: boolean } = {};
  private returnAfterWrite = false;
  private payload: any = null;
  private upsertOpts: { onConflict?: string } = {};
  private filters: Array<(r: Row) => boolean> = [];
  private orders: Array<{ col: string; asc: boolean }> = [];
  private limitVal: number | null = null;
  private rangeVal: { from: number; to: number } | null = null;
  private singleMode: "none" | "single" | "maybeSingle" = "none";

  constructor(private readonly table: string) {}

  select(columns = "*", opts?: { count?: string; head?: boolean }) {
    if (this.op !== "select") this.returnAfterWrite = true;
    this.sel = columns;
    if (opts) this.selOpts = opts;
    return this;
  }
  insert(v: Row | Row[]) { this.op = "insert"; this.payload = v; return this; }
  update(v: Row) { this.op = "update"; this.payload = v; return this; }
  upsert(v: Row | Row[], opts?: { onConflict?: string }) {
    this.op = "upsert";
    this.payload = v;
    this.upsertOpts = opts || {};
    return this;
  }
  delete() { this.op = "delete"; return this; }

  eq(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "eq", v)); return this; }
  neq(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "neq", v)); return this; }
  gt(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "gt", v)); return this; }
  gte(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "gte", v)); return this; }
  lt(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "lt", v)); return this; }
  lte(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "lte", v)); return this; }
  like(c: string, v: string) { this.filters.push((r) => matchOp(r[c], "like", v)); return this; }
  ilike(c: string, v: string) { this.filters.push((r) => matchOp(r[c], "ilike", v)); return this; }
  is(c: string, v: any) { this.filters.push((r) => matchOp(r[c], "is", v)); return this; }
  in(c: string, v: any[]) { this.filters.push((r) => matchOp(r[c], "in", v)); return this; }
  not(c: string, op: string, v: any) { this.filters.push((r) => !matchOp(r[c], op, v)); return this; }
  or(expr: string) {
    const parts = splitTopLevelCommas(expr);
    this.filters.push((r) =>
      parts.some((p) => {
        const d1 = p.indexOf(".");
        if (d1 === -1) return true;
        const col = p.slice(0, d1);
        const rest = p.slice(d1 + 1);
        const d2 = rest.indexOf(".");
        if (d2 === -1) return true;
        return matchOp(r[col], rest.slice(0, d2), rest.slice(d2 + 1));
      }),
    );
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, asc: opts?.ascending !== false });
    return this;
  }
  limit(n: number) { this.limitVal = n; return this; }
  range(from: number, to: number) { this.rangeVal = { from, to }; return this; }
  single() { this.singleMode = "single"; return this; }
  maybeSingle() { this.singleMode = "maybeSingle"; return this; }

  private finalize(rows: Row[], count?: number) {
    if (this.selOpts.head) return { data: null, error: null, count: count ?? rows.length };
    const projected = rows.map((r) => projectWithRelations(this.table, r, this.sel));
    if (this.singleMode === "single") {
      if (projected.length === 0) {
        return { data: null, error: { message: "Row not found", code: "PGRST116" }, count: 0 };
      }
      return { data: projected[0], error: null, count: count ?? projected.length };
    }
    if (this.singleMode === "maybeSingle") {
      return { data: projected[0] ?? null, error: null, count: count ?? projected.length };
    }
    return { data: projected, error: null, count: count ?? projected.length };
  }

  private exec() {
    const all = readTable(this.table);
    const now = new Date().toISOString();

    if (this.op === "select") {
      let rows = all.filter((r) => this.filters.every((fn) => fn(r)));
      const total = rows.length;
      if (this.orders.length) {
        rows = [...rows].sort((a, b) => {
          for (const o of this.orders) {
            const cmp = compareValues(a[o.col], b[o.col]);
            if (cmp !== 0) return o.asc ? cmp : -cmp;
          }
          return 0;
        });
      }
      if (this.rangeVal) rows = rows.slice(this.rangeVal.from, this.rangeVal.to + 1);
      if (this.limitVal !== null) rows = rows.slice(0, this.limitVal);
      return this.finalize(rows, total);
    }

    if (this.op === "insert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      const next = [...all];
      const inserted: Row[] = [];
      for (const raw of items) {
        const row = clone(raw || {});
        if (!row.id) row.id = genUuid();
        if (!row.created_at) row.created_at = now;
        if (!row.updated_at) row.updated_at = now;
        next.push(row);
        inserted.push(row);
      }
      writeTable(this.table, next);
      return this.returnAfterWrite || this.singleMode !== "none"
        ? this.finalize(inserted, inserted.length)
        : { data: null, error: null };
    }

    if (this.op === "upsert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      const conflictCols = (this.upsertOpts.onConflict || "id")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
      const next = [...all];
      const affected: Row[] = [];
      for (const raw of items) {
        const incoming = clone(raw || {});
        const idx = next.findIndex((r) =>
          conflictCols.every((c) => incoming[c] !== undefined && String(r[c]) === String(incoming[c])),
        );
        if (idx >= 0) {
          next[idx] = { ...next[idx], ...incoming, updated_at: now };
          affected.push(next[idx]);
        } else {
          if (!incoming.id) incoming.id = genUuid();
          if (!incoming.created_at) incoming.created_at = now;
          if (!incoming.updated_at) incoming.updated_at = now;
          next.push(incoming);
          affected.push(incoming);
        }
      }
      writeTable(this.table, next);
      return this.returnAfterWrite || this.singleMode !== "none"
        ? this.finalize(affected, affected.length)
        : { data: null, error: null };
    }

    if (this.op === "update") {
      const patch = clone(this.payload || {});
      const updated: Row[] = [];
      const next = all.map((r) => {
        if (this.filters.every((fn) => fn(r))) {
          const m = { ...r, ...patch, updated_at: now };
          updated.push(m);
          return m;
        }
        return r;
      });
      writeTable(this.table, next);
      return this.returnAfterWrite || this.singleMode !== "none"
        ? this.finalize(updated, updated.length)
        : { data: null, error: null };
    }

    if (this.op === "delete") {
      const deleted: Row[] = [];
      const kept: Row[] = [];
      for (const r of all) {
        if (this.filters.every((fn) => fn(r))) deleted.push(r);
        else kept.push(r);
      }
      writeTable(this.table, kept);
      return this.returnAfterWrite || this.singleMode !== "none"
        ? this.finalize(deleted, deleted.length)
        : { data: null, error: null };
    }

    return { data: [], error: null };
  }

  then<T1 = any, T2 = never>(
    onfulfilled?: ((value: any) => T1 | PromiseLike<T1>) | null,
    onrejected?: ((reason: any) => T2 | PromiseLike<T2>) | null,
  ): Promise<T1 | T2> {
    return Promise.resolve().then(() => this.exec()).then(onfulfilled, onrejected);
  }
}

function nextDocNumber(ownerId: string, docType: string, refDate?: string): string {
  const dateStr = (refDate || todayWib()).slice(0, 10);
  const period = dateStr.slice(0, 7).replace("-", "");
  const seqs = readTable("document_sequences");
  const idx = seqs.findIndex(
    (s) => s.owner_id === ownerId && s.document_type === docType && s.period === period,
  );
  let nextNum = 1;
  if (idx >= 0) {
    nextNum = (Number(seqs[idx].last_number) || 0) + 1;
    seqs[idx] = { ...seqs[idx], last_number: nextNum };
  } else {
    seqs.push({ id: genUuid(), owner_id: ownerId, document_type: docType, period, last_number: 1 });
  }
  writeTable("document_sequences", seqs);
  return `${docType}-${period}-${String(nextNum).padStart(4, "0")}`;
}

async function handleRpc(fnName: string, params: Record<string, any> = {}) {
  const now = new Date().toISOString();

  if (fnName === "app_register") {
    const username = String(params.p_username || "").trim().toLowerCase();
    const password = String(params.p_password || "");
    const displayName = String(params.p_display_name || username).trim();
    const role = params.p_role || "master";
    const email = params.p_email ? String(params.p_email).trim().toLowerCase() : `${username}@daysheet.local`;

    if (!username || !password) return { data: null, error: { message: "Username dan password wajib diisi" } };
    const users = readTable("app_users");
    if (users.some((u) => String(u.username).toLowerCase() === username)) {
      return { data: null, error: { message: "Username sudah terdaftar" } };
    }

    const id = genUuid();
    const user = { id, username, email, display_name: displayName, role, password_plain: password, created_at: now, updated_at: now };
    users.push(user);
    writeTable("app_users", users);

    const profiles = readTable("profiles");
    profiles.push({ id, username, email, display_name: displayName, role, created_at: now, updated_at: now });
    writeTable("profiles", profiles);

    return { data: { id, username, email, display_name: displayName, role }, error: null };
  }

  if (fnName === "app_login") {
    const identifier = String(params.p_identifier || "").trim().toLowerCase();
    const password = String(params.p_password || "");
    const users = readTable("app_users");
    const found = users.find(
      (u) =>
        String(u.username || "").toLowerCase() === identifier ||
        String(u.email || "").toLowerCase() === identifier,
    );
    if (!found || found.password_plain !== password) {
      return { data: null, error: { message: "Username atau kata sandi salah" } };
    }
    return {
      data: {
        id: found.id,
        username: found.username,
        email: found.email,
        display_name: found.display_name,
        role: found.role,
      },
      error: null,
    };
  }

  if (fnName === "app_change_password") {
    const users = readTable("app_users");
    const idx = users.findIndex((u) => u.id === params.p_user_id);
    if (idx === -1) return { data: null, error: { message: "Akun tidak ditemukan" } };
    users[idx] = { ...users[idx], password_plain: String(params.p_new_password || ""), updated_at: now };
    writeTable("app_users", users);
    return { data: { ok: true }, error: null };
  }

  if (fnName === "next_document_number") {
    const num = nextDocNumber(params.p_owner_id || "default", params.p_doc_type || "DOC", params.p_ref_date);
    return { data: num, error: null };
  }

  if (fnName === "issue_invoice") {
    const invoices = readTable("invoices");
    const idx = invoices.findIndex((i) => i.id === params.p_invoice_id);
    if (idx === -1) return { data: null, error: { message: "Invoice tidak ditemukan" } };
    const inv = invoices[idx];
    const proj = readTable("projects").find((p) => p.id === inv.project_id);
    const cust = proj ? readTable("customers").find((c) => c.id === proj.customer_id) : null;
    const biz = readTable("business_settings").find((b) => b.owner_id === inv.owner_id) || null;
    const status = inv.due_date && inv.due_date < todayWib() ? "Overdue" : "Issued";

    const updated = {
      ...inv,
      status,
      issued_at: now,
      customer_snapshot: cust || inv.customer_snapshot || null,
      business_snapshot: biz || inv.business_snapshot || null,
      project_snapshot: proj ? { order_number: proj.order_number, name: proj.name, contract_value: proj.contract_value } : null,
      updated_at: now,
    };
    invoices[idx] = updated;
    writeTable("invoices", invoices);
    return { data: updated, error: null };
  }

  if (fnName === "record_payment_atomic") {
    const invoices = readTable("invoices");
    const invIdx = invoices.findIndex((i) => i.id === params.p_invoice_id);
    if (invIdx === -1) return { data: null, error: { message: "Invoice tidak ditemukan" } };
    const inv = invoices[invIdx];
    const payments = readTable("payments");
    const amount = Number(params.p_amount || 0);
    if (amount <= 0) return { data: null, error: { message: "Nominal pembayaran harus lebih dari 0" } };

    const paidBefore = payments
      .filter((p) => p.invoice_id === inv.id && p.status === "Valid")
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    const remaining = Number(inv.total || 0) - paidBefore;
    if (amount > remaining) {
      return { data: null, error: { message: "Nominal pembayaran melebihi sisa tagihan invoice" } };
    }

    const newPayment = {
      id: genUuid(),
      owner_id: params.p_owner_id || inv.owner_id,
      invoice_id: inv.id,
      payment_date: params.p_payment_date || todayWib(),
      amount,
      method: params.p_method || "Transfer Bank",
      reference: params.p_reference || null,
      proof_path: params.p_proof_path || null,
      notes: params.p_notes || null,
      status: "Valid",
      idempotency_key: params.p_idempotency_key || genUuid(),
      created_at: now,
      updated_at: now,
    };
    payments.push(newPayment);
    writeTable("payments", payments);

    const receiptNo = nextDocNumber(newPayment.owner_id, "KWT", newPayment.payment_date);
    const receipts = readTable("receipts");
    const newReceipt = {
      id: genUuid(),
      owner_id: newPayment.owner_id,
      payment_id: newPayment.id,
      receipt_number: receiptNo,
      issued_at: now,
      status: "Valid",
      document_snapshot: {
        receipt_number: receiptNo,
        payment_date: newPayment.payment_date,
        amount,
        method: newPayment.method,
        reference: newPayment.reference,
        invoice_number: inv.invoice_number,
      },
      created_at: now,
      updated_at: now,
    };
    receipts.push(newReceipt);
    writeTable("receipts", receipts);

    const nextPaid = paidBefore + amount;
    const nextStatus = nextPaid >= Number(inv.total || 0) ? "Paid" : "Partially Paid";
    invoices[invIdx] = { ...inv, status: nextStatus, updated_at: now };
    writeTable("invoices", invoices);

    return { data: { payment: newPayment, receipt: newReceipt }, error: null };
  }

  if (fnName === "reverse_payment") {
    const payments = readTable("payments");
    const pIdx = payments.findIndex((p) => p.id === params.p_payment_id);
    if (pIdx === -1) return { data: null, error: { message: "Pembayaran tidak ditemukan" } };
    const pay = payments[pIdx];
    payments[pIdx] = { ...pay, status: "Reversed", reverse_reason: params.p_reason || "", updated_at: now };
    writeTable("payments", payments);

    const receipts = readTable("receipts").map((r) =>
      r.payment_id === pay.id ? { ...r, status: "Void", updated_at: now } : r,
    );
    writeTable("receipts", receipts);

    const invoices = readTable("invoices");
    const iIdx = invoices.findIndex((i) => i.id === pay.invoice_id);
    if (iIdx >= 0) {
      const inv = invoices[iIdx];
      const validPaid = payments
        .filter((p) => p.invoice_id === inv.id && p.status === "Valid")
        .reduce((s, p) => s + Number(p.amount || 0), 0);
      const nextStatus = validPaid <= 0 ? "Issued" : validPaid >= Number(inv.total || 0) ? "Paid" : "Partially Paid";
      invoices[iIdx] = { ...inv, status: nextStatus, updated_at: now };
      writeTable("invoices", invoices);
    }
    return { data: payments[pIdx], error: null };
  }

  return { data: null, error: null };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ""));
    r.onerror = () => reject(r.error || new Error("Gagal membaca file"));
    r.readAsDataURL(blob);
  });
}

function readStoredFile(bucket: string, path: string): { dataUrl: string; mime: string } | null {
  const key = `${bucket}/${path}`;
  if (memFiles.has(key)) return memFiles.get(key)!;
  try {
    const raw = window.localStorage.getItem(`${FILE_PREFIX}${key}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      memFiles.set(key, parsed);
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeStoredFile(bucket: string, path: string, entry: { dataUrl: string; mime: string }) {
  const key = `${bucket}/${path}`;
  memFiles.set(key, entry);
  try {
    window.localStorage.setItem(`${FILE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // ignore
  }
}

export class LocalSystemSupabaseClient {
  constructor() {
    seedSystemDaysheetIfEmpty();
  }

  from(table: string) {
    return new QueryBuilder(table);
  }

  rpc(fnName: string, params?: Record<string, any>) {
    return handleRpc(fnName, params);
  }

  channel(_name: string) {
    const ch = {
      on: () => ch,
      subscribe: (cb?: (s: string) => void) => {
        setTimeout(() => cb?.("SUBSCRIBED"), 15);
        return ch;
      },
      send: async () => "ok",
      unsubscribe: async () => "ok",
    };
    return ch;
  }

  removeChannel() {
    return Promise.resolve("ok");
  }

  auth = {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    signOut: async () => ({ error: null }),
  };

  storage = {
    from: (bucket: string) => ({
      upload: async (path: string, body: Blob | string, opts?: { contentType?: string }) => {
        const blob = body instanceof Blob ? body : new Blob([body], { type: opts?.contentType || "application/json" });
        const dataUrl = await blobToDataUrl(blob);
        writeStoredFile(bucket, path, { dataUrl, mime: opts?.contentType || blob.type || "application/octet-stream" });
        return { data: { path }, error: null };
      },
      download: async (path: string) => {
        const hit = readStoredFile(bucket, path);
        if (!hit) return { data: null, error: { message: "Not found" } };
        const res = await fetch(hit.dataUrl);
        return { data: await res.blob(), error: null };
      },
      createSignedUrl: async (path: string) => {
        const hit = readStoredFile(bucket, path);
        return { data: { signedUrl: hit?.dataUrl || "" }, error: null };
      },
      createSignedUrls: async (paths: string[]) => {
        const list = (paths || []).map((p) => ({
          path: p,
          signedUrl: readStoredFile(bucket, p)?.dataUrl || "",
        }));
        return { data: list, error: null };
      },
      getPublicUrl: (path: string) => ({
        data: { publicUrl: readStoredFile(bucket, path)?.dataUrl || "" },
      }),
      remove: async (paths: string[]) => {
        for (const p of paths || []) {
          const key = `${bucket}/${p}`;
          memFiles.delete(key);
          try {
            window.localStorage.removeItem(`${FILE_PREFIX}${key}`);
          } catch {
            // ignore
          }
        }
        return { data: [], error: null };
      },
    }),
  };
}

export type SupabaseClient = LocalSystemSupabaseClient;

export function createClient(): LocalSystemSupabaseClient {
  return new LocalSystemSupabaseClient();
}

export default { createClient };
