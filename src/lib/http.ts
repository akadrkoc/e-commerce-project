import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { errorFields, log } from "./logger";

/** An error whose message is safe to show to the client. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {}
  ) {
    super(message);
  }
}

/** Reads a body while enforcing the limit, even if Content-Length lies. */
export async function readBody(request: Request, maxBytes: number) {
  const tooLarge = () =>
    new HttpError(413, "too_large", "Request body is too large");
  if (Number(request.headers.get("content-length")) > maxBytes) throw tooLarge();
  if (!request.body) return "";

  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > maxBytes) throw tooLarge();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * Requiring a JSON content type also forces a CORS preflight, so other sites
 * cannot submit these endpoints from a visitor's browser.
 */
export async function readJson(request: Request, maxBytes = 32_768) {
  const type = request.headers.get("content-type")?.split(";")[0].trim();
  if (type !== "application/json") {
    throw new HttpError(415, "unsupported_media_type", "Expected JSON");
  }
  const body = await readBody(request, maxBytes);
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new HttpError(400, "invalid_json", "Malformed JSON");
  }
}

/** Shared error handling, request ids and cache headers for API routes. */
export function apiRoute(
  route: string,
  handler: (request: Request, requestId: string) => Promise<object>
) {
  return async (request: Request) => {
    const requestId = randomUUID();
    const headers = { "Cache-Control": "no-store", "X-Request-Id": requestId };
    try {
      return NextResponse.json(await handler(request, requestId), { headers });
    } catch (error) {
      if (error instanceof HttpError) {
        log("warn", "api.rejected", {
          route,
          requestId,
          status: error.status,
          code: error.code,
        });
        return NextResponse.json(
          { error: error.message, code: error.code, ...error.details },
          { status: error.status, headers }
        );
      }
      log("error", "api.failed", { route, requestId, ...errorFields(error) });
      return NextResponse.json(
        { error: "Something went wrong. Please try again.", code: "internal" },
        { status: 500, headers }
      );
    }
  };
}
