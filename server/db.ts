import pg from "pg";

// Neon (installed from the Vercel Marketplace) sets DATABASE_URL.
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
