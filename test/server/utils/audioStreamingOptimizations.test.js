const { expect } = require('chai')
const sinon = require('sinon')
const Path = require('path')
const os = require('os')
const EventEmitter = require('events')
const fs = require('../../../server/libs/fsExtra')
const Database = require('../../../server/Database')
const SessionController = require('../../../server/controllers/SessionController')
const PlaybackSessionManager = require('../../../server/managers/PlaybackSessionManager')
const HlsRouter = require('../../../server/routers/HlsRouter')
const Stream = require('../../../server/objects/Stream')
const { streamAudioFile, isClientAbortError } = require('../../../server/utils/audioStreamHelper')

describe('Server Audiobook Streaming Optimizations', () => {
  afterEach(() => {
    sinon.restore()
  })

  describe('audioStreamHelper', () => {
    it('sets Range, X-Accel-Buffering, Cache-Control, and m4b Content-Type headers without sendFile overwriting Cache-Control', async () => {
      const headers = {}
      let sendFileArgs = null
      const req = {}
      const res = {
        headersSent: false,
        setHeader(k, v) {
          headers[k] = v
        },
        sendFile(filePath, opts, cb) {
          sendFileArgs = { filePath, opts }
          cb(null)
        }
      }

      await streamAudioFile(req, res, '/audiobooks/Dune.m4b')
      expect(headers['Content-Type']).to.equal('audio/mp4')
      expect(headers['Accept-Ranges']).to.equal('bytes')
      expect(headers['X-Accel-Buffering']).to.equal('no')
      expect(headers['Cache-Control']).to.equal('private, max-age=3600')
      expect(sendFileArgs.opts).to.include({
        acceptRanges: true,
        etag: true,
        lastModified: true,
        cacheControl: false
      })
    })

    it('detects and suppresses expected Range-seek client abort errors', async () => {
      expect(isClientAbortError({ code: 'ECONNABORTED' })).to.equal(true)
      expect(isClientAbortError({ code: 'EPIPE' })).to.equal(true)
      expect(isClientAbortError({ message: 'Request aborted' })).to.equal(true)
      expect(isClientAbortError({ code: 'ENOENT' })).to.equal(false)

      let statusSent = null
      const res = {
        headersSent: false,
        setHeader() {},
        sendStatus(code) {
          statusSent = code
        },
        sendFile(_path, _opts, cb) {
          cb({ code: 'ECONNABORTED', message: 'Request aborted' })
        }
      }
      await streamAudioFile({}, res, '/audiobooks/Dune.m4b')
      expect(statusSent).to.equal(null)
    })
  })

  describe('SessionController.getTrack (zero-DB hot path)', () => {
    it('serves direct-play audio tracks without querying Database.userModel', async () => {
      const getUserStub = sinon.stub().throws(new Error('Should not query DB on every track Range request'))
      sinon.stub(Database, 'userModel').get(() => ({ getUserById: getUserStub }))

      const headers = {}
      let sentPath = null
      const ctx = {
        playbackSessionManager: {
          getSession: () => ({
            id: 'sess-1',
            userId: 'user-1',
            mediaType: 'book',
            playMethod: 0,
            audioTracks: [{ index: 1, metadata: { path: '/books/test.m4b' } }]
          })
        }
      }
      const req = { params: { id: 'sess-1', index: '1' } }
      const res = {
        headersSent: false,
        setHeader(k, v) {
          headers[k] = v
        },
        sendFile(p, _opts, cb) {
          sentPath = p
          cb(null)
        }
      }

      await SessionController.getTrack.call(ctx, req, res)
      expect(getUserStub.called).to.equal(false)
      expect(sentPath).to.equal('/books/test.m4b')
      expect(headers['Content-Type']).to.equal('audio/mp4')
      expect(headers['Accept-Ranges']).to.equal('bytes')
      expect(headers['X-Accel-Buffering']).to.equal('no')
    })
  })

  describe('PlaybackSessionManager.syncSession (lightweight DB path)', () => {
    it('skips getExpandedById when session already has libraryId and libraryItemId', async () => {
      const origMetadataPath = global.MetadataPath
      global.MetadataPath = os.tmpdir()

      const getExpandedStub = sinon.stub().throws(new Error('Should not run heavy getExpandedById on periodic sync'))
      const findByPkStub = sinon.stub().resolves({
        id: 'lib-1',
        mediaType: 'book',
        librarySettings: {
          markAsFinishedTimeRemaining: 10,
          markAsFinishedPercentComplete: null
        }
      })

      sinon.stub(Database, 'libraryItemModel').get(() => ({ getExpandedById: getExpandedStub }))
      sinon.stub(Database, 'libraryModel').get(() => ({ findByPk: findByPkStub }))

      try {
        const mgr = new PlaybackSessionManager()
        sinon.stub(mgr, 'saveSession')
        const user = {
          id: 'u1',
          createUpdateMediaProgressFromPayload: sinon.stub().resolves({ mediaProgress: null })
        }
        const session = {
          id: 's1',
          libraryId: 'lib-1',
          libraryItemId: 'li-1',
          episodeId: null,
          duration: 3600,
          progress: 0.25,
          deviceDescription: 'Android',
          timeListening: 0,
          addListeningTime(t) {
            this.timeListening += t
          }
        }

        const ok = await mgr.syncSession(user, session, { currentTime: 900, timeListened: 15, duration: 3600 })
        expect(ok).to.equal(true)
        expect(getExpandedStub.called).to.equal(false)
        expect(findByPkStub.calledOnceWithExactly('lib-1', { attributes: ['id', 'mediaType', 'settings'] })).to.equal(true)
        expect(user.createUpdateMediaProgressFromPayload.calledOnce).to.equal(true)
      } finally {
        global.MetadataPath = origMetadataPath
      }
    })
  })

  describe('HLS Stream.isSegmentPending & HlsRouter.waitForSegment', () => {
    it('waits briefly for an actively transcoded upcoming .ts segment to appear on disk', async () => {
      const tmpDir = await fs.mkdtemp(Path.join(os.tmpdir(), 'abs-hls-test-'))
      const segPath = Path.join(tmpDir, 'output-3.ts')

      try {
        const stream = Object.create(Stream.prototype)
        stream.isTranscodeComplete = false
        stream.isResetting = false
        stream.ffmpeg = {}
        stream.startTime = 0
        stream.segmentLength = 6
        stream.maxSeekBackTime = 30
        stream.furthestSegmentCreated = 1

        expect(stream.isSegmentPending(3)).to.equal(true)
        expect(stream.isSegmentPending(50)).to.equal(false)

        const router = new HlsRouter(null, { StreamsPath: tmpDir, getStream: () => stream })
        const req = new EventEmitter()

        // Simulate FFmpeg finishing segment 3 after 150ms
        setTimeout(() => {
          fs.writeFileSync(segPath, Buffer.from('ts-data'))
        }, 150)

        const found = await router.waitForSegment(req, stream, segPath, 3, 2000)
        expect(found).to.equal(true)
      } finally {
        await fs.remove(tmpDir)
      }
    })
  })
})
