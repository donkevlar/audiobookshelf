<template>
  <div id="epub-reader" class="h-full w-full flex flex-col">
    <div class="flex-1 min-h-0 flex items-center justify-center pt-14 pb-2">
      <button type="button" aria-label="Previous page" class="w-24 max-w-24 h-full hidden sm:flex items-center overflow-x-hidden justify-center opacity-50 hover:opacity-100">
        <span v-if="hasPrev" class="material-symbols text-6xl" @mousedown.prevent @click="prev">chevron_left</span>
      </button>
      <div id="frame" ref="frame" class="w-full h-full flex items-center justify-center">
        <div id="viewer" ref="viewer"></div>
      </div>
      <button type="button" aria-label="Next page" class="w-24 max-w-24 h-full hidden sm:flex items-center overflow-x-hidden justify-center opacity-50 hover:opacity-100">
        <span v-if="hasNext" class="material-symbols text-6xl" @mousedown.prevent @click="next">chevron_right</span>
      </button>
    </div>

    <!-- EPUB3 Read-Along Sync Control Bar -->
    <div
      v-if="hasReadAlongBar"
      ref="readAlongBar"
      class="w-full px-3 sm:px-6 py-2 border-t border-white/15 bg-black/80 text-white backdrop-blur-xs flex flex-wrap items-center justify-between gap-2 z-20"
    >
      <!-- Left: Playback transport controls -->
      <div class="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          class="w-9 h-9 rounded-full bg-purple-600 hover:bg-purple-500 flex items-center justify-center cursor-pointer"
          :aria-label="isReadAlongPlaying ? 'Pause Read-Along' : 'Play Read-Along'"
          @click="onTransportClick($event, toggleReadAlongPlay)"
        >
          <span v-if="loadingEmbeddedTrack" class="material-symbols text-xl animate-spin">progress_activity</span>
          <span v-else class="material-symbols fill text-2xl">{{ isReadAlongPlaying ? 'pause' : 'play_arrow' }}</span>
        </button>

        <button type="button" aria-label="Previous sentence" title="Previous sentence" class="p-1.5 rounded hover:bg-white/10 cursor-pointer" @click="onTransportClick($event, jumpPrevCue)">
          <span class="material-symbols text-xl">skip_previous</span>
        </button>
        <button type="button" aria-label="Jump backward 10 seconds" title="Back 10s" class="p-1.5 rounded hover:bg-white/10 cursor-pointer" @click="onTransportClick($event, () => seekRelative(-10))">
          <span class="material-symbols text-xl">replay_10</span>
        </button>
        <button type="button" aria-label="Jump forward 10 seconds" title="Forward 10s" class="p-1.5 rounded hover:bg-white/10 cursor-pointer" @click="onTransportClick($event, () => seekRelative(10))">
          <span class="material-symbols text-xl">forward_10</span>
        </button>
        <button type="button" aria-label="Next sentence" title="Next sentence" class="p-1.5 rounded hover:bg-white/10 cursor-pointer" @click="onTransportClick($event, jumpNextCue)">
          <span class="material-symbols text-xl">skip_next</span>
        </button>
      </div>

      <!-- Center: Embedded timeline OR Audiobook sync status + offset nudge -->
      <div v-if="activeAudioSource === 'embedded'" class="flex-1 min-w-[180px] max-w-xl flex items-center gap-2">
        <span class="text-xs font-mono text-gray-300 w-14 text-right">{{ formatTime(displayedEmbeddedTime) }}</span>
        <input
          type="range"
          min="0"
          :max="embeddedTotalDuration || 1"
          step="0.1"
          :value="displayedEmbeddedTime"
          class="flex-1 accent-purple-500 cursor-pointer"
          aria-label="Read-along timeline"
          @mousedown="isScrubbing = true"
          @touchstart="isScrubbing = true"
          @input="onScrubPreview($event.target.value)"
          @change="onScrubCommit($event.target.value)"
          @mouseup="isScrubbing = false"
          @touchend="isScrubbing = false"
        />
        <span class="text-xs font-mono text-gray-300 w-14">{{ formatTime(embeddedTotalDuration) }}</span>
      </div>

      <div v-else class="flex-1 min-w-[180px] flex flex-wrap items-center justify-center gap-2 text-xs">
        <span class="px-2 py-0.5 rounded bg-purple-600/30 border border-purple-400/40 text-purple-200 flex items-center gap-1">
          <span class="material-symbols text-sm">headphones</span>
          Synced with Audiobook
        </span>
        <div class="flex items-center gap-1 bg-white/5 rounded px-2 py-0.5 border border-white/10">
          <span class="text-gray-300">Offset:</span>
          <button type="button" aria-label="Decrease sync offset by 0.5 seconds" class="px-1 hover:text-purple-300 cursor-pointer font-mono" title="Shift highlight -0.5s" @click="onTransportClick($event, () => nudgeOffset(-0.5))">-0.5s</button>
          <span class="font-mono text-white min-w-[44px] text-center">{{ formattedOffset }}</span>
          <button type="button" aria-label="Increase sync offset by 0.5 seconds" class="px-1 hover:text-purple-300 cursor-pointer font-mono" title="Shift highlight +0.5s" @click="onTransportClick($event, () => nudgeOffset(0.5))">+0.5s</button>
          <button
            v-if="offsetDirty && userCanUpdate"
            type="button"
            aria-label="Save sync offset"
            class="ml-1 px-1.5 py-0.5 rounded bg-success/80 hover:bg-success text-white text-[11px] cursor-pointer"
            @click="onTransportClick($event, saveOffsetToServer)"
          >
            Save
          </button>
        </div>
      </div>

      <!-- Right: Speed, Auto-follow, Audio Source switcher -->
      <div class="flex items-center gap-2 text-xs">
        <button
          v-if="activeAudioSource === 'embedded'"
          type="button"
          aria-label="Cycle playback speed"
          class="px-2 py-1 rounded bg-white/10 hover:bg-white/20 font-mono cursor-pointer"
          title="Cycle playback speed"
          @click="onTransportClick($event, cycleEmbeddedSpeed)"
        >
          {{ embeddedPlaybackRate }}x
        </button>

        <button
          type="button"
          :aria-label="$strings.LabelEpub3AutoFollow"
          :aria-pressed="String(autoFollow)"
          class="px-2 py-1 rounded border flex items-center gap-1 cursor-pointer"
          :class="autoFollow ? 'bg-purple-600/40 border-purple-400/60 text-white' : 'bg-white/5 border-white/15 text-gray-400'"
          :title="$strings.LabelEpub3AutoFollow"
          @click="onTransportClick($event, () => { autoFollow = !autoFollow })"
        >
          <span class="material-symbols text-sm">{{ autoFollow ? 'sync' : 'sync_disabled' }}</span>
          <span class="hidden md:inline">{{ $strings.LabelEpub3AutoFollow }}</span>
        </button>

        <button
          v-if="canSwitchAudioSource"
          type="button"
          aria-label="Switch audio source"
          class="px-2 py-1 rounded bg-white/10 hover:bg-white/20 border border-white/15 flex items-center gap-1 cursor-pointer"
          title="Switch audio source between EPUB3 embedded audio and existing audiobook"
          @click="onTransportClick($event, toggleAudioSource)"
        >
          <span class="material-symbols text-sm">swap_horiz</span>
          <span class="hidden sm:inline">{{ activeAudioSource === 'embedded' ? 'EPUB3 Audio' : 'Audiobook' }}</span>
        </button>
      </div>

      <audio
        ref="epub3Audio"
        class="hidden"
        preload="metadata"
        @timeupdate="onEmbeddedTimeUpdate"
        @ended="onEmbeddedTrackEnded"
        @play="onEmbeddedPlay"
        @pause="onEmbeddedPause"
        @error="onEmbeddedAudioError"
      />
    </div>
  </div>
