/**
 * Universal environment variable accessor that works across:
 *   - Node.js / Bun (process.env)
 *   - Vite / Webpack browser bundles (import.meta.env or VITE_ prefix)
 */
export function getEnv(key: string, fallback: string): string {
  // 1. Check process.env (Node.js, Bun, API server)
  if (typeof process !== 'undefined' && process.env) {
    if (process.env[key]) return process.env[key] as string;
    if (process.env[`VITE_${key}`]) return process.env[`VITE_${key}`] as string;
  }

  // 2. Check import.meta.env (Vite frontend client)
  try {
    // Keep this a plain `import.meta.env` member access: Vite only injects (dev) or defines
    // (build) env for that exact shape, and `import.meta?.env` left the browser with no
    // VITE_* variables at all.
    const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env;
    if (metaEnv) {
      if (metaEnv[key]) return metaEnv[key];
      if (metaEnv[`VITE_${key}`]) return metaEnv[`VITE_${key}`];
    }
  } catch {
    // Non-blocking
  }

  return fallback;
}

export function getEnvBigInt(key: string, fallback: bigint): bigint {
  const val = getEnv(key, '');
  if (!val) return fallback;
  try {
    return BigInt(val);
  } catch {
    return fallback;
  }
}

/** A comma-separated list of addresses (empty when unset). */
export function getEnvAddresses(key: string, fallback = ''): `0x${string}`[] {
  return getEnv(key, fallback)
    .split(',')
    .map((a) => a.trim())
    .filter((a) => /^0x[0-9a-fA-F]{40}$/.test(a)) as `0x${string}`[];
}
