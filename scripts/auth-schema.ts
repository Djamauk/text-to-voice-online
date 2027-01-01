// Prints the sign-in tables for an empty database: npx tsx scripts/auth-schema.ts
import { getMigrations } from "better-auth/db/migration";
import { auth } from "../server/auth.js";

const { compileMigrations } = await getMigrations(auth.options);
console.log(await compileMigrations());
process.exit(0);
