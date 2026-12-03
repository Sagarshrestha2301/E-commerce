import { REQUEST_ID_HEADER, logger } from "@/lib/logger";

type RequestInfo = {
  path: string;
  method: string;
  headers: Record<string, string | string[] | undefined>;
};

/**
 * Next.js calls this for unhandled server errors. Logging them as one
 * structured line keeps the request id from the middleware attached.
 */
export function onRequestError(
  error: unknown,
  request: RequestInfo,
  context: { routerKind?: string; routePath?: string; routeType?: string }
): void {
  const headerEntry = Object.entries(request.headers ?? {}).find(
    ([key]) => key.toLowerCase() === REQUEST_ID_HEADER
  );
  const requestId = Array.isArray(headerEntry?.[1]) ? headerEntry?.[1][0] : headerEntry?.[1];
  logger.error("http.unhandled_error", {
    requestId: requestId ?? null,
    method: request.method,
    path: request.path,
    routerKind: context?.routerKind,
    routePath: context?.routePath,
    routeType: context?.routeType,
    error: error instanceof Error ? { name: error.name, message: error.message } : String(error)
  });
}
