const Path = require('path')
const crypto = require('crypto')
const xml2js = require('xml2js')
const { LRUCache } = require('lru-cache')
const Logger = require('../../Logger')
const StreamZip = require('../../libs/nodeStreamZip')
const archiver = require('../../libs/archiver')
const fs = require('../../libs/fsExtra')
const parseOpfMetadata = require('./parseOpfMetadata')
const { xmlToJSON } = require('../index')
const { getAudioMimeTypeFromExtname } = require('../fileUtils')

const MANIFEST_CACHE = new LRUCache({
  max: 50,
  ttl: 1000 * 60 * 30 // 30 minutes
})

const MAX_XML_ENTRY_BYTES = 20 * 1024 * 1024 // 20 MB cap against XML memory DoS
const MAX_AUDIO_ENTRY_BYTES = 1024 * 1024 * 1024 // 1 GB cap against ZIP bombs

/** @type {Map<string, Promise<boolean>>} */
const IN_FLIGHT_EXTRACTIONS = new Map()

/** @type {Map<string, Promise<{ stripped: boolean, path: string }>>} */
const IN_FLIGHT_LITE_BUILDS = new Map()

const STRIP_AUDIO_EXTENSIONS = new Set(['.mp3', '.m4a', '.m4b', '.mp4', '.aac', '.ogg', '.oga', '.opus', '.wav', '.webm', '.flac'])
const DEFAULT_MIN_AUDIO_BYTES_TO_STRIP = 512 * 1024 // 512 KB

const AUDIO_EXTENSION_MIME_FALLBACK = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.m4b': 'audio/mp4',
  '.mp4': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.opus': 'audio/opus',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.webm': 'audio/webm',
  '.flac': 'audio/flac'
}

/**
 * Parse a SMIL 3.0 Clock Value into seconds.
 * Supports:
 * - Full clock values: "hh:mm:ss", "hh:mm:ss.fff"
 * - Partial clock values: "mm:ss", "mm:ss.fff"
 * - Timecount values: "12.5s", "12500ms", "2.5min", "0.5h", or bare numeric seconds
 *
 * @param {string|number|null|undefined} rawValue
 * @returns {number|null}
 */
function parseSmilClockValue(rawValue) {
  if (rawValue === null || rawValue === undefined) return null
  if (typeof rawValue === 'number') {
    return Number.isFinite(rawValue) && rawValue >= 0 ? rawValue : null
  }
  const value = String(rawValue).trim()
  if (!value) return null

  // Clock format: [hh:]mm:ss[.fraction]
  if (value.includes(':')) {
    const parts = value.split(':')
    if (parts.length < 2 || parts.length > 3) return null
    // Reject empty segments such as ":" or "1:"
    if (parts.some((p) => !/^\d+(?:\.\d+)?$/.test(p.trim()))) return null
    const nums = parts.map((p) => Number(p))
    if (nums.some((n) => !Number.isFinite(n) || n < 0)) return null
    if (parts.length === 3) {
      return nums[0] * 3600 + nums[1] * 60 + nums[2]
    }
    return nums[0] * 60 + nums[1]
  }

  // Timecount format with optional unit
  const match = value.match(/^(\d+(?:\.\d+)?|\.\d+)\s*(h|min|ms|s)?$/i)
  if (!match) return null

  const amount = Number(match[1])
  if (!Number.isFinite(amount) || amount < 0) return null

  const unit = (match[2] || 's').toLowerCase()
  switch (unit) {
    case 'h':
      return amount * 3600
    case 'min':
      return amount * 60
    case 'ms':
      return amount / 1000
    case 's':
    default:
      return amount
  }
}

/**
 * Safely decode a percent-encoded href component without throwing on malformed input.
 *
 * @param {string} value
 * @returns {string}
 */
