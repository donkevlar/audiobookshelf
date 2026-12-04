<template>
  <modals-modal ref="modal" v-model="show" name="notification-edit" :width="820" :height="'unset'" :processing="processing">
    <template #outer>
      <div class="absolute top-0 left-0 p-5 w-2/3 overflow-hidden">
        <p class="text-3xl text-white truncate">{{ title }}</p>
      </div>
    </template>
    <form @submit.prevent="submitForm">
      <div class="w-full text-sm rounded-lg bg-bg shadow-lg border border-black-300 max-h-[82vh] overflow-y-auto">
        <div class="w-full px-3 py-5 md:p-10">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <ui-dropdown v-model="newNotification.eventName" :label="$strings.LabelNotificationEvent" :items="eventOptions" @input="eventOptionUpdated" />
            <ui-dropdown v-model="newNotification.deliveryType" label="Delivery Method" :items="deliveryTypeOptions" />
          </div>

          <ui-dropdown v-if="showLibrarySelectInput" v-model="newNotification.libraryId" label="Library Filter" :items="libraryOptions" class="mb-4" />

          <ui-multi-select ref="urlsInput" v-model="newNotification.urls" :label="urlsInputLabel" class="mb-3" />

          <!-- Discord Rich Card Options -->
          <div v-if="newNotification.deliveryType === 'discord'" class="p-4 rounded-lg bg-primary/40 border border-white/10 mb-4">
            <div class="flex flex-wrap items-center justify-between gap-4 mb-3">
              <div>
                <p class="text-xs font-semibold uppercase tracking-wide text-gray-300 mb-2">Card Accent Color</p>
                <div class="flex items-center flex-wrap gap-2">
                  <button
                    v-for="swatch in colorSwatches"
                    :key="swatch.hex"
                    type="button"
                    class="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110"
                    :class="newNotification.embedColor === swatch.hex ? 'border-white scale-110' : 'border-white/20'"
                    :style="{ backgroundColor: swatch.hex }"
                    :title="swatch.name"
                    @click="newNotification.embedColor = swatch.hex"
                  />
                  <label class="flex items-center gap-1.5 text-xs text-gray-300 ml-1 cursor-pointer">
                    <input v-model="newNotification.embedColor" type="color" class="w-7 h-7 rounded bg-transparent border border-white/20 cursor-pointer" />
                    <span class="font-mono uppercase">{{ newNotification.embedColor }}</span>
                  </label>
                </div>
              </div>

              <div class="min-w-[180px]">
                <ui-dropdown v-model="newNotification.coverStyle" label="Cover Art Style" :items="coverStyleOptions" />
              </div>
            </div>

            <!-- Live Discord Card Preview -->
            <div class="mt-3 rounded-md bg-[#2b2d31] p-3.5 border-l-4 text-left" :style="{ borderLeftColor: newNotification.embedColor || '#E67E22' }">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0 flex-1">
                  <p class="text-sm font-semibold text-[#00a8fc] truncate">{{ previewTitle }}</p>
                  <p class="text-xs text-gray-200 mt-1 whitespace-pre-line">{{ previewBody }}</p>
                  <div class="grid grid-cols-2 gap-2 mt-2.5">
                    <div v-for="field in previewFields" :key="field.name">
                      <p class="text-[11px] font-semibold text-gray-300">{{ field.name }}</p>
                      <p class="text-xs text-gray-100 truncate">{{ field.value }}</p>
                    </div>
                  </div>
                </div>
                <div v-if="newNotification.coverStyle === 'thumbnail'" class="w-16 h-16 rounded bg-black/40 border border-white/10 flex items-center justify-center shrink-0 text-gray-400">
                  <span class="material-symbols text-2xl">menu_book</span>
                </div>
              </div>
              <div v-if="newNotification.coverStyle === 'image'" class="mt-3 h-20 rounded bg-black/35 border border-white/10 flex items-center justify-center text-xs text-gray-400 gap-1.5">
                <span class="material-symbols text-lg">image</span>
                <span>Book Cover Artwork</span>
              </div>
              <p class="text-[11px] text-gray-400 mt-2.5">{{ brandingTitle }} • {{ previewLibraryName }}</p>
            </div>
          </div>

          <ui-text-input-with-label v-model="newNotification.titleTemplate" :label="$strings.LabelNotificationTitleTemplate" class="mb-2" />

          <ui-textarea-with-label v-model="newNotification.bodyTemplate" :label="$strings.LabelNotificationBodyTemplate" :rows="3" class="mb-2" />

          <p v-if="availableVariables" class="text-xs text-gray-300">
            <strong>{{ $strings.LabelNotificationAvailableVariables }}:</strong> {{ availableVariables.join(', ') }}
          </p>

          <div class="flex items-center pt-4">
            <div class="flex items-center">
              <ui-toggle-switch v-model="newNotification.enabled" />
              <p class="text-lg pl-2">{{ $strings.LabelEnable }}</p>
            </div>
            <div class="grow" />
            <ui-btn color="bg-success" type="submit">{{ $strings.ButtonSubmit }}</ui-btn>
          </div>
        </div>
      </div>
    </form>
  </modals-modal>
