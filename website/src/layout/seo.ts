import type { normalizePages } from 'nextra/normalize-pages'

/** The absolute URL of the docs' home page (without its locale). Canonical URLs, `og:url` and structured data are built from it. */
export const DOCS_URL = 'https://thegraph.com/docs'

type ActivePathItem = ReturnType<typeof normalizePages>['activePath'][number]
type DocsDirectory = ReturnType<typeof normalizePages>['flatDocsDirectories'][number]

/**
 * Returns the absolute canonical URL of a page from its route (as returned by Nextra's `useFSRoute`, e.g. `/en/subgraphs/quick-start`),
 * always with a trailing slash and never with a query string or hash.
 */
export const getCanonicalUrl = (route: string) => {
  const path = route.replace(/[?#].*$/, '').replace(/\/+$/, '')
  return `${DOCS_URL}${path}/`
}

/** Serializes JSON-LD for a `<script>` tag, escaping `<` so the content can never close the tag. */
export const serializeJsonLd = (data: object) => JSON.stringify(data).replace(/</g, '\\u003c')

/**
 * The Graph, as declared by the `Organization` JSON-LD on https://thegraph.com/. The shared `@id` ties the docs'
 * structured data to that entity, and `name` and `url` keep it valid where the home page isn't read.
 */
const organization = {
  '@type': 'Organization',
  '@id': 'https://thegraph.com/#organization',
  name: 'The Graph',
  url: 'https://thegraph.com/',
}

type BreadcrumbListOptions = {
  locale: string
  /** The nav trail of the current page, from `normalizePages(...).activePath` */
  activePath: ActivePathItem[]
  /** Used when the page is not in the nav itself (e.g. a network's page, whose parent is the Supported Networks page) */
  parentRouteKey?: string
  flatDocsDirectories: DocsDirectory[]
  currentTitle?: string
  canonicalUrl: string
}

/**
 * Builds a `BreadcrumbList` from the nav trail, starting with the docs' home page. Levels that have no page of their own (e.g. nav folders
 * without an index page) are skipped. Returns `null` when there is no trail below the home page.
 */
export const getBreadcrumbList = ({
  locale,
  activePath,
  parentRouteKey,
  flatDocsDirectories,
  currentTitle,
  canonicalUrl,
}: BreadcrumbListOptions) => {
  const homeUrl = getCanonicalUrl(`/${locale}`)
  const items: { name: string; url: string }[] = [{ name: 'Docs', url: homeUrl }]

  let trail: { title?: string; route: string; isPage: boolean }[] = activePath.map((item) => ({
    title: item.title,
    route: item.route,
    isPage: !('children' in item) || Boolean(item.withIndexPage),
  }))
  if (trail.length === 0 && parentRouteKey) {
    const parent = flatDocsDirectories.find((item) => item.route === `/${locale}/${parentRouteKey}`)
    if (parent) {
      trail = [
        { title: parent.title, route: parent.route, isPage: true },
        { title: currentTitle, route: '', isPage: true },
      ]
    }
  }

  trail.forEach((level, index) => {
    const isCurrentPage = index === trail.length - 1
    if (!level.isPage && !isCurrentPage) return
    const name = level.title ?? (isCurrentPage ? currentTitle : undefined)
    if (!name) return
    const url = isCurrentPage ? canonicalUrl : getCanonicalUrl(level.route)
    if (url === homeUrl) return
    items.push({ name, url })
  })

  if (items.length < 2) return null

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

type PageStructuredDataOptions = {
  locale: string
  canonicalUrl: string
  headline?: string
  description?: string
  image?: string | null
  /** ISO 8601 date the page's content last changed */
  dateModified?: string
  /** ISO 8601 date the page's file was first added */
  datePublished?: string
}

/** Builds a `TechArticle` for a docs page */
export const getTechArticle = ({
  locale,
  canonicalUrl,
  headline,
  description,
  image,
  dateModified,
  datePublished,
}: PageStructuredDataOptions) => ({
  '@context': 'https://schema.org',
  '@type': 'TechArticle',
  ...(headline ? { headline } : {}),
  ...(description ? { description } : {}),
  ...(image ? { image } : {}),
  ...(datePublished ? { datePublished } : {}),
  ...(dateModified ? { dateModified } : {}),
  author: organization,
  url: canonicalUrl,
  mainEntityOfPage: canonicalUrl,
  inLanguage: locale,
  isPartOf: {
    '@type': 'WebSite',
    name: 'The Graph Docs',
    url: getCanonicalUrl(`/${locale}`),
    publisher: organization,
  },
  publisher: organization,
})

/** Builds a `WebSite` for the docs' home page, which is a hub rather than an article */
export const getWebSite = ({ locale, canonicalUrl, description }: PageStructuredDataOptions) => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'The Graph Docs',
  ...(description ? { description } : {}),
  url: canonicalUrl,
  inLanguage: locale,
  publisher: organization,
})
