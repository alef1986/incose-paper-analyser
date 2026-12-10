<!-- src/views/SingleAnalyzer.vue -->
<template>
  <div class="analyzer-container">
    <!-- Top Global Workspace Bar -->
    <header class="top-workspace-bar" v-if="store.isLoaded">
      <!-- Left: Primary Workspaces -->
      <div class="bar-left">
        <span class="brand-mark" title="INCOSE Bibliometric Workbench">INCOSE</span>
        <button
          type="button"
          class="version-badge"
          @click="store.isChangelogOpen = true"
          :title="`Version ${APP_VERSION} — Click to view Changelog & Version History`"
        >
          v{{ APP_VERSION }}
        </button>
        <nav class="workspace-tabs" aria-label="Analytical Workspaces">
          <button
            type="button"
            class="ws-tab"
            :class="{ active: store.activeWorkspace === 'explore' }"
            @click="store.setWorkspace('explore')"
            title="3D Macro Landscape, Ego Networks, Sunburst & Domain Translators"
          >
            🌐 Explore
          </button>
          <button
            type="button"
            class="ws-tab ws-reverse"
            :class="{ active: store.activeWorkspace === 'reverse' }"
            @click="store.setWorkspace('reverse')"
            title="Bottom-Up Reverse Lookup: External Paper → Translators, Author Aggregator, Batch Bibliography Audit & Co-Citation Bridges"
          >
            🔎 Reverse Lookup
          </button>
          <button
            type="button"
            class="ws-tab ws-blindspots"
            :class="{ active: store.activeWorkspace === 'blindspots' }"
            @click="store.setWorkspace('blindspots')"
            title="3-Tier Audit Table, 2×2 Coupling Quadrants & Canonical OpenAlex Coverage"
          >
            👁 Blind Spots
          </button>
          <button
            type="button"
            class="ws-tab ws-trends"
            :class="{ active: store.activeWorkspace === 'trends' }"
            @click="store.setWorkspace('trends')"
            title="30-Year Longitudinal Self-Reference, Price Index, Citation Age & Shannon Diversity"
          >
            📈 30Y Trends
          </button>
        </nav>
      </div>

      <!-- Center: Live Scope Funnel & Active Slice -->
      <div class="bar-center">
        <div class="scope-funnel">
          <span class="funnel-pill" title="Active INCOSE Core papers in current scope">
            <span class="fp-lbl">Core</span>
            <b class="fp-val" :class="{ 'is-filtered': store.metrics.isCitationFilterActive || hasActiveSlice }">
              {{ store.filteredCoreNodes.length.toLocaleString() }}
            </b>
            <span class="fp-sub" v-if="store.metrics.originalCoreCount && store.filteredCoreNodes.length !== store.metrics.originalCoreCount">
              / {{ store.metrics.originalCoreCount.toLocaleString() }}
            </span>
          </span>

          <span class="funnel-pill" title="Active external environment works in current structural filter">
            <span class="fp-lbl">Env</span>
            <b class="fp-val">
              {{ ((store.metrics.envCount || 0) + (store.metrics.canonCount || 0)).toLocaleString() }}
            </b>
          </span>

          <template v-if="hasActiveSlice">
            <span v-if="sliceTaxonomyText" class="slice-tag" :title="sliceTaxonomyText">{{ sliceTaxonomyText }}</span>
            <span v-if="sliceYearsText" class="slice-tag">{{ sliceYearsText }}</span>
            <button type="button" class="reset-slice-btn" @click="resetSlice" title="Clear active taxonomy & year slice">
              ✖
            </button>
          </template>

          <button
            v-if="hasAnyFilter"
            type="button"
            class="reset-all-btn"
            @click="store.applyUseCasePreset('reset')"
            title="Reset all structural filters, presets, and active slices"
          >
            ↺ Reset
          </button>
        </div>
      </div>

      <!-- Right: Primary Role Switch (Analyst vs Curator) & Utilities -->
      <div class="bar-right">
        <div class="role-switch" role="group" aria-label="Operating Mode">
          <button
            type="button"
            class="role-btn"
            :class="{ active: store.userMode === 'analyst' }"
            @click="store.setUserMode('analyst')"
            title="Analyst Mode: Clean read-only bibliometric exploration for readers and reviewers"
          >
            🔬 Analyst
          </button>
          <button
            type="button"
            class="role-btn role-curator"
            :class="{ active: store.userMode === 'curator' }"
            @click="store.setUserMode('curator')"
            title="Curator Mode: Enables node editing, batch OpenAlex enrichment, GhostHunter, and JSON import/export"
          >
            🛠 Curator
          </button>
        </div>

        <button
          type="button"
          class="util-btn share-link-btn"
          :class="{ copied: shareCopied }"
          @click="copyCurrentViewLink($event)"
          title="Copy direct link to current workspace & active filters (Shift+Click to include access key for private preview)"
        >
          {{ shareCopied ? '✓ Copied' : '🔗 Share' }}
        </button>

        <button
          type="button"
          class="util-btn tour-launch-btn"
          :class="{ active: store.isTourOpen }"
          @click="store.isTourOpen ? store.closeTour() : store.openTour()"
          title="Launch 9-Chapter Narrated Interactive Guided Tour"
        >
          ▶ Tour
        </button>

        <button
          type="button"
          class="util-btn"
          :class="{ active: store.isGuideOpen }"
          @click="store.isGuideOpen = true"
          title="Quick Guide: Filter Rules, Self-Citation Policy, Translator Formulas & Visual Legend"
        >
          ℹ Guide
        </button>

        <a
          :href="GITHUB_REPO_URL"
          target="_blank"
          rel="noopener noreferrer"
          class="util-btn gh-icon-btn"
          title="Open GitHub Repository & Release History"
          aria-label="GitHub Repository"
        >
          <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/>
          </svg>
        </a>
      </div>
    </header>

    <!-- Slim Preset Contextual Guidance Strip (Explore workspace only) -->
    <div v-if="store.isLoaded && store.activeWorkspace === 'explore' && presetHintText" class="preset-hint-strip">
      <span class="preset-hint-text" :title="presetHintText">{{ presetHintText }}</span>
    </div>

    <!-- Stage & Sidebars -->
    <ForceGraph3D />
    <EgoPanel />
    <MetricsPanel />

    <!-- Full-Workspace Analytical Views -->
    <ReverseLookupView />
    <BlindSpotsModal />
    <LongitudinalModal />

    <!-- True Modals / Overlays -->
    <NodeInfoModal />
    <GuideModal />
    <ChangelogModal />
    <GuidedTourOverlay />
    <AccessGateModal v-if="!store.isLoaded" />

    <div id="empty-state" v-if="!store.focusedNodeId && !store.isLoaded">
      Unlock encrypted dataset or upload JSON to explore the INCOSE citation network.
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { useGraphStore } from '../store/graphStore.js'
import { buildShareUrl, applyUrlStateToStore, copyTextToClipboard } from '../utils/urlState.js'
import ForceGraph3D from '../components/visualization/ForceGraph3D.vue'
import EgoPanel from '../components/panels/EgoPanel.vue'
import MetricsPanel from '../components/panels/MetricsPanel.vue'
import NodeInfoModal from '../components/modals/NodeInfoModal.vue'
import ReverseLookupView from '../components/modals/ReverseLookupView.vue'
import BlindSpotsModal from '../components/modals/BlindSpotsModal.vue'
import LongitudinalModal from '../components/modals/LongitudinalModal.vue'
import GuideModal from '../components/modals/GuideModal.vue'
import ChangelogModal from '../components/modals/ChangelogModal.vue'
import GuidedTourOverlay from '../components/common/GuidedTourOverlay.vue'
import AccessGateModal from '../components/modals/AccessGateModal.vue'
import { APP_VERSION, GITHUB_REPO_URL } from '../utils/appMeta.js'

