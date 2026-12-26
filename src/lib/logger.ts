type Level = "info" | "warn" | "error";
type Fields = Record<string, string | number | boolean | null | undefined>;

const SECRETS =
  /(?:sk|rk|pk)_(?:test|live)_\w+|whsec_\w+|(?<=:\/\/[^:\s/]*:)[^@\s]+(?=@)/g;

/** Reduces an unknown error to fields that are safe to log. */
export function errorFields(error: unknown): Fields {
  if (!(error instanceof Error)) return { error: "non-error thrown" };
  const code = (error as { code?: unknown }).code;
  return {
    error: error.name,
    code: typeof code === "string" ? code : undefined,
    message: error.message.replace(SECRETS, "[redacted]").slice(0, 500),
  };
}

/**
 * One JSON object per line, which Vercel and most log tools index as is.
 * Never pass customer details; identify orders by id.
 */
export function log(level: Level, event: string, fields: Fields = {}) {
  console[level](
    JSON.stringify({ time: new Date().toISOString(), level, event, ...fields })
  );
}
