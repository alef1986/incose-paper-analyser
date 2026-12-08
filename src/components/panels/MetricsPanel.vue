<template>
  <aside id="right-panel" class="panel" v-if="store.isLoaded && store.activeWorkspace === 'explore'">
    <!-- 3-Tab Contextual Readout Header -->
    <div class="right-tabs" role="tablist">
      <button
        type="button"
        class="rtab-btn"
        :class="{ active: store.rightPanelTab === 'translators' }"
        @click="store.setRightPanelTab('translators')"
        title="Knowledge Diffusion, Citation Age & Domain Translators"
      >
        🌉 Translators
      </button>
      <button
        type="button"
        class="rtab-btn"
        :class="{ active: store.rightPanelTab === 'hubs' }"
        @click="store.setRightPanelTab('hubs')"
        title="Context Subgraph Hubs & Top Cited Papers"
      >
        ⭐ Hubs
      </button>
      <button
        type="button"
        class="rtab-btn"
        :class="{ active: store.rightPanelTab === 'clusters' }"
        @click="store.setRightPanelTab('clusters')"
        title="Citation Clusters (Insularity & Disciplinary Profiles)"
      >
        🔮 Clusters
        <span v-if="store.echoChambers.length > 0" class="rtab-count">{{ store.echoChambers.length }}</span>
      </button>
    </div>

    <!-- TAB 1: Translators & Diffusion -->
    <div v-show="store.rightPanelTab === 'translators'" class="tab-pane scroll-pane">
      <DiffusionPanel />
    </div>

    <!-- TAB 2: Hubs (+ Curator Batch Search) -->
    <div v-show="store.rightPanelTab === 'hubs'" class="tab-pane flex-pane">
      <div class="pane-header-row">
        <span class="pane-title">
          {{ (hasActiveFilters || store.focusedClique)
              ? (store.focusedClique ? 'Cluster Subgraph Hubs' : 'Context Subgraph Hubs')
              : 'Top Cited Hubs' }}
        </span>
        <button
          v-if="store.userMode === 'curator'"
          type="button"
          class="adv-search-btn"
          :class="{ active: isAdvSearchOpen }"
          @click="isAdvSearchOpen = !isAdvSearchOpen"
          title="Curator Batch Search & Auto-Canon Recommender"
        >
          ⚙ Batch
        </button>
      </div>

      <div class="list-search">
        <div class="list-search-input-wrap">
          <input type="text" v-model="listSearchQuery" placeholder="Filter lists by title or author..." class="edit-input" />
          <button v-if="listSearchQuery" @click="listSearchQuery = ''" class="clear-btn" title="Clear filter">✖</button>
        </div>
      </div>

      <SearchPanel v-if="store.userMode === 'curator'" v-show="isAdvSearchOpen" :hideHeader="true" />

      <!-- Split Lists when slice or cluster is active -->
      <template v-if="hasActiveFilters || store.focusedClique">
        <div class="split-list-section">
          <div class="split-list-header">
            <span class="split-title env-text">{{ store.focusedClique ? 'Cluster Environment' : 'Target Environment' }}</span>
            <span class="split-count">({{ filteredEnvNodesBySelection.length }})</span>
          </div>
          <div class="metric-card top-list-container">
            <ul class="top-list" @scroll="handleScroll">
              <li
                v-for="item in visibleTargetEnvNodes"
                :key="item.node.id"
                :id="'list-node-' + item.node.id"
                :class="{ 'is-focused': store.focusedNodeId === item.node.id }"
                @click="handleNodeClick(item.node.id, filteredEnvNodesBySelection.map(i => i.node))"
              >
                <span :style="{ color: getTextColor(item.node.type) }">{{ truncateTitle(item.node.title) }}</span>
                <span class="badge">{{ item.localInDegree }}</span>
              </li>
              <li v-if="filteredEnvNodesBySelection.length === 0" class="empty-list-notice">
                No target environment nodes
              </li>
            </ul>
          </div>
        </div>

        <div class="split-list-section">
          <div class="split-list-header">
            <span class="split-title core-text">{{ store.focusedClique ? 'Cluster Members' : 'Citing Core' }}</span>
            <span class="split-count">({{ citingCoreNodesForSelection.length }})</span>
          </div>
          <div class="metric-card top-list-container">
            <ul class="top-list" @scroll="handleScroll">
              <li
                v-for="item in visibleCitingCoreNodes"
                :key="item.node.id"
                :id="'list-node-' + item.node.id"
                :class="{ 'is-focused': store.focusedNodeId === item.node.id }"
                @click="handleNodeClick(item.node.id, citingCoreNodesForSelection.map(i => i.node))"
              >
                <span :style="{ color: getTextColor(item.node.type) }">{{ truncateTitle(item.node.title) }}</span>
                <span class="badge">{{ store.focusedClique ? item.globalInDegree : item.sectorOutDegree }}</span>
              </li>
              <li v-if="citingCoreNodesForSelection.length === 0" class="empty-list-notice">
                No citing core nodes
              </li>
            </ul>
          </div>
        </div>
      </template>

      <!-- Global Top Hubs fallback -->
      <div v-else class="metric-card top-list-container" style="flex: 1; display: flex; flex-direction: column; min-height: 0; margin-bottom: 0;">
        <ul class="top-list" style="flex: 1; overflow-y: auto;" @scroll="handleScroll">
          <li
            v-for="node in visibleGlobalNodes"
            :key="node.id"
            :id="'list-node-' + node.id"
            :class="{ 'is-focused': store.focusedNodeId === node.id }"
            @click="handleNodeClick(node.id, unifiedDisplayList)"
          >
            <span :style="{ color: getTextColor(node.type) }">{{ truncateTitle(node.title) }}</span>
            <span class="badge">{{ node.inDegree }}</span>
          </li>
          <li v-if="unifiedDisplayList.length === 0" class="empty-list-notice">
            No matching nodes
          </li>
        </ul>
      </div>
    </div>

    <!-- TAB 3: Citation Clusters (Insularity) -->
    <div v-show="store.rightPanelTab === 'clusters'" class="tab-pane flex-pane">
      <div class="pane-header-row">
        <span class="pane-title">
          Citation Clusters (Insularity)
          <HelpTip term="citationClusters" />
        </span>
      </div>

      <div class="echo-settings">
        <div class="echo-mode-row">
          <span class="echo-field-label">Metric:</span>
          <div class="echo-mode-toggle">
            <button
              type="button"
              class="echo-mode-btn"
              :class="{ active: store.echoMetricMode === 'core' }"
              @click="store.echoMetricMode = 'core'"
            >
              Core Insularity
            </button>
            <button
              type="button"
              class="echo-mode-btn"
              :class="{ active: store.echoMetricMode === 'total' }"
              @click="store.echoMetricMode = 'total'"
            >
              Total Closure
            </button>
          </div>
        </div>

        <div class="echo-inputs-grid">
          <div class="echo-num-group">
            <label class="echo-num-label">Min Papers:</label>
            <input type="number" v-model.number="store.echoMinSize" min="3" max="200" class="echo-number-input" />
          </div>
          <div class="echo-num-group">
            <label class="echo-num-label">Max Papers:</label>
            <input type="number" v-model.number="store.echoMaxSize" min="5" max="5000" step="10" class="echo-number-input" />
          </div>
          <div class="echo-num-group">
            <label class="echo-num-label">Min %:</label>
            <input type="number" v-model.number="echoMinInsularityPercent" min="0" max="100" step="5" class="echo-number-input" />
          </div>
        </div>

        <div class="echo-resample-row">
          <button class="nav-btn echo-resample-btn" @click="store.resampleEchoChambers(10)">
            🎲 Deep Statistical Resample (10x Runs)
          </button>
          <div class="echo-cluster-counter">
            Found: <b>{{ store.echoChambers.length }}</b> of {{ store.rawEchoCommunities.length }} clusters
          </div>
        </div>
      </div>

      <div v-if="store.echoChambers.length === 0" class="empty-list-notice">
        No citation clusters match the current thresholds.
      </div>
      <ul v-else class="top-list echo-list" style="flex: 1; overflow-y: auto;">
        <li
          v-for="(chamber, idx) in store.echoChambers"
          :key="chamber.id"
          :class="{ 'is-focused': store.focusedClique && store.focusedClique.id === chamber.id }"
          @click="store.setFocusedClique(chamber)"
        >
          <div style="display: flex; flex-direction: column; width: 100%;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
              <span style="color: #00bfff; font-weight: bold; font-size: 11px;">Cluster #{{ idx + 1 }} ({{ chamber.size }} papers)</span>
              <span class="badge" style="background: rgba(217, 83, 79, 0.2); color: #f87171; border-color: #d9534f;">
                Core Insul: {{ (chamber.coreInsularity * 100).toFixed(0) }}%
              </span>
            </div>
            <span style="font-size: 10px; color: #aaa; margin-bottom: 2px;"><b>Top Authors:</b> {{ chamber.topAuthors }}</span>
            <span style="font-size: 10px; color: #888;"><b>Anchor Paper:</b> <i style="color:#ccc;">{{ chamber.topPaperTitle.length > 40 ? chamber.topPaperTitle.substring(0, 37) + '...' : chamber.topPaperTitle }}</i></span>

            <div class="diet-row" v-if="chamber.topExternalFields && chamber.topExternalFields.length > 0">
              <span class="diet-label">Profile:</span>
              <span class="diet-tag" v-for="f in chamber.topExternalFields" :key="f.name">{{ f.name }} {{ f.pct }}%</span>
            </div>
            <div class="diet-row" v-else-if="chamber.totalEnvOut === 0">
              <span class="diet-tag diet-closed">Pure Self-Reference (0% External)</span>
            </div>

            <span style="font-size: 9px; color: #888; margin-top: 4px;">
              Total Closure: {{ (chamber.totalClosure * 100).toFixed(0) }}% | {{ chamber.internalLinks }} internal / {{ chamber.totalEnvOut }} external refs
            </span>
          </div>
        </li>
      </ul>
    </div>

    <!-- Role-Adaptive Footer Action -->
    <div class="edit-node-section">
      <button
        class="btn edit-node-btn"
        :class="{ 'analyst-inspect-btn': store.userMode === 'analyst' }"
        :disabled="!store.focusedNodeId"
        @click="openEditModal"
      >
        <span v-if="store.focusedNodeId">
          {{ store.userMode === 'curator' ? '✎ Edit Selected Node' : '🔍 Inspect Selected Node' }}
        </span>
        <span v-else>
          {{ store.userMode === 'curator' ? 'Select a node to edit' : 'Select a node to inspect' }}
        </span>
      </button>
    </div>
  </aside>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { useGraphStore } from '../../store/graphStore.js'
