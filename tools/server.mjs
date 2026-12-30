import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

/**
 * Where to send events, and the key for it, from the same .env file that the server reads. Real
 * environment variables win over the file, as they do for the server.
 */
export function readServer(
  file = new URL('../.env', import.meta.url),
  env = process.env,
) {
  const settings = {
    ...(existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}),
    ...env,
  }
  if (!settings.API_KEY) {
    throw new Error(
      'There is no API_KEY. Copy .env.example to .env and fill it in.',
    )
  }
  // Not "localhost": Windows would first try an address that the server does not listen on.
  const server =
    settings.AEGIS_URL ?? `http://127.0.0.1:${settings.SERVER_PORT || 8080}`
  return { url: `${server}/api/v1/events`, apiKey: settings.API_KEY }
}