</template>

<script>
export default {
  props: {
    value: Boolean,
    notification: {
      type: Object,
      default: () => null
    },
    notificationData: {
      type: Object,
      default: () => {}
    }
  },
  data() {
    return {
      processing: false,
      newNotification: {},
      isNew: true,
      deliveryTypeOptions: [
        { value: 'discord', text: 'Discord Rich Card (Direct Webhook)', subtext: 'Sends styled embed cards with cover art & metadata directly to Discord' },
        { value: 'webhook', text: 'Generic JSON Webhook (Direct)', subtext: 'Posts structured JSON directly to any HTTP/HTTPS webhook URL' },
        { value: 'apprise', text: 'Apprise API', subtext: 'Routes plain-text notifications through an Apprise API server' }
      ],
      coverStyleOptions: [
        { value: 'image', text: 'Large Cover Image' },
        { value: 'thumbnail', text: 'Side Thumbnail' },
        { value: 'none', text: 'No Cover' }
      ],
      colorSwatches: [
        { name: 'Bookshelf Orange', hex: '#E67E22' },
        { name: 'Emerald Plus', hex: '#1AD691' },
        { name: 'Sky Blue', hex: '#38BDF8' },
        { name: 'Amethyst Purple', hex: '#9B59B6' },
        { name: 'Crimson Red', hex: '#E74C3C' },
        { name: 'Sunflower Gold', hex: '#F1C40F' }
      ]
    }
  },
  watch: {
    show: {
      handler(newVal) {
        if (newVal) {
          this.init()
        }
      }
    }
  },
  computed: {
    show: {
      get() {
        return this.value
      },
      set(val) {
        this.$emit('input', val)
      }
    },
    brandingTitle() {
      return this.$store.getters['globals/getBranding']?.title || 'Audiobookshelf Plus'
    },
    notificationEvents() {
      if (!this.notificationData) return []
      return this.notificationData.events || []
    },
    eventOptions() {
      return this.notificationEvents.map((e) => {
        return {
          value: e.name,
          text: e.name,
          subtext: this.$strings[e.descriptionKey] || e.description
        }
      })
    },
    selectedEventData() {
      return this.notificationEvents.find((e) => e.name === this.newNotification.eventName)
    },
    showLibrarySelectInput() {
      return this.selectedEventData && this.selectedEventData.requiresLibrary
    },
    libraryOptions() {
      const libs = this.$store.state.libraries?.libraries || []
      const mediaType = this.selectedEventData?.libraryMediaType
      const filtered = mediaType ? libs.filter((l) => l.mediaType === mediaType) : libs
      return [{ value: null, text: 'All Libraries' }, ...filtered.map((l) => ({ value: l.id, text: l.name }))]
    },
    urlsInputLabel() {
      if (this.newNotification.deliveryType === 'discord') return 'Discord Webhook URL(s)'
      if (this.newNotification.deliveryType === 'webhook') return 'Webhook URL(s)'
      return this.$strings.LabelNotificationAppriseURL
    },
    title() {
      return this.isNew ? this.$strings.HeaderNotificationCreate : this.$strings.HeaderNotificationUpdate
    },
    availableVariables() {
      return this.selectedEventData ? this.selectedEventData.variables || null : null
    },
    previewData() {
      return this.selectedEventData?.testData || {}
    },
    previewTitle() {
      return this.renderPreviewTemplate(this.newNotification.titleTemplate || this.newNotification.eventName)
    },
    previewBody() {
      return this.renderPreviewTemplate(this.newNotification.bodyTemplate || '')
    },
    previewLibraryName() {
      if (this.newNotification.libraryId) {
        const match = this.libraryOptions.find((l) => l.value === this.newNotification.libraryId)
        if (match) return match.text
      }
      return this.previewData.libraryName || 'Audiobooks'
    },
    previewFields() {
      const d = this.previewData
      if (this.newNotification.eventName === 'onBookAdded') {
        return [
          { name: 'Author', value: d.bookAuthor || 'Andy Weir' },
          { name: 'Narrator', value: d.bookNarrator || 'Ray Porter' },
          { name: 'Duration', value: d.bookDuration || '16h 10m' },
          { name: 'Read-Along', value: 'EPUB3 Synced' }
        ]
      }
      if (this.newNotification.eventName === 'onBookFinished') {
        return [
          { name: 'Finished By', value: d.username || 'listener' },
          { name: 'Author', value: d.bookAuthor || 'Frank Herbert' },
          { name: 'Duration', value: d.bookDuration || '21h 2m' },
          { name: 'Library', value: this.previewLibraryName }
        ]
      }
      if (this.newNotification.eventName === 'onBookStarted') {
        return [
          { name: 'Listener', value: d.username || 'listener' },
          { name: 'Author', value: d.bookAuthor || 'Brandon Sanderson' },
          { name: 'Device', value: d.deviceDescription || 'Android / Audiobookshelf Plus' },
          { name: 'Duration', value: d.bookDuration || '45h 30m' }
        ]
      }
      return []
    }
  },
  methods: {
    renderPreviewTemplate(templateText) {
      if (!templateText) return ''
      return String(templateText).replace(/{{ ?([a-zA-Z0-9_]+) ?}}/g, (m, key) => {
        return this.previewData[key] !== undefined && this.previewData[key] !== '' ? String(this.previewData[key]) : m
      })
    },
    eventOptionUpdated() {
      if (!this.selectedEventData) return
      this.newNotification.titleTemplate = this.selectedEventData.defaults.title || ''
      this.newNotification.bodyTemplate = this.selectedEventData.defaults.body || ''
      if (!this.selectedEventData.requiresLibrary) {
        this.newNotification.libraryId = null
      }
    },
    close() {
      if (this.$refs.modal) this.$refs.modal.setHide()
    },
    submitForm() {
      this.$refs.urlsInput?.forceBlur()

      if (!this.newNotification.urls.length) {
        this.$toast.error(this.newNotification.deliveryType === 'apprise' ? this.$strings.ToastAppriseUrlRequired : 'At least one webhook URL is required')
        return
      }

      if (this.isNew) {
        this.submitCreate()
      } else {
        this.submitUpdate()
      }
    },
    submitUpdate() {
      this.processing = true

      const payload = {
        ...this.newNotification
      }
      this.$axios
        .$patch(`/api/notifications/${payload.id}`, payload)
        .then((updatedSettings) => {
          this.$emit('update', updatedSettings)
          this.$toast.success(this.$strings.ToastNotificationUpdateSuccess)
          this.show = false
        })
        .catch((error) => {
          console.error('Failed to update notification', error)
          this.$toast.error(this.$strings.ToastFailedToUpdate)
        })
        .finally(() => {
          this.processing = false
        })
    },
    submitCreate() {
      this.processing = true

      const payload = {
        ...this.newNotification
      }
      this.$axios
        .$post('/api/notifications', payload)
        .then((updatedSettings) => {
          this.$emit('update', updatedSettings)
          this.show = false
        })
        .catch((error) => {
          console.error('Failed to create notification', error)
          this.$toast.error(this.$strings.ToastNotificationCreateFailed)
        })
        .finally(() => {
          this.processing = false
        })
    },
    init() {
      this.isNew = !this.notification
      if (this.notification) {
        this.newNotification = {
          id: this.notification.id,
          libraryId: this.notification.libraryId || null,
          eventName: this.notification.eventName,
          urls: [...this.notification.urls],
          titleTemplate: this.notification.titleTemplate,
          bodyTemplate: this.notification.bodyTemplate,
          enabled: this.notification.enabled,
          type: this.notification.type,
          deliveryType: this.notification.deliveryType || 'apprise',
          embedColor: this.notification.embedColor || '#E67E22',
          coverStyle: this.notification.coverStyle || 'image'
        }
      } else {
        this.newNotification = {
          libraryId: null,
          eventName: 'onBookAdded',
          urls: [],
          titleTemplate: '',
          bodyTemplate: '',
          enabled: true,
          type: null,
          deliveryType: 'discord',
          embedColor: '#E67E22',
          coverStyle: 'image'
        }
        this.eventOptionUpdated()
      }
    }
  },
  mounted() {}
}
</script>
