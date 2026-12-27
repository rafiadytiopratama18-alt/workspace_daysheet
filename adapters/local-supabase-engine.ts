/**
 * Daysheet Pure-Local Supabase Engine
 * Drop-in replacement untuk `@supabase/supabase-js` yang berjalan 100% lokal di browser
 * menggunakan localStorage + BroadcastChannel (tanpa koneksi server Supabase sama sekali).
 */

type Row = Record<string, any>;

export interface PostgrestError {
  message: string;
  details: string;
  hint: string;
  code: string;
}

export interface PostgrestResponse<T = any> {
  data: T | null;
  error: PostgrestError | null;
  count?: number | null;
  status: number;
  statusText: string;
}

type FilterFn = (row: Row) => boolean;

interface OrderSpec {
  column: string;
  ascending: boolean;
  nullsFirst?: boolean;
}

const DEFAULT_PRIMARY_KEYS: Record<string, string> = {
  attendance_settings: "setting_key",
  sync_versions: "module",
  app_settings: "id",
  permissions: "key",
  divisions: "code",
  areas: "code",
};

const INTEGER_ID_TABLES = new Set(["audit_logs"]);

const memoryFallbackStore = new Map<string, string>();
const channelRegistry = new Map<string, BroadcastChannel>();

function safeStorageGet(key: string): string | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // fallback to memory
  }
  return memoryFallbackStore.get(key) ?? null;
}

function safeStorageSet(key: string, value: string): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(key, value);
      return;
    }
  } catch {
    // fallback to memory if quota exceeded
  }
  memoryFallbackStore.set(key, value);
}

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function clone<T>(val: T): T {
  if (val === null || val === undefined) return val;
  try {
    return structuredClone(val);
  } catch {
    return JSON.parse(JSON.stringify(val));
  }
}

function deriveNamespace(url: string): string {
  const clean = (url || "default")
    .replace(/^https?:\/\//i, "")
    .replace(/^local\.daysheet\.invalid\/?/i, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `daysheet_localdb__${clean || "default"}__`;
}

function likeToRegex(pattern: string, caseInsensitive: boolean): RegExp {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regexStr = "^" + escaped.replace(/%/g, ".*").replace(/_/g, ".") + "$";
  return new RegExp(regexStr, caseInsensitive ? "i" : "");
}

function compareValues(a: any, b: any): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  const na = Number(a);
  const nb = Number(b);
  if (
    typeof a !== "boolean" &&
    typeof b !== "boolean" &&
    a !== "" &&
    b !== "" &&
    !Number.isNaN(na) &&
    !Number.isNaN(nb) &&
    /^-?\d+(\.\d+)?$/.test(String(a)) &&
    /^-?\d+(\.\d+)?$/.test(String(b))
  ) {
    return na - nb;
  }
  return String(a).localeCompare(String(b));
}

function matchCondition(val: any, op: string, target: any): boolean {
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
      return val !== null && val !== undefined && likeToRegex(String(target), false).test(String(val));
    case "ilike":
      return val !== null && val !== undefined && likeToRegex(String(target), true).test(String(val));
    case "is":
      if (target === null || target === "null") return val === null || val === undefined;
      if (target === true || target === "true") return val === true;
      if (target === false || target === "false") return val === false;
      return val === target;
    case "in": {
      const list = Array.isArray(target) ? target : [];
      return list.some((item) => item === val || (val !== null && val !== undefined && String(item) === String(val)));
    }
    case "cs":
    case "contains": {
      if (Array.isArray(val) && Array.isArray(target)) {
        return target.every((t) => val.some((v) => JSON.stringify(v) === JSON.stringify(t)));
      }
      if (typeof val === "object" && val !== null && typeof target === "object" && target !== null) {
        return Object.entries(target).every(([k, v]) => JSON.stringify(val[k]) === JSON.stringify(v));
      }
      return false;
    }
    case "cd":
    case "containedBy": {
      if (Array.isArray(val) && Array.isArray(target)) {
        return val.every((v) => target.some((t) => JSON.stringify(v) === JSON.stringify(t)));
      }
      return false;
    }
    default:
      return true;
  }
}

