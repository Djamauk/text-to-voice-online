// Creates the tables on a new, empty database during the build. Safe to run every time.
import { readFileSync } from "node:fs";
import pg from "pg";
import { directDatabaseUrl } from "../server/env.mjs";

const url = directDatabaseUrl();
if (!url) process.exit(0);

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(20270101)");
  const { rows } = await client.query(`SELECT to_regclass('public."user"') AS found`);
  if (!rows[0].found) await client.query(readFileSync("db/auth-tables.sql", "utf8"));
  await client.query(readFileSync("db/app-tables.sql", "utf8"));
  await client.query("COMMIT");
  console.log("Database ready.");
} finally {
  await client.end();
}
