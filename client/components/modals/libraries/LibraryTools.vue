<template>
  <div class="w-full h-full px-1 md:px-2 py-1 mb-4">
    <div v-if="isBookLibrary" class="w-full border border-black-200 p-4 my-4">
      <div class="flex flex-wrap items-center">
        <div>
          <p class="text-lg">{{ $strings.LabelEpub3Tools }}</p>
          <p class="max-w-sm text-sm pt-2 text-gray-300">{{ $strings.LabelEpub3ToolsHelp }}</p>
          <p v-if="hasUnsavedEpub3Folders" class="text-xs text-warning mt-1">Save library changes first before scanning or managing newly added EPUB3 folders.</p>
        </div>
        <div class="grow" />
        <div>
          <ui-btn class="mb-3 block" :disabled="!hasSavedEpub3Folders || hasUnsavedEpub3Folders" @click.stop="scanEpub3Folders">{{ $strings.ButtonScanEpub3Folders }}</ui-btn>
          <ui-btn color="bg-info" class="block" :disabled="!hasSavedEpub3Folders || hasUnsavedEpub3Folders" @click.stop="$emit('open-epub3-sync', libraryId)">{{ $strings.ButtonManageEpub3Links }}</ui-btn>
        </div>
      </div>
    </div>

    <div class="w-full border border-black-200 p-4 my-4">
      <div class="flex flex-wrap items-center">
        <div>
          <p class="text-lg">{{ $strings.LabelRemoveMetadataFile }}</p>
          <p class="max-w-sm text-sm pt-2 text-gray-300">{{ $getString('LabelRemoveMetadataFileHelp', [mediaType]) }}</p>
        </div>
        <div class="grow" />
        <div>
          <ui-btn class="mb-4 block" @click.stop="removeAllMetadataClick('json')">{{ $strings.LabelRemoveAllMetadataJson }}</ui-btn>
          <ui-btn @click.stop="removeAllMetadataClick('abs')">{{ $strings.LabelRemoveAllMetadataAbs }}</ui-btn>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  props: {
    library: {
      type: Object,
      default: () => null
    },
    savedLibrary: {
      type: Object,
      default: () => null
    },
    libraryId: String,
    processing: Boolean
  },
  data() {
    return {}
  },
  computed: {
    librarySettings() {
      return this.library.settings || {}
    },
    savedEpub3Folders() {
      const folders = this.savedLibrary?.settings?.epub3Folders
      return Array.isArray(folders) ? folders : []
    },
    hasSavedEpub3Folders() {
      return this.savedEpub3Folders.length > 0
    },
    hasUnsavedEpub3Folders() {
      const current = Array.isArray(this.librarySettings.epub3Folders) ? this.librarySettings.epub3Folders : []
      return JSON.stringify(current.map((f) => f.fullPath)) !== JSON.stringify(this.savedEpub3Folders.map((f) => f.fullPath))
    },
    mediaType() {
      return this.library.mediaType
    },
    isBookLibrary() {
      return this.mediaType === 'book'
    }
  },
  methods: {
    scanEpub3Folders() {
      this.$emit('update:processing', true)
      this.$axios
        .$post(`/api/libraries/${this.libraryId}/epub3/scan`)
        .then((stats) => {
          this.$toast.success(this.$getString('ToastEpub3ScanSuccess', [stats.discovered || 0, stats.linked || 0, stats.standaloneAdded || 0]))
        })
        .catch((error) => {
          console.error('Failed to scan EPUB3 folders', error)
          this.$toast.error(this.$strings.ToastEpub3ScanFailed)
        })
        .finally(() => {
          this.$emit('update:processing', false)
        })
    },
    removeAllMetadataClick(ext) {
      const payload = {
        message: this.$getString('MessageConfirmRemoveMetadataFiles', [ext]),
        persistent: true,
        callback: (confirmed) => {
          if (confirmed) {
            this.removeAllMetadataInLibrary(ext)
          }
        },
        type: 'yesNo'
      }
      this.$store.commit('globals/setConfirmPrompt', payload)
    },
    removeAllMetadataInLibrary(ext) {
      this.$emit('update:processing', true)
      this.$axios
        .$post(`/api/libraries/${this.libraryId}/remove-metadata?ext=${ext}`)
        .then((data) => {
          if (!data.found) {
            this.$toast.info(this.$getString('ToastMetadataFilesRemovedNoneFound', [ext]))
          } else if (!data.removed) {
            this.$toast.success(this.$getString('ToastMetadataFilesRemovedNoneRemoved', [ext]))
          } else {
            this.$toast.success(this.$getString('ToastMetadataFilesRemovedSuccess', [data.removed, ext]))
          }
        })
        .catch((error) => {
          console.error('Failed to remove metadata files', error)
          this.$toast.error(this.$getString('ToastMetadataFilesRemovedError', [ext]))
        })
        .finally(() => {
          this.$emit('update:processing', false)
        })
    }
  },
  mounted() {}
}
</script>