function parseOrClause(expr: string): FilterFn {
  // Split top-level commas (avoid splitting inside parentheses or quotes)
  const parts: string[] = [];
  let current = "";
  let depth = 0;
  let inQuotes = false;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '"' && expr[i - 1] !== "\\") {
      inQuotes = !inQuotes;
      current += ch;
      continue;
    }
    if (!inQuotes) {
      if (ch === "(") depth++;
      else if (ch === ")") depth = Math.max(0, depth - 1);
      else if (ch === "," && depth === 0) {
        if (current.trim()) parts.push(current.trim());
        current = "";
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());

  const fns: FilterFn[] = parts.map((part) => {
    const firstDot = part.indexOf(".");
    if (firstDot === -1) return () => true;
    const col = part.slice(0, firstDot).trim();
    const rest = part.slice(firstDot + 1);
    const secondDot = rest.indexOf(".");
    if (secondDot === -1) return () => true;
    let op = rest.slice(0, secondDot).trim();
    let rawVal = rest.slice(secondDot + 1);

    let negated = false;
    if (op === "not") {
      negated = true;
      const thirdDot = rawVal.indexOf(".");
      if (thirdDot !== -1) {
        op = rawVal.slice(0, thirdDot).trim();
        rawVal = rawVal.slice(thirdDot + 1);
      }
    }

    let parsedVal: any = rawVal;
    if (rawVal.startsWith('"') && rawVal.endsWith('"')) {
      parsedVal = rawVal.slice(1, -1);
    } else if (op === "in" && rawVal.startsWith("(") && rawVal.endsWith(")")) {
      parsedVal = rawVal
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim().replace(/^"|"$/g, ""));
    } else if (rawVal === "null") {
      parsedVal = null;
    } else if (rawVal === "true") {
      parsedVal = true;
    } else if (rawVal === "false") {
      parsedVal = false;
    }

    return (row: Row) => {
      const matched = matchCondition(row[col], op, parsedVal);
      return negated ? !matched : matched;
    };
  });

  return (row: Row) => fns.some((fn) => fn(row));
}

function projectColumns(row: Row, columns?: string): Row {
  if (!columns || columns.trim() === "*" || columns.includes("*")) {
    return clone(row);
  }
  const cols = columns
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);
  const out: Row = {};
  for (const col of cols) {
    // Handle aliasing `alias:col`
    if (col.includes(":")) {
      const [alias, realCol] = col.split(":").map((s) => s.trim());
      out[alias] = row[realCol] ?? null;
    } else {
      out[col] = row[col] !== undefined ? clone(row[col]) : null;
    }
  }
  return out;
}

function getBroadcastChannel(namespace: string): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  let ch = channelRegistry.get(namespace);
  if (!ch) {
    ch = new BroadcastChannel(`daysheet_rt_${namespace}`);
    channelRegistry.set(namespace, ch);
  }
  return ch;
}

class LocalTableStore {
  constructor(private readonly namespace: string) {}

  private key(table: string): string {
    return `${this.namespace}${table}`;
  }

  readTable(table: string): Row[] {
    const raw = safeStorageGet(this.key(table));
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  writeTable(table: string, rows: Row[]): void {
    safeStorageSet(this.key(table), JSON.stringify(rows));
    this.notifyChange(table);
  }

  private notifyChange(table: string): void {
    const ch = getBroadcastChannel(this.namespace);
    try {
      ch?.postMessage({ type: "postgres_changes", table, ts: Date.now() });
    } catch {
      // ignore broadcast errors
    }
  }
}

class LocalQueryBuilder implements PromiseLike<PostgrestResponse<any>> {
  private operation: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private selectColumns: string | undefined = "*";
  private selectOptions: { count?: string; head?: boolean } = {};
  private returnAfterWrite = false;
  private payload: any = null;
  private upsertOptions: { onConflict?: string; ignoreDuplicates?: boolean } = {};
  private filters: FilterFn[] = [];
  private orders: OrderSpec[] = [];
  private limitCount: number | null = null;
  private rangeSpec: { from: number; to: number } | null = null;
  private singleMode: "none" | "single" | "maybeSingle" = "none";

  constructor(
    private readonly store: LocalTableStore,
    private readonly table: string,
  ) {}

  select(columns = "*", options?: { count?: string; head?: boolean }) {
    if (this.operation !== "select") {
      this.returnAfterWrite = true;
    }
    this.selectColumns = columns;
    if (options) this.selectOptions = options;
    return this;
  }

  insert(values: Row | Row[], _options?: Record<string, any>) {
    this.operation = "insert";
    this.payload = values;
    return this;
  }

  update(values: Row, _options?: Record<string, any>) {
    this.operation = "update";
    this.payload = values;
    return this;
  }

  upsert(values: Row | Row[], options?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.operation = "upsert";
    this.payload = values;
    this.upsertOptions = options || {};
    return this;
  }

  delete(_options?: Record<string, any>) {
    this.operation = "delete";
    return this;
  }

  eq(column: string, value: any) {
    this.filters.push((row) => matchCondition(row[column], "eq", value));
    return this;
  }

