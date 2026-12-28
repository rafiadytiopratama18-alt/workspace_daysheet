export function noopMiddleware() {
  return (_req: any, _res: any, next: () => void) => next();
}

export default noopMiddleware;
