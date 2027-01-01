// The Neon database was connected with the prefix "BETTER_AUTH_SECRET", so accept both spellings.
const read = (name) => process.env[name] || process.env[`BETTER_AUTH_SECRET_${name}`];

export const databaseUrl = () => read("DATABASE_URL");
export const directDatabaseUrl = () => read("DATABASE_URL_UNPOOLED") || databaseUrl();