  neq(column: string, value: any) {
    this.filters.push((row) => matchCondition(row[column], "neq", value));
    return this;
  }

  gt(column: string, value: any) {
    this.filters.push((row) => matchCondition(row[column], "gt", value));
    return this;
  }

  gte(column: string, value: any) {
    this.filters.push((row) => matchCondition(row[column], "gte", value));
    return this;
  }

  lt(column: string, value: any) {
    this.filters.push((row) => matchCondition(row[column], "lt", value));
    return this;
  }

  lte(column: string, value: any) {
    this.filters.push((row) => matchCondition(row[column], "lte", value));
    return this;
  }

  like(column: string, pattern: string) {
    this.filters.push((row) => matchCondition(row[column], "like", pattern));
    return this;
  }

  ilike(column: string, pattern: string) {
    this.filters.push((row) => matchCondition(row[column], "ilike", pattern));
    return this;
  }

  is(column: string, value: any) {
    this.filters.push((row) => matchCondition(row[column], "is", value));
    return this;
  }

  in(column: string, values: any[]) {
    this.filters.push((row) => matchCondition(row[column], "in", values));
    return this;
  }

  contains(column: string, value: any) {
    this.filters.push((row) => matchCondition(row[column], "contains", value));
    return this;
  }

  containedBy(column: string, value: any) {
    this.filters.push((row) => matchCondition(row[column], "containedBy", value));
    return this;
  }

  match(query: Record<string, any>) {
    for (const [col, val] of Object.entries(query)) {
      this.eq(col, val);
    }
    return this;
  }

  not(column: string, operator: string, value: any) {
    this.filters.push((row) => !matchCondition(row[column], operator, value));
    return this;
  }

  filter(column: string, operator: string, value: any) {
    let op = operator;
    let negated = false;
    if (op.startsWith("not.")) {
      negated = true;
      op = op.slice(4);
    }
    this.filters.push((row) => {
      const m = matchCondition(row[column], op, value);
      return negated ? !m : m;
    });
    return this;
  }

  or(filters: string) {
    this.filters.push(parseOrClause(filters));
    return this;
  }

  order(column: string, options?: { ascending?: boolean; nullsFirst?: boolean }) {
    this.orders.push({
      column,
      ascending: options?.ascending !== false,
      nullsFirst: options?.nullsFirst,
    });
    return this;
  }

  limit(count: number) {
    this.limitCount = count;
    return this;
  }

  range(from: number, to: number) {
    this.rangeSpec = { from, to };
    return this;
  }

  single() {
    this.singleMode = "single";
    return this;
  }

  maybeSingle() {
    this.singleMode = "maybeSingle";
    return this;
  }

  private applyFilters(rows: Row[]): Row[] {
    if (this.filters.length === 0) return rows;
    return rows.filter((row) => this.filters.every((fn) => fn(row)));
  }

  private applySortAndSlice(rows: Row[]): Row[] {
    let result = [...rows];
    if (this.orders.length > 0) {
      result.sort((a, b) => {
        for (const ord of this.orders) {
          const av = a[ord.column];
          const bv = b[ord.column];
          const aNull = av === null || av === undefined;
          const bNull = bv === null || bv === undefined;
          if (aNull && bNull) continue;
          if (aNull) return ord.nullsFirst ? -1 : 1;
          if (bNull) return ord.nullsFirst ? 1 : -1;
          const cmp = compareValues(av, bv);
          if (cmp !== 0) return ord.ascending ? cmp : -cmp;
        }
        return 0;
      });
    }
    if (this.rangeSpec) {
      result = result.slice(this.rangeSpec.from, this.rangeSpec.to + 1);
    }
    if (this.limitCount !== null) {
      result = result.slice(0, this.limitCount);
    }
    return result;
  }

  private finalizeOutput(rows: Row[], totalCount?: number): PostgrestResponse<any> {
    if (this.selectOptions.head) {
      return {
        data: null,
        error: null,
        count: totalCount ?? rows.length,
        status: 200,
        statusText: "OK",
      };
    }

    const projected = rows.map((r) => projectColumns(r, this.selectColumns));

    if (this.singleMode === "single") {
      if (projected.length === 0) {
        return {
          data: null,
          error: {
            message: "JSON object requested, multiple (or no) rows returned",
            details: "The result contains 0 rows",
            hint: "",
            code: "PGRST116",
          },
          count: totalCount ?? 0,
          status: 406,
          statusText: "Not Acceptable",
        };
      }
      return {
        data: projected[0],
        error: null,
        count: totalCount ?? projected.length,
        status: 200,
        statusText: "OK",
      };
    }

    if (this.singleMode === "maybeSingle") {
      return {
        data: projected[0] ?? null,
        error: null,
        count: totalCount ?? projected.length,
        status: 200,
        statusText: "OK",
      };
    }

    return {
      data: projected,
      error: null,
      count: totalCount ?? projected.length,
      status: 200,
      statusText: "OK",
    };
  }

