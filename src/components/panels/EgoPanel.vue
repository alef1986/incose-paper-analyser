<template>
  <aside class="scope-panel" id="left-panel" v-if="store.isLoaded">
    <div class="scope-header">
      <h2 class="panel-heading">Scope &amp; Filters</h2>
      <span class="scope-mode-tag" :class="store.userMode">
        {{ store.userMode === 'curator' ? 'Curator' : 'Analyst' }}
      </span>
    </div>

    <!-- Compact Live Corpus Metrics Ribbon -->
    <div class="compact-metrics">
      <div class="cm-cell cm-core" title="Active INCOSE Core papers">
        <span class="cm-lbl">Core</span>
        <span class="cm-val">
          <s v-if="store.metrics.isCitationFilterActive" class="cm-orig">{{ store.metrics.originalCoreCount }}</s>
          {{ store.metrics.coreCount }}
        </span>
      </div>
      <div class="cm-cell cm-canon" title="Assimilated Canon works">
        <span class="cm-lbl">Canon</span>
        <span class="cm-val">
          <s v-if="store.metrics.isCitationFilterActive" class="cm-orig">{{ store.metrics.originalCanonCount }}</s>
          {{ store.metrics.canonCount }}
        </span>
      </div>
      <div class="cm-cell cm-env" title="External Environment works">
        <span class="cm-lbl">Env</span>
        <span class="cm-val">
          <s v-if="store.metrics.isCitationFilterActive" class="cm-orig">{{ store.metrics.originalEnvCount }}</s>
          {{ store.metrics.envCount }}
        </span>
      </div>
      <div class="cm-cell cm-edges" title="Active citation links">
        <span class="cm-lbl">Edges</span>
        <span class="cm-val">
          <s v-if="store.metrics.isCitationFilterActive" class="cm-orig">{{ store.metrics.originalTotalEdges }}</s>
          {{ store.metrics.totalEdges }}
        </span>
      </div>
    </div>

    <!-- Quick Discovery Presets -->
    <div class="scope-section">
      <div class="section-mini-label">Quick Presets</div>
      <div class="presets-grid">
        <button
          type="button"
          class="preset-chip"
          :class="{ active: store.activePreset === 'bridges' }"
          @click="store.applyUseCasePreset('bridges')"
          title="Filter to realized imports backed by verified INCOSE True Translators"
        >
          🌉 Translators
        </button>
        <button
          type="button"
          class="preset-chip"
          :class="{ active: store.activePreset === 'classics' }"
          @click="store.applyUseCasePreset('classics')"
          title="Find foundational external sources cited across 8+ years by independent author teams"
        >
          🏛 Classics
        </button>
        <button
          type="button"
          class="preset-chip"
          :class="{ active: store.activePreset === 'frontier' }"
          @click="store.applyUseCasePreset('frontier')"
          title="Focus on the 5 most recent publication years"
        >
          🔥 5Y Frontier
        </button>
      </div>
    </div>

    <!-- Journals (ISSN) — First-Class Filter -->
    <div class="scope-section">
      <div class="section-mini-label">Journals (INCOSE Venues)</div>
      <div class="custom-dropdown w-100">
        <div class="dropdown-trigger s-select" @click="isIssnDropdownOpen = !isIssnDropdownOpen">
          <span>
            {{ store.selectedISSNs.length === store.trackedIssns.length
                ? `All Journals (${store.selectedISSNs.length})`
                : `${store.selectedISSNs.length} of ${store.trackedIssns.length} selected` }}
          </span>
          <span class="arrow">{{ isIssnDropdownOpen ? '▲' : '▼' }}</span>
        </div>
        <div v-show="isIssnDropdownOpen" class="dropdown-menu">
          <label v-for="i in sortedIssns" :key="i" class="dropdown-item">
            <input type="checkbox" :value="i" v-model="store.selectedISSNs" @change="store.recalculateMetrics" />
            <span class="issn-label-text">{{ getIssnLabel(i) }} ({{ getIssnCount(i) }})</span>
          </label>
        </div>
      </div>
    </div>

    <!-- External Domains Sunburst -->
    <SunburstChart />

    <!-- Publication Years (Core) -->
    <div class="analytics-section">
      <h3 class="section-title collapsible-header" @click="isTemporalFilterOpen = !isTemporalFilterOpen">
        <span>
          Publication Years (Core)
          <span v-if="selectedYears.length > 0" class="count-pill">{{ selectedYears.length }}</span>
        </span>
        <span class="toggle-icon">{{ isTemporalFilterOpen ? '▼' : '▶' }}</span>
      </h3>

      <div v-show="isTemporalFilterOpen" class="collapsible-content">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
          <span class="filter-hint" v-if="selectedYears.length > 0">Filtering by {{ selectedYears.length }} year(s)</span>
          <span v-else class="filter-hint" style="color: #777">All years active</span>
          <button v-if="selectedYears.length > 0" class="btn warning-btn" style="padding: 2px 8px;" @click="resetYears">Clear</button>
        </div>

        <div v-if="store.availableYears && store.availableYears.length > 0" class="year-filter-container">
          <label v-for="y in store.availableYears" :key="y" class="year-checkbox">
            <input type="checkbox" :value="y" v-model="selectedYears" @change="applyYearFilter" />
            {{ y }}
          </label>
        </div>
      </div>
    </div>

    <!-- Structural Filters (formerly Advanced Analysis) -->
    <div class="analytics-section" id="structural-filters-section">
      <h3 class="section-title collapsible-header" @click="isStructuralOpen = !isStructuralOpen">
        <span>
          Structural Filters
          <span v-if="store.metrics.isCitationFilterActive" class="count-pill active-pill">ON</span>
        </span>
        <span class="toggle-icon">{{ isStructuralOpen ? '▼' : '▶' }}</span>
      </h3>

      <div v-show="isStructuralOpen" class="collapsible-content">
        <label class="setting-item checkbox-label">
          <input type="checkbox" v-model="store.citationFrequencyFilter" @change="store.recalculateMetrics" />
          Citation Frequency
          <HelpTip term="citationFrequency" />
        </label>
        <label class="setting-item checkbox-label">
          <input type="checkbox" v-model="store.uniqueAuthorsFilter" @change="store.recalculateMetrics" />
          Unique Authors
          <HelpTip term="uniqueAuthors" />
        </label>

        <div class="setting-group" style="padding-top: 4px; margin-top: 4px;">
          <label class="setting-item checkbox-label">
            <input type="checkbox" v-model="store.activeYearsFilterActive" @change="store.recalculateMetrics" />
            Active Years Count
            <HelpTip term="activeYears" />
          </label>
          <div v-show="store.activeYearsFilterActive" class="slider-container">
            <div class="slider-meta">
              <span>Years: <b>{{ store.activeYearsCount }}</b></span>
              <span>Max: {{ store.observationDuration }}</span>
            </div>
            <div class="slider-row">
              <button class="btn info-btn play-btn" @click="toggleActiveYearsPlay">
                {{ isActiveYearsPlaying ? '◼' : '▶' }}
              </button>
              <input type="range" v-model.number="store.activeYearsCount" min="1" :max="store.observationDuration || 1" @input="store.recalculateMetrics" style="flex: 1; cursor: pointer;" />
            </div>
          </div>
        </div>

        <div class="setting-group" style="padding-top: 4px; margin-top: 4px;">
          <label class="setting-item checkbox-label">
            <input type="checkbox" v-model="store.lifespanFilterActive" @change="store.recalculateMetrics" />
            Lifespan
            <HelpTip term="lifespan" />
          </label>
          <div v-show="store.lifespanFilterActive" class="slider-container">
            <div class="slider-meta">
              <span>Span: <b>{{ store.lifespanCount }}</b> yr(s)</span>
              <span>Max: {{ store.observationDuration }}</span>
            </div>
            <div class="slider-row">
              <button class="btn info-btn play-btn" @click="toggleLifespanPlay">
                {{ isLifespanPlaying ? '◼' : '▶' }}
              </button>
              <input type="range" v-model.number="store.lifespanCount" min="1" :max="store.observationDuration || 1" @input="store.recalculateMetrics" style="flex: 1; cursor: pointer;" />
            </div>
            <label class="setting-item checkbox-label" style="font-size: 10px; margin-top: 4px;">
              <input type="checkbox" v-model="store.lifespanApplyToCanon" @change="store.recalculateMetrics" />
              Apply to Canon (Test Forgetting)
            </label>
          </div>
        </div>

        <div id="translator-lens-block" class="setting-group" style="padding-top: 6px; margin-top: 6px; border-top: 1px dashed rgba(255,255,255,0.1);">
          <label class="setting-item checkbox-label" style="color: #ffaa00; font-weight: bold;">
            <input type="checkbox" v-model="store.translatorLensActive" @change="store.recalculateMetrics" />
            Translator Lens
            <HelpTip term="translatorLens" />
          </label>
          <label class="setting-item" style="margin-top: 6px;">
            <span class="s-label" style="display: flex; align-items: center;">
              Translator Scoring Formula
              <HelpTip term="translatorScoring" />
            </span>
            <select v-model="store.translatorScoringMode" class="s-select">
              <option value="impact">Resonance: Indep. In × log₂(1 + Env)</option>
              <option value="harmonic">Harmonic Balance (F1): 2·Env·In / (Env+In)</option>
            </select>
          </label>
        </div>
      </div>
    </div>

    <!-- Node Categories (moved from Right Panel into Scope) -->
    <div class="analytics-section">
      <h3 class="section-title collapsible-header" @click="isCategoriesOpen = !isCategoriesOpen">
        <span>Visible Categories</span>
        <span class="toggle-icon">{{ isCategoriesOpen ? '▼' : '▶' }}</span>
      </h3>

      <div v-show="isCategoriesOpen" class="collapsible-content">
        <div class="filter-toggles">
          <label class="f-toggle core-text"><input type="checkbox" v-model="store.displayFilters.incose_source" /> Core</label>
          <label class="f-toggle canon-text"><input type="checkbox" v-model="store.displayFilters.assimilated_canon" /> Canon</label>
          <label class="f-toggle env-text"><input type="checkbox" v-model="store.displayFilters.external_or_unknown" /> Env</label>
          <label class="f-toggle irr-text"><input type="checkbox" v-model="store.displayFilters.irrelevant" /> Not Rel</label>
        </div>
      </div>
    </div>

    <!-- Curator Tools (ONLY visible in Curator Mode) -->
    <div v-if="store.userMode === 'curator'" class="analytics-section curator-section">
      <h3 class="section-title collapsible-header curator-title" @click="isCuratorToolsOpen = !isCuratorToolsOpen">
        <span>🛠 Curator Tools (Data &amp; Export)</span>
        <span class="toggle-icon">{{ isCuratorToolsOpen ? '▼' : '▶' }}</span>
      </h3>

      <div v-show="isCuratorToolsOpen" class="collapsible-content curator-body">
        <label class="s-label">Load Local JSON Override:</label>
        <input type="file" @change="onFileSelected" accept="application/json" class="file-input" />
        <button class="btn success-btn" @click="exportJSON">💾 Save Edited JSON</button>

        <div class="dedup-sub">
          <span class="s-label">Deduplication (Beta):</span>
          <div class="dedup-actions">
            <button class="btn info-btn" @click="runDeduplication('exact')" :disabled="store.selectedISSNs.length === 0">1:1 Exact</button>
            <button class="btn warning-btn" @click="runDeduplication('smart')" :disabled="store.selectedISSNs.length === 0">Smart (&gt;80%)</button>
          </div>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { useGraphStore, issnMap } from '../../store/graphStore.js'