function safeDecodeUri(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/**
 * Resolve a relative href against a base file inside an EPUB ZIP archive.
 * Returns null if the resolved path attempts to escape the archive root.
 *
 * @param {string} baseFilePath Archive path of the referencing file (e.g. "OEBPS/smil/ch1.smil")
 * @param {string} relativeHref Relative href (may include #fragment or ?query)
 * @returns {{ archivePath: string, fragment: string | null } | null}
 */
function resolveEpubPath(baseFilePath, relativeHref) {
  if (!relativeHref || typeof relativeHref !== 'string') return null

  const hashIdx = relativeHref.indexOf('#')
  let pathPart = hashIdx >= 0 ? relativeHref.slice(0, hashIdx) : relativeHref
  const fragment = hashIdx >= 0 ? safeDecodeUri(relativeHref.slice(hashIdx + 1)) || null : null

  const queryIdx = pathPart.indexOf('?')
  if (queryIdx >= 0) {
    pathPart = pathPart.slice(0, queryIdx)
  }

  pathPart = safeDecodeUri(pathPart).replace(/\\/g, '/').trim()
  if (!pathPart) return null

  // Reject external schemes like http:, https:, file:, data:
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(pathPart)) {
    return null
  }

  const baseDir = baseFilePath ? Path.posix.dirname(baseFilePath.replace(/\\/g, '/')) : '.'
  let resolved
  if (pathPart.startsWith('/')) {
    resolved = Path.posix.normalize(pathPart.slice(1))
  } else {
    resolved = Path.posix.normalize(baseDir === '.' ? pathPart : Path.posix.join(baseDir, pathPart))
  }

  if (!resolved || resolved === '.' || resolved === '..' || resolved.startsWith('../') || resolved.startsWith('/')) {
    return null
  }

  return { archivePath: resolved, fragment }
}

/**
 * Compute path relative to the OPF package directory (matching epub.js spine hrefs).
 *
 * @param {string} packageDir
 * @param {string} archivePath
 * @returns {string}
 */
function toPackageRelativePath(packageDir, archivePath) {
  if (!packageDir || packageDir === '.') return archivePath
  const rel = Path.posix.relative(packageDir, archivePath)
  return rel || archivePath
}

/**
 * Parse XML while preserving interleaved child element ordering (required for SMIL <seq>/<par>).
 *
 * @param {string} xmlString
 * @returns {Promise<Object|null>}
 */
async function parseOrderedXml(xmlString) {
  const parser = new xml2js.Parser({
    explicitChildren: true,
    preserveChildrenOrder: true,
    charsAsChildren: false,
    mergeAttrs: false
  })
  return parser.parseStringPromise(xmlString).catch((error) => {
    Logger.error('[parseEpub3MediaOverlays] Failed to parse SMIL XML', error)
    return null
  })
}

/**
 * Strip optional XML namespace prefix (e.g. "opf:package" -> "package").
 *
 * @param {string} name
 * @returns {string}
 */
function localTagName(name) {
  if (!name) return ''
  const idx = name.indexOf(':')
  return (idx >= 0 ? name.slice(idx + 1) : name).toLowerCase()
}

/**
 * Prefix-agnostic property lookup on an xml2js JSON object (handles <opf:package>, <package>, etc.).
 *
 * @param {Object|null|undefined} obj
 * @param {string} targetLocalName
 * @returns {*}
 */
function getChildByLocalName(obj, targetLocalName) {
  if (!obj || typeof obj !== 'object') return undefined
  if (obj[targetLocalName] !== undefined) return obj[targetLocalName]
  const lower = targetLocalName.toLowerCase()
  for (const key of Object.keys(obj)) {
    if (key === '$' || key === '_') continue
    if (localTagName(key) === lower) {
      return obj[key]
    }
  }
  return undefined
}

/**
 * Recursively collect <par> entries from a SMIL element tree in exact document order.
 *
 * @param {Object} node
 * @param {string} smilArchivePath
 * @param {string} packageDir
 * @param {Array} outPars
 */
