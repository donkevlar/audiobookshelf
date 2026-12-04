<template>
  <modals-modal v-model="show" name="home-customizer" :width="840" :height="'unset'" :z-index="70" :processing="saving">
    <template #outer>
      <div class="absolute top-0 left-0 p-5 w-2/3 overflow-hidden pointer-events-none">
        <p class="text-2xl sm:text-3xl text-white truncate">
          {{ modalHeaderTitle }}
        </p>
      </div>
    </template>

    <div class="w-full rounded-lg bg-bg shadow-lg border border-black-300 relative overflow-hidden flex flex-col" style="max-height: 82vh">
      <!-- Loading Overlay -->
      <div v-if="loadingData" class="p-10 flex items-center justify-center gap-3 text-gray-300">
        <span class="material-symbols text-2xl animate-spin text-yellow-400">progress_activity</span>
        <span class="text-sm">Loading library options...</span>
      </div>

      <!-- LIST VIEW -->
      <template v-else-if="viewMode === 'list'">
        <!-- Admin Scope Switcher -->
        <div v-if="userIsAdminOrUp" class="px-5 sm:px-6 py-3 border-b border-white/10 bg-primary/30 flex flex-wrap items-center justify-between gap-3">
          <div class="inline-flex rounded-lg bg-bg/80 p-1 border border-white/10">
            <button
              type="button"
              class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer"
              :class="editScope === 'library' ? 'bg-primary text-white shadow-xs border border-white/15' : 'text-gray-400 hover:text-white'"
              @click="setEditScope('library')"
            >
              Library Default (All Users)
            </button>
            <button
              type="button"
              class="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
              :class="editScope === 'personal' ? 'bg-primary text-white shadow-xs border border-white/15' : 'text-gray-400 hover:text-white'"
              @click="setEditScope('personal')"
            >
              <span>My Home Only</span>
              <span v-if="hasPersonalOverride" class="px-1.5 py-0.25 rounded text-[10px] bg-yellow-400/20 text-yellow-300 border border-yellow-400/40">Custom</span>
            </button>
          </div>

          <div v-if="editScope === 'library'" class="flex items-center gap-2.5">
            <span id="label-library-allow-user-home" class="text-xs text-gray-200">Allow users to customize Home</span>
            <ui-toggle-switch v-model="allowUserHomeShelves" size="sm" labeled-by="label-library-allow-user-home" />
          </div>
          <p v-else class="text-xs text-gray-400">Changes here only affect your account for this library.</p>
        </div>

        <div class="px-5 sm:px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p class="text-sm font-semibold text-white">
              {{ libraryName }} — {{ isPersonalScope ? 'My Home Shelves' : 'Library Default Home Shelves' }}
            </p>
            <p class="text-xs text-gray-400">Drag to reorder, toggle shelves on/off (like Discover), or add dynamic filtered and collection rows.</p>
            <p class="text-[11px] text-gray-400 mt-0.5">Empty shelves (e.g. Continue Reading without ebook-only items in progress, Continue Series without a finished book in a series, or filters matching 0 items) are hidden automatically.</p>
            <p v-if="userIsAdminOrUp && editScope === 'library' && !globalAllowUserHomeShelves" class="text-[11px] text-yellow-300 mt-1">
              Note: Per-user Home customization is currently disabled globally in Branding settings.
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <ui-btn small color="bg-primary" @click="openNewFilterRow">
              <span class="flex items-center gap-1">
                <span class="material-symbols text-base">filter_list</span>
                Add Filtered Row
              </span>
            </ui-btn>
            <ui-btn v-if="isBookLibrary" small color="bg-primary" @click="openNewCollectionRow">
              <span class="flex items-center gap-1">
                <span class="material-symbols text-base">collections_bookmark</span>
                Add Collection
              </span>
            </ui-btn>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto px-5 sm:px-6 py-4">
          <draggable v-model="draftShelves" handle=".drag-handle" draggable=".shelf-row-item" ghost-class="opacity-40" class="space-y-2">
            <div
              v-for="(shelf, idx) in draftShelves"
              :key="shelf.id"
              class="shelf-row-item flex items-center gap-3 px-3 py-2.5 rounded-lg border border-white/10 bg-primary/40 transition-opacity"
              :class="shelf.enabled ? '' : 'opacity-50'"
            >
              <span class="material-symbols drag-handle text-gray-400 hover:text-white cursor-grab select-none shrink-0" title="Drag to reorder">drag_indicator</span>

              <div class="flex-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-sm font-semibold text-white truncate">{{ getDisplayTitle(shelf) }}</span>
                  <span class="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide border" :class="kindBadgeClass(shelf.kind)">
                    {{ kindLabel(shelf.kind) }}
                  </span>
                </div>
                <p v-if="getShelfSummary(shelf)" class="text-xs text-gray-400 truncate mt-0.5">{{ getShelfSummary(shelf) }}</p>
              </div>

              <div class="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  class="p-1.5 rounded hover:bg-white/10 text-gray-300 hover:text-white cursor-pointer"
                  title="Edit shelf"
                  @click="openEditShelf(idx)"
                >
                  <span class="material-symbols text-lg">edit</span>
                </button>
                <button
                  v-if="shelf.kind !== 'builtin'"
                  type="button"
                  class="p-1.5 rounded hover:bg-error/20 text-gray-400 hover:text-error cursor-pointer"
                  title="Remove shelf"
                  @click="removeShelf(idx)"
                >
                  <span class="material-symbols text-lg">delete</span>
                </button>
                <ui-toggle-switch v-model="shelf.enabled" size="sm" class="ml-1" />
              </div>
            </div>
          </draggable>
        </div>

        <div class="px-5 sm:px-6 py-3.5 border-t border-white/10 bg-primary/25 flex flex-wrap items-center justify-between gap-2">
          <ui-btn small color="bg-primary" :disabled="saving" @click="resetToDefault">
            {{ isPersonalScope ? 'Reset to Library Default' : 'Reset to Default' }}
          </ui-btn>
          <div class="flex items-center gap-2">
            <ui-btn small color="bg-primary" :disabled="saving" @click="show = false">
              {{ $strings.ButtonCancel }}
            </ui-btn>
            <ui-btn small color="bg-success" :loading="saving" @click="saveLayout">
              {{ $strings.ButtonSave }}
            </ui-btn>
          </div>
        </div>
      </template>

      <!-- DYNAMIC FILTERED ROW BUILDER -->
      <template v-else-if="viewMode === 'edit-filter'">
        <div class="px-5 sm:px-6 py-3.5 border-b border-white/10 flex items-center gap-3">
          <button type="button" class="p-1 rounded hover:bg-white/10 text-gray-300 hover:text-white cursor-pointer flex items-center" @click="cancelEdit">
            <span class="material-symbols text-xl">arrow_back</span>
          </button>
          <div>
            <p class="text-sm font-semibold text-white">{{ editingIndex >= 0 ? 'Edit Filtered Row' : 'New Dynamic Filtered Row' }}</p>
            <p class="text-xs text-gray-400">Matches items dynamically using any combination of criteria below.</p>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
          <!-- Row Label & Limit -->
          <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div class="sm:col-span-3">
              <ui-text-input-with-label v-model="editForm.label" label="Row Title" placeholder="e.g. Sci-Fi Unread, EPUB3 Read-Along, Short Listens" :maxlength="80" />
            </div>
            <div>
              <ui-text-input-with-label v-model.number="editForm.limit" type="number" label="Max Items (1–50)" placeholder="12" />
            </div>
          </div>

          <!-- Sort Options -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-gray-300 mb-1">Sort By</label>
              <select v-model="editForm.sortBy" class="w-full h-9 px-3 rounded bg-primary border border-gray-600 text-sm text-white focus:outline-hidden focus:border-gray-400">
                <option v-for="opt in sortOptions" :key="opt.value" :value="opt.value">{{ opt.text }}</option>
              </select>
            </div>
            <div v-if="editForm.sortBy !== 'random'">
              <label class="block text-xs font-semibold text-gray-300 mb-1">Sort Direction</label>
              <select v-model="editForm.sortDesc" class="w-full h-9 px-3 rounded bg-primary border border-gray-600 text-sm text-white focus:outline-hidden focus:border-gray-400">
                <option :value="true">Descending (Newest / Z–A / Longest)</option>
                <option :value="false">Ascending (Oldest / A–Z / Shortest)</option>
              </select>
            </div>
          </div>

          <!-- Status / Format Filters -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
            <div v-if="isBookLibrary">
              <label class="block text-xs font-semibold text-gray-300 mb-1">Progress</label>
              <select v-model="editForm.filter.progress" class="w-full h-9 px-2.5 rounded bg-primary border border-gray-600 text-xs text-white">
                <option :value="null">Any</option>
                <option value="not-started">Not Started</option>
                <option value="in-progress">In Progress</option>
                <option value="not-finished">Unfinished</option>
                <option value="finished">Finished</option>
              </select>
            </div>
            <div v-if="isBookLibrary">
              <label class="block text-xs font-semibold text-gray-300 mb-1">Ebook</label>
              <select v-model="editForm.filter.hasEbook" class="w-full h-9 px-2.5 rounded bg-primary border border-gray-600 text-xs text-white">
                <option :value="null">Any</option>
                <option :value="true">Has Ebook</option>
                <option :value="false">No Ebook</option>
              </select>
            </div>
            <div v-if="isBookLibrary">
              <label class="block text-xs font-semibold text-gray-300 mb-1">EPUB3 Read-Along</label>
              <select v-model="editForm.filter.hasEpub3" class="w-full h-9 px-2.5 rounded bg-primary border border-gray-600 text-xs text-white">
                <option :value="null">Any</option>
                <option :value="true">EPUB3 Read-Along Only</option>
                <option :value="false">Exclude EPUB3</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-semibold text-gray-300 mb-1">Explicit Content</label>
              <select v-model="editForm.filter.explicit" class="w-full h-9 px-2.5 rounded bg-primary border border-gray-600 text-xs text-white">
                <option :value="null">Any</option>
                <option :value="true">Explicit Only</option>
                <option :value="false">Non-Explicit Only</option>
              </select>
            </div>
          </div>

          <!-- Operator-Based Filter Rules -->
          <div class="space-y-2.5 pt-2 border-t border-white/10">
            <div class="bg-primary/30 border border-white/10 rounded-lg p-3">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div>
                  <span class="text-xs font-semibold text-gray-200">Filter Rules ({{ (editForm.filter.rules || []).length }})</span>
                  <p class="text-[11px] text-gray-400">Match partial or exact text (e.g. Genre contains "adventure" AND Genre contains "fantasy").</p>
                </div>
                <div class="flex items-center gap-2">
                  <select v-model="editForm.filter.rulesMatch" class="h-7 px-2 rounded bg-primary border border-gray-600 text-[11px] text-gray-200">
                    <option value="all">Match ALL (AND)</option>
                    <option value="any">Match ANY (OR)</option>
                  </select>
                  <button
                    type="button"
                    class="h-7 px-2.5 rounded bg-bg hover:bg-white/10 border border-white/15 text-xs text-white flex items-center gap-1 cursor-pointer"
                    @click="addFilterRule"
                  >
                    <span class="material-symbols text-sm">add</span>
                    Add Rule
                  </button>
                </div>
              </div>

              <div v-if="editForm.filter.rules && editForm.filter.rules.length" class="space-y-2">
                <div v-for="(rule, rIdx) in editForm.filter.rules" :key="`rule-${rIdx}`" class="space-y-1.5">
                  <div v-if="rIdx > 0" class="flex items-center gap-2 pl-2">
                    <span class="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-yellow-400/15 text-yellow-300 border border-yellow-400/30">
                      {{ editForm.filter.rulesMatch === 'any' ? 'OR' : 'AND' }}
                    </span>
                  </div>
                  <div class="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <select v-model="rule.field" class="h-8 px-2 rounded bg-primary border border-gray-600 text-xs text-white w-28 shrink-0">
                      <option v-for="f in ruleFieldOptions" :key="f.value" :value="f.value">{{ f.text }}</option>
                    </select>
                    <select v-model="rule.operator" class="h-8 px-2 rounded bg-primary border border-gray-600 text-xs text-white w-36 shrink-0">
                      <option value="contains">contains</option>
                      <option value="not_contains">does not contain</option>
                      <option value="equals">is (exact)</option>
                      <option value="not_equals">is not</option>
                    </select>
                    <input
                      v-model="rule.value"
                      type="text"
                      :list="ruleDatalistId(rule.field)"
                      placeholder="Value (e.g. adventure)"
                      maxlength="120"
                      class="h-8 px-2.5 rounded bg-primary border border-gray-600 text-xs text-white flex-1 min-w-[140px] focus:outline-hidden focus:border-gray-400"
                    />
                    <button
                      type="button"
                      class="p-1 rounded hover:bg-error/20 text-gray-400 hover:text-error cursor-pointer shrink-0"
                      title="Remove rule"
                      @click="removeFilterRule(rIdx)"
                    >
                      <span class="material-symbols text-base">close</span>
                    </button>
                  </div>
                </div>
              </div>
              <p v-else class="text-[11px] text-gray-400">No text/operator rules added. Click "Add Rule" to filter with contains / does not contain / is / is not.</p>

              <!-- Autocomplete datalists for rule values -->
              <datalist id="home-rule-genres">
                <option v-for="g in filterData.genres" :key="`dl-g-${g}`" :value="g" />
              </datalist>
              <datalist id="home-rule-tags">
                <option v-for="t in filterData.tags" :key="`dl-t-${t}`" :value="t" />
              </datalist>
              <datalist id="home-rule-authors">
                <option v-for="a in filterData.authors" :key="`dl-a-${a.id}`" :value="a.name" />
              </datalist>
              <datalist id="home-rule-narrators">
                <option v-for="n in filterData.narrators" :key="`dl-n-${n}`" :value="n" />
              </datalist>
              <datalist id="home-rule-series">
                <option v-for="s in filterData.series" :key="`dl-s-${s.id}`" :value="s.name" />
              </datalist>
            </div>
          </div>

          <!-- Multi-Value Pickers (Genres, Tags, Authors, Narrators, Series) -->
          <div class="space-y-3 pt-2 border-t border-white/10">
            <!-- Genres -->
            <div class="bg-primary/30 border border-white/10 rounded-lg p-3">
              <div class="flex items-center justify-between gap-2 mb-2">
                <span class="text-xs font-semibold text-gray-200">Genres ({{ editForm.filter.genres.length }})</span>
                <div class="flex items-center gap-2">
                  <select v-model="editForm.filter.genresMatch" class="h-7 px-2 rounded bg-primary border border-gray-600 text-[11px] text-gray-200">
                    <option value="any">Match Any</option>
                    <option value="all">Match All</option>
                  </select>
                  <select class="h-7 px-2 rounded bg-primary border border-gray-600 text-xs text-white max-w-[200px]" @change="addFilterToken('genres', $event)">
                    <option value="">+ Add genre...</option>
                    <option v-for="g in availableGenres" :key="g" :value="g">{{ g }}</option>
                  </select>
                </div>
              </div>
              <div v-if="editForm.filter.genres.length" class="flex flex-wrap gap-1.5">
                <span v-for="g in editForm.filter.genres" :key="g" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-bg border border-white/15 text-xs text-gray-100">
                  {{ g }}
                  <button type="button" class="hover:text-error cursor-pointer" @click="removeFilterToken('genres', g)">&times;</button>
                </span>
              </div>
              <p v-else class="text-[11px] text-gray-400">All genres</p>
            </div>

            <!-- Tags -->
            <div class="bg-primary/30 border border-white/10 rounded-lg p-3">
              <div class="flex items-center justify-between gap-2 mb-2">
                <span class="text-xs font-semibold text-gray-200">Tags ({{ editForm.filter.tags.length }})</span>
                <div class="flex items-center gap-2">
                  <select v-model="editForm.filter.tagsMatch" class="h-7 px-2 rounded bg-primary border border-gray-600 text-[11px] text-gray-200">
                    <option value="any">Match Any</option>
                    <option value="all">Match All</option>
                  </select>
                  <select class="h-7 px-2 rounded bg-primary border border-gray-600 text-xs text-white max-w-[200px]" @change="addFilterToken('tags', $event)">
                    <option value="">+ Add tag...</option>
                    <option v-for="t in availableTags" :key="t" :value="t">{{ t }}</option>
                  </select>
                </div>
              </div>
              <div v-if="editForm.filter.tags.length" class="flex flex-wrap gap-1.5">
                <span v-for="t in editForm.filter.tags" :key="t" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-bg border border-white/15 text-xs text-gray-100">
                  {{ t }}
                  <button type="button" class="hover:text-error cursor-pointer" @click="removeFilterToken('tags', t)">&times;</button>
                </span>
              </div>
              <p v-else class="text-[11px] text-gray-400">All tags</p>
            </div>

            <!-- Book-only: Authors, Narrators, Series -->
            <template v-if="isBookLibrary">
              <div class="bg-primary/30 border border-white/10 rounded-lg p-3">
                <div class="flex items-center justify-between gap-2 mb-2">
                  <span class="text-xs font-semibold text-gray-200">Authors ({{ editForm.filter.authors.length }})</span>
                  <div class="flex items-center gap-2">
                    <select v-model="editForm.filter.authorsMatch" class="h-7 px-2 rounded bg-primary border border-gray-600 text-[11px] text-gray-200">
                      <option value="any">Match Any</option>
                      <option value="all">Match All</option>
                    </select>
                    <select class="h-7 px-2 rounded bg-primary border border-gray-600 text-xs text-white max-w-[220px]" @change="addFilterToken('authors', $event)">
                      <option value="">+ Add author...</option>
                      <option v-for="a in availableAuthors" :key="a.id" :value="a.id">{{ a.name }}</option>
                    </select>
                  </div>
                </div>
                <div v-if="editForm.filter.authors.length" class="flex flex-wrap gap-1.5">
                  <span v-for="aid in editForm.filter.authors" :key="aid" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-bg border border-white/15 text-xs text-gray-100">
                    {{ authorNameById(aid) }}
                    <button type="button" class="hover:text-error cursor-pointer" @click="removeFilterToken('authors', aid)">&times;</button>
                  </span>
                </div>
                <p v-else class="text-[11px] text-gray-400">All authors</p>
              </div>

              <div class="bg-primary/30 border border-white/10 rounded-lg p-3">
                <div class="flex items-center justify-between gap-2 mb-2">
                  <span class="text-xs font-semibold text-gray-200">Narrators ({{ editForm.filter.narrators.length }})</span>
                  <div class="flex items-center gap-2">
                    <select v-model="editForm.filter.narratorsMatch" class="h-7 px-2 rounded bg-primary border border-gray-600 text-[11px] text-gray-200">
                      <option value="any">Match Any</option>
                      <option value="all">Match All</option>
                    </select>
                    <select class="h-7 px-2 rounded bg-primary border border-gray-600 text-xs text-white max-w-[220px]" @change="addFilterToken('narrators', $event)">
                      <option value="">+ Add narrator...</option>
                      <option v-for="n in availableNarrators" :key="n" :value="n">{{ n }}</option>
                    </select>
                  </div>
                </div>
                <div v-if="editForm.filter.narrators.length" class="flex flex-wrap gap-1.5">
                  <span v-for="n in editForm.filter.narrators" :key="n" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-bg border border-white/15 text-xs text-gray-100">
                    {{ n }}
                    <button type="button" class="hover:text-error cursor-pointer" @click="removeFilterToken('narrators', n)">&times;</button>
                  </span>
                </div>
                <p v-else class="text-[11px] text-gray-400">All narrators</p>
              </div>

              <div class="bg-primary/30 border border-white/10 rounded-lg p-3">
                <div class="flex items-center justify-between gap-2 mb-2">
                  <span class="text-xs font-semibold text-gray-200">Series ({{ editForm.filter.series.length }})</span>
                  <select class="h-7 px-2 rounded bg-primary border border-gray-600 text-xs text-white max-w-[220px]" @change="addFilterToken('series', $event)">
                    <option value="">+ Add series...</option>
                    <option value="no-series">Standalone (No Series)</option>
                    <option v-for="s in availableSeries" :key="s.id" :value="s.id">{{ s.name }}</option>
                  </select>
                </div>
                <div v-if="editForm.filter.series.length" class="flex flex-wrap gap-1.5">
                  <span v-for="sid in editForm.filter.series" :key="sid" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-bg border border-white/15 text-xs text-gray-100">
                    {{ seriesNameById(sid) }}
                    <button type="button" class="hover:text-error cursor-pointer" @click="removeFilterToken('series', sid)">&times;</button>
                  </span>
                </div>
                <p v-else class="text-[11px] text-gray-400">All series</p>
              </div>
            </template>
          </div>
        </div>

        <div class="px-5 sm:px-6 py-3.5 border-t border-white/10 bg-primary/25 flex items-center justify-end gap-2">
          <ui-btn small color="bg-primary" @click="cancelEdit">{{ $strings.ButtonCancel }}</ui-btn>
          <ui-btn small color="bg-success" :disabled="!editForm.label || !editForm.label.trim()" @click="applyEdit">Apply Row</ui-btn>
        </div>
      </template>

      <!-- COLLECTION ROW BUILDER -->
      <template v-else-if="viewMode === 'edit-collection'">
        <div class="px-5 sm:px-6 py-3.5 border-b border-white/10 flex items-center gap-3">
          <button type="button" class="p-1 rounded hover:bg-white/10 text-gray-300 hover:text-white cursor-pointer flex items-center" @click="cancelEdit">
            <span class="material-symbols text-xl">arrow_back</span>
          </button>
          <div>
            <p class="text-sm font-semibold text-white">{{ editingIndex >= 0 ? 'Edit Collection Row' : 'Add Collection Row' }}</p>
            <p class="text-xs text-gray-400">Pin a specific Collection's books directly to Home, or show an All Collections shelf.</p>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
          <div>
            <label class="block text-xs font-semibold text-gray-300 mb-1.5">Collection Shelf Type</label>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                class="text-left p-3 rounded-lg border cursor-pointer transition-colors"
                :class="editForm.kind === 'collection' ? 'border-yellow-400 bg-white/10' : 'border-white/10 bg-primary/40 hover:bg-white/5'"
                @click="editForm.kind = 'collection'"
              >
                <p class="text-sm font-semibold text-white">Specific Collection</p>
                <p class="text-xs text-gray-400 mt-0.5">Shows books from one collection as a Home row (works on web & mobile).</p>
              </button>
              <button
                type="button"
                class="text-left p-3 rounded-lg border cursor-pointer transition-colors"
                :class="editForm.kind === 'collections' ? 'border-yellow-400 bg-white/10' : 'border-white/10 bg-primary/40 hover:bg-white/5'"
                @click="editForm.kind = 'collections'"
              >
                <p class="text-sm font-semibold text-white">All Collections</p>
                <p class="text-xs text-gray-400 mt-0.5">Shows collection cover cards across this library (web app).</p>
              </button>
            </div>
          </div>

          <div v-if="editForm.kind === 'collection'">
            <label class="block text-xs font-semibold text-gray-300 mb-1">Select Collection</label>
            <select v-model="editForm.collectionId" class="w-full h-9 px-3 rounded bg-primary border border-gray-600 text-sm text-white">
              <option value="">Choose a collection...</option>
              <option v-for="col in collections" :key="col.id" :value="col.id">
                {{ col.name }} ({{ (col.books || []).length }} books)
              </option>
            </select>
            <p v-if="!collections.length" class="text-xs text-warning mt-1.5">This library has no collections yet. Create one from any book's menu first.</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div class="sm:col-span-3">
              <ui-text-input-with-label v-model="editForm.label" label="Custom Row Title (Optional)" :placeholder="editForm.kind === 'collections' ? 'Collections' : 'Leave blank to use collection name'" :maxlength="80" />
            </div>
            <div>
              <ui-text-input-with-label v-model.number="editForm.limit" type="number" label="Max Items (1–50)" :placeholder="editForm.kind === 'collections' ? '12' : '20'" />
            </div>
          </div>
        </div>

        <div class="px-5 sm:px-6 py-3.5 border-t border-white/10 bg-primary/25 flex items-center justify-end gap-2">
          <ui-btn small color="bg-primary" @click="cancelEdit">{{ $strings.ButtonCancel }}</ui-btn>
          <ui-btn small color="bg-success" :disabled="editForm.kind === 'collection' && !editForm.collectionId" @click="applyEdit">Apply Row</ui-btn>
        </div>
      </template>

      <!-- BUILT-IN SHELF OPTIONS -->
      <template v-else-if="viewMode === 'edit-builtin'">
        <div class="px-5 sm:px-6 py-3.5 border-b border-white/10 flex items-center gap-3">
          <button type="button" class="p-1 rounded hover:bg-white/10 text-gray-300 hover:text-white cursor-pointer flex items-center" @click="cancelEdit">
            <span class="material-symbols text-xl">arrow_back</span>
          </button>
          <div>
            <p class="text-sm font-semibold text-white">Edit Built-in Shelf</p>
            <p class="text-xs text-gray-400">Optionally rename this shelf or override how many items it shows.</p>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div class="sm:col-span-3">
              <ui-text-input-with-label v-model="editForm.label" label="Custom Row Title (Optional)" :placeholder="defaultBuiltinLabel(editForm.id)" :maxlength="80" />
              <p class="text-xs text-gray-400 mt-1">Leave blank to use the default localized title.</p>
            </div>
            <div>
              <ui-text-input-with-label v-model="editForm.limit" type="number" label="Max Items (Optional)" placeholder="Auto" />
            </div>
          </div>
        </div>

        <div class="px-5 sm:px-6 py-3.5 border-t border-white/10 bg-primary/25 flex items-center justify-end gap-2">
          <ui-btn small color="bg-primary" @click="cancelEdit">{{ $strings.ButtonCancel }}</ui-btn>
          <ui-btn small color="bg-success" @click="applyEdit">Apply</ui-btn>
        </div>
      </template>
    </div>
  </modals-modal>
