<template>
  <div>
    <app-settings-content :header-text="$strings.HeaderBranding || 'Branding'">
      <div class="space-y-6">
        <!-- Identity Section -->
        <div class="bg-primary/25 border border-white/10 rounded-xl p-4 sm:p-5">
          <div class="flex items-center justify-between mb-4">
            <div>
              <h2 class="text-lg font-semibold text-white">Identity</h2>
              <p class="text-xs text-gray-400">Customize the webapp title, login subtitle, and logo shown across the interface.</p>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <ui-text-input-with-label v-model="form.brandingTitle" label="Application Title" placeholder="Audiobookshelf Plus" :maxlength="80" @input="previewDraft" />
              <p class="text-xs text-gray-400 mt-1">Shown in the app bar, login page, and browser tab title.</p>
            </div>

            <div>
              <ui-text-input-with-label v-model="form.brandingSubtitle" label="Login Subtitle (Optional)" placeholder="e.g. Family Audiobook Library" :maxlength="160" @input="previewDraft" />
              <p class="text-xs text-gray-400 mt-1">Plain text tagline displayed under the Login heading. For rich HTML notices, see <nuxt-link to="/config/authentication" class="underline hover:text-white">Authentication</nuxt-link>.</p>
            </div>
          </div>

          <div class="mt-4">
            <div class="flex items-start gap-4">
              <div class="flex-1">
                <ui-text-input-with-label v-model="form.brandingLogoUrl" label="Custom Logo / Favicon URL (Optional)" placeholder="https://example.com/logo.png or /custom-logo.png" :maxlength="500" @input="onLogoInput" />
                <p v-if="logoUrlError" class="text-xs text-error mt-1">{{ logoUrlError }}</p>
                <p v-else class="text-xs text-gray-400 mt-1">Supports <code>http(s)://</code> URLs or relative paths starting with <code>/</code>, or upload an icon file below.</p>
                <div class="flex flex-wrap items-center gap-2 mt-2.5">
                  <input ref="iconFileInput" type="file" accept=".png,.webp,.jpg,.jpeg,.ico,image/png,image/webp,image/jpeg,image/x-icon" class="hidden" @change="onIconFileSelected" />
                  <ui-btn small color="bg-primary" :loading="uploadingIcon" :disabled="saving || removingIcon" @click="triggerIconUpload">
                    <span class="flex items-center gap-1.5">
                      <span class="material-symbols text-base">upload</span>
                      Upload Icon
                    </span>
                  </ui-btn>
                  <ui-btn v-if="form.brandingLogoUrl" small color="bg-primary" :loading="removingIcon" :disabled="saving || uploadingIcon" @click="removeIcon">
                    Remove Icon
                  </ui-btn>
                </div>
              </div>
              <div class="mt-6 w-12 h-12 rounded-lg bg-primary border border-white/15 flex items-center justify-center shrink-0 overflow-hidden">
                <img v-if="previewLogoSrc && !previewLogoFailed" :src="previewLogoSrc" alt="Logo preview" class="w-9 h-9 object-contain" @error="previewLogoFailed = true" />
                <img v-else src="~static/icon.svg" alt="Default logo" class="w-9 h-9 object-contain opacity-80" />
              </div>
            </div>

            <div class="mt-3 p-3 rounded-lg bg-bg/70 border border-white/10 text-xs text-gray-300 space-y-1">
              <p class="font-semibold text-gray-200 flex items-center gap-1.5">
                <span class="material-symbols text-sm text-yellow-400">info</span>
                Icon Guidelines
              </p>
              <ul class="list-disc list-inside space-y-0.5 text-gray-300">
                <li><strong>Recommended size:</strong> <code>128×128</code> to <code>512×512 px</code> (square <code>1:1</code> aspect ratio works best for both the app bar and browser favicon).</li>
                <li><strong>Supported formats:</strong> <code>PNG</code> (recommended with transparent background), <code>WebP</code>, <code>JPG</code>, or <code>ICO</code>.</li>
                <li><strong>Max file size:</strong> <code>2 MB</code>.</li>
                <li><strong>Visibility tip:</strong> Use a crisp, high-contrast mark that stays legible at <code>32–40 px</code> (top bar) and <code>16 px</code> (browser tab) on dark backgrounds. Uploaded icons are saved in <code>/metadata/branding</code> and persist across container restarts.</li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Color Scheme Presets Section -->
        <div class="bg-primary/25 border border-white/10 rounded-xl p-4 sm:p-5">
          <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 class="text-lg font-semibold text-white">Color Scheme</h2>
              <p class="text-xs text-gray-400">Select a curated preset or customize your own palette. Changes preview live until saved.</p>
            </div>
            <ui-btn v-if="form.brandingColorScheme !== 'custom'" small color="bg-primary" @click="startCustomFromCurrent">
              Customize Colors
            </ui-btn>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <button
              v-for="preset in presets"
              :key="preset.id"
              type="button"
              class="text-left rounded-lg p-3 border transition-all cursor-pointer relative"
              :class="form.brandingColorScheme === preset.id ? 'border-yellow-400 bg-white/10 ring-1 ring-yellow-400/60' : 'border-white/10 bg-bg/60 hover:bg-white/5 hover:border-white/25'"
              @click="selectScheme(preset.id)"
            >
              <div class="flex items-center justify-between gap-2 mb-2">
                <span class="text-sm font-semibold text-white truncate">{{ preset.name }}</span>
                <span v-if="form.brandingColorScheme === preset.id" class="material-symbols text-lg text-yellow-400 shrink-0">check_circle</span>
              </div>
              <p class="text-xs text-gray-400 mb-3 min-h-[2rem]">{{ preset.description }}</p>
              <div class="flex items-center gap-1.5">
                <span class="w-6 h-6 rounded-full border border-white/25" :style="{ backgroundColor: preset.colors.primary }" title="Primary Chrome" />
                <span class="w-6 h-6 rounded-full border border-white/25" :style="{ backgroundColor: preset.colors.bg }" title="Background" />
                <span class="w-6 h-6 rounded-full border border-white/25" :style="{ backgroundColor: preset.colors.secondary }" title="Secondary Surface" />
                <span class="w-6 h-6 rounded-full border border-white/25" :style="{ backgroundColor: preset.colors.accent }" title="Accent" />
              </div>
            </button>

            <!-- Custom Option Card -->
            <button
              type="button"
              class="text-left rounded-lg p-3 border transition-all cursor-pointer relative"
              :class="form.brandingColorScheme === 'custom' ? 'border-yellow-400 bg-white/10 ring-1 ring-yellow-400/60' : 'border-white/10 bg-bg/60 hover:bg-white/5 hover:border-white/25'"
              @click="selectScheme('custom')"
            >
              <div class="flex items-center justify-between gap-2 mb-2">
                <span class="text-sm font-semibold text-white flex items-center gap-1.5">
                  <span class="material-symbols text-base text-yellow-400">palette</span>
                  Custom Colors
                </span>
                <span v-if="form.brandingColorScheme === 'custom'" class="material-symbols text-lg text-yellow-400 shrink-0">check_circle</span>
              </div>
              <p class="text-xs text-gray-400 mb-3 min-h-[2rem]">Define your own 4-color palette with automatic surface shading.</p>
              <div class="flex items-center gap-1.5">
                <span class="w-6 h-6 rounded-full border border-white/25" :style="{ backgroundColor: customColors.primary }" />
                <span class="w-6 h-6 rounded-full border border-white/25" :style="{ backgroundColor: customColors.bg }" />
                <span class="w-6 h-6 rounded-full border border-white/25" :style="{ backgroundColor: customColors.secondary }" />
                <span class="w-6 h-6 rounded-full border border-white/25" :style="{ backgroundColor: customColors.accent }" />
              </div>
            </button>
          </div>

          <!-- Custom Color Pickers -->
          <div v-if="form.brandingColorScheme === 'custom'" class="mt-5 pt-4 border-t border-white/10">
            <h3 class="text-sm font-semibold text-white mb-3">Custom Palette</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div v-for="field in customColorFields" :key="field.key" class="bg-bg/70 border border-white/10 rounded-lg p-3">
                <label class="block text-xs font-medium text-gray-200 mb-1">{{ field.label }}</label>
                <p class="text-[11px] text-gray-400 mb-2">{{ field.hint }}</p>
                <div class="flex items-center gap-2">
                  <input
                    type="color"
                    :value="isValidHex(customColors[field.key]) ? customColors[field.key] : '#373838'"
                    class="w-9 h-9 rounded border border-white/20 bg-transparent cursor-pointer shrink-0"
                    @input="updateCustomColor(field.key, $event.target.value)"
                  />
                  <ui-text-input
                    :value="customColors[field.key]"
                    placeholder="#373838"
                    class="w-full font-mono text-xs"
                    @input="updateCustomColor(field.key, $event)"
                  />
                </div>
              </div>
            </div>

            <!-- Contrast Warnings -->
            <div v-if="contrastWarnings.length" class="mt-3 p-3 rounded-lg bg-warning/15 border border-warning/40 text-xs text-yellow-100 space-y-1">
              <p class="font-semibold flex items-center gap-1.5">
                <span class="material-symbols text-base text-warning">warning</span>
                Contrast notice (WCAG AA recommends ≥ 4.5:1):
              </p>
              <ul class="list-disc list-inside text-gray-200 space-y-0.5">
                <li v-for="(warn, idx) in contrastWarnings" :key="idx">{{ warn }}</li>
              </ul>
            </div>
          </div>
        </div>

        <!-- Admin Defaults & User Permissions Section -->
        <div class="bg-primary/25 border border-white/10 rounded-xl p-4 sm:p-5">
          <div class="mb-4">
            <h2 class="text-lg font-semibold text-white">Admin Defaults &amp; User Permissions</h2>
            <p class="text-xs text-gray-400">Control whether non-admin users can personalize their own color theme and Home screen rows. Admins can always customize their own experience.</p>
          </div>

          <div class="space-y-3">
            <div class="flex items-center justify-between gap-4 p-3 rounded-lg bg-bg/60 border border-white/10">
              <div class="min-w-0">
                <p id="label-allow-user-color-override" class="text-sm font-medium text-white">Allow users to choose their own color theme</p>
                <p class="text-xs text-gray-400 mt-0.5">When enabled, users can pick any preset or custom palette from their Account page. Otherwise everyone uses the server default theme above.</p>
              </div>
              <ui-toggle-switch v-model="form.brandingAllowUserColorOverride" labeled-by="label-allow-user-color-override" class="shrink-0" />
            </div>

            <div class="flex items-center justify-between gap-4 p-3 rounded-lg bg-bg/60 border border-white/10">
              <div class="min-w-0">
                <p id="label-allow-user-home-shelves" class="text-sm font-medium text-white">Allow users to customize their own Home screen rows</p>
                <p class="text-xs text-gray-400 mt-0.5">When enabled, users can reorder, hide, or add personal Home shelves per library (unless disabled on a specific library).</p>
              </div>
              <ui-toggle-switch v-model="form.allowUserHomeShelves" labeled-by="label-allow-user-home-shelves" class="shrink-0" />
            </div>
          </div>
        </div>

        <!-- Live Mini-Preview -->
        <div class="bg-primary/25 border border-white/10 rounded-xl p-4 sm:p-5">
          <h2 class="text-sm font-semibold text-gray-200 uppercase tracking-wide mb-3">Live Preview</h2>
          <div class="rounded-lg overflow-hidden border border-white/15 shadow-lg" :style="{ backgroundImage: activePalette.pageBgImage }">
            <!-- Mini Appbar -->
            <div class="px-4 py-2.5 flex items-center justify-between border-b border-white/10" :style="{ backgroundColor: activePalette.primary }">
              <div class="flex items-center gap-2.5 min-w-0">
                <img v-if="previewLogoSrc && !previewLogoFailed" :src="previewLogoSrc" alt="" class="w-6 h-6 object-contain shrink-0" />
                <img v-else src="~static/icon.svg" alt="" class="w-6 h-6 shrink-0" />
                <span class="text-sm font-semibold text-white truncate">{{ previewTitle }}</span>
              </div>
              <div class="flex items-center gap-2 shrink-0">
                <span class="w-7 h-7 rounded-full flex items-center justify-center shadow-xs" :style="{ backgroundColor: activePalette.accent, color: activePalette.primary }">
                  <span class="material-symbols fill text-base">play_arrow</span>
                </span>
                <span class="px-2.5 py-1 rounded text-xs text-gray-200 border border-white/15" :style="{ backgroundColor: activePalette.secondary }">Account</span>
              </div>
            </div>
            <!-- Mini Card Preview -->
            <div class="p-4 flex items-center justify-center">
              <div class="w-full max-w-xs rounded-md p-3.5 border border-white/10 shadow-md text-center" :style="{ backgroundColor: activePalette.bg }">
                <p class="text-base font-semibold text-white">{{ previewTitle }}</p>
                <p v-if="form.brandingSubtitle" class="text-xs text-gray-300 mt-0.5">{{ form.brandingSubtitle }}</p>
                <div class="mt-3 h-7 rounded border border-white/10" :style="{ backgroundColor: activePalette.primary }"></div>
                <div class="mt-2 flex justify-end">
                  <span class="px-3 py-1 rounded text-xs font-semibold" :style="{ backgroundColor: activePalette.accent, color: activePalette.primary }">Sign In</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Actions -->
        <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
          <ui-btn color="bg-primary" :disabled="saving" @click="resetToDefault">
            Reset to Default
          </ui-btn>
          <div class="flex items-center gap-2">
            <ui-btn v-if="hasUnsavedChanges" color="bg-primary" :disabled="saving" @click="revertChanges">
              Cancel
            </ui-btn>
            <ui-btn color="bg-success" :loading="saving" :disabled="!!logoUrlError || !isCustomColorsValid" @click="saveBranding">
              {{ $strings.ButtonSave }}
            </ui-btn>
          </div>
        </div>
      </div>
    </app-settings-content>
  </div>
