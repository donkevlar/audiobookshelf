import packagejson from '../package.json'
import axios from 'axios'
import { forkReleases } from './forkChangelog'

function parseSemver(ver) {
  if (!ver) return null
  var groups = ver.match(/^v((([0-9]+)\.([0-9]+)\.([0-9]+)(?:-([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?)(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?)$/)
  if (groups && groups.length > 6) {
    var total = Number(groups[3]) * 10000 + Number(groups[4]) * 100 + Number(groups[5])
    if (isNaN(total)) {
      console.warn('Invalid version total', groups[3], groups[4], groups[5])
      return null
    }
    return {
      name: ver,
      total,
      version: groups[2],
      major: Number(groups[3]),
      minor: Number(groups[4]),
      patch: Number(groups[5]),
      preRelease: groups[6] || null,
      buildMetadata: groups[7] || null
    }
  } else {
    console.warn('Invalid semver string', ver)
  }
  return null
}

function getReleases() {
  return axios
    .get(`https://api.github.com/repos/advplyr/audiobookshelf/releases`)
    .then((res) => {
      return res.data
        .map((release) => {
          const tagName = release.tag_name
          const verObj = parseSemver(tagName)
          if (verObj) {
            verObj.pubdate = new Date(release.published_at)
            verObj.changelog = release.body
            return verObj
          }
          return null
        })
        .filter((verObj) => verObj)
    })
    .catch((error) => {
      console.error('Failed to get releases', error)
      return []
    })
}

export const currentVersion = packagejson.version

export async function checkForUpdate() {
  if (!packagejson.version) {
    return null
  }

  const baseVersion = String(packagejson.version).split('+')[0]
  const releases = await getReleases()
  const forkEntries = forkReleases.map((r) => ({ ...r }))

  if (!releases.length) {
    return {
      version: packagejson.version,
      hasUpdate: false,
      latestVersion: packagejson.version,
      githubTagUrl: 'https://github.com/donkevlar/audiobookshelf-plus',
      currentVersion: packagejson.version,
      releasesToShow: forkEntries
    }
  }

  const currentUpstreamRelease = releases.find((release) => release.version == baseVersion)
  const latestVersion = releases[0]

  if (!currentUpstreamRelease) {
    return {
      version: packagejson.version,
      hasUpdate: false,
      latestVersion: latestVersion.version,
      githubTagUrl: `https://github.com/advplyr/audiobookshelf/releases/tag/v${latestVersion.version}`,
      currentVersion: packagejson.version,
      releasesToShow: forkEntries
    }
  }

  const currentVersionMinor = currentUpstreamRelease.minor
  const currentVersionMajor = currentUpstreamRelease.major
  // Show fork changelog entries first, followed by upstream releases for the same minor version
  const upstreamReleasesToShow = releases.filter((release) => {
    return release.major == currentVersionMajor && release.minor == currentVersionMinor && release.total <= currentUpstreamRelease.total
  })

  return {
    version: packagejson.version,
    hasUpdate: latestVersion.total > currentUpstreamRelease.total,
    latestVersion: latestVersion.version,
    githubTagUrl: `https://github.com/advplyr/audiobookshelf/releases/tag/v${latestVersion.version}`,
    currentVersion: packagejson.version,
    releasesToShow: [...forkEntries, ...upstreamReleasesToShow]
  }
}
