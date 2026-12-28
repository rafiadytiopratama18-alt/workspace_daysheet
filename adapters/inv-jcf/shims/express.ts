import { BrowserBuffer } from "./buffer-poly";

type HandlerFn = (req: any, res: any, next: (err?: any) => void) => any;

interface RouteLayer {
  method: string | null; // null = middleware (app.use)
  prefix: string | null;
  pattern: RegExp | null;
  paramNames: string[];
  handlers: HandlerFn[];
}

function compilePattern(routePath: string): { pattern: RegExp; paramNames: string[] } {
  const paramNames: string[] = [];
  const escaped = routePath
    .split("/")
    .map((seg) => {
      if (seg.startsWith(":")) {
        paramNames.push(seg.slice(1));
        return "([^/]+)";
      }
      return seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  return {
    pattern: new RegExp(`^${escaped}\\/?$`),
    paramNames,
  };
}

function createExpressApp() {
  const layers: RouteLayer[] = [];

  const register = (method: string | null, pathOrFn: any, ...rest: any[]) => {
    if (typeof pathOrFn === "function") {
      layers.push({
        method,
        prefix: null,
        pattern: null,
        paramNames: [],
        handlers: [pathOrFn, ...rest].flat(),
      });
      return app;
    }
    const routePath = String(pathOrFn || "/");
    if (method === null) {
      layers.push({
        method: null,
        prefix: routePath,
        pattern: null,
        paramNames: [],
        handlers: rest.flat(),
      });
    } else {
      const { pattern, paramNames } = compilePattern(routePath);
      layers.push({
        method,
        prefix: null,
        pattern,
        paramNames,
        handlers: rest.flat(),
      });
    }
    return app;
  };

  const app: any = {
    disable: () => app,
    set: () => app,
    use: (pathOrFn: any, ...rest: any[]) => register(null, pathOrFn, ...rest),
    get: (p: string, ...h: any[]) => register("GET", p, ...h),
    post: (p: string, ...h: any[]) => register("POST", p, ...h),
    put: (p: string, ...h: any[]) => register("PUT", p, ...h),
    patch: (p: string, ...h: any[]) => register("PATCH", p, ...h),
    delete: (p: string, ...h: any[]) => register("DELETE", p, ...h),

    async handleFetch(request: Request): Promise<Response> {
      const url = new URL(request.url, window.location.origin);
      const method = request.method.toUpperCase();

      const headersObj: Record<string, string> = {};
      request.headers.forEach((v, k) => {
        headersObj[k.toLowerCase()] = v;
      });

      const queryObj: Record<string, string> = {};
      url.searchParams.forEach((v, k) => {
        queryObj[k] = v;
      });

      let body: any = {};
      if (method !== "GET" && method !== "HEAD") {
        const ct = headersObj["content-type"] || "";
        const rawText = await request.text();
        if (rawText) {
          if (ct.includes("application/json")) {
            try {
              body = JSON.parse(rawText);
            } catch {
              body = {};
            }
          } else {
            body = rawText;
          }
        }
      }

      const req: any = {
        method,
        path: url.pathname,
        originalUrl: url.pathname + url.search,
        url: url.pathname + url.search,
        headers: headersObj,
        query: queryObj,
        params: {},
        body,
        ip: "127.0.0.1",
        socket: { remoteAddress: "127.0.0.1" },
        header(name: string) {
          return headersObj[name.toLowerCase()];
        },
        get(name: string) {
          return headersObj[name.toLowerCase()];
        },
        on() {
          return req;
        },
      };

      let statusCode = 200;
      const resHeaders = new Headers();
      let settled = false;
      let resolveResponse!: (r: Response) => void;
      const responsePromise = new Promise<Response>((resolve) => {
        resolveResponse = resolve;
      });

      const finish = (payload?: any) => {
        if (settled) return;
        settled = true;
        if (payload === undefined || payload === null) {
          resolveResponse(new Response(null, { status: statusCode, headers: resHeaders }));
          return;
        }
        if (payload instanceof Uint8Array || payload instanceof BrowserBuffer) {
          const u8 = new Uint8Array(payload);
          resolveResponse(new Response(u8, { status: statusCode, headers: resHeaders }));
          return;
        }
        resolveResponse(new Response(String(payload), { status: statusCode, headers: resHeaders }));
      };

      const res: any = {
        get headersSent() {
          return settled;
        },
        status(code: number) {
          statusCode = code;
          return res;
        },
        setHeader(k: string, v: string | number | string[]) {
          resHeaders.set(k, Array.isArray(v) ? v.join(", ") : String(v));
          return res;
        },
        set(k: string, v: string) {
          resHeaders.set(k, v);
          return res;
        },
        header(k: string, v: string) {
          resHeaders.set(k, v);
          return res;
        },
        type(ct: string) {
          resHeaders.set("Content-Type", ct);
          return res;
        },
        flushHeaders() {},
        write() {
          return true;
        },
        json(data: any) {
          if (!resHeaders.has("Content-Type")) {
            resHeaders.set("Content-Type", "application/json; charset=utf-8");
          }
          finish(JSON.stringify(data));
          return res;
        },
        send(data: any) {
          if (data instanceof Uint8Array || data instanceof BrowserBuffer) {
            finish(data);
          } else if (typeof data === "object" && data !== null) {
            return res.json(data);
          } else {
            finish(data ?? "");
          }
          return res;
        },
        sendStatus(code: number) {
          statusCode = code;
          finish(String(code));
          return res;
        },
        end(data?: any) {
          finish(data);
          return res;
        },
      };

      const queue: Array<{ fn: HandlerFn; params?: Record<string, string>; isError: boolean }> = [];
      for (const layer of layers) {
        if (layer.method === null) {
          if (layer.prefix && !url.pathname.startsWith(layer.prefix)) continue;
          for (const fn of layer.handlers) {
            queue.push({ fn, isError: fn.length === 4 });
          }
        } else if (layer.method === method && layer.pattern) {
          const match = url.pathname.match(layer.pattern);
          if (match) {
            const params: Record<string, string> = {};
            layer.paramNames.forEach((name, idx) => {
              params[name] = decodeURIComponent(match[idx + 1] || "");
            });
            for (const fn of layer.handlers) {
              queue.push({ fn, params, isError: fn.length === 4 });
            }
          }
        }
      }

      let cursor = 0;
      const dispatch = async (err?: any): Promise<void> => {
        if (settled) return;
        while (cursor < queue.length) {
          const step = queue[cursor++];
          if (err && !step.isError) continue;
          if (!err && step.isError) continue;
          if (step.params) req.params = step.params;
          let nextCalled = false;
          let nextErr: any = undefined;
          const next = (e?: any) => {
            nextCalled = true;
            nextErr = e;
          };
          try {
            const result = step.isError
              ? (step.fn as any)(err, req, res, next)
              : step.fn(req, res, next);
            if (result && typeof result.then === "function") {
              await result;
            }
          } catch (thrown) {
            err = thrown;
            continue;
          }
          if (settled) return;
          if (nextCalled) {
            err = nextErr;
            continue;
          }
          return;
        }
        if (!settled) {
          statusCode = err ? 500 : 404;
          res.json({ error: err ? String(err?.message || err) : "Endpoint tidak ditemukan" });
        }
      };

      await dispatch();
      return responsePromise;
    },
  };

  return app;
}

(createExpressApp as any).json = () => (_req: any, _res: any, next: () => void) => next();
(createExpressApp as any).urlencoded = () => (_req: any, _res: any, next: () => void) => next();
(createExpressApp as any).static = () => (_req: any, _res: any, next: () => void) => next();

export default createExpressApp;