</template>

<script>
import {
  BRANDING_PRESETS,
  DEFAULT_BRANDING,
  applyBranding,
  getContrastRatio,
  getPresetById,
  resolveBrandingLogoUrl,
  resolvePalette
} from '@/plugins/branding'

const HEX_RE = /^#[0-9a-fA-F]{6}$/

export default {
  asyncData({ store, redirect }) {
    if (!store.getters['user/getIsAdminOrUp']) {
      redirect('/')
    }
  },
  data() {
    return {
      presets: BRANDING_PRESETS,
      saving: false,
      uploadingIcon: false,
      removingIcon: false,
      previewLogoFailed: false,
      form: {
        brandingTitle: DEFAULT_BRANDING.title,
        brandingSubtitle: '',
        brandingLogoUrl: '',
        brandingColorScheme: 'default',
        brandingAllowUserColorOverride: true,
        allowUserHomeShelves: true
      },
      customColors: {
        bg: '#373838',
        primary: '#232323',
        secondary: '#2e2e2e',
        accent: '#1ad691'
      },
      customColorFields: [
        { key: 'primary', label: 'Primary Chrome', hint: 'Top bar, player & inputs' },
        { key: 'bg', label: 'Surface Background', hint: 'Cards, modals & sidebars' },
        { key: 'secondary', label: 'Secondary Surface', hint: 'Subtle containers & tables' },
        { key: 'accent', label: 'Accent', hint: 'Play button & key actions' }
      ]
    }
  },
  computed: {
    savedBranding() {
      return this.$store.getters.getBranding
    },
    routerBasePath() {
      return this.$store.state.routerBasePath || ''
    },
    draftBranding() {
      return {
        title: (this.form.brandingTitle || '').trim() || DEFAULT_BRANDING.title,
        subtitle: (this.form.brandingSubtitle || '').trim() || null,
        logoUrl: (this.form.brandingLogoUrl || '').trim() || null,
        colorScheme: this.form.brandingColorScheme || 'default',
        customColors: this.form.brandingColorScheme === 'custom' ? { ...this.customColors } : null
      }
    },
    activePalette() {
      return resolvePalette(this.draftBranding)
    },
    previewTitle() {
      return this.draftBranding.title || 'Audiobookshelf Plus'
    },
    previewLogoSrc() {
      if (this.logoUrlError) return null
      return resolveBrandingLogoUrl(this.form.brandingLogoUrl, this.routerBasePath)
    },
    logoUrlError() {
      const val = (this.form.brandingLogoUrl || '').trim()
      if (!val) return null
      if (/[\s\x00-\x1f]/.test(val)) return 'Logo URL must not contain spaces or control characters.'
      if (val.startsWith('/')) {
        if (val.startsWith('//') || val.startsWith('/\\')) return 'Relative logo path must start with a single "/".'
        return null
      }
      try {
        const parsed = new URL(val)
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return 'Logo URL must use http://, https://, or a relative path starting with /.'
        }
        return null
      } catch {
        return 'Enter a valid http(s):// URL or a relative path starting with /.'
      }
    },
    isCustomColorsValid() {
      if (this.form.brandingColorScheme !== 'custom') return true
      return ['bg', 'primary', 'secondary', 'accent'].every((k) => HEX_RE.test((this.customColors[k] || '').trim()))
    },
    contrastWarnings() {
      if (this.form.brandingColorScheme !== 'custom' || !this.isCustomColorsValid) return []
      const warnings = []
      const whiteOnBg = getContrastRatio('#ffffff', this.customColors.bg)
      const whiteOnPrimary = getContrastRatio('#ffffff', this.customColors.primary)
      const primaryOnAccent = getContrastRatio(this.customColors.primary, this.customColors.accent)
      if (whiteOnBg < 4.5) warnings.push(`White text on Surface Background is ${whiteOnBg}:1 (darken Surface Background).`)
      if (whiteOnPrimary < 4.5) warnings.push(`White text on Primary Chrome is ${whiteOnPrimary}:1 (darken Primary Chrome).`)
      if (primaryOnAccent < 4.5) warnings.push(`Primary icon on Accent button is ${primaryOnAccent}:1 (brighten Accent or darken Primary Chrome).`)
      return warnings
    },
    hasUnsavedChanges() {
      const saved = this.savedBranding || DEFAULT_BRANDING
      const draft = this.draftBranding
      return (
        saved.title !== draft.title ||
        (saved.subtitle || null) !== (draft.subtitle || null) ||
        (saved.logoUrl || null) !== (draft.logoUrl || null) ||
        (saved.colorScheme || 'default') !== draft.colorScheme ||
        JSON.stringify(saved.customColors || null) !== JSON.stringify(draft.customColors || null) ||
        (saved.allowUserColorOverride !== false) !== !!this.form.brandingAllowUserColorOverride ||
        (saved.allowUserHomeShelves !== false) !== !!this.form.allowUserHomeShelves
      )
    }
  },
  methods: {
    isValidHex(val) {
      return HEX_RE.test((val || '').trim())
    },
    loadFromStore() {
      const b = this.savedBranding || DEFAULT_BRANDING
      this.form.brandingTitle = b.title || DEFAULT_BRANDING.title
      this.form.brandingSubtitle = b.subtitle || ''
      this.form.brandingLogoUrl = b.logoUrl || ''
      this.form.brandingColorScheme = b.colorScheme || 'default'
      this.form.brandingAllowUserColorOverride = b.allowUserColorOverride !== false
      this.form.allowUserHomeShelves = b.allowUserHomeShelves !== false

      const fallbackPreset = getPresetById(b.colorScheme === 'custom' ? 'default' : b.colorScheme).colors
      this.customColors = {
        bg: b.customColors?.bg || fallbackPreset.bg,
        primary: b.customColors?.primary || fallbackPreset.primary,
        secondary: b.customColors?.secondary || fallbackPreset.secondary,
        accent: b.customColors?.accent || fallbackPreset.accent
      }
      this.previewLogoFailed = false
    },
    previewDraft() {
      applyBranding(this.draftBranding, this.routerBasePath, { persist: false })
    },
    onLogoInput() {
      this.previewLogoFailed = false
      this.previewDraft()
    },
    triggerIconUpload() {
      if (this.$refs.iconFileInput) {
        this.$refs.iconFileInput.value = ''
        this.$refs.iconFileInput.click()
      }
    },
    async onIconFileSelected(event) {
      const file = event?.target?.files?.[0]
      if (!file) return

      if (file.size > 2 * 1024 * 1024) {
        this.$toast.error('Icon file must be 2 MB or smaller')
        return
      }

      const formData = new FormData()
      formData.append('icon', file)

      this.uploadingIcon = true
      try {
        const res = await this.$axios.$post('/api/settings/branding/icon', formData)
        if (res?.serverSettings) {
          this.$store.commit('setServerSettings', res.serverSettings)
        }
        this.form.brandingLogoUrl = res?.logoUrl || ''
        this.previewLogoFailed = false
        this.previewDraft()
        this.$toast.success('Branding icon uploaded')
      } catch (error) {
        console.error('Failed to upload branding icon', error)
        this.$toast.error(error?.response?.data || 'Failed to upload branding icon')
      } finally {
        this.uploadingIcon = false
      }
    },
    async removeIcon() {
      const current = (this.form.brandingLogoUrl || '').trim()
      if (current.startsWith('/public/branding/icon')) {
        this.removingIcon = true
        try {
          const res = await this.$axios.$delete('/api/settings/branding/icon')
          if (res?.serverSettings) {
            this.$store.commit('setServerSettings', res.serverSettings)
          }
          this.form.brandingLogoUrl = ''
          this.previewLogoFailed = false
          this.previewDraft()
          this.$toast.success('Branding icon removed')
        } catch (error) {
          console.error('Failed to remove branding icon', error)
          this.$toast.error(error?.response?.data || 'Failed to remove branding icon')
        } finally {
          this.removingIcon = false
        }
      } else {
        this.form.brandingLogoUrl = ''
        this.previewLogoFailed = false
        this.previewDraft()
      }
    },
    selectScheme(schemeId) {
      this.form.brandingColorScheme = schemeId
      this.previewDraft()
    },
    startCustomFromCurrent() {
      const preset = getPresetById(this.form.brandingColorScheme).colors
      this.customColors = {
        bg: preset.bg,
        primary: preset.primary,
        secondary: preset.secondary,
        accent: preset.accent
      }
      this.form.brandingColorScheme = 'custom'
      this.previewDraft()
    },
    updateCustomColor(key, value) {
      this.$set(this.customColors, key, String(value || '').trim())
      if (this.isCustomColorsValid) {
        this.previewDraft()
      }
    },
    revertChanges() {
      this.loadFromStore()
      applyBranding(this.$store.getters.getEffectiveBranding, this.routerBasePath, { persist: false })
    },
    resetToDefault() {
      this.form.brandingTitle = DEFAULT_BRANDING.title
      this.form.brandingSubtitle = ''
      this.form.brandingLogoUrl = ''
      this.form.brandingColorScheme = 'default'
      this.form.brandingAllowUserColorOverride = true
      this.form.allowUserHomeShelves = true
      const def = BRANDING_PRESETS[0].colors
      this.customColors = {
        bg: def.bg,
        primary: def.primary,
        secondary: def.secondary,
        accent: def.accent
      }
      this.previewLogoFailed = false
      this.previewDraft()
    },
    async saveBranding() {
      if (this.logoUrlError || !this.isCustomColorsValid) return
      this.saving = true
      const payload = {
        brandingTitle: (this.form.brandingTitle || '').trim() || DEFAULT_BRANDING.title,
        brandingSubtitle: (this.form.brandingSubtitle || '').trim() || null,
        brandingLogoUrl: (this.form.brandingLogoUrl || '').trim() || null,
        brandingColorScheme: this.form.brandingColorScheme || 'default',
        brandingCustomColors:
          this.form.brandingColorScheme === 'custom'
            ? {
                bg: this.customColors.bg.trim().toLowerCase(),
                primary: this.customColors.primary.trim().toLowerCase(),
                secondary: this.customColors.secondary.trim().toLowerCase(),
                accent: this.customColors.accent.trim().toLowerCase()
              }
            : null,
        brandingAllowUserColorOverride: !!this.form.brandingAllowUserColorOverride,
        allowUserHomeShelves: !!this.form.allowUserHomeShelves
      }

      const result = await this.$store.dispatch('updateServerSettings', payload)
      this.saving = false
      if (result?.error) {
        this.$toast.error(result.error)
      } else {
        this.$toast.success('Branding settings saved')
        this.loadFromStore()
      }
    }
  },
  mounted() {
    this.loadFromStore()
  },
  beforeDestroy() {
    // Restore effective branding if user navigated away with unsaved preview changes
    applyBranding(this.$store.getters.getEffectiveBranding, this.routerBasePath, { persist: false })
  }
}
</script>