import SunburstChart from './SunburstChart.vue'
import HelpTip from '../common/HelpTip.vue'

const store = useGraphStore()
const selectedYears = ref([])

const isStructuralOpen = ref(false)
const isTemporalFilterOpen = ref(false)
const isCategoriesOpen = ref(false)
const isCuratorToolsOpen = ref(true)
const isIssnDropdownOpen = ref(false)

// Slider play animation
const isActiveYearsPlaying = ref(false)
let activeYearsIntervalId = null

const toggleActiveYearsPlay = () => {
  if (isActiveYearsPlaying.value) {
    clearInterval(activeYearsIntervalId)
    isActiveYearsPlaying.value = false
  } else {
    isActiveYearsPlaying.value = true
    activeYearsIntervalId = setInterval(() => {
      const maxVal = store.observationDuration || 1
      if (store.activeYearsCount >= maxVal) {
        store.activeYearsCount = 1
      } else {
        store.activeYearsCount++
      }
      store.recalculateMetrics()
    }, 500)
  }
}

const isLifespanPlaying = ref(false)
let lifespanIntervalId = null

const toggleLifespanPlay = () => {
  if (isLifespanPlaying.value) {
    clearInterval(lifespanIntervalId)
    isLifespanPlaying.value = false
  } else {
    isLifespanPlaying.value = true
    lifespanIntervalId = setInterval(() => {
      const maxVal = store.observationDuration || 1
      if (store.lifespanCount >= maxVal) {
        store.lifespanCount = 1
      } else {
        store.lifespanCount++
      }
      store.recalculateMetrics()
    }, 500)
  }
}