  private prepareInsertedRow(raw: Row, existingRows: Row[]): Row {
    const now = new Date().toISOString();
    const row = clone(raw);
    const pk = DEFAULT_PRIMARY_KEYS[this.table] || "id";

    if (pk === "id" && (row.id === undefined || row.id === null || row.id === "")) {
      if (this.table === "app_settings") {
        row.id = 1;
      } else if (INTEGER_ID_TABLES.has(this.table)) {
        const maxId = existingRows.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0);
        row.id = maxId + 1;
      } else {
        row.id = generateUuid();
      }
    }

    if (row.created_at === undefined) row.created_at = now;
    if (row.updated_at === undefined) row.updated_at = now;
    return row;
  }

  private execute(): PostgrestResponse<any> {
    const tableRows = this.store.readTable(this.table);

    if (this.operation === "select") {
      const filtered = this.applyFilters(tableRows);
      const total = filtered.length;
      const sliced = this.applySortAndSlice(filtered);
      return this.finalizeOutput(sliced, total);
    }

    if (this.operation === "insert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      const inserted: Row[] = [];
      const nextRows = [...tableRows];

      for (const item of items) {
        const prepared = this.prepareInsertedRow(item || {}, nextRows);
        nextRows.push(prepared);
        inserted.push(prepared);
      }

      this.store.writeTable(this.table, nextRows);
      if (this.returnAfterWrite || this.singleMode !== "none") {
        return this.finalizeOutput(inserted, inserted.length);
      }
      return { data: null, error: null, count: inserted.length, status: 201, statusText: "Created" };
    }

    if (this.operation === "upsert") {
      const items = Array.isArray(this.payload) ? this.payload : [this.payload];
      const conflictCols = (
        this.upsertOptions.onConflict ||
        DEFAULT_PRIMARY_KEYS[this.table] ||
        "id"
      )
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);

      const nextRows = [...tableRows];
      const affected: Row[] = [];
      const now = new Date().toISOString();

      for (const item of items) {
        const incoming = clone(item || {});
        const matchIdx = nextRows.findIndex((existing) =>
          conflictCols.every((col) => {
            const val = incoming[col];
            return val !== undefined && existing[col] !== undefined && String(existing[col]) === String(val);
          }),
        );

        if (matchIdx >= 0) {
          if (!this.upsertOptions.ignoreDuplicates) {
            const merged = {
              ...nextRows[matchIdx],
              ...incoming,
              updated_at: incoming.updated_at ?? now,
            };
            nextRows[matchIdx] = merged;
            affected.push(merged);
          } else {
            affected.push(nextRows[matchIdx]);
          }
        } else {
          const prepared = this.prepareInsertedRow(incoming, nextRows);
          nextRows.push(prepared);
          affected.push(prepared);
        }
      }

      this.store.writeTable(this.table, nextRows);
      if (this.returnAfterWrite || this.singleMode !== "none") {
        return this.finalizeOutput(affected, affected.length);
      }
      return { data: null, error: null, count: affected.length, status: 200, statusText: "OK" };
    }

    if (this.operation === "update") {
      const now = new Date().toISOString();
      const updated: Row[] = [];
      const patch = clone(this.payload || {});

      const nextRows = tableRows.map((row) => {
        if (this.filters.every((fn) => fn(row))) {
          const merged = {
            ...row,
            ...patch,
            updated_at: patch.updated_at ?? now,
          };
          updated.push(merged);
          return merged;
        }
        return row;
      });

      this.store.writeTable(this.table, nextRows);
      if (this.returnAfterWrite || this.singleMode !== "none") {
        return this.finalizeOutput(updated, updated.length);
      }
      return { data: null, error: null, count: updated.length, status: 200, statusText: "OK" };
    }

    if (this.operation === "delete") {
      const deleted: Row[] = [];
      const kept: Row[] = [];
      for (const row of tableRows) {
        if (this.filters.every((fn) => fn(row))) {
          deleted.push(row);
        } else {
          kept.push(row);
        }
      }
      this.store.writeTable(this.table, kept);
      if (this.returnAfterWrite || this.singleMode !== "none") {
        return this.finalizeOutput(deleted, deleted.length);
      }
      return { data: null, error: null, count: deleted.length, status: 200, statusText: "OK" };
    }

