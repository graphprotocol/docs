// Runs in `postbuild`, after `next build` has exported the site to `../out/docs` (see `distDir` in
// next.config.js). The sitemap is written into that export so it ships at
// https://thegraph.com/docs/sitemap.xml. nginx.conf exempts that path from the `/docs/en/` redirect.

/** @type {import('next-sitemap').IConfig} */
export default {
  // Search engines require absolute URLs. Routes in the build manifests leave out the `/docs`
  // basePath, so it goes here.
  siteUrl: 'https://thegraph.com/docs',
  outDir: '../out/docs',
  generateIndexSitemap: false,
  generateRobotsTxt: false, // robots.txt is served by thegraph.com, not this site
  exclude: ['/*/404', '/*/404/', '/*/500', '/*/500/'],
}
