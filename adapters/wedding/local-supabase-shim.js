/**
 * 1.7 One Decoration (wedding) — Pure-Local Supabase Shim
 * Drop-in replacement untuk window.supabase berbasis localStorage (tanpa koneksi server Supabase).
 */
(function initWeddingLocalSupabase(global) {
  "use strict";

  var PREFIX = "daysheet_localdb__wedding__";
  var FILE_PREFIX = "daysheet_localdb__wedding__file__";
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
