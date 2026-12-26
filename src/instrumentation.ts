import type { Instrumentation } from "next";
import { errorFields, log } from "./lib/logger";

/** Logs uncaught render and route errors in the same format as our own logs. */
export const onRequestError: Instrumentation.onRequestError = (
  error,
  request,
  context
) => {
  const digest = (error as { digest?: unknown } | null)?.digest;
  log("error", "request.failed", {
    // The query string may hold a checkout session id.
    path: request.path.split("?")[0],
    method: request.method,
    route: context.routePath,
    digest: typeof digest === "string" ? digest : undefined,
    ...errorFields(error),
  });
};
