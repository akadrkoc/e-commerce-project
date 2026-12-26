import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { getDatabaseUrl, isLoopback } from "./env";
import { log } from "./logger";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function getSslConfig(url: URL): pg.PoolConfig["ssl"] {
  if (isLoopback(url)) return false;

  const ca = process.env.DATABASE_CA_CERT;
  // Hosting dashboards often store multi-line values with escaped newlines.
  if (ca) return { ca: ca.replace(/\\n/g, "\n"), rejectUnauthorized: true };

  // Supabase signs its certificates with a private CA, so without that CA the
  // connection is encrypted but the server's identity is not verified.
  log("warn", "db.tls_unverified", { fix: "set DATABASE_CA_CERT" });
  return { rejectUnauthorized: false };
}

function createPrismaClient() {
  const url = getDatabaseUrl();
  const ssl = getSslConfig(url);
  // pg lets sslmode in the URL silently override the `ssl` option.
  url.searchParams.delete("sslmode");

  const pool = new pg.Pool({
    connectionString: url.toString(),
    ssl,
    max: 5,
    connectionTimeoutMillis: 10_000,
    query_timeout: 10_000,
  });
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

/** Created on first use so that importing this module needs no database. */
export function getPrisma() {
  return (globalForPrisma.prisma ??= createPrismaClient());
}