</template>

<script>
import draggable from 'vuedraggable'

const BUILTIN_BOOK_SHELVES = [
  { id: 'continue-listening', defaultLabel: 'Continue Listening', labelStringKey: 'LabelContinueListening' },
  { id: 'continue-reading', defaultLabel: 'Continue Reading', labelStringKey: 'LabelContinueReading' },
  { id: 'continue-series', defaultLabel: 'Continue Series', labelStringKey: 'LabelContinueSeries' },
  { id: 'recently-added', defaultLabel: 'Recently Added', labelStringKey: 'LabelRecentlyAdded' },
  { id: 'recent-series', defaultLabel: 'Recent Series', labelStringKey: 'LabelRecentSeries' },
  { id: 'discover', defaultLabel: 'Discover', labelStringKey: 'LabelDiscover' },
  { id: 'listen-again', defaultLabel: 'Listen Again', labelStringKey: 'LabelListenAgain' },
  { id: 'read-again', defaultLabel: 'Read Again', labelStringKey: 'LabelReadAgain' },
  { id: 'newest-authors', defaultLabel: 'Newest Authors', labelStringKey: 'LabelNewestAuthors' }
]

const BUILTIN_PODCAST_SHELVES = [
  { id: 'continue-listening', defaultLabel: 'Continue Listening', labelStringKey: 'LabelContinueListening' },
  { id: 'newest-episodes', defaultLabel: 'Newest Episodes', labelStringKey: 'LabelNewestEpisodes' },
  { id: 'recently-added', defaultLabel: 'Recently Added', labelStringKey: 'LabelRecentlyAdded' },
  { id: 'listen-again', defaultLabel: 'Listen Again', labelStringKey: 'LabelListenAgain' }
]

