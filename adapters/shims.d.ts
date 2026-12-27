declare module "@inventory-server/index" {
  const app: {
    fetch: (request: Request, env?: Record<string, unknown>) => Promise<Response>;
  };
  export default app;
}