const store = useGraphStore()

const hasActiveSlice = computed(() => {
  return !!store.activeFilters.taxonomy || (store.activeFilters.years && store.activeFilters.years.length > 0)
})

const hasAnyFilter = computed(() => {
  return hasActiveSlice.value || !!store.metrics.isCitationFilterActive || !!store.activePreset || !!store.focusedNodeId || !!store.focusedClique || !!store.focusedChain
})

const sliceTaxonomyText = computed(() => {
  if (!store.activeFilters.taxonomy) return ''
  return store.activeFilters.taxonomy.pathString || store.activeFilters.taxonomy.name || ''
})

const sliceYearsText = computed(() => {
  const yrs = store.activeFilters.years
  if (!yrs || yrs.length === 0) return ''
  if (yrs.length === 1) return `${yrs[0]}`
  const min = Math.min(...yrs)
  const max = Math.max(...yrs)
  return `${min}–${max}`
})

const presetHintText = computed(() => {
  switch (store.activePreset) {
    case 'bridges':
      return '🌉 Domain Translators active: Showing realized imports backed by verified True Translators. Inspect bridge papers on the right or click any Sunburst sector.'
    case 'classics':
      return '🏛 Time-Tested Classics active: Network pruned to external works cited across 8+ yrs by disjoint author teams.'
    case 'frontier':
      return '🔥 Recent 5Y Frontier active: Focused on the 5 most recent publication years. Click Sunburst sectors to inspect emerging external disciplines.'
    default:
      return null
  }
})

