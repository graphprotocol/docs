/**
 * The deployment's environment, read in the browser at runtime. The build reads none, so one image
 * serves every environment: its entrypoint (`docker-entrypoint.sh`) checks `ENVIRONMENT`, and nginx
 * writes it into every HTML page it serves as `window.__DOCS_ENV__`, ahead of Next's scripts.
 * Rendering at build time and `next dev` have no environment.
 */
export type Environment = 'staging' | 'production'

declare global {
  interface Window {
    __DOCS_ENV__?: { ENVIRONMENT?: string }
  }
}

export const runtimeEnvironment = (): Environment | null => {
  if (typeof window === 'undefined') return null
  const environment = window.__DOCS_ENV__?.ENVIRONMENT
  return environment === 'staging' || environment === 'production' ? environment : null
}

const mixpanelTokens: Record<Environment, string> = {
  production: 'cfeac8baf33c9b4d255f28d57f3c9148',
  staging: 'e57a9892339b2acfd02943c86b746d32',
}

/** The environment's Mixpanel project; none (no tracking) without an environment. */
export const mixpanelToken = (): string | null => {
  const environment = runtimeEnvironment()
  return environment ? mixpanelTokens[environment] : null
}