import SearchPanel from './SearchPanel.vue'
import DiffusionPanel from './DiffusionPanel.vue'
import HelpTip from '../common/HelpTip.vue'

const store = useGraphStore()
const isAdvSearchOpen = ref(false)
const visibleCount = ref(100)
const listSearchQuery = ref('')

const hasActiveFilters = computed(() => {
  return !!store.activeFilters.taxonomy || store.activeFilters.years.length > 0
})

const echoMinInsularityPercent = computed({
  get: () => Math.round((store.echoMinInsularity ?? 0.5) * 100),
  set: (val) => {
    store.echoMinInsularity = Math.max(0, Math.min(100, Number(val) || 0)) / 100
  }
})

const handleScroll = (event) => {
  const { scrollTop, clientHeight, scrollHeight } = event.target
  if (scrollTop + clientHeight >= scrollHeight - 50) {
    visibleCount.value += 50
  }
}

const getTextColor = (type) => {
  if (type === 'incose_source') return '#00bfff'
  if (type === 'assimilated_canon') return '#5cb85c'
  if (type === 'irrelevant') return '#d9534f'
  return '#aaa'
}

const truncateTitle = (title) => title && title.length > 35 ? title.substring(0, 32) + '...' : (title || 'Untitled')

const filterBySearch = (list, getNode = item => item.node || item) => {
  if (!listSearchQuery.value.trim()) return list
  const q = listSearchQuery.value.trim().toLowerCase()
  return list.filter(item => {
    const node = getNode(item)
    if (!node) return false
    const title = (node.title || '').toLowerCase()
    const authors = (node.authors || '').toLowerCase()
    return title.includes(q) || authors.includes(q)
  })
}