function collectSmilPars(node, smilArchivePath, packageDir, outPars) {
  if (!node || !Array.isArray(node.$$)) return

  for (const child of node.$$) {
    const tag = localTagName(child['#name'])
    if (tag === 'par') {
      let textSrc = null
      let audioSrc = null
      let clipBegin = null
      let clipEnd = null
      let hasExplicitClipEnd = false

      if (Array.isArray(child.$$)) {
        for (const parChild of child.$$) {
          const parTag = localTagName(parChild['#name'])
          const attrs = parChild.$ || {}
          if (parTag === 'text' && attrs.src) {
            textSrc = attrs.src
          } else if (parTag === 'audio' && attrs.src) {
            audioSrc = attrs.src
            clipBegin = parseSmilClockValue(attrs.clipBegin)
            if (attrs.clipEnd !== undefined && String(attrs.clipEnd).trim() !== '') {
              hasExplicitClipEnd = true
              clipEnd = parseSmilClockValue(attrs.clipEnd)
            }
          }
        }
      }

      if (textSrc && audioSrc) {
        const resolvedText = resolveEpubPath(smilArchivePath, textSrc)
        const resolvedAudio = resolveEpubPath(smilArchivePath, audioSrc)
        if (resolvedText && resolvedAudio) {
          const begin = clipBegin !== null ? clipBegin : 0
          // Drop malformed clips where explicit clipEnd is less than clipBegin
          if (hasExplicitClipEnd && (clipEnd === null || clipEnd < begin)) {
            continue
          }
          outPars.push({
            parId: child.$?.id || null,
            archiveTextHref: resolvedText.archivePath,
            textHref: toPackageRelativePath(packageDir, resolvedText.archivePath),
            fragmentId: resolvedText.fragment,
            audioArchivePath: resolvedAudio.archivePath,
            clipBegin: begin,
            clipEnd: hasExplicitClipEnd ? clipEnd : null
          })
        }
      }
    } else if (tag === 'seq' || tag === 'body') {
      collectSmilPars(child, smilArchivePath, packageDir, outPars)
    }
  }
}

/**
 * Parse a single SMIL document XML string into ordered <par> entries.
 *
 * @param {string} smilXml
 * @param {string} smilArchivePath
 * @param {string} packageDir
 * @returns {Promise<Array>}
 */
async function parseSmilDocument(smilXml, smilArchivePath, packageDir) {
  const parsed = await parseOrderedXml(smilXml)
  if (!parsed) return []

  const rootKey = Object.keys(parsed)[0]
  const root = parsed[rootKey]
  if (!root) return []

  const pars = []
  collectSmilPars(root, smilArchivePath, packageDir, pars)
  return pars
}

/**
 * Look up a ZIP entry tolerating percent-encoded or decoded entry names.
 *
 * @param {Object} entriesMap Result of zip.entries()
 * @param {string} archivePath
 * @returns {Object|null}
 */
function findZipEntry(entriesMap, archivePath) {
  if (!entriesMap || !archivePath) return null
  if (entriesMap[archivePath]) return entriesMap[archivePath]
  const decoded = safeDecodeUri(archivePath)
  if (entriesMap[decoded]) return entriesMap[decoded]
  const encoded = archivePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')
  if (entriesMap[encoded]) return entriesMap[encoded]
  return null
}

/**
 * Read a UTF-8 text entry from an already-opened StreamZip.async instance, enforcing size limit.
 *
 * @param {Object} zip
 * @param {Object} entriesMap
 * @param {string} archivePath
 * @returns {Promise<string|null>}
 */
async function readTextEntry(zip, entriesMap, archivePath) {
  const entry = findZipEntry(entriesMap, archivePath)
  if (!entry) return null
  if (entry.size > MAX_XML_ENTRY_BYTES) {
    Logger.warn(`[parseEpub3MediaOverlays] Refusing to read oversized XML entry "${entry.name}" (${entry.size} bytes)`)
    return null
  }
  const data = await zip.entryData(entry.name).catch((error) => {
    Logger.warn(`[parseEpub3MediaOverlays] Failed to read entry "${entry.name}"`, error)
    return null
  })
  return data ? data.toString('utf8') : null
}

/**
 * Guess and sanitize audio MIME type from manifest media-type or file extension.
 *
 * @param {string|null} manifestMime
 * @param {string} archivePath
 * @returns {string}
 */
function resolveAudioMimeType(manifestMime, archivePath) {
  if (typeof manifestMime === 'string') {
    const clean = manifestMime.trim().split(';')[0].trim().toLowerCase()
    if (/^audio\/[a-z0-9.+-]+$/.test(clean)) {
      return clean
    }
  }
  const ext = Path.posix.extname(archivePath).toLowerCase()
  return getAudioMimeTypeFromExtname(ext) || AUDIO_EXTENSION_MIME_FALLBACK[ext] || 'audio/mpeg'
}

/**
 * Parse an EPUB file for EPUB3 version, OPF metadata, and SMIL Media Overlays.
 * Uses an LRU cache keyed on (path, mtimeMs, size) to avoid repeated ZIP parsing.
 *
 * @param {string} epubPath
 * @param {{ bypassCache?: boolean }} [options]
 * @returns {Promise<Object|null>}
 */
