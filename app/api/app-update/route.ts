import { selectNotifiableApkRelease, type GitHubApkRelease } from '@/lib/app-update-release'

const GITHUB_RELEASES_URL = 'https://api.github.com/repos/Darkedgeblood/routine-scrapper-max/releases?per_page=100'
const RELEASE_CACHE_BUCKET_MS = 5 * 60_000

/**
 * Rotate the cache key every few minutes. Without this, the data cache can keep
 * serving a release list captured before the newest APK finished publishing.
 */
function getReleaseListUrl(now = Date.now()) {
  const bucket = Math.floor(now / RELEASE_CACHE_BUCKET_MS)
  return `${GITHUB_RELEASES_URL}&cache-bucket=${bucket}`
}

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const response = await fetch(getReleaseListUrl(), {
      headers: { Accept: 'application/vnd.github+json' },
      next: { revalidate: 300 },
    })
    if (!response.ok) return Response.json({ error: 'Release check unavailable.' }, { status: 502 })

    const releases = await response.json() as GitHubApkRelease[]
    return Response.json(
      { update: selectNotifiableApkRelease(Array.isArray(releases) ? releases : []) },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (error) {
    console.error('Could not check GitHub Releases for an APK update.', error)
    return Response.json({ error: 'Release check unavailable.' }, { status: 502 })
  }
}