const filteredEnvNodesBySelection = computed(() => {
  return filterBySearch(store.filteredEnvNodesBySelection || [])
})

const citingCoreNodesForSelection = computed(() => {
  return filterBySearch(store.citingCoreNodesForSelection || [])
})

const filteredTopNodes = computed(() => {
  const validCoreIds = new Set(store.filteredCoreNodes.map(n => n.id))
  const hasFilters = store.activeFilters.years.length > 0 || store.activeFilters.taxonomy !== null

  const base = store.topNodes.filter(n => {
    if (!store.displayFilters[n.type]) return false
    const nodeIssns = n.issns || []
    const hasTracked = nodeIssns.some(i => store.trackedIssns.includes(i))
    const hasSelected = nodeIssns.some(i => store.selectedISSNs.includes(i))
    if (hasTracked && !hasSelected) return false
    if (hasFilters && n.type === 'incose_source') {
      if (!validCoreIds.has(n.id)) return false
    }
    return true
  })

  return filterBySearch(base, n => n)
})

const unifiedDisplayList = computed(() => {
  const list = [...filteredTopNodes.value]
  if (store.focusedNodeId) {
    const isPresent = list.some(n => n.id === store.focusedNodeId)
    if (!isPresent) {
      const activeNode = store.graphModel?.nodes.get(store.focusedNodeId)
      if (activeNode) {
        if (!listSearchQuery.value.trim()) {
          list.unshift(activeNode)
        } else {
          const q = listSearchQuery.value.trim().toLowerCase()
          const title = (activeNode.title || '').toLowerCase()
          const authors = (activeNode.authors || '').toLowerCase()
          if (title.includes(q) || authors.includes(q)) {
            list.unshift(activeNode)
          }
        }
      }
    }
  }
  return list
})

