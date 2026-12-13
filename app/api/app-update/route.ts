import { selectNotifiableApkRelease, type GitHubApkRelease } from '@/lib/app-update-release'

const GITHUB_RELEASES_URL = 'https://api.github.com/repos/Darkedgeblood/routine-scrapper-max/releases?per_page=100'
const RELEASE_CACHE_MS = 2 * 60_000

// Keep a per-instance cache so GitHub's unauthenticated rate limit is not
// exhausted, while never serving a release list older than a couple of minutes.
let cachedReleases: { at: number; releases: GitHubApkRelease[] } | null = null

async function getReleases(): Promise<GitHubApkRelease[]> {
  if (cachedReleases && Date.now() - cachedReleases.at < RELEASE_CACHE_MS) {
    return cachedReleases.releases
  }

  const response = await fetch(GITHUB_RELEASES_URL, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
  })
  if (!response.ok) throw new Error(`GitHub Releases returned ${response.status}.`)

  const payload = await response.json() as GitHubApkRelease[]
  const releases = Array.isArray(payload) ? payload : []
  cachedReleases = { at: Date.now(), releases }
  return releases
}

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const releases = await getReleases()
    return Response.json(
      { update: selectNotifiableApkRelease(releases) },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (error) {
    console.error('Could not check GitHub Releases for an APK update.', error)
    return Response.json({ error: 'Release check unavailable.' }, { status: 502 })
  }
}
