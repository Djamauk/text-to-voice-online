import pg from "pg";
import { databaseUrl } from "./env.mjs";

export const pool = new pg.Pool({ connectionString: databaseUrl(), max: 5 });