const visibleTargetEnvNodes = computed(() => filteredEnvNodesBySelection.value.slice(0, visibleCount.value))
const visibleCitingCoreNodes = computed(() => citingCoreNodesForSelection.value.slice(0, visibleCount.value))
const visibleGlobalNodes = computed(() => unifiedDisplayList.value.slice(0, visibleCount.value))

watch(
  [
    () => store.activeFilters.taxonomy,
    () => store.activeFilters.years,
    () => store.displayFilters,
    () => store.selectedISSNs,
    () => store.focusedNodeId,
    () => store.focusedClique,
    listSearchQuery
  ],
  () => {
    visibleCount.value = 100
  },
  { deep: true }
)

watch(() => store.focusedNodeId, async (newId) => {
  if (!newId) return
  await nextTick()
  const el = document.getElementById('list-node-' + newId)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
})

const currentContextList = ref(null)

const handleNodeClick = (nodeId, contextList = null) => {
  store.setFocusedNode(nodeId)
  if (contextList) {
    currentContextList.value = contextList
    store.modalContextList = contextList
  }
}

const openEditModal = () => {
  if (!store.focusedNodeId) return
  let context = currentContextList.value
  if (!context || context.length === 0) {
    if (hasActiveFilters.value || store.focusedClique) {
      if (store.filteredEnvNodesBySelection.some(i => i.node.id === store.focusedNodeId)) {
        context = store.filteredEnvNodesBySelection.map(i => i.node)
      } else if (store.citingCoreNodesForSelection.some(i => i.node.id === store.focusedNodeId)) {
        context = store.citingCoreNodesForSelection.map(i => i.node)
      }
    }
    if (!context) {
      context = unifiedDisplayList.value
    }
  }
  store.openModal(store.focusedNodeId, context)
}
</script>

