const { expect } = require('chai')
const Path = require('path')
const os = require('os')
const fs = require('fs')
const archiver = require('../../../../server/libs/archiver')
const parseEpub3MediaOverlays = require('../../../../server/utils/parsers/parseEpub3MediaOverlays')

/**
 * Helper to create a real valid .epub ZIP archive on disk for testing.
 *
 * @param {string} outPath
 * @param {Record<string, string|Buffer>} entries
 * @returns {Promise<void>}
 */
function createEpubArchive(outPath, entries) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outPath)
    const archive = archiver('zip', { zlib: { level: 0 } })
    output.on('close', resolve)
    archive.on('error', reject)
    archive.pipe(output)
    for (const [name, content] of Object.entries(entries)) {
      archive.append(content, { name })
    }
    archive.finalize()
  })
}

describe('parseEpub3MediaOverlays', () => {
  describe('parseSmilClockValue', () => {
    it('parses full hh:mm:ss.fff clock values', () => {
      expect(parseEpub3MediaOverlays.parseSmilClockValue('01:02:03.500')).to.equal(3723.5)
      expect(parseEpub3MediaOverlays.parseSmilClockValue('0:00:04.25')).to.equal(4.25)
    })

    it('parses partial mm:ss clock values', () => {
      expect(parseEpub3MediaOverlays.parseSmilClockValue('05:30')).to.equal(330)
      expect(parseEpub3MediaOverlays.parseSmilClockValue('00:12.750')).to.equal(12.75)
    })

    it('parses timecount values with h, min, s, ms units or bare seconds', () => {
      expect(parseEpub3MediaOverlays.parseSmilClockValue('12.5s')).to.equal(12.5)
      expect(parseEpub3MediaOverlays.parseSmilClockValue('12500ms')).to.equal(12.5)
      expect(parseEpub3MediaOverlays.parseSmilClockValue('2.5min')).to.equal(150)
      expect(parseEpub3MediaOverlays.parseSmilClockValue('1.5h')).to.equal(5400)
      expect(parseEpub3MediaOverlays.parseSmilClockValue('42.2')).to.equal(42.2)
    })

    it('returns null for invalid or negative inputs including empty colon segments', () => {
      expect(parseEpub3MediaOverlays.parseSmilClockValue('')).to.be.null
      expect(parseEpub3MediaOverlays.parseSmilClockValue(null)).to.be.null
      expect(parseEpub3MediaOverlays.parseSmilClockValue('-5s')).to.be.null
      expect(parseEpub3MediaOverlays.parseSmilClockValue('not-a-time')).to.be.null
      expect(parseEpub3MediaOverlays.parseSmilClockValue(':')).to.be.null
      expect(parseEpub3MediaOverlays.parseSmilClockValue('::')).to.be.null
      expect(parseEpub3MediaOverlays.parseSmilClockValue('1:')).to.be.null
    })
  })

  describe('resolveEpubPath', () => {
    it('resolves relative paths and extracts fragment ids', () => {
      const resolved = parseEpub3MediaOverlays.resolveEpubPath('OEBPS/smil/ch1.smil', '../Text/chapter%201.xhtml#frag1')
      expect(resolved).to.deep.equal({
        archivePath: 'OEBPS/Text/chapter 1.xhtml',
        fragment: 'frag1'
      })
    })

    it('rejects path traversal and external URL schemes', () => {
      expect(parseEpub3MediaOverlays.resolveEpubPath('OEBPS/smil/ch1.smil', '../../../etc/passwd')).to.be.null
      expect(parseEpub3MediaOverlays.resolveEpubPath('OEBPS/smil/ch1.smil', 'https://evil.example/audio.mp3')).to.be.null
      expect(parseEpub3MediaOverlays.resolveEpubPath('OEBPS/smil/ch1.smil', 'file:///etc/passwd')).to.be.null
    })
  })

  describe('parseSmilDocument', () => {
    it('preserves exact interleaved order of nested <seq> and <par> elements', async () => {
      const smilXml = `<?xml version="1.0" encoding="UTF-8"?>
        <smil xmlns="http://www.w3.org/ns/SMIL" version="3.0">
          <body>
            <par id="p1">
              <text src="../Text/ch1.xhtml#s1"/>
              <audio src="../Audio/ch1.mp3" clipBegin="0:00:00.000" clipEnd="0:00:02.000"/>
            </par>
            <seq id="nested">
              <par id="p2">
                <text src="../Text/ch1.xhtml#s2"/>
                <audio src="../Audio/ch1.mp3" clipBegin="0:00:02.000" clipEnd="0:00:05.000"/>
              </par>
            </seq>
            <par id="p3">
              <text src="../Text/ch1.xhtml#s3"/>
              <audio src="../Audio/ch1.mp3" clipBegin="0:00:05.000" clipEnd="0:00:08.500"/>
            </par>
          </body>
        </smil>`

      const pars = await parseEpub3MediaOverlays.parseSmilDocument(smilXml, 'OEBPS/smil/ch1.smil', 'OEBPS')
      expect(pars).to.have.lengthOf(3)
      expect(pars.map((p) => p.fragmentId)).to.deep.equal(['s1', 's2', 's3'])
      expect(pars[1].textHref).to.equal('Text/ch1.xhtml')
      expect(pars[2].clipEnd).to.equal(8.5)
    })

    it('drops malformed clips where clipEnd < clipBegin without inflating duration', async () => {
      const smilXml = `<?xml version="1.0" encoding="UTF-8"?>
        <smil xmlns="http://www.w3.org/ns/SMIL" version="3.0">
          <body>
            <par><text src="../Text/ch1.xhtml#s1"/><audio src="../Audio/ch1.mp3" clipBegin="0s" clipEnd="3s"/></par>
            <par><text src="../Text/ch1.xhtml#bad"/><audio src="../Audio/ch1.mp3" clipBegin="5s" clipEnd="2s"/></par>
            <par><text src="../Text/ch1.xhtml#s2"/><audio src="../Audio/ch1.mp3" clipBegin="3s" clipEnd="6s"/></par>
          </body>
        </smil>`

      const pars = await parseEpub3MediaOverlays.parseSmilDocument(smilXml, 'OEBPS/smil/ch1.smil', 'OEBPS')
      expect(pars.map((p) => p.fragmentId)).to.deep.equal(['s1', 's2'])
    })
  })

  describe('parse & extractAudioTrackToFile (real EPUB3 archive)', () => {
    let tmpDir
    let epubPath

    beforeEach(async () => {
      parseEpub3MediaOverlays.clearCache()
      tmpDir = fs.mkdtempSync(Path.join(os.tmpdir(), 'abs-epub3-test-'))
      epubPath = Path.join(tmpDir, 'sample-readalong.epub')

      const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
        <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
          <rootfiles>
            <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
          </rootfiles>
        </container>`

      const opfXml = `<?xml version="1.0" encoding="UTF-8"?>
        <package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid">
          <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
            <dc:title>The Read-Along Test Book</dc:title>
            <dc:creator>Jane Doe</dc:creator>
            <dc:identifier id="uid">9781234567890</dc:identifier>
            <meta property="media:active-class">-epub-media-overlay-active</meta>
            <meta property="media:duration">00:00:15.000</meta>
            <meta property="media:duration" refines="#smil1">00:00:10.000</meta>
            <meta property="media:duration" refines="#smil2">00:00:05.000</meta>
          </metadata>
          <manifest>
            <item id="ch1" href="Text/ch1.xhtml" media-type="application/xhtml+xml" media-overlay="smil1"/>
            <item id="ch2" href="Text/ch2.xhtml" media-type="application/xhtml+xml" media-overlay="smil2"/>
            <item id="smil1" href="SMIL/ch1.smil" media-type="application/smil+xml"/>
            <item id="smil2" href="SMIL/ch2.smil" media-type="application/smil+xml"/>
            <item id="aud1" href="Audio/ch1.mp3" media-type="audio/mpeg"/>
            <item id="aud2" href="Audio/ch2.mp3" media-type="audio/mpeg"/>
          </manifest>
          <spine>
            <itemref idref="ch1"/>
            <itemref idref="ch2"/>
          </spine>
        </package>`

      const smil1 = `<?xml version="1.0" encoding="UTF-8"?>
        <smil xmlns="http://www.w3.org/ns/SMIL" version="3.0">
          <body>
            <par><text src="../Text/ch1.xhtml#f1"/><audio src="../Audio/ch1.mp3" clipBegin="0s" clipEnd="4.5s"/></par>
            <par><text src="../Text/ch1.xhtml#f2"/><audio src="../Audio/ch1.mp3" clipBegin="4.5s" clipEnd="10s"/></par>
          </body>
        </smil>`

      const smil2 = `<?xml version="1.0" encoding="UTF-8"?>
        <smil xmlns="http://www.w3.org/ns/SMIL" version="3.0">
          <body>
            <par><text src="../Text/ch2.xhtml#f3"/><audio src="../Audio/ch2.mp3" clipBegin="0s" clipEnd="5s"/></par>
          </body>
        </smil>`

      await createEpubArchive(epubPath, {
        mimetype: 'application/epub+zip',
        'META-INF/container.xml': containerXml,
        'OEBPS/content.opf': opfXml,
        'OEBPS/Text/ch1.xhtml': '<html><body><p id="f1">Hello</p><p id="f2">World</p></body></html>',
        'OEBPS/Text/ch2.xhtml': '<html><body><p id="f3">Chapter 2</p></body></html>',
        'OEBPS/SMIL/ch1.smil': smil1,
        'OEBPS/SMIL/ch2.smil': smil2,
        'OEBPS/Audio/ch1.mp3': Buffer.from('FAKE_MP3_TRACK_1_DATA'),
        'OEBPS/Audio/ch2.mp3': Buffer.from('FAKE_MP3_TRACK_2_DATA')
      })
    })

    afterEach(() => {
      fs.rmSync(tmpDir, { recursive: true, force: true })
    })

    it('parses EPUB3 version, active-class, audio tracks, global timeline, and SMIL cues', async () => {
      const parsed = await parseEpub3MediaOverlays.parse(epubPath)
      expect(parsed).to.not.be.null
      expect(parsed.isEpub3).to.be.true
      expect(parsed.epubVersion).to.equal('3.0')
      expect(parsed.hasMediaOverlays).to.be.true
      expect(parsed.hasEmbeddedAudio).to.be.true
      expect(parsed.activeClass).to.equal('-epub-media-overlay-active')
      expect(parsed.totalDuration).to.equal(15)

      expect(parsed.audioTracks).to.have.lengthOf(2)
      expect(parsed.audioTracks[0]).to.include({ index: 0, href: 'OEBPS/Audio/ch1.mp3', mimeType: 'audio/mpeg', startOffset: 0, duration: 10, existsInArchive: true })
      expect(parsed.audioTracks[1]).to.include({ index: 1, href: 'OEBPS/Audio/ch2.mp3', mimeType: 'audio/mpeg', startOffset: 10, duration: 5, existsInArchive: true })

      expect(parsed.cues).to.have.lengthOf(3)
      expect(parsed.cues[0]).to.include({ spineIndex: 0, textHref: 'Text/ch1.xhtml', fragmentId: 'f1', globalStart: 0, globalEnd: 4.5 })
      expect(parsed.cues[1]).to.include({ spineIndex: 0, textHref: 'Text/ch1.xhtml', fragmentId: 'f2', globalStart: 4.5, globalEnd: 10 })
      expect(parsed.cues[2]).to.include({ spineIndex: 1, textHref: 'Text/ch2.xhtml', fragmentId: 'f3', globalStart: 10, globalEnd: 15 })
    })

    it('extracts an embedded audio track to disk cleanly and deduplicates concurrent extractions', async () => {
      const parsed = await parseEpub3MediaOverlays.parse(epubPath)
      const outAudioPath = Path.join(tmpDir, 'cache', 'track0.mp3')
      const results = await Promise.all([
        parseEpub3MediaOverlays.extractAudioTrackToFile(epubPath, parsed.audioTracks[0].entryName, outAudioPath),
        parseEpub3MediaOverlays.extractAudioTrackToFile(epubPath, parsed.audioTracks[0].entryName, outAudioPath),
        parseEpub3MediaOverlays.extractAudioTrackToFile(epubPath, parsed.audioTracks[0].entryName, outAudioPath)
      ])
      expect(results).to.deep.equal([true, true, true])
      expect(fs.readFileSync(outAudioPath, 'utf8')).to.equal('FAKE_MP3_TRACK_1_DATA')
    })

    it('handles namespace-prefixed OPF (<opf:package>) and flags missing embedded audio entries', async () => {
      const prefixedPath = Path.join(tmpDir, 'prefixed.epub')
      await createEpubArchive(prefixedPath, {
        'META-INF/container.xml': `<?xml version="1.0"?>
          <container xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
            <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
          </container>`,
        'OEBPS/content.opf': `<?xml version="1.0"?>
          <opf:package xmlns:opf="http://www.idpf.org/2007/opf" version="3.0">
            <opf:metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
              <dc:title>Prefixed Book</dc:title>
              <opf:meta property="media:active-class">valid-class extra-ignored</opf:meta>
            </opf:metadata>
            <opf:manifest>
              <opf:item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml" media-overlay="smil1"/>
              <opf:item id="smil1" href="ch1.smil" media-type="application/smil+xml"/>
            </opf:manifest>
            <opf:spine><opf:itemref idref="ch1"/></opf:spine>
          </opf:package>`,
        'OEBPS/ch1.xhtml': '<html><body><p id="p1">Hi</p></body></html>',
        'OEBPS/ch1.smil': `<?xml version="1.0"?>
          <smil xmlns="http://www.w3.org/ns/SMIL" version="3.0">
            <body><par><text src="ch1.xhtml#p1"/><audio src="missing.mp3" clipBegin="0s" clipEnd="4s"/></par></body>
          </smil>`
      })

      const parsed = await parseEpub3MediaOverlays.parse(prefixedPath)
      expect(parsed).to.not.be.null
      expect(parsed.isEpub3).to.be.true
      expect(parsed.hasMediaOverlays).to.be.true
      expect(parsed.hasEmbeddedAudio).to.be.false
      expect(parsed.activeClass).to.equal('valid-class')
      expect(parsed.cues).to.have.lengthOf(1)
    })

    it('creates an audio-stripped lightweight EPUB while preserving text/OPF/mimetype and skipping non-audio EPUBs', async () => {
      const StreamZip = require('../../../../server/libs/nodeStreamZip')
      const liteOutPath = Path.join(tmpDir, 'cache', 'lite.epub')

      // Strip audio from the EPUB3 fixture (with minAudioBytes: 1 for small test fixture)
      const res = await parseEpub3MediaOverlays.createAudioStrippedEpub(epubPath, liteOutPath, { minAudioBytes: 1 })
      expect(res.stripped).to.be.true
      expect(res.path).to.equal(liteOutPath)
      expect(fs.existsSync(liteOutPath)).to.be.true

      // Inspect stripped archive entries
      const zip = new StreamZip.async({ file: liteOutPath })
      try {
        const entries = await zip.entries()
        expect(entries['mimetype']).to.exist
        expect(entries['META-INF/container.xml']).to.exist
        expect(entries['OEBPS/content.opf']).to.exist
        expect(entries['OEBPS/Text/ch1.xhtml']).to.exist
        expect(entries['OEBPS/Audio/ch1.mp3']).to.exist
        expect(entries['OEBPS/Audio/ch1.mp3'].size).to.equal(0)
        expect(entries['OEBPS/Audio/ch2.mp3']).to.exist
        expect(entries['OEBPS/Audio/ch2.mp3'].size).to.equal(0)
      } finally {
        await zip.close()
      }

      // Calling again returns cached file immediately
      const cachedRes = await parseEpub3MediaOverlays.createAudioStrippedEpub(epubPath, liteOutPath, { minAudioBytes: 1 })
      expect(cachedRes.stripped).to.be.true
      expect(cachedRes.path).to.equal(liteOutPath)

      // Plain EPUB without audio is not repacked
      const plainEpubPath = Path.join(tmpDir, 'plain.epub')
      await createEpubArchive(plainEpubPath, {
        mimetype: 'application/epub+zip',
        'OEBPS/Text/ch1.xhtml': '<html><body><p>Text only</p></body></html>'
      })
      const plainOutPath = Path.join(tmpDir, 'cache', 'plain-lite.epub')
      const plainRes = await parseEpub3MediaOverlays.createAudioStrippedEpub(plainEpubPath, plainOutPath, { minAudioBytes: 1 })
      expect(plainRes.stripped).to.be.false
      expect(plainRes.path).to.equal(plainEpubPath)
      expect(fs.existsSync(plainOutPath)).to.be.false
    })
  })
})