async function parse(epubPath, options = {}) {
  if (!epubPath || typeof epubPath !== 'string') return null

  let stat = null
  try {
    stat = await fs.stat(epubPath)
  } catch (error) {
    Logger.error(`[parseEpub3MediaOverlays] Cannot stat epub at "${epubPath}"`, error)
    return null
  }

  const cacheKey = `${epubPath}:${stat.mtimeMs}:${stat.size}`
  if (!options.bypassCache) {
    const cached = MANIFEST_CACHE.get(cacheKey)
    if (cached) return cached
  }

  const zip = new StreamZip.async({ file: epubPath })
  try {
    const entriesMap = await zip.entries()

    const containerXml = await readTextEntry(zip, entriesMap, 'META-INF/container.xml')
    if (!containerXml) return null

    const containerJson = await xmlToJSON(containerXml)
    const containerEl = getChildByLocalName(containerJson, 'container')
    const rootfilesEl = getChildByLocalName(containerEl, 'rootfiles')?.[0]
    const rootfileEl = getChildByLocalName(rootfilesEl, 'rootfile')?.[0]
    const packageDocPath = rootfileEl?.$?.['full-path']
    if (!packageDocPath) {
      Logger.warn(`[parseEpub3MediaOverlays] Missing package doc path in container.xml for "${epubPath}"`)
      return null
    }

    const packageXml = await readTextEntry(zip, entriesMap, packageDocPath)
    if (!packageXml) return null

    const packageJson = await xmlToJSON(packageXml)
    const pkg = getChildByLocalName(packageJson, 'package')
    if (!pkg) return null

    const epubVersion = String(pkg.$?.version || '')
    const isEpub3 = /^3(\.|$)/.test(epubVersion.trim())

    // Parse standard bibliographic OPF metadata too (useful for matching & standalone import)
    const opfMetadata = parseOpfMetadata.parseOpfMetadataJson(structuredClone(packageJson)) || null

    const packageDir = Path.posix.dirname(packageDocPath.replace(/\\/g, '/'))

    // Parse OPF <metadata> media overlay properties (prefix-agnostic)
    let packageMetadata = getChildByLocalName(pkg, 'metadata')
    if (Array.isArray(packageMetadata)) packageMetadata = packageMetadata[0]
    const rawMetaItems = getChildByLocalName(packageMetadata, 'meta')
    const metaItems = Array.isArray(rawMetaItems) ? rawMetaItems : []

    let activeClass = 'abs-epub3-active'
    let playbackActiveClass = null
    let packageMediaDuration = null
    const smilDurationsById = {}

    for (const meta of metaItems) {
      const prop = meta?.$?.property
      const refines = meta?.$?.refines
      const textVal = typeof meta === 'string' ? meta : meta?._ || meta?.$?.content || ''
      if (!prop || !textVal) continue

      if (prop === 'media:active-class') {
        const cleaned = String(textVal).trim().split(/\s+/)[0]
        if (cleaned && /^[a-zA-Z_-][a-zA-Z0-9_-]*$/.test(cleaned)) {
          activeClass = cleaned
        }
      } else if (prop === 'media:playback-active-class') {
        const cleaned = String(textVal).trim().split(/\s+/)[0]
        if (cleaned && /^[a-zA-Z_-][a-zA-Z0-9_-]*$/.test(cleaned)) {
          playbackActiveClass = cleaned
        }
      } else if (prop === 'media:duration') {
        const parsedSeconds = parseSmilClockValue(textVal)
        if (parsedSeconds !== null) {
          if (refines && refines.startsWith('#')) {
            smilDurationsById[refines.slice(1)] = parsedSeconds
          } else {
            packageMediaDuration = parsedSeconds
          }
        }
      }
    }

    // Build manifest lookup maps (prefix-agnostic)
    const manifestEl = getChildByLocalName(pkg, 'manifest')?.[0]
    const manifestItems = getChildByLocalName(manifestEl, 'item') || []
    const manifestById = {}
    const manifestByArchivePath = {}
    for (const item of manifestItems) {
      const attrs = item?.$
      if (!attrs?.id || !attrs?.href) continue
      const resolved = resolveEpubPath(packageDocPath, attrs.href)
      if (!resolved) continue
      const entryObj = {
        id: attrs.id,
        href: attrs.href,
        archivePath: resolved.archivePath,
        packageRelPath: toPackageRelativePath(packageDir, resolved.archivePath),
        mediaType: attrs['media-type'] || '',
        mediaOverlay: attrs['media-overlay'] || null,
        properties: attrs.properties ? attrs.properties.split(/\s+/) : []
      }
      manifestById[attrs.id] = entryObj
      manifestByArchivePath[resolved.archivePath] = entryObj
    }

    // Extract cover archive path using exact ZIP entry name so percent-encoded entries extract cleanly
    let ebookCoverPath = null
    const metaCoverId = metaItems.find((meta) => meta?.$?.name === 'cover')?.$?.content
    let coverManifestItem = metaCoverId ? manifestById[metaCoverId] : null
    if (!coverManifestItem) {
      coverManifestItem = Object.values(manifestById).find((item) => item.properties.includes('cover-image'))
    }
    if (!coverManifestItem) {
      coverManifestItem = Object.values(manifestById).find((item) => item.mediaType.startsWith('image/'))
    }
    if (coverManifestItem) {
      const coverZipEntry = findZipEntry(entriesMap, coverManifestItem.archivePath)
      ebookCoverPath = coverZipEntry?.name || coverManifestItem.archivePath
    }

    // Walk spine in reading order and collect SMIL cues (prefix-agnostic)
    const spineEl = getChildByLocalName(pkg, 'spine')?.[0]
    const spineItemRefs = getChildByLocalName(spineEl, 'itemref') || []
    const spine = []
    const rawCues = []
    const audioTrackMap = new Map() // archivePath -> track object
    const audioTracks = []
    const smilsPerTrack = new Map() // audioIndex -> Set<smilId>

    for (let spineIndex = 0; spineIndex < spineItemRefs.length; spineIndex++) {
      const idref = spineItemRefs[spineIndex]?.$?.idref
      if (!idref || !manifestById[idref]) continue
      const docItem = manifestById[idref]
      const smilItem = docItem.mediaOverlay ? manifestById[docItem.mediaOverlay] : null

      spine.push({
        index: spineIndex,
        id: docItem.id,
        href: docItem.packageRelPath,
        archivePath: docItem.archivePath,
        hasMediaOverlay: !!smilItem
      })

      if (!smilItem) continue

      const smilXml = await readTextEntry(zip, entriesMap, smilItem.archivePath)
      if (!smilXml) continue

      const pars = await parseSmilDocument(smilXml, smilItem.archivePath, packageDir)

      for (const par of pars) {
        const audioZipEntry = findZipEntry(entriesMap, par.audioArchivePath)
        let track = audioTrackMap.get(par.audioArchivePath)
        if (!track) {
          const audioManifest = manifestByArchivePath[par.audioArchivePath]
          track = {
            index: audioTracks.length,
            href: par.audioArchivePath,
            entryName: audioZipEntry?.name || par.audioArchivePath,
            existsInArchive: !!audioZipEntry,
            size: audioZipEntry?.size || 0,
            mimeType: resolveAudioMimeType(audioManifest?.mediaType, par.audioArchivePath),
            duration: 0,
            startOffset: 0
          }
          audioTrackMap.set(par.audioArchivePath, track)
          audioTracks.push(track)
          smilsPerTrack.set(track.index, new Set())
        }
        smilsPerTrack.get(track.index).add(smilItem.id)

        if (par.clipEnd !== null && par.clipEnd > track.duration) {
          track.duration = par.clipEnd
        }

        rawCues.push({
          spineIndex,
          smilId: smilItem.id,
          textHref: par.textHref,
          archiveTextHref: par.archiveTextHref,
          fragmentId: par.fragmentId,
          audioIndex: track.index,
          audioHref: track.href,
          clipBegin: par.clipBegin,
          clipEnd: par.clipEnd
        })
      }
    }

    // Apply per-SMIL media:duration only when a track belongs exclusively to that SMIL (avoids clobbering shared single-file tracks)
    for (const track of audioTracks) {
      const smilSet = smilsPerTrack.get(track.index)
      if (smilSet && smilSet.size === 1) {
        const [onlySmilId] = smilSet
        const reported = smilDurationsById[onlySmilId]
        if (reported && reported > track.duration) {
          track.duration = reported
        }
      } else if (audioTracks.length === 1 && packageMediaDuration && packageMediaDuration > track.duration) {
        track.duration = packageMediaDuration
      }
    }

    // Fill in any omitted clipEnd values using the next cue on the same track or track duration
    for (let i = 0; i < rawCues.length; i++) {
      const cue = rawCues[i]
      if (cue.clipEnd === null) {
        const nextSameTrack = rawCues[i + 1] && rawCues[i + 1].audioIndex === cue.audioIndex ? rawCues[i + 1] : null
        if (nextSameTrack && nextSameTrack.clipBegin >= cue.clipBegin) {
          cue.clipEnd = nextSameTrack.clipBegin
        } else {
          const track = audioTracks[cue.audioIndex]
          cue.clipEnd = Math.max(cue.clipBegin, track?.duration || cue.clipBegin)
        }
      }
      const track = audioTracks[cue.audioIndex]
      if (track && cue.clipEnd > track.duration) {
        track.duration = cue.clipEnd
      }
    }

    // Compute cumulative startOffset across audio tracks
    let cumulativeOffset = 0
    for (const track of audioTracks) {
      track.startOffset = cumulativeOffset
      cumulativeOffset += track.duration
    }

    // Build final cues with global timeline coordinates and chapter spans
    const chapterMap = new Map()
    const cues = rawCues.map((cue, idx) => {
      const track = audioTracks[cue.audioIndex]
      const trackOffset = track ? track.startOffset : 0
      const globalStart = Number((trackOffset + cue.clipBegin).toFixed(4))
      const globalEnd = Number((trackOffset + cue.clipEnd).toFixed(4))

      if (!chapterMap.has(cue.spineIndex)) {
        chapterMap.set(cue.spineIndex, {
          spineIndex: cue.spineIndex,
          textHref: cue.textHref,
          start: globalStart,
          end: globalEnd,
          cueCount: 1
        })
      } else {
        const ch = chapterMap.get(cue.spineIndex)
        ch.start = Math.min(ch.start, globalStart)
        ch.end = Math.max(ch.end, globalEnd)
        ch.cueCount++
      }

      return {
        id: idx,
        spineIndex: cue.spineIndex,
        textHref: cue.textHref,
        fragmentId: cue.fragmentId,
        audioIndex: cue.audioIndex,
        clipBegin: Number(cue.clipBegin.toFixed(4)),
        clipEnd: Number(cue.clipEnd.toFixed(4)),
        globalStart,
        globalEnd
      }
    })

    const hasMediaOverlays = cues.length > 0
    const hasEmbeddedAudio = audioTracks.length > 0 && audioTracks.every((t) => t.existsInArchive)
    const computedDuration = cumulativeOffset
    const totalDuration = Number((computedDuration > 0 ? computedDuration : packageMediaDuration || 0).toFixed(3))

    const result = {
      epubVersion,
      isEpub3,
      hasMediaOverlays,
      hasEmbeddedAudio,
      activeClass,
      playbackActiveClass,
      totalDuration,
      packageDocPath,
      ebookCoverPath,
      metadata: opfMetadata,
      spine,
      audioTracks,
      chapters: Array.from(chapterMap.values()),
      cues
    }

    MANIFEST_CACHE.set(cacheKey, result)
    return result
  } catch (error) {
    Logger.error(`[parseEpub3MediaOverlays] Failed to parse epub at "${epubPath}"`, error)
    return null
  } finally {
    await zip.close().catch((error) => {
      Logger.warn('[parseEpub3MediaOverlays] Failed to close zip', error)
    })
  }
}

