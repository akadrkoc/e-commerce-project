import { createHash } from "node:crypto";
import { getPrisma } from "./prisma";

/**
 * Fixed-window limiter backed by Postgres, because memory is not shared
 * between serverless instances. A single upsert keeps the count atomic.
 */
export async function isRateLimited(
  request: Request,
  scope: string,
  limit: number,
  windowSeconds = 60
) {
  // Vercel overwrites x-forwarded-for, so clients cannot spoof it there.
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  // Hashed so that addresses are not stored in the clear.
  const key = createHash("sha256").update(`${scope}:${ip}`).digest("hex");
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);

  const prisma = getPrisma();
  const [row] = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "windowStart", "count")
    VALUES (${key}, ${windowStart}, 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimit"."windowStart" = EXCLUDED."windowStart"
        THEN "RateLimit"."count" + 1 ELSE 1 END,
      "windowStart" = EXCLUDED."windowStart"
    RETURNING "count"`;

  // Occasionally forget old visitors instead of running a scheduled job.
  if (Math.random() < 0.01) {
    await prisma.rateLimit.deleteMany({
      where: { windowStart: { lt: new Date(Date.now() - 86_400_000) } },
    });
  }
  return row.count > limit;
}
