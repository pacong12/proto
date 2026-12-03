import { readFileSync } from 'node:fs';

/**
 * Reads a secret from `<name>_FILE` (a Docker secret mounted at /run/secrets) or, without one,
 * from `<name>` itself. A file keeps the value out of the container's environment, where
 * `docker inspect` and /proc/<pid>/environ would show it.
 *
 * Returns undefined when neither is set or the value is blank. Throws when `<name>_FILE` names a
 * file that cannot be read: a misplaced secret must not pass for an unset one.
 */
export function readSecret(
  name: string,
  env: NodeJS.ProcessEnv = process.env,
  readFile: (path: string) => string = (path) => readFileSync(path, 'utf8'),
): string | undefined {
  const path = env[`${name}_FILE`]?.trim();
  if (path) {
    let value: string;
    try {
      value = readFile(path);
    } catch (err) {
      throw new Error(`${name}_FILE is set but ${path} cannot be read: ${(err as Error).message}`, {
        cause: err,
      });
    }
    return value.trim() || undefined;
  }
  return env[name]?.trim() || undefined;
}