<style scoped>
#right-panel {
  position: fixed;
  top: 52px;
  right: 0;
  bottom: 0;
  width: 340px;
  background: rgba(13, 15, 25, 0.96);
  border-left: 1px solid rgba(255, 255, 255, 0.12);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  overflow: hidden;
  z-index: 20;
  pointer-events: auto;
}

.right-tabs {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  background: rgba(255, 255, 255, 0.04);
  padding: 3px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  margin-bottom: 10px;
  flex-shrink: 0;
}

.rtab-btn {
  padding: 6px 4px;
  font-size: 10.5px;
  font-weight: 600;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  color: #9ca3af;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
  font-family: inherit;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
}

.rtab-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.06);
}

.rtab-btn.active {
  background: rgba(0, 191, 255, 0.2);
  border-color: rgba(0, 191, 255, 0.6);
  color: #00bfff;
}

.rtab-count {
  font-size: 9px;
  padding: 0 4px;
  border-radius: 7px;
  background: rgba(155, 89, 182, 0.3);
  color: #e9d5ff;
}

.tab-pane {
  flex: 1 1 0%;
  min-height: 0;
  overflow: hidden;
}

.scroll-pane {
  overflow-y: auto;
  padding-right: 2px;
}

.flex-pane {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.pane-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
  flex-shrink: 0;
}

.pane-title {
  font-size: 11.5px;
  font-weight: 700;
  color: #e5e7eb;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  display: inline-flex;
  align-items: center;
}

.metric-card {
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
  padding: 8px;
  border-radius: 6px;
  margin-bottom: 8px;
}

.core-text { color: #00bfff; }
.env-text { color: #94a3b8; }

.split-list-section {
  flex: 1 1 0%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  margin-top: 4px;
}

.list-search {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  flex-shrink: 0;
}

.list-search-input-wrap {
  position: relative;
  flex: 1;
  display: flex;
  align-items: center;
}

.list-search-input-wrap .edit-input {
  width: 100%;
  box-sizing: border-box;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: #fff;
  padding: 6px 26px 6px 8px;
  border-radius: 4px;
  font-size: 11px;
}

.list-search-input-wrap .edit-input:focus {
  outline: none;
  border-color: #00bfff;
}

.adv-search-btn {
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.45);
  color: #fbbf24;
  padding: 3px 8px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.adv-search-btn:hover,
.adv-search-btn.active {
  background: rgba(245, 158, 11, 0.28);
  color: #fff;
}

.clear-btn {
  position: absolute;
  right: 6px;
  background: transparent;
  border: none;
  color: #888;
  cursor: pointer;
  font-size: 11px;
  padding: 2px 4px;
}

.clear-btn:hover {
  color: #fff;
}

.split-list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 2px;
  margin-bottom: 4px;
}

.split-title {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.4px;
}

.split-count {
  font-size: 10px;
  color: #888;
}

.empty-list-notice {
  padding: 12px 6px;
  color: #777;
  font-style: italic;
  text-align: center;
  font-size: 11px;
}

.top-list-container {
  text-align: left;
  flex: 1 1 0%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.top-list {
  list-style: none;
  padding: 0;
  margin: 0;
  font-size: 11.5px;
  overflow-y: auto;
  flex: 1 1 0%;
  min-height: 0;
}

.top-list::-webkit-scrollbar { width: 4px; }
.top-list::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.2); border-radius: 2px; }

.top-list li {
  padding: 7px 5px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  transition: background 0.15s;
  border-radius: 4px;
}

.top-list li:hover {
  background: rgba(0, 191, 255, 0.14);
}