</template>

<script>
import ePub from 'epubjs'
import Epub3OverlaySync, { normalizeHref } from '@/players/Epub3OverlaySync'

const EMBEDDED_SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2]

/**
 * @typedef {object} EpubReader
 * @property {ePub.Book} book
 * @property {ePub.Rendition} rendition
 */
export default {
  props: {
    libraryItem: {
      type: Object,
      default: () => {}
    },
    playerOpen: Boolean,
    keepProgress: Boolean,
    fileId: String,
    readAlong: Boolean,
    useEpub3Endpoint: Boolean
  },
  data() {
    return {
      windowWidth: 0,
      windowHeight: 0,
      readAlongBarHeight: 0,
      isDestroyed: false,
      /** @type {ePub.Book} */
      book: null,
      /** @type {ePub.Rendition} */
      rendition: null,
      chapters: [],
      ereaderSettings: {
        theme: 'dark',
        font: 'serif',
        fontScale: 100,
        lineSpacing: 115,
        spread: 'auto',
        textStroke: 0
      },

      // EPUB3 Media Overlays state
      epub3Manifest: null,
      /** @type {Epub3OverlaySync|null} */
      overlaySync: null,
      activeAudioSource: null, // 'embedded' | 'audiobook' | null
      activeCue: null,
      highlightedEl: null,
      autoFollow: true,
      isNavigatingToCue: false,
      pendingNavCue: null,
      suppressRelocated: false,
      relocatedDebounceTimer: null,
      localAudioOffset: 0,
      offsetDirty: false,

      // Embedded EPUB3 audio state (streamed natively with HTTP 206 Range requests)
      embeddedTrackIndex: -1,
      embeddedPlaying: false,
      embeddedCurrentTime: 0,
      scrubPreviewTime: 0,
      isScrubbing: false,
      isSwitchingTrack: false,
      embeddedSeekSeq: 0,
      embeddedPlaybackRate: 1,
      loadingEmbeddedTrack: false,
      hasPlayedEmbedded: false,
      lastProgressSyncTs: 0,

      // Audiobook sync polling timer & iframe listener cleanup
      audiobookPollTimer: null,
      lastAudiobookTime: 0,
      iframeClickHandlers: new Map()
    }
  },
  watch: {
    playerOpen() {
      this.$nextTick(() => this.resize())
    },
    hasReadAlongBar() {
      this.$nextTick(() => this.resize())
    },
    isStreamingThisItem(streaming) {
      if (streaming && this.overlaySync && this.activeAudioSource === 'audiobook') {
        this.startAudiobookPoll()
      } else if (!streaming) {
        this.stopAudiobookPoll()
      }
    }
  },
  computed: {
    /** @returns {string} */
    libraryItemId() {
      return this.libraryItem?.id
    },
    userToken() {
      return this.$store.getters['user/getToken']
    },
    userCanUpdate() {
      return this.$store.getters['user/getUserCanUpdate']
    },
    allowScriptedContent() {
      return this.$store.getters['libraries/getLibraryEpubsAllowScriptedContent']
    },
    hasPrev() {
      return !this.rendition?.location?.atStart
    },
    hasNext() {
      return !this.rendition?.location?.atEnd
    },
    userMediaProgress() {
      if (!this.libraryItemId) return
      return this.$store.getters['user/getUserMediaProgress'](this.libraryItemId)
    },
    savedEbookLocation() {
      if (!this.keepProgress) return null
      if (!this.userMediaProgress?.ebookLocation) return null
      if (!String(this.userMediaProgress.ebookLocation).startsWith('epubcfi')) return null
      return this.userMediaProgress.ebookLocation
    },
    localStorageLocationsKey() {
      return `ebookLocations-${this.libraryItemId}`
    },
    hasReadAlongBar() {
      return !!(this.overlaySync && this.overlaySync.hasCues && this.activeAudioSource)
    },
    canSwitchAudioSource() {
      return !!(this.epub3Manifest?.hasEmbeddedAudio && this.epub3Manifest?.hasAudiobookAudio)
    },
    isStreamingThisItem() {
      return this.$store.state.streamLibraryItem?.id === this.libraryItemId
    },
    isAudiobookPlaying() {
      return this.isStreamingThisItem && !!this.$store.state.streamIsPlaying
    },
    isReadAlongPlaying() {
      if (this.activeAudioSource === 'embedded') return this.embeddedPlaying
      if (this.activeAudioSource === 'audiobook') return this.isAudiobookPlaying
      return false
    },
    displayedEmbeddedTime() {
      return this.isScrubbing ? this.scrubPreviewTime : this.embeddedCurrentTime
    },
    embeddedTotalDuration() {
      return this.overlaySync?.totalDuration || 0
    },
    formattedOffset() {
      const n = Number(this.localAudioOffset) || 0
      return `${n >= 0 ? '+' : ''}${n.toFixed(1)}s`
    },
    readerWidth() {
      if (this.windowWidth < 640) return this.windowWidth
      return this.windowWidth - 200
    },
    readerHeight() {
      let h = this.windowHeight
      if (h >= 400 && this.playerOpen) {
        h -= 164
      }
      // Subtract header clearance (56px) + measured Read-Along bar height
      h -= 64 + (this.hasReadAlongBar ? this.readAlongBarHeight || 56 : 0)
      return Math.max(200, h)
    },
    ebookUrl() {
      if (this.fileId) {
        return `/api/items/${this.libraryItemId}/ebook/${this.fileId}`
      }
      if (this.useEpub3Endpoint) {
        return `/api/items/${this.libraryItemId}/epub3`
      }
      return `/api/items/${this.libraryItemId}/ebook`
    },
    manifestSourceQuery() {
      return this.useEpub3Endpoint ? 'linked' : 'ebook'
    },
    themeRules() {
      const theme = this.ereaderSettings.theme
      const isDark = theme === 'dark'
      const isSepia = theme === 'sepia'

      const fontColor = isDark ? '#fff' : isSepia ? '#5b4636' : '#000'
      const backgroundColor = isDark ? 'rgb(35 35 35)' : isSepia ? 'rgb(244, 236, 216)' : 'rgb(255, 255, 255)'
      const highlightBg = isDark ? 'rgba(168, 85, 247, 0.35)' : isSepia ? 'rgba(217, 119, 6, 0.28)' : 'rgba(250, 204, 21, 0.48)'

      const lineSpacing = this.ereaderSettings.lineSpacing / 100
      const fontScale = this.ereaderSettings.fontScale / 100
      const textStroke = this.ereaderSettings.textStroke / 100

      const rules = {
        '*': {
          color: `${fontColor}!important`,
          'background-color': `${backgroundColor}!important`,
          'line-height': `${lineSpacing * fontScale}rem!important`,
          '-webkit-text-stroke': `${textStroke}px ${fontColor}!important`
        },
        a: {
          color: `${fontColor}!important`
        },
        '.abs-epub3-active, .abs-epub3-active *': {
          'background-color': `${highlightBg}!important`,
          'border-radius': '3px'
        }
      }

      const customClass = this.overlaySync?.activeClass
      if (customClass && customClass !== 'abs-epub3-active') {
        rules[`.${customClass}, .${customClass} *`] = {
          'background-color': `${highlightBg}!important`,
          'border-radius': '3px'
        }
      }

      return rules
    }
  },
  methods: {
    onTransportClick(event, fn) {
      if (event?.currentTarget?.blur) {
        event.currentTarget.blur()
      }
      if (typeof fn === 'function') fn()
    },
    formatTime(seconds) {
      const s = Math.max(0, Math.floor(Number(seconds) || 0))
      const hrs = Math.floor(s / 3600)
      const mins = Math.floor((s % 3600) / 60)
      const secs = s % 60
      const pad = (v) => String(v).padStart(2, '0')
      return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`
    },
    updateSettings(settings) {
      this.ereaderSettings = settings
      if (!this.rendition) return

      this.applyTheme()

      const fontScale = settings.fontScale || 100
      this.rendition.themes.fontSize(`${fontScale}%`)
      this.rendition.themes.font(settings.font)
      this.rendition.spread(settings.spread || 'auto')
    },
    prev() {
      if (!this.rendition?.manager) return
      return this.rendition?.prev()
    },
    next() {
      if (!this.rendition?.manager) return
      return this.rendition?.next()
    },
    goToChapter(href) {
      if (!this.rendition?.manager) return
      return this.rendition?.display(href)
    },
    findChapterFromPosition(chapters, position) {
      let foundChapter
      for (let i = 0; i < chapters.length; i++) {
        if (position >= chapters[i].start && (!chapters[i + 1] || position < chapters[i + 1].start)) {
          foundChapter = chapters[i]
          if (chapters[i].subitems && chapters[i].subitems.length > 0) {
            return this.findChapterFromPosition(chapters[i].subitems, position, foundChapter)
          }
          break
        }
      }
      return foundChapter
    },
    async searchBook(query) {
      const chapters = structuredClone(await this.chapters)
      const searchResults = await Promise.all(this.book.spine.spineItems.map((item) => item.load(this.book.load.bind(this.book)).then(item.find.bind(item, query)).finally(item.unload.bind(item))))
      const mergedResults = [].concat(...searchResults)

      mergedResults.forEach((chapter) => {
        chapter.start = this.book.locations.percentageFromCfi(chapter.cfi)
        const foundChapter = this.findChapterFromPosition(chapters, chapter.start)
        if (foundChapter) foundChapter.searchResults.push(chapter)
      })

      let filteredResults = chapters.filter(function f(o) {
        if (o.searchResults.length) return true
        if (o.subitems.length) {
          return (o.subitems = o.subitems.filter(f)).length
        }
      })
      return filteredResults
    },
    keyUp(e) {
      const code = e.keyCode || e.which
      if (code === 27) {
        this.$emit('close')
        return
      }
      if (code === 32 && this.hasReadAlongBar) {
        e.preventDefault()
        this.toggleReadAlongPlay()
        return
      }
      const rtl = this.book?.package?.metadata?.direction === 'rtl'
      if (code == 37) {
        return rtl ? this.next() : this.prev()
      } else if (code == 39) {
        return rtl ? this.prev() : this.next()
      }
    },
    updateProgress(payload) {
      if (!this.keepProgress || this.isDestroyed) return
      this.$axios.$patch(`/api/me/progress/${this.libraryItemId}`, payload, { progress: false }).catch((error) => {
        console.error('EpubReader.updateProgress failed:', error)
      })
    },
    getAllEbookLocationData() {
      const locations = []
      let totalSize = 0

      for (const key in localStorage) {
        if (!localStorage.hasOwnProperty(key) || !key.startsWith('ebookLocations-')) {
          continue
        }

        try {
          const ebookLocations = JSON.parse(localStorage[key])
          if (!ebookLocations.locations) throw new Error('Invalid locations object')

          ebookLocations.key = key
          ebookLocations.size = (localStorage[key].length + key.length) * 2
          locations.push(ebookLocations)
          totalSize += ebookLocations.size
        } catch (error) {
          console.error('Failed to parse ebook locations', key, error)
          localStorage.removeItem(key)
        }
      }

      locations.sort((a, b) => a.lastAccessed - b.lastAccessed)

      return {
        locations,
        totalSize
      }
    },
    checkSaveLocations(locationString) {
      const maxSizeInBytes = 3000000
      const newLocationsSize = JSON.stringify({ lastAccessed: Date.now(), locations: locationString }).length * 2

      if (newLocationsSize > maxSizeInBytes) {
        console.error('Epub locations are too large to store. Size =', newLocationsSize)
        return
      }

      const ebookLocationsData = this.getAllEbookLocationData()
      let availableSpace = maxSizeInBytes - ebookLocationsData.totalSize

      while (availableSpace < newLocationsSize && ebookLocationsData.locations.length) {
        const oldestLocation = ebookLocationsData.locations.shift()
        availableSpace += oldestLocation.size
        localStorage.removeItem(oldestLocation.key)
      }

      this.saveLocations(locationString)
    },
    saveLocations(locationString) {
      localStorage.setItem(
        this.localStorageLocationsKey,
        JSON.stringify({
          lastAccessed: Date.now(),
          locations: locationString
        })
      )
    },
    loadLocations() {
      const locationsObjString = localStorage.getItem(this.localStorageLocationsKey)
      if (!locationsObjString) return null

      const locationsObject = JSON.parse(locationsObjString)
      if (!locationsObject.locations) {
        localStorage.removeItem(this.localStorageLocationsKey)
        return null
      }

      this.saveLocations(locationsObject.locations)
      return locationsObject.locations
    },
    relocated(location) {
      if (this.suppressRelocated || this.isNavigatingToCue || this.isDestroyed) return
      if (this.savedEbookLocation === location.start.cfi) return

      clearTimeout(this.relocatedDebounceTimer)
      this.relocatedDebounceTimer = setTimeout(() => {
        if (this.isDestroyed || this.suppressRelocated) return
        if (location.end.percentage) {
          this.updateProgress({
            ebookLocation: location.start.cfi,
            ebookProgress: location.end.percentage
          })
        } else {
          this.updateProgress({
            ebookLocation: location.start.cfi
          })
        }
      }, 400)
    },

    // =====================================================
    // EPUB3 Media Overlays (Read-Along) Synchronization
    // =====================================================

    buildTrackStreamUrl(track) {
      const base = this.$config?.routerBasePath || ''
      const sep = track.contentUrl.includes('?') ? '&' : '?'
      const tokenParam = this.userToken ? `${sep}token=${encodeURIComponent(this.userToken)}` : ''
      return `${base}${track.contentUrl}${tokenParam}`
    },

    buildAudiobookQueueItems() {
      const media = this.libraryItem?.media || {}
      const metadata = media.metadata || {}
      return [
        {
          libraryItemId: this.libraryItemId,
          libraryId: this.libraryItem?.libraryId,
          episodeId: null,
          title: metadata.title || '',
          subtitle: (metadata.authors || []).map((a) => a.name).join(', '),
          caption: '',
          duration: media.duration || null,
          coverPath: media.coverPath || null
        }
      ]
    },

    async loadEpub3Manifest() {
      if (this.fileId || !this.libraryItemId) return
      if (this.readAlong) {
        this.suppressRelocated = true
      }
      try {
        const manifest = await this.$axios.$get(`/api/items/${this.libraryItemId}/epub3/manifest?source=${this.manifestSourceQuery}`, { progress: false })
        if (this.isDestroyed) return
        if (!manifest || !manifest.hasMediaOverlays) {
          this.suppressRelocated = false
          return
        }

        this.epub3Manifest = manifest
        this.overlaySync = new Epub3OverlaySync(manifest)

        const savedLocalOffset = localStorage.getItem(`epub3Offset-${this.libraryItemId}`)
        this.localAudioOffset = !this.userCanUpdate && savedLocalOffset !== null ? Number(savedLocalOffset) || 0 : Number(manifest.audioOffset) || 0
        this.overlaySync.setAudioOffset(this.localAudioOffset)

        // Decide default audio source
        if (manifest.syncMode === 'audiobook' && manifest.hasAudiobookAudio) {
          this.activeAudioSource = 'audiobook'
        } else if (manifest.syncMode === 'embedded' && manifest.hasEmbeddedAudio) {
          this.activeAudioSource = 'embedded'
        } else if (this.isStreamingThisItem && manifest.hasAudiobookAudio) {
          this.activeAudioSource = 'audiobook'
        } else if (manifest.hasEmbeddedAudio) {
          this.activeAudioSource = 'embedded'
        } else if (manifest.hasAudiobookAudio) {
          this.activeAudioSource = 'audiobook'
        }

        this.applyTheme()

        const savedAudioTime = Number(this.userMediaProgress?.currentTime) || 0
        let resumeTime = savedAudioTime > 0 ? savedAudioTime : 0

        // If no saved audio time exists, infer starting cue from current displayed EPUB section
        if (resumeTime === 0 && this.rendition?.location?.start?.href) {
          const sectionCue = this.overlaySync.findFirstCueForSection(this.rendition.location.start.href)
          if (sectionCue) {
            resumeTime = this.overlaySync.getAudioTimeForCue(sectionCue, this.activeAudioSource === 'audiobook')
          }
        }

        this.embeddedCurrentTime = resumeTime
        this.lastAudiobookTime = resumeTime

        if (resumeTime > 0 && this.readAlong) {
          const resumeCue = this.overlaySync.findCueAtTime(resumeTime, this.activeAudioSource === 'audiobook')
          if (resumeCue) {
            this.highlightCue(resumeCue, { scrollIfNeeded: true })
          }
        }

        if (this.activeAudioSource === 'audiobook' && this.isStreamingThisItem) {
          this.startAudiobookPoll()
        }

        this.$nextTick(() => {
          this.resize()
          if (this.readAlong && !this.isDestroyed) {
            this.startReadAlongPlayback(resumeTime > 0 ? resumeTime : null)
          }
          setTimeout(() => {
            this.suppressRelocated = false
          }, 600)
        })
      } catch (error) {
        this.suppressRelocated = false
        if (error?.response?.status !== 404) {
          console.warn('[EpubReader] Failed to load EPUB3 manifest', error)
        }
      }
    },

    async startReadAlongPlayback(startTime = null) {
      if (this.isDestroyed || !this.overlaySync || !this.activeAudioSource) return

      if (this.activeAudioSource === 'audiobook') {
        if (!this.isStreamingThisItem) {
          this.$eventBus.$emit('play-item', {
            libraryItemId: this.libraryItemId,
            episodeId: null,
            startTime: startTime !== null && startTime > 0 ? startTime : undefined,
            queueItems: this.buildAudiobookQueueItems()
          })
        } else if (!this.isAudiobookPlaying) {
          this.$eventBus.$emit('play-item', {
            libraryItemId: this.libraryItemId,
            episodeId: null,
            queueItems: this.buildAudiobookQueueItems()
          })
        }
        this.startAudiobookPoll()
      } else if (this.activeAudioSource === 'embedded') {
        const t = startTime !== null ? startTime : this.embeddedCurrentTime
        await this.seekEmbeddedToGlobalTime(t, true)
      }
    },

    async toggleReadAlongPlay() {
      if (this.isDestroyed || !this.overlaySync || !this.activeAudioSource) return

      if (this.activeAudioSource === 'audiobook') {
        if (this.isAudiobookPlaying) {
          this.$eventBus.$emit('pause-item')
        } else {
          await this.startReadAlongPlayback(null)
        }
        return
      }

      const audioEl = this.$refs.epub3Audio
      if (!audioEl) return
      if (this.embeddedPlaying) {
        audioEl.pause()
      } else if (this.embeddedTrackIndex < 0) {
        await this.seekEmbeddedToGlobalTime(this.embeddedCurrentTime, true)
      } else {
        audioEl.playbackRate = this.embeddedPlaybackRate
        this.hasPlayedEmbedded = true
        this.lastProgressSyncTs = Date.now()
        audioEl.play().catch((err) => console.error('[EpubReader] Embedded audio play failed', err))
      }
    },

    async toggleAudioSource() {
      if (!this.canSwitchAudioSource || !this.overlaySync) return

      const currentCue = this.activeCue
      if (this.activeAudioSource === 'embedded') {
        const audioEl = this.$refs.epub3Audio
        if (audioEl) audioEl.pause()
        this.activeAudioSource = 'audiobook'
        const targetAudiobookTime = currentCue
          ? this.overlaySync.getAudioTimeForCue(currentCue, true)
          : Math.max(0, this.embeddedCurrentTime - this.localAudioOffset)
        this.lastAudiobookTime = targetAudiobookTime
        if (this.isStreamingThisItem) {
          this.$eventBus.$emit('playback-seek', targetAudiobookTime)
          this.startAudiobookPoll()
        }
      } else {
        this.stopAudiobookPoll()
        const wasPlaying = this.isAudiobookPlaying
        if (wasPlaying) {
          this.$eventBus.$emit('pause-item')
        }
        this.activeAudioSource = 'embedded'
        const targetEmbeddedTime = currentCue ? currentCue.globalStart : this.overlaySync.toSmilTime(this.lastAudiobookTime, true)
        this.embeddedCurrentTime = targetEmbeddedTime
        if (wasPlaying) {
          await this.seekEmbeddedToGlobalTime(targetEmbeddedTime, true)
        }
      }
    },

    waitForAudioMetadata(audioEl, seq) {
      return new Promise((resolve, reject) => {
        if (this.isDestroyed || seq !== this.embeddedSeekSeq) {
          return reject(new Error('superseded'))
        }
        if (audioEl.readyState >= 1) {
          return resolve()
        }
        const cleanup = () => {
          audioEl.removeEventListener('loadedmetadata', onLoaded)
          audioEl.removeEventListener('error', onError)
        }
        const onLoaded = () => {
          cleanup()
          resolve()
        }
        const onError = () => {
          cleanup()
          reject(new Error('Failed to load audio track metadata'))
        }
        audioEl.addEventListener('loadedmetadata', onLoaded)
        audioEl.addEventListener('error', onError)
      })
    },

    async seekEmbeddedToGlobalTime(globalTime, autoPlay = false) {
      if (this.isDestroyed || !this.overlaySync) return
      const target = this.overlaySync.findTrackAtTime(globalTime)
      if (!target) return

      const audioEl = this.$refs.epub3Audio
      if (!audioEl) return

      const seq = ++this.embeddedSeekSeq
      const { track, localTime } = target

      if (this.embeddedTrackIndex !== track.index) {
        this.isSwitchingTrack = true
        this.loadingEmbeddedTrack = true
        try {
          const streamUrl = this.buildTrackStreamUrl(track)
          audioEl.src = streamUrl
          audioEl.load()
          await this.waitForAudioMetadata(audioEl, seq)
          if (this.isDestroyed || seq !== this.embeddedSeekSeq) return
          this.embeddedTrackIndex = track.index
        } catch (error) {
          if (error?.message !== 'superseded' && !this.isDestroyed) {
            console.error('[EpubReader] Failed to load embedded audio track', track.index, error)
            this.$toast.error('Failed to load embedded EPUB3 audio track')
          }
          return
        } finally {
          if (seq === this.embeddedSeekSeq) {
            this.isSwitchingTrack = false
            this.loadingEmbeddedTrack = false
          }
        }
      }

      if (this.isDestroyed || seq !== this.embeddedSeekSeq) return

      audioEl.currentTime = localTime
      audioEl.playbackRate = this.embeddedPlaybackRate
      this.embeddedCurrentTime = track.startOffset + localTime
      this.hasPlayedEmbedded = true

      const cue = this.overlaySync.findCueAtTime(this.embeddedCurrentTime, false)
      if (cue) this.highlightCue(cue, { scrollIfNeeded: true })

      if (autoPlay) {
        this.lastProgressSyncTs = Date.now()
        audioEl.play().catch((err) => {
          if (!this.isDestroyed) console.error('[EpubReader] Embedded audio play failed', err)
        })
      }
    },

    onEmbeddedTimeUpdate() {
      if (this.isSwitchingTrack || this.isScrubbing || this.isDestroyed) return
      const audioEl = this.$refs.epub3Audio
      if (!audioEl || this.embeddedTrackIndex < 0 || !this.overlaySync) return
      const track = this.overlaySync.audioTracks[this.embeddedTrackIndex]
      if (!track) return

      const globalTime = track.startOffset + (audioEl.currentTime || 0)
      this.embeddedCurrentTime = globalTime

      const cue = this.overlaySync.findCueAtTime(globalTime, false)
      if (cue && cue.id !== this.activeCue?.id) {
        this.highlightCue(cue, { scrollIfNeeded: true })
      }

      const now = Date.now()
      if (this.embeddedPlaying && this.hasPlayedEmbedded && now - this.lastProgressSyncTs >= 10000) {
        this.lastProgressSyncTs = now
        this.syncUnifiedProgress(globalTime)
      }
    },

    async onEmbeddedTrackEnded() {
      if (this.isDestroyed || !this.overlaySync) return
      const nextTrack = this.overlaySync.audioTracks.find((t) => t.index > this.embeddedTrackIndex && t.existsInArchive !== false)
      if (nextTrack) {
        await this.seekEmbeddedToGlobalTime(nextTrack.startOffset, true)
      } else {
        this.embeddedPlaying = false
        this.syncUnifiedProgress(this.overlaySync.totalDuration, { isFinished: true })
      }
    },

    onEmbeddedPlay() {
      this.embeddedPlaying = true
      this.hasPlayedEmbedded = true
      this.lastProgressSyncTs = Date.now()
    },

    onEmbeddedPause() {
      this.embeddedPlaying = false
      if (this.hasPlayedEmbedded) {
        this.syncUnifiedProgress(this.embeddedCurrentTime)
      }
    },

    onEmbeddedAudioError() {
      if (this.isDestroyed || this.isSwitchingTrack) return
      this.embeddedPlaying = false
      this.loadingEmbeddedTrack = false
    },

    onScrubPreview(val) {
      this.isScrubbing = true
      this.scrubPreviewTime = Number(val) || 0
    },

    onScrubCommit(val) {
      this.isScrubbing = false
      const targetTime = Number(val) || 0
      this.seekEmbeddedToGlobalTime(targetTime, this.embeddedPlaying)
    },

    cycleEmbeddedSpeed() {
      const idx = EMBEDDED_SPEEDS.indexOf(this.embeddedPlaybackRate)
      this.embeddedPlaybackRate = EMBEDDED_SPEEDS[(idx + 1) % EMBEDDED_SPEEDS.length]
      if (this.$refs.epub3Audio) {
        this.$refs.epub3Audio.playbackRate = this.embeddedPlaybackRate
      }
    },

    seekRelative(deltaSeconds) {
      if (!this.overlaySync) return
      if (this.activeAudioSource === 'embedded') {
        const next = Math.max(0, Math.min(this.embeddedTotalDuration, this.embeddedCurrentTime + deltaSeconds))
        this.seekEmbeddedToGlobalTime(next, this.embeddedPlaying)
      } else if (this.activeAudioSource === 'audiobook') {
        if (this.isStreamingThisItem) {
          this.$eventBus.$emit('request-playback-time', {
            libraryItemId: this.libraryItemId,
            callback: ({ currentTime, duration, isLoading }) => {
              if (isLoading) return
              const maxDur = duration || this.epub3Manifest?.audiobookDuration || Infinity
              const next = Math.max(0, Math.min(maxDur, (currentTime || 0) + deltaSeconds))
              this.$eventBus.$emit('playback-seek', next)
            }
          })
        } else {
          const maxDur = this.epub3Manifest?.audiobookDuration || Infinity
          const next = Math.max(0, Math.min(maxDur, (this.lastAudiobookTime || 0) + deltaSeconds))
          this.startReadAlongPlayback(next)
        }
      }
    },

    jumpNextCue() {
      if (!this.overlaySync) return
      const nextCue = this.overlaySync.getNextCue(this.activeCue)
      if (nextCue) this.seekToCue(nextCue)
    },

    jumpPrevCue() {
      if (!this.overlaySync) return
      const prevCue = this.overlaySync.getPrevCue(this.activeCue)
      if (prevCue) this.seekToCue(prevCue)
    },

    seekToCue(cue) {
      if (!cue || !this.overlaySync) return
      const isAudiobook = this.activeAudioSource === 'audiobook'
      const targetTime = this.overlaySync.getAudioTimeForCue(cue, isAudiobook)
      this.highlightCue(cue, { scrollIfNeeded: true })

      if (isAudiobook) {
        this.lastAudiobookTime = targetTime
        if (this.isStreamingThisItem) {
          this.$eventBus.$emit('playback-seek', targetTime)
        } else {
          this.$eventBus.$emit('play-item', {
            libraryItemId: this.libraryItemId,
            episodeId: null,
            startTime: targetTime,
            queueItems: this.buildAudiobookQueueItems()
          })
        }
      } else if (this.activeAudioSource === 'embedded') {
        this.seekEmbeddedToGlobalTime(targetTime, true)
      }
    },

    nudgeOffset(delta) {
      this.localAudioOffset = Number((Number(this.localAudioOffset || 0) + delta).toFixed(2))
      this.offsetDirty = true
      if (this.overlaySync) {
        this.overlaySync.setAudioOffset(this.localAudioOffset)
        // Re-evaluate highlight immediately for instant visual feedback even while paused
        const cue = this.overlaySync.findCueAtTime(this.lastAudiobookTime, true)
        if (cue) {
          this.highlightCue(cue, { scrollIfNeeded: true })
        }
      }
      if (!this.userCanUpdate) {
        localStorage.setItem(`epub3Offset-${this.libraryItemId}`, String(this.localAudioOffset))
      }
    },

    async saveOffsetToServer() {
      try {
        await this.$axios.$patch(`/api/items/${this.libraryItemId}/epub3/sync`, {
          audioOffset: this.localAudioOffset
        })
        this.offsetDirty = false
        this.$toast.success(this.$strings.ToastEpub3SyncUpdateSuccess)
      } catch (error) {
        console.error('[EpubReader] Failed to save audio offset', error)
        this.$toast.error(this.$strings.ToastEpub3SyncUpdateFailed)
      }
    },

    onAudiobookCurrentTime(payload) {
      if (!this.overlaySync || this.activeAudioSource !== 'audiobook' || this.isDestroyed) return
      if (payload?.libraryItemId !== this.libraryItemId) return
      this.lastAudiobookTime = payload.currentTime || 0
      const cue = this.overlaySync.findCueAtTime(payload.currentTime, true)
      if (cue && cue.id !== this.activeCue?.id) {
        this.highlightCue(cue, { scrollIfNeeded: true })
      }
    },

    startAudiobookPoll() {
      this.stopAudiobookPoll()
      this.audiobookPollTimer = setInterval(() => {
        if (this.isDestroyed || !this.overlaySync || this.activeAudioSource !== 'audiobook' || !this.isStreamingThisItem) return
        this.$eventBus.$emit('request-playback-time', {
          libraryItemId: this.libraryItemId,
          callback: ({ currentTime, isPlaying, isLoading }) => {
            if (isLoading || this.isDestroyed) return
            if (!isPlaying && this.activeCue) return
            this.lastAudiobookTime = currentTime || 0
            const cue = this.overlaySync.findCueAtTime(currentTime, true)
            if (cue && cue.id !== this.activeCue?.id) {
              this.highlightCue(cue, { scrollIfNeeded: true })
            }
          }
        })
      }, 150)
    },

    stopAudiobookPoll() {
      if (this.audiobookPollTimer) {
        clearInterval(this.audiobookPollTimer)
        this.audiobookPollTimer = null
      }
    },

    clearCurrentHighlight() {
      if (this.highlightedEl) {
        this.highlightedEl.classList.remove('abs-epub3-active')
        const customClass = this.overlaySync?.activeClass
        if (customClass && customClass !== 'abs-epub3-active') {
          this.highlightedEl.classList.remove(customClass)
        }
        this.highlightedEl = null
      }
    },

    findRenderedElementForCue(cue) {
      if (!this.rendition || !cue?.fragmentId) return null
      const targetHref = normalizeHref(cue.textHref)
      const contentsList = this.rendition.getContents() || []

      for (const contents of contentsList) {
        const doc = contents?.document
        if (!doc) continue
        const sectionHref = normalizeHref(contents.section?.href || '')
        const sameSection = sectionHref === targetHref || sectionHref.endsWith(`/${targetHref}`) || targetHref.endsWith(`/${sectionHref}`)
        if (!sameSection) continue
        const el = doc.getElementById(cue.fragmentId)
        if (el) return { el, contents }
      }
      return null
    },

    /**
     * Check whether an element inside an epub.js continuous paginated iframe is currently visible
     * within the outer viewer viewport (accounts for multi-column horizontal scrolling).
     */
    isElementVisibleInViewport(el, contents) {
      try {
        // Method 1: Transform element rect from iframe coordinates into outer viewer container coordinates
        const frameEl = contents?.window?.frameElement
        const containerEl = this.$refs.viewer?.querySelector('.epub-container') || this.$refs.frame
        if (frameEl && containerEl) {
          const elRect = el.getBoundingClientRect()
          const frameRect = frameEl.getBoundingClientRect()
          const containerRect = containerEl.getBoundingClientRect()

          const absLeft = frameRect.left + elRect.left
          const absRight = frameRect.left + elRect.right
          const absTop = frameRect.top + elRect.top
          const absBottom = frameRect.top + elRect.bottom

          const horizVisible = absLeft >= containerRect.left - 4 && absRight <= containerRect.right + 4
          const vertVisible = absBottom > containerRect.top && absTop < containerRect.bottom
          return horizVisible && vertVisible
        }

        // Method 2: Fallback to CFI range check against currentLocation()
        const loc = this.rendition?.currentLocation?.()
        if (loc?.start?.cfi && loc?.end?.cfi && typeof contents?.cfiFromNode === 'function') {
          const elCfi = contents.cfiFromNode(el)
          if (elCfi) {
            const cfiHelper = new ePub.CFI()
            return cfiHelper.compare(elCfi, loc.start.cfi) >= 0 && cfiHelper.compare(elCfi, loc.end.cfi) <= 0
          }
        }
        return true
      } catch {
        return true
      }
    },

    resolveSpineHrefForCue(cue) {
      if (!cue?.textHref) return ''
      const targetNorm = normalizeHref(cue.textHref)
      const spineItems = this.book?.spine?.spineItems || []
      const match = spineItems.find((item) => {
        const norm = normalizeHref(item.href)
        return norm === targetNorm || norm.endsWith(`/${targetNorm}`) || targetNorm.endsWith(`/${norm}`)
      })
      return match ? match.href : cue.textHref
    },

    highlightCue(cue, { scrollIfNeeded = true } = {}) {
      if (!cue || this.isDestroyed) return
      this.activeCue = cue
      this.clearCurrentHighlight()

      const found = this.findRenderedElementForCue(cue)
      if (found) {
        const { el, contents } = found
        el.classList.add('abs-epub3-active')
        const customClass = this.overlaySync?.activeClass
        if (customClass && customClass !== 'abs-epub3-active') {
          el.classList.add(customClass)
        }
        this.highlightedEl = el

        if (scrollIfNeeded && this.autoFollow && !this.isElementVisibleInViewport(el, contents)) {
          this.navigateToCue(cue, contents, el)
        }
      } else if (scrollIfNeeded && this.autoFollow) {
        this.navigateToCue(cue)
      }
    },

    async navigateToCue(cue, contents = null, el = null) {
      if (!this.rendition || !cue || this.isDestroyed) return
      if (this.isNavigatingToCue) {
        // Queue latest cue so rapid playback advances are never dropped
        this.pendingNavCue = cue
        return
      }
      this.isNavigatingToCue = true
      try {
        if (contents && el && typeof contents.cfiFromNode === 'function') {
          const cfi = contents.cfiFromNode(el)
          if (cfi) {
            await this.rendition.display(cfi)
            return
          }
        }
        const exactHref = this.resolveSpineHrefForCue(cue)
        const target = cue.fragmentId ? `${exactHref}#${cue.fragmentId}` : exactHref
        await this.rendition.display(target)
      } catch (error) {
        console.warn('[EpubReader] navigateToCue failed', error)
      } finally {
        this.isNavigatingToCue = false
        if (this.isDestroyed) return

        const nextPending = this.pendingNavCue
        this.pendingNavCue = null
        if (nextPending && nextPending.id !== cue.id) {
          this.highlightCue(nextPending, { scrollIfNeeded: true })
        } else if (this.activeCue && this.activeCue.id === cue.id) {
          this.highlightCue(cue, { scrollIfNeeded: false })
        }
      }
    },

    attachIframeClickHandler(section, view) {
      const doc = view?.document
      if (!doc || this.iframeClickHandlers.has(view)) return

      const handler = (event) => {
        if (!this.overlaySync || !this.overlaySync.hasCues) return
        // Do not hijack footnote/TOC hyperlinks inside the EPUB
        if (event.target?.closest?.('a[href]')) return
        const selection = view.window?.getSelection?.()
        if (selection && selection.toString().trim().length > 0) return

        let node = event.target
        while (node && node !== doc.body) {
          if (node.id) {
            const cue = this.overlaySync.findCueByFragment(section.href, node.id)
            if (cue) {
              this.seekToCue(cue)
              return
            }
          }
          node = node.parentElement
        }
      }

      doc.addEventListener('click', handler)
      this.iframeClickHandlers.set(view, { doc, handler })
    },

    detachIframeClickHandler(view) {
      const entry = this.iframeClickHandlers.get(view)
      if (!entry) return
      try {
        entry.doc.removeEventListener('click', entry.handler)
      } catch {
        // iframe already detached
      }
      this.iframeClickHandlers.delete(view)
    },

    syncUnifiedProgress(currentTime, { isFinished = false } = {}) {
      if (!this.keepProgress || !this.overlaySync || this.isDestroyed) return
      const duration = this.overlaySync.totalDuration || 0
      const progress = isFinished ? 1 : this.overlaySync.getProgressForTime(currentTime)
      const payload = {
        currentTime: Number(currentTime) || 0
      }
      if (duration > 0) {
        payload.duration = duration
        payload.progress = progress
      }
      if (isFinished) {
        payload.isFinished = true
      }
      const cfi = this.rendition?.location?.start?.cfi
      if (cfi) {
        payload.ebookLocation = cfi
      }
      const ebookPct = this.rendition?.location?.end?.percentage
      if (ebookPct) {
        payload.ebookProgress = ebookPct
      } else if (progress > 0) {
        payload.ebookProgress = progress
      }
      this.updateProgress(payload)
    },

    // =====================================================
    // EPUB Initialization & ToC
    // =====================================================

    initEpub() {
      /** @type {EpubReader} */
      const reader = this

      const customRequest = async (url) => {
        try {
          return this.$axios.$get(url, {
            responseType: 'arraybuffer'
          })
        } catch (error) {
          console.error('EpubReader.initEpub customRequest failed:', error)
          throw error
        }
      }

      /** @type {ePub.Book} */
      reader.book = new ePub(reader.ebookUrl, {
        width: this.readerWidth,
        height: this.readerHeight,
        openAs: 'epub',
        requestMethod: customRequest
      })

      /** @type {ePub.Rendition} */
      reader.rendition = reader.book.renderTo('viewer', {
        width: this.readerWidth,
        height: this.readerHeight,
        allowScriptedContent: this.allowScriptedContent,
        spread: 'auto',
        snap: true,
        manager: 'continuous',
        flow: 'paginated'
      })

      reader.rendition.display(this.savedEbookLocation || reader.book.locations.start)

      reader.rendition.on('rendered', (section, view) => {
        this.applyTheme()
        this.attachIframeClickHandler(section, view)
        if (this.activeCue) {
          this.highlightCue(this.activeCue, { scrollIfNeeded: false })
        }
      })

      reader.rendition.on('removed', (section, view) => {
        this.detachIframeClickHandler(view)
      })

      reader.book.ready
        .then(() => {
          if (this.isDestroyed) return
          reader.rendition.on('relocated', reader.relocated)
          reader.rendition.on('keydown', reader.keyUp)

          reader.rendition.on('touchstart', (event) => {
            this.$emit('touchstart', event)
          })
          reader.rendition.on('touchend', (event) => {
            this.$emit('touchend', event)
          })

          const savedLocations = this.loadLocations()
          if (savedLocations) {
            reader.book.locations.load(savedLocations)
          } else {
            reader.book.locations.generate().then(() => {
              if (!this.isDestroyed) {
                this.checkSaveLocations(reader.book.locations.save())
              }
            })
          }
          this.getChapters()
          this.loadEpub3Manifest()
        })
        .catch((error) => {
          console.error('EpubReader.initEpub failed:', error)
        })
    },
    getChapters() {
      const toc = this.book?.navigation?.toc || []
      const tocTree = []

      const resolveURL = (url, relativeTo) => {
        const base = 'https://example.invalid/'
        return new URL(url, base + relativeTo).href.replace(base, '')
      }

      const basePath = this.book.packaging.navPath || this.book.packaging.ncxPath

      const createTree = async (toc, parent) => {
        const promises = toc.map(async (tocItem, i) => {
          const href = resolveURL(tocItem.href, basePath)
          const id = href.split('#')[1]
          const item = this.book.spine.get(href)
          await item.load(this.book.load.bind(this.book))
          const el = id ? item.document.getElementById(id) : item.document.body

          const cfi = item.cfiFromElement(el)

          parent[i] = {
            title: tocItem.label.trim(),
            subitems: [],
            href,
            cfi,
            start: this.book.locations.percentageFromCfi(cfi),
            end: null,
            id: null,
            searchResults: []
          }

          if (tocItem.subitems) {
            await createTree(tocItem.subitems, parent[i].subitems)
          }
        })
        await Promise.all(promises)
      }
      return createTree(toc, tocTree).then(() => {
        if (!this.isDestroyed) {
          this.chapters = tocTree
        }
      })
    },
    flattenChapters(chapters) {
      const unwrap = (chapters) => {
        return chapters.reduce((acc, chapter) => {
          return chapter.subitems ? [...acc, chapter, ...unwrap(chapter.subitems)] : [...acc, chapter]
        }, [])
      }
      let flattenedChapters = unwrap(chapters)

      flattenedChapters = flattenedChapters.sort((a, b) => a.start - b.start)
      for (let i = 0; i < flattenedChapters.length; i++) {
        flattenedChapters[i].id = i
        if (i < flattenedChapters.length - 1) {
          flattenedChapters[i].end = flattenedChapters[i + 1].start
        } else {
          flattenedChapters[i].end = 1
        }
      }
      return flattenedChapters
    },
    resize() {
      this.windowWidth = window.innerWidth
      this.windowHeight = window.innerHeight
      this.readAlongBarHeight = this.$refs.readAlongBar?.offsetHeight || 0
      this.rendition?.resize(this.readerWidth, this.readerHeight)
    },
    applyTheme() {
      if (!this.rendition) return
      this.rendition.getContents().forEach((c) => {
        c.addStylesheetRules(this.themeRules)
      })
    }
  },
  mounted() {
    this.windowWidth = window.innerWidth
    this.windowHeight = window.innerHeight
    window.addEventListener('resize', this.resize)
    this.$eventBus.$on('playback-current-time', this.onAudiobookCurrentTime)
    this.initEpub()
  },
  beforeDestroy() {
    this.isDestroyed = true
    this.embeddedSeekSeq++
    clearTimeout(this.relocatedDebounceTimer)
    window.removeEventListener('resize', this.resize)
    this.$eventBus.$off('playback-current-time', this.onAudiobookCurrentTime)
    this.stopAudiobookPoll()
    this.clearCurrentHighlight()

    if (this.$refs.epub3Audio) {
      try {
        this.$refs.epub3Audio.pause()
        this.$refs.epub3Audio.removeAttribute('src')
        this.$refs.epub3Audio.load()
      } catch {}
    }
    if (this.activeAudioSource === 'embedded' && this.hasPlayedEmbedded && this.embeddedCurrentTime > 0) {
      // Allow final progress write using direct axios call before teardown completes
      const duration = this.overlaySync?.totalDuration || 0
      const progress = this.overlaySync?.getProgressForTime(this.embeddedCurrentTime) || 0
      if (this.keepProgress) {
        const payload = {
          currentTime: Number(this.embeddedCurrentTime) || 0,
          ...(duration > 0 ? { duration, progress } : {}),
          ...(this.rendition?.location?.start?.cfi ? { ebookLocation: this.rendition.location.start.cfi } : {})
        }
        this.$axios.$patch(`/api/me/progress/${this.libraryItemId}`, payload, { progress: false }).catch(() => {})
      }
    }

    for (const view of Array.from(this.iframeClickHandlers.keys())) {
      this.detachIframeClickHandler(view)
    }

    if (this.rendition) {
      try {
        this.rendition.destroy()
      } catch {}
    }
    if (this.book) {
      try {
        this.book.destroy()
      } catch {}
    }
  }
}
</script>