const shareCopied = ref(false)
let shareCopyTimer = null
let hasAppliedInitialUrl = false

const copyCurrentViewLink = async (evt) => {
  const url = buildShareUrl(store, {}, { includeKey: Boolean(evt?.shiftKey) })
  const ok = await copyTextToClipboard(url)
  if (ok) {
    shareCopied.value = true
    if (shareCopyTimer) clearTimeout(shareCopyTimer)
    shareCopyTimer = setTimeout(() => { shareCopied.value = false }, 1800)
  }
}

watch(
  () => store.isLoaded,
  (loaded) => {
    if (loaded && !hasAppliedInitialUrl) {
      hasAppliedInitialUrl = true
      applyUrlStateToStore(store)
    }
  },
  { immediate: true }
)

const resetSlice = () => {
  store.activeFilters.years = []
  store.activeFilters.taxonomy = null
  store.focusedNodeId = null
  store.focusedClique = null
}
</script>

<style scoped>
.analyzer-container {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #050508;
}

#empty-state {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  color: #555566;
  font-size: 16px;
  z-index: 0;
  text-align: center;
}

/* Top Global Workspace Bar (52px fixed) */
.top-workspace-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 52px;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 14px;
  background: rgba(12, 14, 24, 0.96);
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(10px);
  box-sizing: border-box;
  user-select: none;
}

.bar-left,
.bar-center,
.bar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.bar-center {
  flex: 1;
  justify-content: center;
  overflow: hidden;
}

.brand-mark {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 1px;
  color: #00bfff;
  padding: 4px 8px;
  border-radius: 4px;
  background: rgba(0, 191, 255, 0.12);
  border: 1px solid rgba(0, 191, 255, 0.35);
  flex-shrink: 0;
}

.workspace-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  background: rgba(255, 255, 255, 0.04);
  padding: 3px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.ws-tab {
  padding: 5px 11px;
  font-size: 11.5px;
  font-weight: 600;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  color: #9ca3af;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  font-family: inherit;
}

.ws-tab:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.07);
}

.ws-tab.active {
  background: rgba(0, 191, 255, 0.2);
  border-color: rgba(0, 191, 255, 0.65);
  color: #00bfff;
  box-shadow: 0 0 8px rgba(0, 191, 255, 0.22);
}

.ws-tab.ws-reverse.active {
  background: rgba(20, 184, 166, 0.2);
  border-color: rgba(20, 184, 166, 0.7);
  color: #2dd4bf;
  box-shadow: 0 0 8px rgba(20, 184, 166, 0.24);
}

.ws-tab.ws-blindspots.active {
  background: rgba(255, 170, 0, 0.18);
  border-color: rgba(255, 170, 0, 0.65);
  color: #ffaa00;
  box-shadow: 0 0 8px rgba(255, 170, 0, 0.22);
}

.ws-tab.ws-trends.active {
  background: rgba(192, 132, 252, 0.18);
  border-color: rgba(192, 132, 252, 0.65);
  color: #c084fc;
  box-shadow: 0 0 8px rgba(192, 132, 252, 0.22);
}

