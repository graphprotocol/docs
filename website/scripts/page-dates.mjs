// Runs before `next dev` and `next build` (see `predev` in package.json).
//
// Writes `.generated/page-dates.json`: for each page under src/pages/en, the date its content last changed
// (`modified`, shown as "Last updated", in `dateModified` and in the sitemap's <lastmod>) and the date its
// file was first added (`published`, in `datePublished`), keyed by route (e.g. `/en/subgraphs/quick-start`).
//
// Nextra's own `timestamp` is the last commit to touch a file, whatever it changed. A commit that only
// edits front matter (a new meta description, say) would date every page it touches. Here a commit
// counts only if it changes the page's body, everything after the closing `---` of its front matter.
// Commits listed in `.page-dates-ignore-revs` (bulk SEO-only or formatting commits) never count.
//
// Without the full git history (a shallow clone, or no git at all), the map is empty and pages get no
// date, so the build still passes.

import { execFileSync, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const websiteDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const pagesDir = path.join(websiteDir, 'src/pages/en')
const outputFile = path.join(websiteDir, '.generated/page-dates.json')
const ignoreRevsFile = path.join(websiteDir, '.page-dates-ignore-revs')

const write = (map) => {
  fs.mkdirSync(path.dirname(outputFile), { recursive: true })
  fs.writeFileSync(outputFile, JSON.stringify(map, null, 2) + '\n')
}

const git = (args, options = {}) =>
  execFileSync('git', args, { cwd: websiteDir, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...options })

const warn = (message) => console.warn(`⚠️  page-dates: ${message} Pages get no "Last updated" date.`)

try {
  git(['rev-parse', '--git-dir'], { stdio: ['ignore', 'pipe', 'ignore'] })
} catch {
  warn('no git repository found.')
  write({})
  process.exit(0)
}
if (git(['rev-parse', '--is-shallow-repository']).trim() === 'true') {
  warn('the git history is shallow (run `git fetch --unshallow` for real dates).')
  write({})
  process.exit(0)
}

const repoRoot = git(['rev-parse', '--show-toplevel']).trim()

// SHAs (full or abbreviated) whose changes never count as content changes
const ignoreRevs = fs.existsSync(ignoreRevsFile)
  ? fs
      .readFileSync(ignoreRevsFile, 'utf8')
      .split('\n')
      .map((line) => line.replace(/#.*/, '').trim())
      .filter(Boolean)
  : []
const isIgnored = (sha) => ignoreRevs.some((rev) => sha.startsWith(rev))

/** Everything after the front matter's closing `---`, or the whole file if it has no front matter */
const getBody = (content) => {
  const text = content.replace(/\r\n/g, '\n')
  const match = /^---\n[\s\S]*?\n---(?:\n|$)/.exec(text)
  return match ? text.slice(match[0].length) : text
}

/** `src/pages/en/subgraphs/index.mdx` -> `/en/subgraphs`, `src/pages/en/about.mdx` -> `/en/about` */
const getRoute = (file) => {
  const relative = path.relative(path.join(websiteDir, 'src/pages'), file).split(path.sep).join('/')
  return `/${relative.replace(/\.mdx?$/, '').replace(/(^|\/)index$/, '')}`
}

const listPages = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) return listPages(fullPath)
    return /\.mdx?$/.test(entry.name) ? [fullPath] : []
  })

const pages = listPages(pagesDir).sort()

// Each page's history, newest first, with the file's path at each commit (`--follow` tracks renames)
const histories = new Map()
for (const file of pages) {
  const repoPath = path.relative(repoRoot, file).split(path.sep).join('/')
  const log = git(['log', '--follow', '--format=%x00%H %cI', '--name-only', '--', repoPath], { cwd: repoRoot })
  const commits = log
    .split('\0')
    .filter(Boolean)
    .map((chunk) => {
      const [header, ...rest] = chunk.trim().split('\n')
      const [sha, date] = header.split(' ')
      return { sha, date, path: rest.find(Boolean) ?? repoPath }
    })
  histories.set(file, commits)
}

// In a partial clone (`--filter=blob:none`, as in the image workflow), fetch every blob needed below in
// one request rather than one request per blob.
const specs = [...histories.values()].flatMap((commits) => commits.map(({ sha, path }) => `${sha}:${path}`))
const isPartialClone = (() => {
  try {
    return git(['config', '--get', 'remote.origin.promisor'], { stdio: ['ignore', 'pipe', 'ignore'] }).trim() === 'true'
  } catch {
    return false
  }
})()
if (isPartialClone) {
  try {
    const oids = git(['cat-file', '--batch-check=%(objectname)', '--buffer'], {
      cwd: repoRoot,
      input: specs.join('\n') + '\n',
      env: { ...process.env, GIT_NO_LAZY_FETCH: '1' },
    })
      .split('\n')
      .filter((line) => /^[0-9a-f]{40,64}$/.test(line))
    const missing = spawnSync('git', ['cat-file', '--batch-check', '--buffer'], {
      cwd: repoRoot,
      input: oids.join('\n') + '\n',
      encoding: 'utf8',
      env: { ...process.env, GIT_NO_LAZY_FETCH: '1' },
    })
      .stdout.split('\n')
      .filter((line) => line.endsWith(' missing'))
      .map((line) => line.split(' ')[0])
    if (missing.length) {
      console.log(`page-dates: fetching ${missing.length} blobs from the partial clone's remote`)
      git(
        ['-c', 'fetch.negotiationAlgorithm=noop', 'fetch', 'origin', '--no-tags', '--no-write-fetch-head', '--stdin'],
        {
          cwd: repoRoot,
          input: missing.join('\n') + '\n',
          stdio: ['pipe', 'ignore', 'inherit'],
        },
      )
    }
  } catch (error) {
    console.warn(
      `⚠️  page-dates: could not prefetch blobs (${error.message.split('\n')[0]}); git will fetch them one by one.`,
    )
  }
}

// Read every version of every page in one `git cat-file` process
const contents = new Map()
{
  const output = execFileSync('git', ['cat-file', '--batch'], {
    cwd: repoRoot,
    input: specs.join('\n') + '\n',
    maxBuffer: 1024 * 1024 * 1024,
  })
  let offset = 0
  for (const spec of specs) {
    const headerEnd = output.indexOf(0x0a, offset)
    const header = output.toString('utf8', offset, headerEnd)
    offset = headerEnd + 1
    if (header.endsWith(' missing') || header.endsWith(' ambiguous')) continue
    const size = Number(header.split(' ')[2])
    contents.set(spec, output.toString('utf8', offset, offset + size))
    offset += size + 1 // content is followed by a newline
  }
}

const map = {}
for (const file of pages) {
  const commits = histories.get(file)
  if (!commits.length) continue // not committed yet
  const dates = {}
  for (let i = 0; i < commits.length; i++) {
    const commit = commits[i]
    if (isIgnored(commit.sha)) continue
    const older = commits[i + 1]
    const body = getBody(contents.get(`${commit.sha}:${commit.path}`) ?? '')
    const olderBody = older ? getBody(contents.get(`${older.sha}:${older.path}`) ?? '') : null
    // The commit that added the file always counts
    if (olderBody === null || body !== olderBody) {
      dates.modified = new Date(commit.date).toISOString()
      break
    }
  }
  dates.published = new Date(commits[commits.length - 1].date).toISOString()
  map[getRoute(file)] = dates
}

write(map)
console.log(`page-dates: wrote dates for ${Object.keys(map).length} pages to ${path.relative(websiteDir, outputFile)}`)
