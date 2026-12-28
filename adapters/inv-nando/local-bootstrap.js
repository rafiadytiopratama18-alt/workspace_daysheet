/**
 * iStock (Inv_nando) — Pure-Local Bootstrap
 * Memastikan iStock selalu berjalan dalam mode lokal (localStorage + demoSeed)
 * tanpa menghubungi server API atau Supabase.
 */
(function initIStockLocal(global) {
  "use strict";

  global.__ISTOCK_CONFIG__ = {
    mode: "local",
    supabaseUrl: "",
    supabaseAnonKey: "",
  };

  try {
    if (global.localStorage) {
      var CREDS_FLAG = "daysheet_localdb__inv_nando____creds_v2";
      if (!global.localStorage.getItem(CREDS_FLAG)) {
        for (var i = global.localStorage.length - 1; i >= 0; i--) {
          var k = global.localStorage.key(i);
          if (k && k.indexOf("istock_") === 0) {
            global.localStorage.removeItem(k);
          }
        }
        global.localStorage.setItem(CREDS_FLAG, "done");
      }
      var saved = global.localStorage.getItem("istock_env_config_v1");
      if (saved) {
        var parsed = JSON.parse(saved);
        if (parsed && parsed.mode === "supabase") {
          global.localStorage.removeItem("istock_env_config_v1");
        }
      }
    }
  } catch (_) {}

  if (typeof global.fetch === "function") {
    var originalFetch = global.fetch.bind(global);
    global.fetch = function (input, init) {
      var rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      var pathname = "";
      try {
        pathname = new URL(rawUrl, global.location.origin).pathname;
      } catch (_) {
        pathname = rawUrl || "";
      }

      if (pathname === "/api/config") {
        return Promise.resolve(
          new Response(
            JSON.stringify({ mode: "local", supabaseUrl: "", supabaseAnonKey: "" }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        );
      }

      if (pathname === "/api/auth/public-policy") {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              registrationEnabled: true,
              requirePasswordApproval: false,
              businessName: "iStock Indonesia",
              hasCloudData: false,
              cloudRevision: 0,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        );
      }

      if (pathname.startsWith("/api/supabase/") || pathname.startsWith("/api/auth/")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ ok: false, error: "Mode lokal aktif." }),
            { status: 404, headers: { "Content-Type": "application/json" } }
          )
        );
      }

      return originalFetch(input, init);
    };
  }
})(window);
