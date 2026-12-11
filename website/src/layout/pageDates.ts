type PageDates = Record<string, { modified?: string; published?: string }>

// Written by scripts/page-dates.mjs before every build and inlined by next.config.js. Empty when the build
// had no full git history, in which case pages get no dates.
const pageDates: PageDates = JSON.parse(process.env.PAGE_DATES || '{}')

/**
 * Returns when a page's content last changed and when its file was first added, from its route (as returned
 * by Nextra's `useFSRoute`, e.g. `/en/subgraphs/quick-start`). Front-matter-only commits and the commits in
 * `.page-dates-ignore-revs` don't count as content changes.
 */
export const getPageDates = (route: string) => {
  const dates = pageDates[route.replace(/[?#].*$/, '').replace(/\/+$/, '')]
  return {
    modified: dates?.modified ? new Date(dates.modified) : null,
    published: dates?.published ? new Date(dates.published) : null,
  }
}
