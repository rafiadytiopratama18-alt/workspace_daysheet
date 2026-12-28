declare module "@inventory-server/index" {
  const app: {
    fetch: (request: Request, env?: Record<string, unknown>) => Promise<Response>;
  };
  export default app;
}

declare module "@inventory-ria-api/index" {
  const app: {
    fetch: (request: Request, env?: Record<string, unknown>) => Promise<Response>;
  };
  export default app;
}

declare module "@dakar-cf/app.js" {
  export function createApp(): {
    fetch: (request: Request, env?: Record<string, unknown>) => Promise<Response>;
  };
}

declare module "@order-worker/index" {
  const app: {
    fetch: (request: Request, env?: Record<string, unknown>) => Promise<Response>;
  };
  export default app;
}

declare module "@inv-jcf-server/app.ts" {
  export function createApp(): {
    app: {
      handleFetch: (request: Request) => Promise<Response>;
    };
    store: unknown;
    realtime: unknown;
  };
}