watch(() => store.activeYearsFilterActive, (active) => {
  if (!active && isActiveYearsPlaying.value) {
    clearInterval(activeYearsIntervalId)
    isActiveYearsPlaying.value = false
  }
})

watch(() => store.lifespanFilterActive, (active) => {
  if (!active && isLifespanPlaying.value) {
    clearInterval(lifespanIntervalId)
    isLifespanPlaying.value = false
  }
})

onBeforeUnmount(() => {
  if (activeYearsIntervalId) clearInterval(activeYearsIntervalId)
  if (lifespanIntervalId) clearInterval(lifespanIntervalId)
})

const onFileSelected = (e) => {
  const file = e.target.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = (evt) => {
    try {
      const json = JSON.parse(evt.target.result)
      store.loadGraphData(json)
    } catch (err) {
      alert('Error parsing JSON file')
      console.error(err)
    }
  }
  reader.readAsText(file)
}

const resetYears = () => {
  selectedYears.value = []
  store.setYearFilter([])
}

const applyYearFilter = () => {
  store.setYearFilter(selectedYears.value)
}

watch(() => store.activeFilters.years, (newYears) => {
  selectedYears.value = Array.isArray(newYears) ? [...newYears] : []
}, { immediate: true, deep: true })

watch(() => store.isLoaded, (loaded) => {
  if (loaded) {
    selectedYears.value = []
    store.setYearFilter([])
  }
})

