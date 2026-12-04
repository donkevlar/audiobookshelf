const { expect } = require('chai')
const ServerSettings = require('../../../server/objects/settings/ServerSettings')
const { normalizeAndValidateHomeShelves } = require('../../../server/utils/homeShelves')

describe('Branding & Home Shelves Validation', () => {
  describe('ServerSettings branding validation', () => {
    it('accepts valid branding title, subtitle, safe logo URLs, presets, and custom hex colors', () => {
      const payload = {
        brandingTitle: '  My Library  ',
        brandingSubtitle: 'Family Audiobooks',
        brandingLogoUrl: 'https://example.com/logo.png',
        brandingColorScheme: 'midnight-slate',
        brandingCustomColors: {
          bg: '#1E293B',
          primary: '#0f172a',
          secondary: '#172133',
          accent: '#38bdf8'
        }
      }
      const err = ServerSettings.validateBrandingUpdate(payload)
      expect(err).to.be.null
      expect(payload.brandingTitle).to.equal('My Library')
      expect(payload.brandingSubtitle).to.equal('Family Audiobooks')
      expect(payload.brandingLogoUrl).to.equal('https://example.com/logo.png')
      expect(payload.brandingCustomColors.bg).to.equal('#1e293b')

      // Relative single-slash logo URLs are valid
      const relPayload = { brandingLogoUrl: '/custom/logo.svg' }
      expect(ServerSettings.validateBrandingUpdate(relPayload)).to.be.null
      expect(relPayload.brandingLogoUrl).to.equal('/custom/logo.svg')
    })

    it('rejects unsafe logo URLs (javascript:, data:, protocol-relative //) and invalid schemes/colors', () => {
      expect(ServerSettings.validateBrandingUpdate({ brandingLogoUrl: 'javascript:alert(1)' })).to.be.a('string')
      expect(ServerSettings.validateBrandingUpdate({ brandingLogoUrl: 'data:image/svg+xml,<svg/>' })).to.be.a('string')
      expect(ServerSettings.validateBrandingUpdate({ brandingLogoUrl: '//evil.example/x.png' })).to.be.a('string')
      expect(ServerSettings.validateBrandingUpdate({ brandingColorScheme: 'neon-pink' })).to.be.a('string')
      expect(ServerSettings.validateBrandingUpdate({ brandingCustomColors: { bg: 'red' } })).to.be.a('string')
      expect(ServerSettings.validateBrandingUpdate({ brandingCustomColors: { accent: '#fff' } })).to.be.a('string')
    })

    it('updates branding fields on ServerSettings instance and exposes branding getter', () => {
      global.MetadataPath = global.MetadataPath || '/tmp'
      const settings = new ServerSettings()
      const changed = settings.update({
        brandingTitle: 'Shelf',
        brandingColorScheme: 'warm-espresso',
        brandingCustomColors: null
      })
      expect(changed).to.be.true
      expect(settings.branding).to.deep.equal({
        title: 'Shelf',
        subtitle: null,
        logoUrl: null,
        colorScheme: 'warm-espresso',
        customColors: null
      })
      expect(settings.toJSONForBrowser().brandingTitle).to.equal('Shelf')
    })
  })

  describe('normalizeAndValidateHomeShelves', () => {
    it('accepts null (reset to default) and valid book shelves including disabled Discover, dynamic filters, and collections', () => {
      expect(normalizeAndValidateHomeShelves(null, 'book')).to.deep.equal({ homeShelves: null, error: null })

      const { homeShelves, error } = normalizeAndValidateHomeShelves(
        [
          { id: 'continue-listening', kind: 'builtin', enabled: true },
          { id: 'discover', kind: 'builtin', enabled: false },
          {
            id: 'filter-scifi',
            kind: 'filter',
            enabled: true,
            label: '  Sci-Fi Unread  ',
            limit: 15,
            sortBy: 'publishedYear',
            sortDesc: false,
            filter: {
              genres: ['Sci-Fi', 'Sci-Fi'],
              genresMatch: 'all',
              progress: 'not-started',
              hasEpub3: true
            }
          },
          { id: 'col-1', kind: 'collection', enabled: true, collectionId: 'abc-123', limit: 20 },
          { id: 'all-cols', kind: 'collections', enabled: true, label: 'Curated Sets', limit: 10 }
        ],
        'book'
      )

      expect(error).to.be.null
      expect(homeShelves).to.have.lengthOf(5)
      expect(homeShelves[1]).to.include({ id: 'discover', enabled: false })
      expect(homeShelves[2].label).to.equal('Sci-Fi Unread')
      expect(homeShelves[2].filter.genres).to.deep.equal(['Sci-Fi'])
      expect(homeShelves[2].filter.hasEpub3).to.be.true
      expect(homeShelves[3]).to.include({ kind: 'collection', collectionId: 'abc-123' })
      expect(homeShelves[4]).to.include({ kind: 'collections', label: 'Curated Sets' })
    })

    it('rejects invalid shelf configurations, duplicate IDs, podcast collections, and out-of-range limits', () => {
      expect(normalizeAndValidateHomeShelves('bad', 'book').error).to.be.a('string')
      expect(normalizeAndValidateHomeShelves([{ id: 'unknown', kind: 'builtin', enabled: true }], 'book').error).to.be.a('string')
      expect(normalizeAndValidateHomeShelves([{ id: 'col-1', kind: 'collection', collectionId: 'abc', enabled: true }], 'podcast').error).to.be.a('string')
      expect(normalizeAndValidateHomeShelves([{ id: 'all-cols', kind: 'collections', enabled: true }], 'podcast').error).to.be.a('string')
      expect(normalizeAndValidateHomeShelves([{ id: 'f1', kind: 'filter', label: '   ', enabled: true }], 'book').error).to.be.a('string')
      expect(
        normalizeAndValidateHomeShelves(
          [
            { id: 'discover', kind: 'builtin', enabled: true },
            { id: 'discover', kind: 'builtin', enabled: false }
          ],
          'book'
        ).error
      ).to.be.a('string')
      expect(normalizeAndValidateHomeShelves([{ id: 'discover', kind: 'builtin', enabled: true, limit: 99 }], 'book').error).to.be.a('string')
    })
  })
})
