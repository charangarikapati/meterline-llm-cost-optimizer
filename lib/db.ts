/**
 * Storage: Supabase over its REST API, called with fetch.
 *
 * No client library on purpose. Two small tables and five queries do not justify
 * a dependency, and every call here is server-only, using the service key that
 * never reaches the browser. If the environment variables are missing, every
 * helper reports "not configured" and the app degrades to the manual form.
 */

export type DbConfig = { url: string; key: string };

export function dbConfig(): DbConfig | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

function headers(config: DbConfig, extra: Record<string, string> = {}) {
  return {
    apikey: config.key,
    authorization: `Bearer ${config.key}`,
    "content-type": "application/json",
    ...extra,
  };
}

/** Insert one row and return it. Throws on a non-2xx so callers can 500 honestly. */
export async function insertRow<T>(table: string, row: Record<string, unknown>): Promise<T> {
  const config = dbConfig();
  if (!config) throw new Error("storage is not configured");
  const response = await fetch(`${config.url}/rest/v1/${table}`, {
    method: "POST",
    headers: headers(config, { prefer: "return=representation" }),
    body: JSON.stringify(row),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`insert into ${table} failed: ${response.status} ${await response.text()}`);
  }
  const rows = (await response.json()) as T[];
  return rows[0];
}

export async function selectOne<T>(table: string, query: string): Promise<T | null> {
  const config = dbConfig();
  if (!config) throw new Error("storage is not configured");
  const response = await fetch(`${config.url}/rest/v1/${table}?${query}`, {
    headers: headers(config),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`select from ${table} failed: ${response.status}`);
  }
  const rows = (await response.json()) as T[];
  return rows[0] ?? null;
}

export async function selectMany<T>(table: string, query: string): Promise<T[]> {
  const config = dbConfig();
  if (!config) throw new Error("storage is not configured");
  const response = await fetch(`${config.url}/rest/v1/${table}?${query}`, {
    headers: headers(config),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`select from ${table} failed: ${response.status}`);
  }
  return (await response.json()) as T[];
}

/** Count rows matching a filter without pulling them down. */
export async function countRows(table: string, query: string): Promise<number> {
  const config = dbConfig();
  if (!config) throw new Error("storage is not configured");
  const response = await fetch(`${config.url}/rest/v1/${table}?${query}&select=id`, {
    method: "HEAD",
    headers: headers(config, { prefer: "count=exact", range: "0-0" }),
    cache: "no-store",
  });
  const range = response.headers.get("content-range") ?? "";
  const total = Number(range.split("/")[1] ?? "0");
  return Number.isFinite(total) ? total : 0;
}