watch(() => store.tourCommand, (cmd) => {
  if (!cmd) return
  if (cmd.type === 'open_structural_filters') {
    isStructuralOpen.value = true
    setTimeout(() => {
      document.getElementById('structural-filters-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 60)
  } else if (cmd.type === 'close_structural_filters') {
    isStructuralOpen.value = false
  }
})

const exportJSON = () => {
  if (!store.graphModel) return

  const outNodes = Array.from(store.graphModel.nodes.values()).map(n => {
    const cleanNode = {
      id: n.id,
      title: n.title,
      type: n.type,
      justification: n.justification,
      year: n.publicationYear,
      authors: n.authors,
      domain: n.domain,
      field: n.field,
      subfield: n.subfield
    }
    if (n.issns && n.issns.length > 0) cleanNode.issns = n.issns
    if (n.pubType) cleanNode.type_crossref = n.pubType
    return cleanNode
  })

  const outLinks = store.graphModel.links.map(l => ({
    source: typeof l.source === 'object' ? l.source.id : l.source,
    target: typeof l.target === 'object' ? l.target.id : l.target
  }))

  const payload = { nodes: outNodes, links: outLinks }
  if (store.workGroups && store.workGroups.length > 0) payload.workGroups = store.workGroups
  const dataStr = JSON.stringify(payload, null, 2)
  const blob = new Blob([dataStr], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'incose_graph_edited.json'
  a.click()
  URL.revokeObjectURL(url)
}

const getIssnLabel = (issn) => issnMap[issn] || issn
const getIssnCount = (issn) => {
  if (!store.metrics || !store.metrics.issnCounts) return 0
  return store.metrics.issnCounts[issn] || 0
}

const sortedIssns = computed(() => {
  if (!store.metrics || !store.metrics.issnCounts) return []
  return Object.keys(store.metrics.issnCounts).sort((a, b) => store.metrics.issnCounts[b] - store.metrics.issnCounts[a])
})

const runDeduplication = (type) => {
  alert(`Deduplication [${type}] is not fully implemented in this demo.`)
}
</script>

<style scoped>
.scope-panel {
  position: fixed;
  top: 52px;
  left: 0;
  bottom: 0;
  width: 320px;
  background: rgba(13, 15, 25, 0.96);
  border-right: 1px solid rgba(255, 255, 255, 0.12);
  padding: 14px 16px 24px 16px;
  overflow-y: auto;
  pointer-events: auto;
  z-index: 20;
  box-sizing: border-box;
}

.scope-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}

.panel-heading {
  color: #fff;
  font-size: 13.5px;
  margin: 0;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.6px;
}

.scope-mode-tag {
  font-size: 9.5px;
  font-weight: 700;
  text-transform: uppercase;
  padding: 2px 6px;
  border-radius: 3px;
  letter-spacing: 0.4px;
}

.scope-mode-tag.analyst {
  background: rgba(0, 191, 255, 0.14);
  border: 1px solid rgba(0, 191, 255, 0.4);
  color: #7dd3fc;
}

.scope-mode-tag.curator {
  background: rgba(245, 158, 11, 0.18);
  border: 1px solid rgba(245, 158, 11, 0.55);
  color: #fbbf24;
}

/* Compact Metrics Ribbon */
.compact-metrics {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 5px;
  margin-bottom: 12px;
}

.cm-cell {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 5px;
  padding: 5px 4px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cm-core { border-bottom: 2px solid #00bfff; }
.cm-canon { border-bottom: 2px solid #5cb85c; }
.cm-env { border-bottom: 2px solid #64748b; }
.cm-edges { border-bottom: 2px solid rgba(255, 255, 255, 0.25); }

.cm-lbl {
  font-size: 8.5px;
  text-transform: uppercase;
  color: #888;
}

.cm-val {
  font-size: 11.5px;
  font-weight: 700;
  color: #eee;
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.cm-orig {
  font-size: 9px;
  color: #6b7280;
  font-weight: normal;
}

.scope-section {
  margin-bottom: 12px;
}

.section-mini-label {
  font-size: 9.5px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #888;
  font-weight: 700;
  margin-bottom: 6px;
}

.presets-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 5px;
}

.preset-chip {
  padding: 5px 4px;
  font-size: 10px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 4px;
  color: #d1d5db;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  font-family: inherit;
  text-align: center;
}

.preset-chip:hover {
  background: rgba(0, 191, 255, 0.14);
  border-color: rgba(0, 191, 255, 0.45);
  color: #fff;
}

.preset-chip.active {
  background: rgba(0, 191, 255, 0.24);
  border-color: #00bfff;
  color: #00bfff;
  box-shadow: 0 0 8px rgba(0, 191, 255, 0.25);
}

.analytics-section {
  border-top: 1px dashed rgba(255, 255, 255, 0.14);
  padding-top: 12px;
  margin-top: 12px;
}

.section-title {
  font-size: 12px;
  color: #e5e7eb;
  margin: 0;
  font-weight: 600;
}

.collapsible-header {
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  user-select: none;
  transition: color 0.15s;
}

.collapsible-header:hover {
  color: #00bfff;
}

.toggle-icon {
  font-size: 9.5px;
  color: #888;
}

.collapsible-content {
  margin-top: 10px;
}

.count-pill {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 5px;
  font-size: 9px;
  border-radius: 8px;
  background: rgba(0, 191, 255, 0.18);
  border: 1px solid rgba(0, 191, 255, 0.45);
  color: #7dd3fc;
  font-weight: 700;
}

.setting-item {
  display: flex;
  flex-direction: column;
  margin-bottom: 8px;
}

.checkbox-label {
  flex-direction: row;
  align-items: center;
  gap: 7px;
  font-size: 11px;
  color: #ccc;
}

.s-label {
  font-size: 9.5px;
  color: #9ca3af;
  text-transform: uppercase;
  margin-bottom: 4px;
}

.s-select {
  background: #070810;
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.2);
  padding: 5px 7px;
  font-size: 11px;
  border-radius: 4px;
}

.w-100 {
  width: 100%;
}

.slider-container {
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 8px;
}

.slider-meta {
  display: flex;
  justify-content: space-between;
  font-size: 10.5px;
  color: #aaa;
}

.slider-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.play-btn {
  padding: 2px 7px !important;
  font-size: 10px !important;
  min-width: 26px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.year-filter-container {
  max-height: 110px;
  overflow-y: auto;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(255, 255, 255, 0.1);
  padding: 6px;
  border-radius: 4px;
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.year-checkbox {
  font-size: 10.5px;
  color: #ccc;
  display: flex;
  align-items: center;
  gap: 3px;
  cursor: pointer;
}

.filter-hint {
  font-size: 10px;
  color: #00bfff;
  font-style: italic;
}

/* Custom Dropdown */
.custom-dropdown {
  position: relative;
  display: inline-block;
}

.dropdown-trigger {
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  user-select: none;
}

.dropdown-menu {
  position: absolute;
  top: 100%;
  left: 0;
  width: 100%;
  max-height: 190px;
  overflow-y: auto;
  background: #0a0b15;
  border: 1px solid rgba(0, 191, 255, 0.45);
  border-radius: 4px;
  z-index: 100;
  margin-top: 4px;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.65);
  padding: 5px;
  box-sizing: border-box;
}

.dropdown-item {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 6px;
  font-size: 10.5px;
  color: #ccc;
  cursor: pointer;
  border-radius: 3px;
}

.dropdown-item:hover {
  background: rgba(0, 191, 255, 0.15);
  color: #fff;
}

.issn-label-text {
  font-size: 10.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Node Categories */
.filter-toggles {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px;
  background: rgba(0, 0, 0, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.08);
  padding: 8px;
  border-radius: 5px;
}

.f-toggle {
  font-size: 11px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
}

.core-text { color: #00bfff; }
.canon-text { color: #5cb85c; }
.env-text { color: #94a3b8; }
.irr-text { color: #f87171; }

/* Curator Section */
.curator-section {
  border-top-color: rgba(245, 158, 11, 0.45);
}

.curator-title {
  color: #fbbf24;
}

.curator-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: rgba(245, 158, 11, 0.06);
  border: 1px solid rgba(245, 158, 11, 0.25);
  padding: 10px;
  border-radius: 6px;
}

.file-input {
  font-size: 10.5px;
  color: #aaa;
  background: #000;
  padding: 5px;
  border-radius: 4px;
  border: 1px solid #333;
  width: 100%;
  box-sizing: border-box;
}

.dedup-sub {
  margin-top: 4px;
  padding-top: 8px;
  border-top: 1px dashed rgba(255, 255, 255, 0.12);
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.dedup-actions {
  display: flex;
  gap: 6px;
}

.dedup-actions .btn {
  flex: 1;
}

.btn {
  border: none;
  padding: 7px 8px;
  border-radius: 4px;
  cursor: pointer;
  font-weight: 700;
  font-size: 10.5px;
  text-transform: uppercase;
  transition: opacity 0.15s;
}

.btn:hover { opacity: 0.85; }
.btn:disabled { opacity: 0.35; cursor: not-allowed; }
.success-btn { background: #1a4a2a; color: #5cb85c; border: 1px solid #5cb85c; }
.info-btn { background: #1a3a4a; color: #5bc0de; border: 1px solid #5bc0de; }
.warning-btn { background: #4a3a1a; color: #f0ad4e; border: 1px solid #f0ad4e; }
</style>