/**
 * Read a byte buffer of an embedded audio entry inside an EPUB archive.
 *
 * @param {string} epubPath
 * @param {string} entryName Exact ZIP entry name from manifest.audioTracks[i].entryName
 * @returns {Promise<Buffer|null>}
 */
async function extractAudioTrackBuffer(epubPath, entryName) {
  if (!epubPath || !entryName) return null
  const zip = new StreamZip.async({ file: epubPath })
  try {
    const entry = await zip.entry(entryName)
    if (!entry || entry.size > MAX_AUDIO_ENTRY_BYTES) {
      return null
    }
    const data = await zip.entryData(entryName)
    return data || null
  } catch (error) {
    Logger.error(`[parseEpub3MediaOverlays] Failed to extract audio track "${entryName}" from "${epubPath}"`, error)
    return null
  } finally {
    await zip.close().catch(() => {})
  }
}

/**
 * Extract an embedded audio track entry from an EPUB archive directly to disk.
 * Deduplicates concurrent extractions for the same destination path so simultaneous
 * HTTP Range requests never collide or corrupt the cached file.
 *
 * @param {string} epubPath
 * @param {string} entryName Exact ZIP entry name from manifest.audioTracks[i].entryName
 * @param {string} outputPath Destination file path on disk
 * @returns {Promise<boolean>}
 */
