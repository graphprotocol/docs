import path from 'node:path'

export interface RemoteDocsRepo {
  user: string
  name: string
  branch: string
  docsPath: string
  basePath: string
}

export const REMOTE_DOCS_REPOS: RemoteDocsRepo[] = [
  {
    user: 'graphprotocol',
    name: 'graph-tooling',
    branch: 'main',
    docsPath: 'packages/ts/',
    basePath: '/subgraphs/developing/creating/graph-ts/',
  },
  {
    user: 'graphprotocol',
    name: 'graph-client',
    branch: 'main',
    docsPath: 'docs/',
    basePath: '/subgraphs/querying/graph-client/',
  },
]

/**
 * Meta descriptions for pages synced from the remote docs repos, keyed by the page's path in `src/pages/en`.
 * Those files are overwritten by `fetch-remote-docs` and have no front matter of their own, so their description
 * lives here (see remarkTransformRemoteDocs). A synced page missing from this list gets one built from its title.
 */
export const REMOTE_DOCS_DESCRIPTIONS: Record<string, string> = {
  '/subgraphs/developing/creating/graph-ts/README.md':
    'Introduction to graph-ts, the TypeScript and AssemblyScript library for writing Subgraph mappings: install it and import its APIs into your handlers.',
  '/subgraphs/developing/creating/graph-ts/CHANGELOG.md':
    'Release notes for @graphprotocol/graph-ts, the AssemblyScript library for Subgraph mappings: new APIs, fixes, and breaking changes in each version.',
  '/subgraphs/querying/graph-client/README.md':
    'Introduction to The Graph Client: query Subgraphs from browser and Node.js apps with multiple Indexers, fetch strategies, composition, and type safety.',
  '/subgraphs/querying/graph-client/architecture.md':
    'How The Graph Client is built: client-side Subgraph composition, fallback across Indexers, source selection strategies, and its standalone mode.',
  '/subgraphs/querying/graph-client/live.md':
    'Use the @live directive in The Graph Client to turn any GraphQL query against a Subgraph into real-time data, with polling intervals you configure.',
}

export const getRemoteDocsDescription = (docsAbsolutePath: string, title: string) =>
  REMOTE_DOCS_DESCRIPTIONS[docsAbsolutePath] ??
  `${title}: reference for building with The Graph, synced from its GitHub repository into The Graph Docs for Subgraph developers.`

export const ENGLISH_PAGES_DIRECTORY = path.join(process.cwd(), 'src/pages/en')
