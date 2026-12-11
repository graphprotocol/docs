// @ts-check

import nextra from 'nextra'
import fs from 'node:fs'
import rehypeMdxCodeProps from 'rehype-mdx-code-props'

import { defaultLocale, translate } from '@edgeandnode/gds'

import { translations } from './dist/i18n.js'
import rehypeUnwrapImages from './dist/mdxPlugins/rehypeUnwrapImages.js'
import remarkCallouts from './dist/mdxPlugins/remarkCallouts.js'
import remarkTransformRemoteDocs from './dist/mdxPlugins/remarkTransformRemoteDocs.js'

/** @returns {string} */
function readPageDates() {
  try {
    return JSON.stringify(JSON.parse(fs.readFileSync(new URL('./.generated/page-dates.json', import.meta.url), 'utf8')))
  } catch {
    return '{}'
  }
}

// Inlined at build time, so the same in every environment. What differs by environment is read in
// the browser at runtime (src/runtimeEnv.ts).
const env = {
  BASE_PATH: process.env.BASE_PATH,
  // Each page's content dates, written by scripts/page-dates.mjs before every build (see src/layout/pageDates.ts)
  PAGE_DATES: readPageDates(),
  ALGOLIA_API_KEY: process.env.ALGOLIA_API_KEY,
  ALGOLIA_APP_ID: process.env.ALGOLIA_APP_ID,
  GOOGLE_ANALYTICS_MEASUREMENT_ID: process.env.NODE_ENV === 'production' ? 'G-5MK48LFNKY' : '',
}

const withNextra = nextra({
  theme: './src/layout/Layout.tsx',
  search: false,
  codeHighlight: false,
  defaultShowCopyCode: false,
  readingTime: true,
  transformPageMap(pageMap) {
    // TODO: Remove all locale-related code and move `pages/en` to just `pages`
    const route = pageMap[0] && 'route' in pageMap[0] ? pageMap[0].route : undefined
    const locale = typeof route === 'string' ? route.slice(1, 3) : defaultLocale
    const t = (/** @type {string} */ key) =>
      translate(
        translations,
        /** @type {import('@edgeandnode/gds').Locale} */
        (locale),
        /** @type {any} */
        (key),
      )

    // TODO: Move back to `src/pages/en/_meta.js` and add `src/pages/en/_meta-titles.json` for the translations
    const metaFile = {
      index: t('index.title'),
      about: '',
      'supported-networks': '',
      contracts: '',
      '---2': {
        type: 'separator',
      },
      subgraphs: {
        type: 'children',
        title: t('global.navigation.subgraphs'),
      },
      '---3': {
        type: 'separator',
      },
      substreams: {
        type: 'children',
        title: t('global.navigation.substreams'),
      },
      '---4': {
        type: 'separator',
      },
      indexing: {
        type: 'children',
        title: t('global.navigation.indexing'),
      },
      '---gateways': {
        type: 'separator',
      },
      gateways: {
        type: 'children',
        title: 'Gateway Software',
      },
      '---5': {
        type: 'separator',
      },
      'graph-horizon': {
        type: 'children',
        title: 'Data Services',
      },
      '---6': {
        type: 'separator',
      },
      'ai-overview': 'AI Tooling',
      '---7': {
        type: 'separator',
      },
      resources: {
        type: 'children',
        title: t('global.navigation.resources'),
      },
    }

    return [
      { data: metaFile },
      {
        route: `/${locale}`,
        name: 'index',
        frontMatter: {},
      },
      ...pageMap,
    ]
  },
  mdxOptions: {
    remarkPlugins: [remarkCallouts, remarkTransformRemoteDocs],
    rehypePlugins: [rehypeUnwrapImages, rehypeMdxCodeProps],
  },
})

/** @type {import('next').NextConfig} */
export default withNextra({
  env,
  output: 'export',
  // A static export serves no Node.js server, so it needs no file traces: tracing would take most
  // of the build and its files never reach `out`.
  outputFileTracing: false,
  distDir: process.env.NODE_ENV === 'production' ? '../out/docs' : undefined,
  experimental: {
    // Fix scroll restoration (see https://github.com/vercel/next.js/issues/37893#issuecomment-1221335543)
    scrollRestoration: true,
  },
  pageExtensions: ['tsx'],
  reactStrictMode: true,
  basePath: env.BASE_PATH,
  trailingSlash: true,
  redirects: async () => [
    {
      source: '/',
      destination: '/en/',
      permanent: true,
    },
    // If we ever change `output` to not be `export`, we should move all the redirects from `nginx.conf` here
  ],
  images: {
    unoptimized: true,
  },
  i18n: {
    defaultLocale,
    locales: Object.keys(translations),
  },
})