    return { data: [], error: null, count: 0, status: 200, statusText: "OK" };
  }

  then<TResult1 = PostgrestResponse<any>, TResult2 = never>(
    onfulfilled?: ((value: PostgrestResponse<any>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return Promise.resolve()
      .then(() => this.execute())
      .then(onfulfilled, onrejected);
  }

  catch<TResult = never>(
    onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | null,
  ): Promise<PostgrestResponse<any> | TResult> {
    return this.then(undefined, onrejected);
  }

  finally(onfinally?: (() => void) | null): Promise<PostgrestResponse<any>> {
    return this.then(
      (value) => {
        onfinally?.();
        return value;
      },
      (reason) => {
        onfinally?.();
        throw reason;
      },
    );
  }
}

class LocalRealtimeChannel {
  private listeners: Array<{ type: string; filter: any; cb: (payload: any) => void }> = [];
  private bcHandler: ((ev: MessageEvent) => void) | null = null;
  private bc: BroadcastChannel | null = null;

  constructor(
    public readonly topic: string,
    private readonly namespace: string,
  ) {}

  on(type: string, filter: any, callback: (payload: any) => void) {
    this.listeners.push({ type, filter, cb: callback });
    return this;
  }

  subscribe(callback?: (status: string, err?: Error) => void) {
    this.bc = getBroadcastChannel(this.namespace);
    if (this.bc) {
      this.bcHandler = (ev: MessageEvent) => {
        const msg = ev.data || {};
        for (const l of this.listeners) {
          if (l.type === "postgres_changes" && msg.type === "postgres_changes") {
            const targetTable = l.filter?.table;
            if (!targetTable || targetTable === msg.table) {
              l.cb({ eventType: "UPDATE", table: msg.table, new: {}, old: {} });
            }
          } else if (l.type === "broadcast" && msg.type === "broadcast") {
            if (!l.filter?.event || l.filter.event === msg.event) {
              l.cb({ event: msg.event, payload: msg.payload });
            }
          }
        }
      };
      this.bc.addEventListener("message", this.bcHandler);
    }
    setTimeout(() => callback?.("SUBSCRIBED"), 15);
    return this;
  }

  async send(payload: { type: string; event?: string; payload?: any }) {
    const bc = getBroadcastChannel(this.namespace);
    try {
      bc?.postMessage({
        type: payload.type || "broadcast",
        event: payload.event,
        payload: payload.payload,
        topic: this.topic,
        ts: Date.now(),
      });
    } catch {
      // ignore
    }
    return "ok";
  }

  unsubscribe() {
    if (this.bc && this.bcHandler) {
      this.bc.removeEventListener("message", this.bcHandler);
    }
    this.listeners = [];
    return Promise.resolve("ok");
  }
}

export class LocalSupabaseClient {
  private readonly namespace: string;
  private readonly store: LocalTableStore;
  private readonly channels = new Set<LocalRealtimeChannel>();

  constructor(supabaseUrl: string, _supabaseKey: string, _options?: any) {
    this.namespace = deriveNamespace(supabaseUrl);
    this.store = new LocalTableStore(this.namespace);
  }

  from(table: string) {
    return new LocalQueryBuilder(this.store, table);
  }

  schema(_schema: string) {
    return this;
  }

  rpc(_fn: string, _params?: any) {
    return Promise.resolve({ data: null, error: null, status: 200, statusText: "OK" });
  }

  channel(name: string, _opts?: any) {
    const ch = new LocalRealtimeChannel(name, this.namespace);
    this.channels.add(ch);
    return ch;
  }

  removeChannel(channel: LocalRealtimeChannel) {
    this.channels.delete(channel);
    return channel.unsubscribe();
  }

  removeAllChannels() {
    const all = Array.from(this.channels);
    this.channels.clear();
    return Promise.all(all.map((c) => c.unsubscribe()));
  }

  auth = {
    getUser: async () => ({ data: { user: null }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    signOut: async () => ({ error: null }),
    onAuthStateChange: () => ({
      data: { subscription: { unsubscribe: () => {} } },
    }),
  };

  storage = {
    from: (_bucket: string) => ({
      upload: async (path: string) => ({ data: { path }, error: null }),
      getPublicUrl: (path: string) => ({ data: { publicUrl: path } }),
      remove: async () => ({ data: [], error: null }),
    }),
  };
}

export type SupabaseClient = LocalSupabaseClient;

export function createClient(
  supabaseUrl: string,
  supabaseKey: string,
  options?: Record<string, any>,
): LocalSupabaseClient {
  return new LocalSupabaseClient(supabaseUrl, supabaseKey, options);
}

export default { createClient };
