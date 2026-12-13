import test from 'node:test'
import assert from 'node:assert/strict'

import { selectNotifiableApkRelease, type GitHubApkRelease } from '../lib/app-update-release.ts'

function release(build: number, urgency = 'normal'): GitHubApkRelease {
  return {
    tag_name: `apk-build-${build}`,
    body: `APK signing: stable\nUpdate urgency: ${urgency}`,
    assets: [{
      name: 'Routine-Scrapper-Max.apk',
      browser_download_url: `https://github.com/Darkedgeblood/routine-scrapper-max/releases/download/apk-build-${build}/Routine-Scrapper-Max.apk`,
    }],
  }
}

test('offers the newest signed APK release, including minor versions', () => {
  assert.deepEqual(
    selectNotifiableApkRelease([release(52), release(51), release(50)]),
    {
      build: 52,
      tag: 'apk-build-52',
      apkUrl: 'https://github.com/Darkedgeblood/routine-scrapper-max/releases/download/apk-build-52/Routine-Scrapper-Max.apk',
      critical: false,
    }
  )
  assert.equal(selectNotifiableApkRelease([]), null)
})

test('marks critical releases and always prefers the newest release', () => {
  const critical = selectNotifiableApkRelease([release(53, 'critical'), release(52)])
  assert.equal(critical?.build, 53)
  assert.equal(critical?.critical, true)

  const normal = selectNotifiableApkRelease([release(53), release(52, 'critical')])
  assert.equal(normal?.build, 53)
  assert.equal(normal?.critical, false)
})

test('does not offer unsigned, prerelease, draft, or unrelated APK assets', () => {
  const unsigned = release(50)
  unsigned.body = 'Update urgency: normal'
  const prerelease = { ...release(50), prerelease: true }
  const draft = { ...release(50), draft: true }
  const wrongAsset = { ...release(50), assets: [{ name: 'other.apk', browser_download_url: 'https://github.com/Darkedgeblood/routine-scrapper-max/releases/download/apk-build-50/other.apk' }] }

  assert.equal(selectNotifiableApkRelease([unsigned, prerelease, draft, wrongAsset]), null)
})
