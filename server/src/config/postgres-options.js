const HOSTS_LOCALES = new Set(['localhost', '127.0.0.1', '::1']);

export function hostPostgresLocal(connectionString) {
  const hostname = new URL(connectionString).hostname.replace(/^\[|\]$/g, '');
  return HOSTS_LOCALES.has(hostname.toLowerCase());
}

export function sslPostgres(connectionString) {
  return hostPostgresLocal(connectionString)
    ? false
    : { rejectUnauthorized: false };
}