async function extractAudioTrackToFile(epubPath, entryName, outputPath) {
  if (!epubPath || !entryName || !outputPath) return false

  if (IN_FLIGHT_EXTRACTIONS.has(outputPath)) {
    return IN_FLIGHT_EXTRACTIONS.get(outputPath)
  }

  const extractionPromise = (async () => {
    if (await fs.pathExists(outputPath)) {
      return true
    }

    const zip = new StreamZip.async({ file: epubPath })
    const uniqueSuffix = crypto.randomBytes(6).toString('hex')
    const tempPath = `${outputPath}.${process.pid}.${uniqueSuffix}.tmp`
    try {
      const entry = await zip.entry(entryName)
      if (!entry) {
        Logger.warn(`[parseEpub3MediaOverlays] Audio entry "${entryName}" not found in "${epubPath}"`)
        return false
      }
      if (entry.size > MAX_AUDIO_ENTRY_BYTES) {
        Logger.error(`[parseEpub3MediaOverlays] Refusing to extract oversized audio entry "${entryName}" (${entry.size} bytes)`)
        return false
      }

      await fs.ensureDir(Path.dirname(outputPath))
      await zip.extract(entryName, tempPath)
      // Avoid overwriting if another process finished first
      if (!(await fs.pathExists(outputPath))) {
        await fs.move(tempPath, outputPath, { overwrite: false }).catch(async (err) => {
          if (err?.code === 'EEXIST' || (await fs.pathExists(outputPath))) {
            await fs.remove(tempPath).catch(() => {})
            return
          }
          throw err
        })
      } else {
        await fs.remove(tempPath).catch(() => {})
      }
      return true
    } catch (error) {
      await fs.remove(tempPath).catch(() => {})
      Logger.error(`[parseEpub3MediaOverlays] Failed to extract audio track "${entryName}" from "${epubPath}"`, error)
      return false
    } finally {
      await zip.close().catch(() => {})
    }
  })()

  IN_FLIGHT_EXTRACTIONS.set(outputPath, extractionPromise)
  try {
    return await extractionPromise
  } finally {
    IN_FLIGHT_EXTRACTIONS.delete(outputPath)
  }
}

