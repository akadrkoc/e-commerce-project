import { rmSync } from "node:fs";
import pg from "pg";
import { E2E_DATABASE_URL, migrate } from "./test-database";

async function main() {
  migrate(E2E_DATABASE_URL);
  // Next.js keeps cached listings on disk, possibly from another database.
  rmSync(".next/cache/fetch-cache", { recursive: true, force: true });
  const client = new pg.Client({ connectionString: E2E_DATABASE_URL });
  await client.connect();
  await client.query(
    `TRUNCATE "Product", "Order", "OrderItem", "WebhookEvent", "RateLimit" CASCADE`
  );
  await client.query(
    `INSERT INTO "Product" ("id", "name", "description", "priceCents", "image", "category")
     SELECT 'e2e-' || n, 'Test Coffee ' || n, 'Fixture coffee number ' || n || '.',
            1000 + n, 'https://images.unsplash.com/photo-' || n, 'Fixture'
     FROM generate_series(1, 6) AS n`
  );
  await client.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