export default {
  components: {
    draggable
  },
  data() {
    return {
      loadingData: false,
      saving: false,
      editScope: 'library', // 'library' | 'personal'
      allowUserHomeShelves: true,
      viewMode: 'list', // 'list' | 'edit-filter' | 'edit-collection' | 'edit-builtin'
      editingIndex: -1,
      draftShelves: [],
      editForm: null,
      filterData: {
        genres: [],
        tags: [],
        authors: [],
        narrators: [],
        series: []
      },
      collections: []
    }
  },
  watch: {
    show(val) {
      if (val) {
        this.init()
      } else {
        this.viewMode = 'list'
        this.editingIndex = -1
        this.editForm = null
      }
    }
  },
  computed: {
    show: {
      get() {
        return this.$store.state.globals.showHomeCustomizerModal
      },
      set(val) {
        this.$store.commit('globals/setShowHomeCustomizerModal', val)
      }
    },
    libraryId() {
      return this.$store.state.globals.homeCustomizerLibraryId || this.$store.state.libraries.currentLibraryId
    },
    library() {
      const libs = this.$store.state.libraries.libraries || []
      return libs.find((lib) => lib.id === this.libraryId) || null
    },
    user() {
      return this.$store.state.user.user || null
    },
    userIsAdminOrUp() {
      return this.$store.getters['user/getIsAdminOrUp']
    },
    globalAllowUserHomeShelves() {
      return this.$store.state.serverSettings?.allowUserHomeShelves !== false
    },
    isPersonalScope() {
      return !this.userIsAdminOrUp || this.editScope === 'personal'
    },
    hasPersonalOverride() {
      return Array.isArray(this.user?.homeShelvesByLibrary?.[this.libraryId])
    },
    libraryName() {
      return this.library?.name || 'Library'
    },
    isBookLibrary() {
      return !this.library || this.library.mediaType === 'book'
    },
    builtinDefs() {
      return this.isBookLibrary ? BUILTIN_BOOK_SHELVES : BUILTIN_PODCAST_SHELVES
    },
    modalHeaderTitle() {
      return this.$strings.HeaderCustomizeHome || 'Customize Home'
    },
    sortOptions() {
      if (this.isBookLibrary) {
        return [
          { value: 'addedAt', text: 'Date Added' },
          { value: 'title', text: 'Title' },
          { value: 'author', text: 'Author' },
          { value: 'publishedYear', text: 'Published Year' },
          { value: 'duration', text: 'Duration' },
          { value: 'random', text: 'Random' }
        ]
      }
      return [
        { value: 'addedAt', text: 'Date Added' },
        { value: 'title', text: 'Title' },
        { value: 'author', text: 'Author' },
        { value: 'numEpisodes', text: 'Episode Count' },
        { value: 'random', text: 'Random' }
      ]
    },
    ruleFieldOptions() {
      if (this.isBookLibrary) {
        return [
          { value: 'genre', text: 'Genre' },
          { value: 'tag', text: 'Tag' },
          { value: 'author', text: 'Author' },
          { value: 'narrator', text: 'Narrator' },
          { value: 'series', text: 'Series' },
          { value: 'title', text: 'Title' },
          { value: 'publisher', text: 'Publisher' },
          { value: 'language', text: 'Language' }
        ]
      }
      return [
        { value: 'genre', text: 'Genre' },
        { value: 'tag', text: 'Tag' },
        { value: 'author', text: 'Author' },
        { value: 'title', text: 'Title' },
        { value: 'language', text: 'Language' }
      ]
    },
    availableGenres() {
      const selected = new Set(this.editForm?.filter?.genres || [])
      return (this.filterData.genres || []).filter((g) => !selected.has(g))
    },
    availableTags() {
      const selected = new Set(this.editForm?.filter?.tags || [])
      return (this.filterData.tags || []).filter((t) => !selected.has(t))
    },
    availableAuthors() {
      const selected = new Set(this.editForm?.filter?.authors || [])
      return (this.filterData.authors || []).filter((a) => !selected.has(a.id))
    },
    availableNarrators() {
      const selected = new Set(this.editForm?.filter?.narrators || [])
      return (this.filterData.narrators || []).filter((n) => !selected.has(n))
    },
    availableSeries() {
      const selected = new Set(this.editForm?.filter?.series || [])
      return (this.filterData.series || []).filter((s) => !selected.has(s.id))
    }
  },
  methods: {
    defaultBuiltinLabel(id) {
      const def = this.builtinDefs.find((b) => b.id === id)
      if (!def) return id
      return (def.labelStringKey && this.$strings[def.labelStringKey]) || def.defaultLabel
    },
    buildDefaultShelves() {
      return this.builtinDefs.map((b) => ({
        id: b.id,
        kind: 'builtin',
        enabled: true,
        label: null,
        limit: null
      }))
    },
    cloneShelvesWithBuiltins(existing) {
      if (Array.isArray(existing) && existing.length) {
        const cloned = JSON.parse(JSON.stringify(existing))
        // Ensure any newly introduced built-in shelves appear (disabled) so user/admin can enable them
        const existingBuiltinIds = new Set(cloned.filter((s) => s.kind === 'builtin').map((s) => s.id))
        for (const def of this.builtinDefs) {
          if (!existingBuiltinIds.has(def.id)) {
            cloned.push({ id: def.id, kind: 'builtin', enabled: false, label: null, limit: null })
          }
        }
        return cloned
      }
      return this.buildDefaultShelves()
    },
    loadDraftShelvesForScope() {
      if (this.isPersonalScope) {
        const userShelves = this.user?.homeShelvesByLibrary?.[this.libraryId]
        const source = Array.isArray(userShelves) && userShelves.length ? userShelves : this.library?.settings?.homeShelves
        this.draftShelves = this.cloneShelvesWithBuiltins(source)
      } else {
        this.draftShelves = this.cloneShelvesWithBuiltins(this.library?.settings?.homeShelves)
      }
    },
    setEditScope(scope) {
      if (this.editScope === scope) return
      this.editScope = scope
      this.loadDraftShelvesForScope()
    },
    async init() {
      if (!this.libraryId) return
      this.viewMode = 'list'
      this.editingIndex = -1
      this.editForm = null
      this.loadingData = true

      this.editScope = this.userIsAdminOrUp ? 'library' : 'personal'
      this.allowUserHomeShelves = this.library?.settings?.allowUserHomeShelves !== false
      this.loadDraftShelvesForScope()

      try {
        const reqs = [this.$axios.$get(`/api/libraries/${this.libraryId}/filterdata`).catch(() => null)]
        if (this.isBookLibrary) {
          reqs.push(this.$axios.$get(`/api/libraries/${this.libraryId}/collections`).catch(() => null))
        }
        const [fd, colRes] = await Promise.all(reqs)
        if (fd) {
          this.filterData = {
            genres: fd.genres || [],
            tags: fd.tags || [],
            authors: fd.authors || [],
            narrators: fd.narrators || [],
            series: fd.series || []
          }
        }
        if (colRes) {
          this.collections = colRes.results || []
        }
      } finally {
        this.loadingData = false
      }
    },
    getDisplayTitle(shelf) {
      if (shelf.label) return shelf.label
      if (shelf.kind === 'builtin') return this.defaultBuiltinLabel(shelf.id)
      if (shelf.kind === 'collection') {
        const col = this.collections.find((c) => c.id === shelf.collectionId)
        return col ? col.name : 'Collection'
      }
      if (shelf.kind === 'collections') return this.$strings.LabelCollections || 'Collections'
      return 'Custom Row'
    },
    kindLabel(kind) {
      if (kind === 'builtin') return 'Built-in'
      if (kind === 'filter') return 'Filtered'
      if (kind === 'collection') return 'Collection'
      if (kind === 'collections') return 'All Collections'
      return kind
    },
    kindBadgeClass(kind) {
      if (kind === 'filter') return 'bg-info/20 border-info/50 text-blue-200'
      if (kind === 'collection' || kind === 'collections') return 'bg-yellow-400/15 border-yellow-400/50 text-yellow-200'
      return 'bg-white/5 border-white/15 text-gray-300'
    },
    authorNameById(id) {
      return this.filterData.authors.find((a) => a.id === id)?.name || id
    },
    seriesNameById(id) {
      if (id === 'no-series') return 'Standalone (No Series)'
      return this.filterData.series.find((s) => s.id === id)?.name || id
    },
    getShelfSummary(shelf) {
      const parts = []
      if (shelf.kind === 'filter') {
        const f = shelf.filter || {}
        if (f.rules?.length) {
          const opMap = { contains: 'contains', not_contains: 'does not contain', equals: 'is', not_equals: 'is not' }
          const joiner = f.rulesMatch === 'any' ? ' OR ' : ' AND '
          const ruleText = f.rules.map((r) => `${r.field} ${opMap[r.operator] || r.operator} "${r.value}"`).join(joiner)
          parts.push(ruleText)
        }
        if (f.genres?.length) parts.push(`Genres: ${f.genres.join(', ')}`)
        if (f.tags?.length) parts.push(`Tags: ${f.tags.join(', ')}`)
        if (f.authors?.length) parts.push(`Authors: ${f.authors.map((id) => this.authorNameById(id)).join(', ')}`)
        if (f.narrators?.length) parts.push(`Narrators: ${f.narrators.join(', ')}`)
        if (f.series?.length) parts.push(`Series: ${f.series.map((id) => this.seriesNameById(id)).join(', ')}`)
        if (f.progress) parts.push(`Progress: ${f.progress}`)
        if (f.hasEbook === true) parts.push('Has Ebook')
        if (f.hasEbook === false) parts.push('No Ebook')
        if (f.hasEpub3 === true) parts.push('EPUB3 Read-Along')
        if (f.hasEpub3 === false) parts.push('No EPUB3')
        if (f.explicit === true) parts.push('Explicit')
        if (f.explicit === false) parts.push('Non-Explicit')
        parts.push(`Sort: ${shelf.sortBy || 'addedAt'}${shelf.sortBy === 'random' ? '' : shelf.sortDesc === false ? ' ↑' : ' ↓'}`)
        if (shelf.limit) parts.push(`Max ${shelf.limit}`)
      } else if (shelf.kind === 'collection') {
        const col = this.collections.find((c) => c.id === shelf.collectionId)
        parts.push(col ? `Collection: ${col.name} (${(col.books || []).length} books)` : `Collection ID: ${shelf.collectionId}`)
        if (shelf.limit) parts.push(`Max ${shelf.limit}`)
      } else if (shelf.kind === 'collections') {
        parts.push('Browse all library collections (Web)')
        if (shelf.limit) parts.push(`Max ${shelf.limit}`)
      } else if (shelf.limit) {
        parts.push(`Max ${shelf.limit}`)
      }
      return parts.join(' • ')
    },
    openNewFilterRow() {
      this.editingIndex = -1
      this.editForm = {
        id: `filter-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind: 'filter',
        enabled: true,
        label: '',
        limit: 12,
        sortBy: 'addedAt',
        sortDesc: true,
        filter: {
          genres: [],
          genresMatch: 'any',
          tags: [],
          tagsMatch: 'any',
          authors: [],
          authorsMatch: 'any',
          narrators: [],
          narratorsMatch: 'any',
          series: [],
          progress: null,
          hasEbook: null,
          hasEpub3: null,
          explicit: null,
          rulesMatch: 'all',
          rules: []
        }
      }
      this.viewMode = 'edit-filter'
    },
    openNewCollectionRow() {
      this.editingIndex = -1
      this.editForm = {
        id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind: 'collection',
        enabled: true,
        collectionId: this.collections[0]?.id || '',
        label: '',
        limit: 20
      }
      this.viewMode = 'edit-collection'
    },
    openEditShelf(idx) {
      const shelf = this.draftShelves[idx]
      if (!shelf) return
      this.editingIndex = idx
      const copy = JSON.parse(JSON.stringify(shelf))
      if (copy.kind === 'filter') {
        copy.filter = {
          genres: [],
          genresMatch: 'any',
          tags: [],
          tagsMatch: 'any',
          authors: [],
          authorsMatch: 'any',
          narrators: [],
          narratorsMatch: 'any',
          series: [],
          progress: null,
          hasEbook: null,
          hasEpub3: null,
          explicit: null,
          rulesMatch: 'all',
          rules: [],
          ...(copy.filter || {})
        }
        this.editForm = copy
        this.viewMode = 'edit-filter'
      } else if (copy.kind === 'collection' || copy.kind === 'collections') {
        copy.label = copy.label || ''
        copy.collectionId = copy.collectionId || ''
        this.editForm = copy
        this.viewMode = 'edit-collection'
      } else {
        copy.label = copy.label || ''
        copy.limit = copy.limit || ''
        this.editForm = copy
        this.viewMode = 'edit-builtin'
      }
    },
    addFilterToken(field, event) {
      const val = event?.target?.value
      if (!val) return
      if (!this.editForm.filter[field].includes(val)) {
        this.editForm.filter[field].push(val)
      }
      event.target.value = ''
    },
    removeFilterToken(field, val) {
      this.editForm.filter[field] = this.editForm.filter[field].filter((v) => v !== val)
    },
    ruleDatalistId(field) {
      if (field === 'genre') return 'home-rule-genres'
      if (field === 'tag') return 'home-rule-tags'
      if (field === 'author') return 'home-rule-authors'
      if (field === 'narrator') return 'home-rule-narrators'
      if (field === 'series') return 'home-rule-series'
      return null
    },
    addFilterRule() {
      if (!Array.isArray(this.editForm.filter.rules)) {
        this.$set(this.editForm.filter, 'rules', [])
      }
      if (this.editForm.filter.rules.length >= 20) return
      this.editForm.filter.rules.push({
        field: 'genre',
        operator: 'contains',
        value: ''
      })
    },
    removeFilterRule(idx) {
      if (Array.isArray(this.editForm.filter.rules)) {
        this.editForm.filter.rules.splice(idx, 1)
      }
    },
    cancelEdit() {
      this.viewMode = 'list'
      this.editingIndex = -1
      this.editForm = null
    },
    applyEdit() {
      const item = JSON.parse(JSON.stringify(this.editForm))
      const parsedLimit = Number(item.limit)
      item.limit = Number.isInteger(parsedLimit) && parsedLimit >= 1 && parsedLimit <= 50 ? parsedLimit : null
      item.label = typeof item.label === 'string' && item.label.trim() ? item.label.trim() : null

      if (item.kind === 'filter') {
        if (!item.label) return
        item.limit = item.limit || 12
        if (Array.isArray(item.filter?.rules)) {
          item.filter.rules = item.filter.rules
            .map((r) => ({
              field: r.field,
              operator: r.operator,
              value: typeof r.value === 'string' ? r.value.trim() : ''
            }))
            .filter((r) => !!r.value)
        }
      } else if (item.kind === 'collection') {
        if (!item.collectionId) return
        item.limit = item.limit || 20
      } else if (item.kind === 'collections') {
        delete item.collectionId
        item.limit = item.limit || 12
      }

      if (this.editingIndex >= 0) {
        this.$set(this.draftShelves, this.editingIndex, item)
      } else {
        this.draftShelves.push(item)
      }
      this.cancelEdit()
    },
    removeShelf(idx) {
      this.draftShelves.splice(idx, 1)
    },
    async resetToDefault() {
      if (!this.libraryId) return
      this.saving = true
      try {
        if (this.isPersonalScope) {
          const res = await this.$axios.$patch(`/api/me/libraries/${this.libraryId}/home-shelves`, {
            homeShelves: null
          })
          if (res?.user) {
            this.$store.commit('user/setUser', res.user)
          }
          this.$eventBus.$emit('home-shelves-updated', this.libraryId)
          this.$toast.success('Home layout reset to library default')
          this.show = false
        } else {
          await this.$axios.$patch(`/api/libraries/${this.libraryId}`, {
            settings: {
              homeShelves: null
            }
          })
          this.$eventBus.$emit('home-shelves-updated', this.libraryId)
          this.$toast.success('Library home layout reset to default')
          this.show = false
        }
      } catch (error) {
        console.error('Failed to reset home layout', error)
        this.$toast.error(error?.response?.data || 'Failed to reset home layout')
      } finally {
        this.saving = false
      }
    },
    async saveLayout() {
      if (!this.libraryId) return
      this.saving = true
      try {
        if (this.isPersonalScope) {
          const res = await this.$axios.$patch(`/api/me/libraries/${this.libraryId}/home-shelves`, {
            homeShelves: this.draftShelves
          })
          if (res?.user) {
            this.$store.commit('user/setUser', res.user)
          }
          this.$eventBus.$emit('home-shelves-updated', this.libraryId)
          this.$toast.success('Personal home layout saved')
          this.show = false
        } else {
          await this.$axios.$patch(`/api/libraries/${this.libraryId}`, {
            settings: {
              homeShelves: this.draftShelves,
              allowUserHomeShelves: !!this.allowUserHomeShelves
            }
          })
          this.$eventBus.$emit('home-shelves-updated', this.libraryId)
          this.$toast.success('Library home layout saved')
          this.show = false
        }
      } catch (error) {
        console.error('Failed to save home layout', error)
        this.$toast.error(error?.response?.data || 'Failed to save home layout')
      } finally {
        this.saving = false
      }
    }
  }
}
</script>
