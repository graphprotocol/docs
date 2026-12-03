/** The absolute URL of the docs' home page (without its locale). Canonical URLs and `og:url` are built from it. */
export const DOCS_URL = 'https://thegraph.com/docs'

/**
 * Returns the absolute canonical URL of a page from its route (as returned by Nextra's `useFSRoute`, e.g. `/en/subgraphs/quick-start`),
 * always with a trailing slash and never with a query string or hash.
 */
export const getCanonicalUrl = (route: string) => {
  const path = route.replace(/[?#].*$/, '').replace(/\/+$/, '')
  return `${DOCS_URL}${path}/`
}
