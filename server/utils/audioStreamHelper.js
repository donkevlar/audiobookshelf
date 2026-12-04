const Path = require('path')
const Logger = require('../Logger')
const { getAudioMimeTypeFromExtname, encodeUriPath } = require('./fileUtils')

const CLIENT_ABORT_CODES = new Set(['ECONNABORTED', 'ECONNRESET', 'EPIPE', 'ERR_STREAM_PREMATURE_CLOSE'])

/**
 * Determine whether a sendFile error represents an expected client disconnect
 * (common when audio players cancel an in-flight Range request during seeking).
 *
 * @param {any} error
 * @returns {boolean}
 */
function isClientAbortError(error) {
  if (!error) return false
  if (CLIENT_ABORT_CODES.has(error.code)) return true
  if (error.message && /Request aborted/i.test(error.message)) return true
  return false
}

/**
 * Stream an audio file using Express sendFile with audiobook-optimized HTTP headers
 * (Range support, reverse-proxy buffering disabled, private client caching, and clean
 * handling of Range-seek client aborts). 100% compatible with upstream/production apps.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {string} filePath
 * @param {{ mimeType?: string|null, cacheControl?: string, allowXAccel?: boolean }} [options]
 * @returns {Promise<void>}
 */
function streamAudioFile(req, res, filePath, options = {}) {
  const { mimeType = null, cacheControl = 'private, max-age=3600', allowXAccel = true } = options

  if (allowXAccel && global.XAccel) {
    const encodedURI = encodeUriPath(global.XAccel + filePath)
    Logger.debug(`Use X-Accel to serve static file ${encodedURI}`)
    res.status(204).header({ 'X-Accel-Redirect': encodedURI }).send()
    return Promise.resolve()
  }

  // Express does not set the correct mimetype for m4b and some audiobook formats
  const resolvedMimeType = mimeType || getAudioMimeTypeFromExtname(Path.extname(filePath))
  if (resolvedMimeType) {
    res.setHeader('Content-Type', resolvedMimeType)
  }

  // Advertise byte-range support explicitly, disable reverse-proxy response buffering
  // (critical for instant start/seek behind Nginx), and allow private client range caching.
  res.setHeader('Accept-Ranges', 'bytes')
  res.setHeader('X-Accel-Buffering', 'no')
  if (cacheControl) {
    res.setHeader('Cache-Control', cacheControl)
  }

  return new Promise((resolve) => {
    res.sendFile(
      filePath,
      {
        acceptRanges: true,
        etag: true,
        lastModified: true,
        cacheControl: false
      },
      (error) => {
        if (error) {
          if (isClientAbortError(error)) {
            Logger.debug(`[audioStreamHelper] Client aborted audio stream for "${Path.basename(filePath)}"`)
          } else {
            Logger.error(`[audioStreamHelper] Failed to stream audio file "${filePath}"`, error)
            if (!res.headersSent) {
              if (error.code === 'ENOENT' || error.statusCode === 404) {
                res.sendStatus(404)
              } else if (error.statusCode === 416) {
                res.sendStatus(416)
              } else {
                res.sendStatus(500)
              }
            }
          }
        }
        resolve()
      }
    )
  })
}

module.exports = {
  streamAudioFile,
  isClientAbortError
}