/* Scope Funnel Strip */
.scope-funnel {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  white-space: nowrap;
  padding: 2px 0;
}

.scope-funnel::-webkit-scrollbar {
  display: none;
}

.funnel-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 11px;
  color: #ccc;
}

.fp-lbl {
  font-size: 9.5px;
  text-transform: uppercase;
  color: #777;
  letter-spacing: 0.4px;
}

.fp-val {
  color: #eee;
  font-weight: 700;
}

.fp-val.is-filtered {
  color: #00bfff;
}

.fp-sub {
  font-size: 10px;
  color: #6b7280;
}

.slice-tag {
  background: rgba(0, 191, 255, 0.14);
  border: 1px solid rgba(0, 191, 255, 0.4);
  color: #7dd3fc;
  padding: 2px 7px;
  border-radius: 4px;
  font-size: 10.5px;
  max-width: 170px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reset-slice-btn {
  background: rgba(239, 68, 68, 0.18);
  border: 1px solid rgba(239, 68, 68, 0.5);
  color: #fca5a5;
  border-radius: 4px;
  padding: 2px 6px;
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
}

.reset-slice-btn:hover {
  background: rgba(239, 68, 68, 0.35);
  color: #fff;
}

.reset-all-btn {
  padding: 3px 8px;
  font-size: 10.5px;
  font-weight: 600;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(239, 68, 68, 0.4);
  border-radius: 4px;
  color: #fca5a5;
  cursor: pointer;
  font-family: inherit;
}

.reset-all-btn:hover {
  background: rgba(239, 68, 68, 0.28);
  color: #fff;
}

/* Primary Role Switch (Analyst vs Curator) */
.role-switch {
  display: inline-flex;
  align-items: center;
  background: rgba(0, 0, 0, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  padding: 2px;
  gap: 2px;
}

.role-btn {
  padding: 4px 9px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: #9ca3af;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  font-family: inherit;
}

.role-btn:hover {
  color: #fff;
}

.role-btn.active {
  background: rgba(0, 191, 255, 0.2);
  border-color: rgba(0, 191, 255, 0.6);
  color: #7dd3fc;
}

.role-btn.role-curator.active {
  background: rgba(245, 158, 11, 0.22);
  border-color: rgba(245, 158, 11, 0.7);
  color: #fbbf24;
}

.util-btn {
  padding: 5px 9px;
  font-size: 11px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 4px;
  color: #d1d5db;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  font-family: inherit;
}

.util-btn:hover {
  background: rgba(0, 191, 255, 0.16);
  border-color: rgba(0, 191, 255, 0.5);
  color: #fff;
}

.util-btn.active {
  background: rgba(0, 191, 255, 0.22);
  border-color: #00bfff;
  color: #00bfff;
}

.util-btn.share-link-btn.copied {
  background: rgba(92, 184, 92, 0.22);
  border-color: #5cb85c;
  color: #86efac;
}

/* Contextual Preset Hint Strip */
.preset-hint-strip {
  position: fixed;
  top: 56px;
  left: 334px;
  right: 354px;
  z-index: 22;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px 10px;
  background: rgba(12, 18, 32, 0.88);
  border: 1px dashed rgba(0, 191, 255, 0.4);
  border-radius: 5px;
  backdrop-filter: blur(6px);
  pointer-events: none;
}

.preset-hint-text {
  font-size: 10.5px;
  color: #7dd3fc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: center;
}

.version-badge {
  padding: 2px 6px;
  font-size: 10px;
  font-family: monospace;
  font-weight: 700;
  color: #9ca3af;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 4px;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.version-badge:hover {
  color: #7dd3fc;
  border-color: rgba(0, 191, 255, 0.55);
  background: rgba(0, 191, 255, 0.12);
}

.tour-launch-btn {
  border-color: rgba(20, 184, 166, 0.55);
  color: #5eead4;
  background: rgba(20, 184, 166, 0.12);
}

.tour-launch-btn:hover,
.tour-launch-btn.active {
  background: rgba(20, 184, 166, 0.28);
  border-color: #14b8a6;
  color: #fff;
}

.gh-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 5px 7px;
  text-decoration: none;
}

</style>
