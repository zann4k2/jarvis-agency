// Shared Postgres connection settings for the app (src/lib/db.ts) and scripts/migrate.mjs.

/**
 * Build node-postgres options for a DATABASE_URL.
 *
 * - Render internal URLs (same region/workspace) need no TLS: nothing is changed.
 * - Render external URLs end in ".render.com" and carry "?sslmode=require".
 *   node-postgres 8.x treats sslmode=require as verify-full, and Render's
 *   certificate chain is not always in Node's trust store, so TLS is enabled
 *   without certificate verification for those hosts (still encrypted).
 * - DATABASE_SSL=true forces TLS (no verification); DATABASE_SSL=false disables it.
 * - sslmode=disable in the URL always wins.
 */
export function pgConnectionConfig(connectionString) {
  const config = { connectionString };
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    return config;
  }
  const sslmode = (url.searchParams.get("sslmode") || "").toLowerCase();
  const override = (process.env.DATABASE_SSL || "").trim().toLowerCase();
  if (sslmode === "disable" || override === "false" || override === "0") {
    if (override === "false" || override === "0") config.ssl = false;
    return config;
  }
  const renderExternal = /\.render\.com$/i.test(url.hostname);
  if (override === "true" || override === "1" || renderExternal) {
    config.ssl = { rejectUnauthorized: false };
  }
  return config;
}