/**
 * Build a lightweight copy of an EPUB archive with embedded audio entries stripped out.
 * Because the web reader streams EPUB3 audio separately via HTTP Range requests,
 * omitting embedded audio reduces 500MB–2GB EPUB3 archives to a few MB for instant loading.
 *
 * Returns `{ stripped: false, path: epubPath }` when the archive has no significant embedded audio.
 *
 * @param {string} epubPath
 * @param {string} outputPath Destination cache file path for the lightweight .epub
 * @param {{ minAudioBytes?: number, extraAudioEntryNames?: string[] }} [options]
 * @returns {Promise<{ stripped: boolean, path: string }>}
 */
async function createAudioStrippedEpub(epubPath, outputPath, options = {}) {
  if (!epubPath || !outputPath) return { stripped: false, path: epubPath }

  if (await fs.pathExists(outputPath)) {
    return { stripped: true, path: outputPath }
  }

  if (IN_FLIGHT_LITE_BUILDS.has(outputPath)) {
    return IN_FLIGHT_LITE_BUILDS.get(outputPath)
  }

  const minAudioBytes = Number.isFinite(options.minAudioBytes) ? options.minAudioBytes : DEFAULT_MIN_AUDIO_BYTES_TO_STRIP
  const extraAudioSet = new Set(Array.isArray(options.extraAudioEntryNames) ? options.extraAudioEntryNames : [])

  const buildPromise = (async () => {
    if (await fs.pathExists(outputPath)) {
      return { stripped: true, path: outputPath }
    }

    const zip = new StreamZip.async({ file: epubPath })
    const uniqueSuffix = crypto.randomBytes(6).toString('hex')
    const tempPath = `${outputPath}.${process.pid}.${uniqueSuffix}.tmp`
    let writeStream = null

    try {
      const entriesMap = await zip.entries()
      const allEntries = Object.values(entriesMap)

      // Check central directory for embedded audio entries before doing any extraction work
      let totalAudioBytes = 0
      const audioEntryNames = new Set()
      for (const entry of allEntries) {
        if (entry.isDirectory) continue
        const ext = Path.posix.extname(entry.name).toLowerCase()
        if (STRIP_AUDIO_EXTENSIONS.has(ext) || extraAudioSet.has(entry.name)) {
          audioEntryNames.add(entry.name)
          totalAudioBytes += Number(entry.size) || 0
        }
      }

      if (!audioEntryNames.size || totalAudioBytes < minAudioBytes) {
        return { stripped: false, path: epubPath }
      }

      await fs.ensureDir(Path.dirname(outputPath))

      await new Promise((resolve, reject) => {
        writeStream = fs.createWriteStream(tempPath)
        const archive = archiver('zip', { zlib: { level: 1 } })

        let settled = false
        let aborted = false
        const fail = (err) => {
          aborted = true
          if (settled) return
          settled = true
          try {
            archive.abort()
          } catch {}
          try {
            writeStream.destroy()
          } catch {}
          reject(err)
        }

        writeStream.on('close', () => {
          if (!settled) {
            settled = true
            resolve()
          }
        })
        writeStream.on('error', fail)
        archive.on('error', fail)

        archive.pipe(writeStream)

        ;(async () => {
          try {
            // EPUB spec requires `mimetype` as the first, uncompressed entry when present
            const mimetypeEntry = entriesMap['mimetype']
            if (mimetypeEntry && !mimetypeEntry.isDirectory && !aborted) {
              const mimeBuf = await zip.entryData(mimetypeEntry.name)
              if (!aborted) {
                archive.append(mimeBuf, { name: 'mimetype', store: true })
              }
            }

            for (const entry of allEntries) {
              if (aborted) break
              if (entry.isDirectory) continue
              if (entry.name === 'mimetype') continue
              if (audioEntryNames.has(entry.name)) {
                // Keep a 0-byte placeholder so epubjs's Resources.replacements() finds every OPF manifest entry
                archive.append(Buffer.alloc(0), { name: entry.name, store: true })
                continue
              }

              const data = await zip.entryData(entry.name)
              if (aborted) break
              archive.append(data, { name: entry.name })
            }

            if (!aborted) {
              await archive.finalize()
            }
          } catch (err) {
            fail(err)
          }
        })()
      })

      if (!(await fs.pathExists(outputPath))) {
        await fs.move(tempPath, outputPath, { overwrite: false }).catch(async (err) => {
          if (err?.code === 'EEXIST' || (await fs.pathExists(outputPath))) {
            await fs.remove(tempPath).catch(() => {})
            return
          }
          throw err
        })
      } else {
        await fs.remove(tempPath).catch(() => {})
      }

      Logger.info(`[parseEpub3MediaOverlays] Created lightweight EPUB (${audioEntryNames.size} audio entries stripped, saved ~${Math.round(totalAudioBytes / (1024 * 1024))} MB) at "${outputPath}"`)
      return { stripped: true, path: outputPath }
    } catch (error) {
      await fs.remove(tempPath).catch(() => {})
      Logger.warn(`[parseEpub3MediaOverlays] Failed to create audio-stripped EPUB for "${epubPath}", falling back to original`, error)
      return { stripped: false, path: epubPath }
    } finally {
      await zip.close().catch(() => {})
    }
  })()

  IN_FLIGHT_LITE_BUILDS.set(outputPath, buildPromise)
  try {
    return await buildPromise
  } finally {
    IN_FLIGHT_LITE_BUILDS.delete(outputPath)
  }
}

/**
 * Clear the parsed manifest cache (useful for tests or forced rescans).
 */
function clearCache() {
  MANIFEST_CACHE.clear()
}

module.exports = {
  parse,
  parseSmilClockValue,
  resolveEpubPath,
  parseSmilDocument,
  extractAudioTrackBuffer,
  extractAudioTrackToFile,
  createAudioStrippedEpub,
  clearCache
}