.badge {
  background: rgba(0, 191, 255, 0.18);
  color: #00bfff;
  padding: 2px 6px;
  border-radius: 10px;
  font-size: 10px;
  font-weight: 700;
  min-width: 20px;
  text-align: center;
  border: 1px solid rgba(0, 191, 255, 0.45);
}

.top-list li.is-focused {
  background: rgba(255, 170, 0, 0.2);
  border-left: 3px solid #ffaa00;
  padding-left: 4px;
}

.echo-list li.is-focused {
  background: rgba(155, 89, 182, 0.2);
  border-left: 3px solid #9b59b6;
  padding-left: 5px;
}

.edit-node-section {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed rgba(255, 255, 255, 0.16);
  flex-shrink: 0;
}

.edit-node-btn {
  width: 100%;
  padding: 9px;
  background: rgba(245, 158, 11, 0.14);
  color: #fbbf24;
  border: 1px solid #f59e0b;
  border-radius: 4px;
  font-weight: 700;
  cursor: pointer;
  text-transform: uppercase;
  font-size: 11px;
  transition: all 0.15s ease;
}

.edit-node-btn.analyst-inspect-btn {
  background: rgba(0, 191, 255, 0.14);
  color: #7dd3fc;
  border-color: #00bfff;
}

.edit-node-btn:hover:not(:disabled) {
  filter: brightness(1.15);
}

.edit-node-btn:disabled {
  background: rgba(255, 255, 255, 0.04);
  color: #666;
  border-color: #333;
  cursor: not-allowed;
}

/* Clusters Controls */
.echo-settings {
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(255, 255, 255, 0.08);
  padding: 8px;
  border-radius: 5px;
  margin-bottom: 8px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  flex-shrink: 0;
}

.echo-mode-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.echo-field-label {
  font-size: 10px;
  color: #888;
  text-transform: uppercase;
  flex-shrink: 0;
}

.echo-mode-toggle {
  display: flex;
  gap: 4px;
  flex: 1;
}

.echo-mode-btn {
  flex: 1;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #aaa;
  padding: 4px 6px;
  border-radius: 3px;
  font-size: 9.5px;
  cursor: pointer;
  text-align: center;
}

.echo-mode-btn.active {
  background: rgba(0, 191, 255, 0.2);
  border-color: #00bfff;
  color: #00bfff;
  font-weight: 700;
}

.echo-inputs-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.echo-num-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.echo-num-label {
  font-size: 9.5px;
  color: #aaa;
}

.echo-number-input {
  background: rgba(0, 0, 0, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #fff;
  padding: 4px 6px;
  border-radius: 3px;
  font-size: 11px;
  width: 100%;
  box-sizing: border-box;
  text-align: center;
}

.echo-resample-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.echo-resample-btn {
  width: 100%;
  padding: 6px 8px;
  background: rgba(155, 89, 182, 0.18);
  border: 1px solid rgba(155, 89, 182, 0.5);
  color: #d2a8e8;
  font-weight: 600;
  border-radius: 4px;
  cursor: pointer;
  font-size: 10.5px;
}

.echo-resample-btn:hover {
  background: rgba(155, 89, 182, 0.35);
  color: #fff;
}

.echo-cluster-counter {
  font-size: 9.5px;
  color: #888;
  text-align: center;
}

.echo-cluster-counter b {
  color: #00bfff;
}

.diet-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-top: 3px;
}

.diet-label {
  font-size: 9px;
  color: #888;
  font-weight: 700;
  text-transform: uppercase;
}

.diet-tag {
  font-size: 8.5px;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(0, 191, 255, 0.12);
  border: 1px solid rgba(0, 191, 255, 0.35);
  color: #00bfff;
  white-space: nowrap;
}

.diet-tag.diet-closed {
  background: rgba(217, 83, 79, 0.15);
  border-color: rgba(217, 83, 79, 0.45);
  color: #ff6b6b;
  font-weight: 600;
}
</style>
