// Runs in `postbuild`, after `next build` has exported the site to `../out/docs` (see `distDir` in
// next.config.js). The sitemap is written into that export so it ships at
// https://thegraph.com/docs/sitemap.xml. nginx.conf exempts that path from the `/docs/en/` redirect.

import fs from 'node:fs'

// When each page's content last changed, written by scripts/page-dates.mjs before the build. Empty when
// the build had no full git history: entries then have no <lastmod>, which is better than a wrong one.
const pageDates = (() => {
  try {
    return JSON.parse(fs.readFileSync(new URL('./.generated/page-dates.json', import.meta.url), 'utf8'))
  } catch {
    return {}
  }
})()

/** @type {import('next-sitemap').IConfig} */
export default {
  // Search engines require absolute URLs. Routes in the build manifests leave out the `/docs`
  // basePath, so it goes here.
  siteUrl: 'https://thegraph.com/docs',
  outDir: '../out/docs',
  generateIndexSitemap: false,
  generateRobotsTxt: false, // robots.txt is served by thegraph.com, not this site
  exclude: ['/*/404', '/*/404/', '/*/500', '/*/500/'],
  // The build time is not when a page changed, so <lastmod> comes from the page's content dates (and is left
  // out for pages that have none, such as the home and network pages). Google ignores <changefreq> and
  // <priority>, and the same values on every URL told it nothing, so they are left out.
  autoLastmod: false,
  transform: async (config, path) => ({
    loc: path,
    lastmod: pageDates[path.replace(/\/+$/, '')]?.modified,
    alternateRefs: config.alternateRefs ?? [],
    trailingSlash: config.trailingSlash,
  }),
}
