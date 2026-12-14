import { XMLParser } from 'fast-xml-parser'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import config from '../next.config.js'
import sitemapConfig from '../next-sitemap.config.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const sitemapPath = path.join(__dirname, '..', sitemapConfig.outDir, 'sitemap.xml')
const lockfilePath = path.join(__dirname, '..', 'route-lockfile.txt')
const llmsTxtPath = path.join(__dirname, '..', 'public', 'llms.txt')

async function main() {
  const parser = new XMLParser()

  const d = parser.parse(await fs.readFile(sitemapPath, 'utf8'))

  // Keep the lockfile's site-relative format (`/en/...`) whatever the sitemap's absolute site URL
  const routes = d.urlset.url.map((url) => url.loc.slice(sitemapConfig.siteUrl.length))

  const redirectsPointingToNonExistingStuff = []

  const redirects = await config.redirects()

  for (const redirect of redirects) {
    if (routes.includes(redirect.destination) === false) {
      redirectsPointingToNonExistingStuff.push(redirect)
    }
    routes.push(`${redirect.source} -> ${redirect.destination}`)
  }

  // TODO: Figure out why this fails in CI
  /*
  if (redirectsPointingToNonExistingStuff.length) {
    console.error(
      `The following routes do not point to a route:\n\n` +
        redirectsPointingToNonExistingStuff.map((redirect) => `- "${redirect.source}" -> "${redirect.destination}"`) +
        `\n`,
    )
    throw new Error('Redirect pointing to nothing.')
  }
  */

  await fs.writeFile(lockfilePath, routes.sort().join('\n') + '\n', 'utf8')

  // Every docs page that llms.txt links to must be a page in the sitemap, not a redirect or a 404
  const sitemapUrls = new Set(d.urlset.url.map((url) => url.loc))
  const llmsTxt = await fs.readFile(llmsTxtPath, 'utf8')
  const missing = [...llmsTxt.matchAll(/https:\/\/thegraph\.com\/docs\/[^\s)]*/g)]
    .map(([url]) => url.replace(/[.,;:]+$/, ''))
    .filter((url) => !url.endsWith('/sitemap.xml') && !sitemapUrls.has(url))
  if (missing.length) {
    throw new Error(
      `public/llms.txt links to URLs that are not in the sitemap:\n${missing.map((url) => `- ${url}`).join('\n')}`,
    )
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
