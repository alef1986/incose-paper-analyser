<template>
  <div v-if="store.isModalOpen">
    <div id="modal-overlay" @click="attemptAction('close')"></div>
    
    <div id="info-modal">
      <span class="modal-close" @click="attemptAction('close')">✖</span>
      
      <!-- Restored Navigation -->
      <div class="nav-header">
        <template v-if="store.isBatchMode">
          <span class="nav-counter">Batch Editing {{ store.inspectedNodeIds.length }} Nodes</span>
        </template>
        <template v-else>
          <button class="nav-btn" :disabled="currentIndex <= 0" @click="attemptAction('prev')">&larr; Prev</button>
          <span class="nav-counter">Node {{ currentIndex >= 0 ? currentIndex + 1 : '-' }} of {{ activeContextNodes.length }}</span>
          <button class="nav-btn" :disabled="currentIndex < 0 || currentIndex >= activeContextNodes.length - 1" @click="attemptAction('next')">Next &rarr;</button>
        </template>
      </div>
      
      <div class="field-group">
        <label>Source Title</label>
        <template v-if="store.userMode === 'curator'">
          <input type="text" v-model="editForm.title" @input="isDirty = true" class="edit-input" :readonly="store.isBatchMode && editForm.title === 'Multiple different titles'">
        </template>
        <div v-else class="readonly-title">
          {{ editForm.title || 'Untitled' }}
        </div>
        
        <!-- Single Node OpenAlex Fetch (Curator Only) -->
        <div class="proposal-wrapper" v-if="store.userMode === 'curator' && !store.isBatchMode && singleNodeUrl.includes('openalex.org')">
          <button class="nav-btn fetch-btn" @click="fetchTitleFromOpenAlex" :disabled="isFetchingTitle">
             {{ isFetchingTitle ? 'Fetching...' : 'Fetch Missing Data from OpenAlex' }}
          </button>
          <div v-if="proposedData.title" class="proposal-box">
             <span class="proposed-text"><b>Proposal:</b> {{ proposedData.title }} ({{ proposedData.authors }})</span>
             
             <!-- Показываем таксономию, если она найдена -->
             <span class="proposed-text" v-if="proposedData.domain !== 'Unknown'" style="color: #5cb85c; margin-top: 4px;">
               <b>Taxonomy:</b> {{ proposedData.domain }} &rarr; {{ proposedData.field }}
             </span>
             
             <button class="nav-btn accept-btn" style="margin-top: 8px;" @click="acceptProposedTitle">Accept Proposal</button>
          </div>
        </div>
      </div>
      
      <div class="field-group" v-if="!store.isBatchMode">
        <p class="meta-info"><b>URL / DOI:</b> <a :href="singleNodeUrl" target="_blank">{{ singleNodeUrl }}</a></p>
        <p class="meta-info"><b>Authors:</b> {{ displayAuthors(store.inspectedNodes[0]?.authors) }}</p>
        <!-- NEW: Taxonomy Display -->
        <p class="meta-info" v-if="store.inspectedNodes[0]?.domain && store.inspectedNodes[0]?.domain !== 'Unknown'">
          <b>Taxonomy: </b> 
          <span style="color: #5cb85c;">
            {{ store.inspectedNodes[0].domain }} &rarr; {{ store.inspectedNodes[0].field }} 
            <span v-if="store.inspectedNodes[0].subfield && store.inspectedNodes[0].subfield !== 'Unknown'">
              &rarr; {{ store.inspectedNodes[0].subfield }}
            </span>
          </span>
        </p>
        <p class="meta-info" v-if="store.inspectedNodes[0]?.type === 'incose_source' && store.nodeRoles.has(store.inspectedNodes[0].id)">
          <b>Luhmann Role: </b>
          <span class="role-badge" :class="store.nodeRoles.get(store.inspectedNodes[0].id).role.split(' ')[0].toLowerCase()">
            {{ store.nodeRoles.get(store.inspectedNodes[0].id).role }}
          </span>
          <span class="role-stats" style="margin-left: 8px; color: #888; font-size: 10px;" title="Independent Core Citations (excluding self-citations)">
            (Env Out: {{ store.nodeRoles.get(store.inspectedNodes[0].id).eOut }}, Indep. Core In: {{ store.nodeRoles.get(store.inspectedNodes[0].id).cInIndep }})
          </span>
        </p>
        <div
          v-if="store.inspectedNodes[0] && store.inspectedNodes[0].type !== 'incose_source' && store.inspectedNodes[0].type !== 'irrelevant'"
          class="trace-translators-bar"
        >
          <button
            type="button"
            class="trace-translators-btn"
            @click="traceInReverseLookup"
            title="Inspect Verified Translators, Isolated Citers, and 2-hop INCOSE adoption chain for this external work"
          >
            🔎 Trace Translators in INCOSE &rarr;
          </button>
        </div>
      </div>

      <!-- Batch Node OpenAlex Fetch -->
      <div class="field-group" v-if="store.isBatchMode">
        
        <button v-if="!isBatchFetching" class="nav-btn fetch-btn" style="width: 100%;" @click="runBatchFetch">
          Batch Fetch Missing Data from OpenAlex
        </button>

        <!-- Visual Progress Bar -->
        <div v-else class="progress-container">
          <div class="progress-bar" :style="{ width: batchProgress + '%' }"></div>
          <span class="progress-text">Processing {{ batchProgress }}%...</span>
        </div>

        <div v-if="batchReport" class="proposal-box">
          <span class="proposed-text" style="color:#5cb85c;"><b>Success:</b> {{ batchReport.success }} nodes updated.</span>
          <span class="proposed-text" style="color:#d9534f;" v-if="batchReport.failed > 0"><b>Failed:</b> {{ batchReport.failed }} nodes (non-OpenAlex IDs or missing).</span>
        </div>
      </div>

      <template v-if="store.userMode === 'curator'">
        <!-- Editable Taxonomy Fields -->
        <div class="field-group separator">
          <label>Taxonomy (Domain &rarr; Field &rarr; Subfield)</label>
          <div style="display: flex; gap: 5px; margin-bottom: 5px;">
            <input type="text" v-model="editForm.domain" @input="isDirty = true" class="edit-input" placeholder="Domain..." :readonly="store.isBatchMode && editForm.domain.startsWith('Multiple')">
            <input type="text" v-model="editForm.field" @input="isDirty = true" class="edit-input" placeholder="Field..." :readonly="store.isBatchMode && editForm.field.startsWith('Multiple')">
          </div>
          <input type="text" v-model="editForm.subfield" @input="isDirty = true" class="edit-input" placeholder="Subfield..." :readonly="store.isBatchMode && editForm.subfield.startsWith('Multiple')">
        </div>

        <!-- Batch Category Selector -->
        <div class="field-group separator">
          <label>System Category <span v-if="editForm.type === 'multiple'" style="color:#d9534f;">(Currently Mixed)</span></label>
          <div class="type-buttons">
            <div class="type-btn" :class="{ 'active-core': editForm.type === 'incose_source' }" @click="setType('incose_source')">Core<br>(INCOSE)</div>
            <div class="type-btn" :class="{ 'active-canon': editForm.type === 'assimilated_canon' }" @click="setType('assimilated_canon')">Canon<br>(Assimilated)</div>
            <div class="type-btn" :class="{ 'active-env': editForm.type === 'external_or_unknown' }" @click="setType('external_or_unknown')">Env<br>(External)</div>
            <div class="type-btn" :class="{ 'active-irr': editForm.type === 'irrelevant' }" @click="setType('irrelevant')">Not Rel<br>(Exclude)</div>
          </div>
        </div>
        
        <div class="field-group">
          <label>Classification Justification</label>
          <textarea v-model="editForm.justification" @input="isDirty = true" class="edit-input" rows="2" :readonly="store.isBatchMode && editForm.justification === 'Multiple different justifications'"></textarea>
        </div>
        
        <button class="btn-modal-save" @click="saveChanges">Save Changes</button>
      </template>

      <template v-else>
        <div class="field-group separator readonly-meta-row" v-if="!store.isBatchMode && store.inspectedNodes[0]">
          <span class="ro-cat-pill" :class="'cat-' + store.inspectedNodes[0].type">
            {{ store.inspectedNodes[0].categoryName || store.inspectedNodes[0].type }}
          </span>
          <span v-if="store.inspectedNodes[0].publicationYear" class="ro-year-pill">
            {{ store.inspectedNodes[0].publicationYear }}
          </span>
          <button
            type="button"
            class="switch-curator-link"
            @click="store.setUserMode('curator')"
            title="Switch to Curator Mode to edit metadata, run OpenAlex fetch, or use GhostHunter"
          >
            🛠 Edit in Curator Mode
          </button>
        </div>
        <div class="field-group" v-if="editForm.justification">
          <label>Notes / Justification</label>
          <p class="meta-info" style="color: #ccc;">{{ editForm.justification }}</p>
        </div>
      </template>

      <!-- Auxiliary Functions (Blocked in Batch Mode) -->
      <template v-if="!store.isBatchMode">
        <div class="field-group separator">
          <label>Who cites this source?</label>
          <div class="citers-box">
            <ul>
              <li v-if="citingNodes.length === 0" class="empty-text">No known incoming citations</li>
              <li v-for="citer in citingNodes.slice(0, 15)" :key="citer.id" @click="attemptAction('jump', citer.id)">{{ truncate(citer.title) }}</li>
            </ul>
          </div>
        </div>


        <!-- GhostHunter Stub Resolution Section -->
        <div v-if="store.userMode === 'curator'" class="field-group separator ghost-section">
          <div class="ghost-header">
            <span class="ghost-title">GhostHunter Resolution</span>
            <span class="ghost-badge">Crossref &times; OpenAlex</span>
          </div>
          <p class="ghost-desc">
            Resolves unindexed stubs by extracting and intersecting bibliographies from citing works.
          </p>

          <div class="ghost-filters">
            <label class="ghost-check">
              <input type="checkbox" v-model="ghostHunter.includeCore" :disabled="ghostHunter.isRunning" />
              Include citations from Core
            </label>
            <label class="ghost-check">
              <input type="checkbox" v-model="ghostHunter.includeEnv" :disabled="ghostHunter.isRunning" />
              Include citations from Environment
            </label>
          </div>

          <button
            class="nav-btn ghost-trigger-btn"
            @click="triggerGhostHunter"
            :disabled="ghostHunter.isRunning || (!ghostHunter.includeCore && !ghostHunter.includeEnv)"
          >
            {{ ghostHunter.isRunning ? 'Analyzing Crossref References...' : 'Run GhostHunter Analysis' }}
          </button>

          <!-- Progress Bar & Status -->
          <div v-if="ghostHunter.isRunning" class="ghost-progress-container">
            <div class="ghost-progress-bar" :style="{ width: ghostHunter.progressPercent + '%' }"></div>
            <span class="ghost-progress-text">{{ ghostHunter.progressStatus }}</span>
          </div>

          <!-- Status Messages -->
          <div v-if="ghostHunter.errorMessage" class="ghost-alert ghost-alert-error">
            {{ ghostHunter.errorMessage }}
          </div>
          <div
            v-else-if="ghostHunter.summaryMessage && !ghostHunter.isRunning && ghostHunter.candidates.length === 0"
            class="ghost-alert ghost-alert-info"
          >
            {{ ghostHunter.summaryMessage }}
          </div>

          <!-- Candidates / Overlaps Results -->
          <div v-if="ghostHunter.candidates.length > 0 && !ghostHunter.isRunning" class="ghost-results">
            <div class="ghost-results-header">
              <span>Candidate Matches ({{ ghostHunter.candidates.length }})</span>
            </div>

            <div
              v-for="cand in ghostHunter.candidates"
              :key="cand.clusterId"
              class="ghost-card"
              :class="{ 'ghost-card-high': cand.confidence === 'High', 'ghost-card-raw': !cand.targetSchema }"
            >
              <div class="ghost-card-top">
                <span class="ghost-type-badge" :class="cand.matchType === 'Exact DOI' ? 'badge-doi' : 'badge-text'">
                  {{ cand.matchType }}
                </span>
                <span class="ghost-cite-badge">
                  Cited by {{ cand.consensusCount }}/{{ cand.totalCitingSources }} source(s)
                </span>
                <span class="ghost-conf-badge" :class="cand.confidence === 'High' ? 'badge-high' : 'badge-mod'">
                  {{ cand.confidence }}
                </span>
              </div>

              <!-- OpenAlex Validated Result -->
              <template v-if="cand.targetSchema">
                <div class="ghost-work-title">{{ cand.targetSchema.title }}</div>
                <div class="ghost-work-meta">
                  <span><b>Year:</b> {{ cand.targetSchema.year || 'Unknown' }}</span>
                  <span style="margin-left: 8px;"><b>Authors:</b> {{ displayAuthors(cand.targetSchema.authors) }}</span>
                </div>
                <div class="ghost-work-meta" v-if="cand.targetSchema.domain && cand.targetSchema.domain !== 'Unknown'">
                  <span style="color: #5cb85c;">
                    <b>Taxonomy:</b> {{ cand.targetSchema.domain }} &rarr; {{ cand.targetSchema.field }}
                  </span>
                </div>
                <div class="ghost-work-link">
                  <a :href="cand.targetSchema.id" target="_blank">{{ cand.targetSchema.id }}</a>
                </div>

                <button class="ghost-apply-btn" @click="handleApplyGhost(cand)">
                  Apply to Node
                </button>
              </template>

              <!-- Raw Citation Overlap (Unverified) -->
              <template v-else>
                <div class="ghost-raw-title">{{ cand.rawText || 'Raw unstructured citation' }}</div>
                <div v-if="cand.abortedByRegEx" class="ghost-abort-note">
                  OpenAlex text query aborted: no 4+ pure-letter word sequence found (prevented 504 timeout).
                </div>
              </template>
            </div>
          </div>
        </div>

        <div class="field-group separator">
          <button class="nav-btn" style="width:100%; border-color:#00bfff; color:#00bfff; margin-bottom:10px;" @click="store.executeLuhmannAnalytics" :disabled="store.isAnalyticsLoading">
            {{ store.isAnalyticsLoading ? 'Running Algorithms & API Checks...' : 'Run Luhmann Analytics' }}
          </button>
          <div v-if="store.analyticsResult" class="analytics-box">
             <!-- ... analytics output elements (Gatekeepers, Penetration, Temporal) ... -->
             <!-- Note: Leave the analytics-item markup unchanged from your current file to save space here -->
             <div class="analytics-item">
              <span class="analytics-label">Gatekeepers (OpenAlex):</span>
              <span :class="{'highlight-success': store.analyticsResult.gatekeepers.hasGatekeeper}">{{ store.analyticsResult.gatekeepers.status }}</span>
              <ul v-if="store.analyticsResult.gatekeepers.authors.length" class="author-list">
                <li v-for="author in store.analyticsResult.gatekeepers.authors" :key="author.name">
                  {{ author.name }} 
                  <span v-if="author.isGatekeeper" class="badge-success">INCOSE: {{ author.incosePapers }}</span>
                  <span v-else class="badge-fail">No INCOSE</span>
                </li>
              </ul>
            </div>
            <!-- Core Penetration -->
            <div class="analytics-item">
              <span class="analytics-label">Core Penetration:</span>
              <span>
                {{ store.analyticsResult.penetration.citingCoreCount }} out of 
                {{ store.analyticsResult.penetration.totalCoreCount }} core nodes 
                (<span class="highlight">{{ store.analyticsResult.penetration.rate }}%</span>)
              </span>
              <!-- Verdict Restored -->
              <div class="analytics-verdict">Verdict: {{ store.analyticsResult.penetration.rawScore }}</div>
            </div>
            
            <!-- Temporal Stability & Timeline -->
            <div class="analytics-item">
              <span class="analytics-label">Temporal Stability:</span>
              <span v-if="store.analyticsResult.temporal.spanYears > 0">
                {{ store.analyticsResult.temporal.minYear }} &mdash; {{ store.analyticsResult.temporal.maxYear }} 
                ({{ store.analyticsResult.temporal.spanYears }} yrs)
              </span>
              <span v-else>No temporal span detected</span>
              <!-- Verdict Restored -->
              <div class="analytics-verdict">Verdict: {{ store.analyticsResult.temporal.status }}</div>

              <!-- NEW: Citation Distribution Histogram -->
              <div v-if="store.analyticsResult.temporal.distribution?.length" class="temporal-timeline">
                 <div v-for="item in store.analyticsResult.temporal.distribution" :key="item.year" class="timeline-row">
                    <span class="timeline-year">{{ item.year }}</span>
                    <div class="timeline-bar-wrapper">
                       <div 
                         class="timeline-bar" 
                         :style="{ width: (item.count / store.analyticsResult.temporal.maxCitationsInYear * 100) + '%' }"
                       ></div>
                    </div>
                    <span class="timeline-count">{{ item.count }}</span>
                 </div>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- Confirm Dialog -->
    <div id="confirm-dialog" v-if="showConfirm">
      <h3>Warning</h3><p>You have unsaved changes.</p>
      <button class="btn-c btn-c-save" @click="resolveConfirm('save')">Save & Continue</button>
      <button class="btn-c btn-c-discard" @click="resolveConfirm('discard')">Discard</button>
      <button class="btn-c btn-c-cancel" @click="showConfirm = false">Cancel</button>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, computed, watch } from 'vue'
import { useGraphStore } from '../../store/graphStore.js'
import { useGhostHunter } from '../../composables/useGhostHunter.js'

const POLITE_EMAIL = "alexander@efremov-systems.de"

const getOpenAlexHeaders = () => {
  const apiKey = import.meta.env.VITE_OPENALEX_API_KEY
  return apiKey ? { Authorization: `Bearer ${apiKey}` } : {}
}

const extractAuthors = (data) => {
  if (!data.authorships || !Array.isArray(data.authorships)) return 'Unknown'
  const names = data.authorships.map(a => a.author?.display_name || a.raw_author_name).filter(Boolean)
  return names.length > 0 ? names.join(', ') : 'Unknown'
}

const displayAuthors = (authors) => {
  if (!authors) return 'Unknown'
  if (Array.isArray(authors)) return authors.join(', ') || 'Unknown'
  return String(authors)
}

const store = useGraphStore()
const ghostHunter = useGhostHunter()

const triggerGhostHunter = () => {
  if (store.inspectedNodes.length > 0) {
    ghostHunter.runAnalysis(store.inspectedNodes[0])
  }
}

const handleApplyGhost = (candidate) => {
  ghostHunter.applyCandidate(candidate, (appliedSchema) => {
    editForm.title = appliedSchema.title
    editForm.domain = appliedSchema.domain
    editForm.field = appliedSchema.field
    editForm.subfield = appliedSchema.subfield
    editForm.type = appliedSchema.type
    isDirty.value = false
  })
}
const editForm = reactive({ 
  title: '', type: '', justification: '',
  domain: '', field: '', subfield: ''
})
const isDirty = ref(false); const showConfirm = ref(false)
let pendingAction = null 

const isFetchingTitle = ref(false)
const proposedData = reactive({ 
  title: null, 
  authors: null,
  domain: null,
  field: null,
  subfield: null
})

const isBatchFetching = ref(false)
const batchProgress = ref(0)
const batchReport = ref(null)

// Active Context Navigation List (combined split lists when filters are active, or filtered topNodes fallback)
const activeContextNodes = computed(() => {
  if (store.modalContextList && store.modalContextList.length > 0) {
    const rawList = store.modalContextList.map(item => {
      if (typeof item === 'string') return store.graphModel?.nodes.get(item) || { id: item }
      return (item && item.node) ? item.node : item
    }).filter(Boolean)

    if (store.inspectedNodes.length > 0) {
      const currentId = store.inspectedNodes[0].id
      if (!rawList.some(n => n.id === currentId)) {
        return [store.inspectedNodes[0], ...rawList]
      }
    }
    return rawList
  }

  const hasFilters = !!store.activeFilters.taxonomy || store.activeFilters.years.length > 0
  let list = []

  if (hasFilters) {
    const citing = store.citingCoreNodesForSelection.map(item => item.node)
    const env = store.filteredEnvNodesBySelection.map(item => item.node)
    const seen = new Set()
    for (const n of [...citing, ...env]) {
      if (n && !seen.has(n.id)) {
        seen.add(n.id)
        list.push(n)
      }
    }
  }

  // Fallback to filtered topNodes if no context nodes or no active filters
  if (list.length === 0) {
    const validCoreIds = new Set(store.filteredCoreNodes.map(n => n.id))
    list = store.topNodes.filter(n => {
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
  }

  // Prepend current node if not present in the list
  if (store.inspectedNodes.length > 0) {
    const currentId = store.inspectedNodes[0].id
    if (!list.some(n => n.id === currentId)) {
      list = [store.inspectedNodes[0], ...list]
    }
  }

  return list
})

// Navigation Index
const currentIndex = computed(() => {
  if (store.isBatchMode || store.inspectedNodes.length === 0) return -1
  const currentId = store.inspectedNodes[0].id
  return activeContextNodes.value.findIndex(n => n.id === currentId)
})

const singleNodeUrl = computed(() => {
  if (store.isBatchMode || store.inspectedNodes.length === 0) return ''
  const id = store.inspectedNodes[0].id
  return id.startsWith('http') ? id : `https://openalex.org/${id}`
})

const citingNodes = computed(() => {
  if (store.isBatchMode || store.inspectedNodes.length === 0) return []
  const targetId = store.inspectedNodes[0].id
  const adj = store.graphModel.adjacencyList.get(targetId) || []
  return adj.filter(l => (typeof l.target === 'object' ? l.target.id : l.target) === targetId)
            .map(l => store.graphModel.nodes.get(typeof l.source === 'object' ? l.source.id : l.source)).filter(Boolean)
})

const truncate = (text) => text && text.length > 50 ? text.substring(0, 47) + '...' : (text || 'Untitled')

watch(() => store.inspectedNodeIds, (ids) => {
  proposedData.title = null; batchReport.value = null
  ghostHunter.reset()
  if (ids.length === 0) return
  
  const nodes = store.inspectedNodes
  const firstNode = nodes[0]
  
  const sameTitle = nodes.every(n => n.title === firstNode.title)
  const sameType = nodes.every(n => n.type === firstNode.type)
  const sameJust = nodes.every(n => n.justification === firstNode.justification)
  const sameDomain = nodes.every(n => n.domain === firstNode.domain)
  const sameField = nodes.every(n => n.field === firstNode.field)
  const sameSubfield = nodes.every(n => n.subfield === firstNode.subfield)

  editForm.title = sameTitle ? firstNode.title : 'Multiple different titles'
  editForm.type = sameType ? firstNode.type : 'multiple'
  editForm.justification = sameJust ? firstNode.justification : 'Multiple different justifications'
  
  // Если узел имеет 'Unknown', оставляем поле пустым для красоты
  editForm.domain = sameDomain ? (firstNode.domain !== 'Unknown' ? firstNode.domain : '') : 'Multiple domains'
  editForm.field = sameField ? (firstNode.field !== 'Unknown' ? firstNode.field : '') : 'Multiple fields'
  editForm.subfield = sameSubfield ? (firstNode.subfield !== 'Unknown' ? firstNode.subfield : '') : 'Multiple subfields'
  
  isDirty.value = false
})

const fetchTitleFromOpenAlex = async () => {
  if (store.isBatchMode || store.inspectedNodes.length === 0) return
  isFetchingTitle.value = true
  try {
    const url = `https://api.openalex.org/works/${encodeURIComponent(store.inspectedNodes[0].id)}?mailto=${POLITE_EMAIL}`
    const res = await fetch(url, { headers: getOpenAlexHeaders() })
    if (res.ok) {
      const data = await res.json()
      if (data.title) {
        proposedData.title = data.title
        proposedData.authors = extractAuthors(data)
        
        // Извлекаем таксономию
        const topic = data.primary_topic || {}
        proposedData.domain = topic.domain?.display_name || 'Unknown'
        proposedData.field = topic.field?.display_name || 'Unknown'
        proposedData.subfield = topic.subfield?.display_name || 'Unknown'
      } else alert("No title found.")
    } else {
      alert(`API Error: ${res.status}`)
    }
  } catch { alert("Failed to fetch data.") } finally { isFetchingTitle.value = false }
}

const acceptProposedTitle = () => { 
  if (proposedData.title) { 
    editForm.title = proposedData.title; 
    
    if(store.inspectedNodes.length === 1) {
      const n = store.inspectedNodes[0];
      n.authors = proposedData.authors;
      // Сохраняем таксономию прямо в узел
      n.domain = proposedData.domain;
      n.field = proposedData.field;
      n.subfield = proposedData.subfield;
    }
    
    isDirty.value = true; 
    
    // Очищаем временные данные
    proposedData.title = null; 
    proposedData.authors = null;
    proposedData.domain = null;
    proposedData.field = null;
    proposedData.subfield = null;
    
    // Принудительно обновляем метрики, чтобы Sunburst перерисовался мгновенно
    store.recalculateMetrics();
  } 
}

const runBatchFetch = async () => {
  isBatchFetching.value = true;
  batchProgress.value = 0;
  let success = 0, failed = 0;
  
  const openAlexNodes = store.inspectedNodes.filter(n => n.id.includes('openalex.org'));
  failed += (store.inspectedNodes.length - openAlexNodes.length);

  const chunkSize = 50;
  const chunks = [];
  for (let i = 0; i < openAlexNodes.length; i += chunkSize) {
    chunks.push(openAlexNodes.slice(i, i + chunkSize));
  }

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    batchProgress.value = Math.floor((i / chunks.length) * 100);
    
    const idList = chunk.map(n => n.id.replace('https://openalex.org/', '')).join('|');
    const url = `https://api.openalex.org/works?filter=openalex_id:${idList}&per-page=50&mailto=${POLITE_EMAIL}`;
    
    try {
      let res = await fetch(url, { headers: getOpenAlexHeaders() });
      if (res.status === 429) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        res = await fetch(url, { headers: getOpenAlexHeaders() });
      }

      if (res.ok) {
        const data = await res.json();
        const worksMap = new Map();
        data.results.forEach(w => worksMap.set(w.id, w));
        
        chunk.forEach(n => {
          const work = worksMap.get(n.id);
          if (work && work.title) {
            n.title = work.title;
            n.authors = extractAuthors(work);
            
            // CRITICAL FIX: Save the taxonomy data so the Sunburst can use it
            const topic = work.primary_topic || {};
            n.domain = topic.domain?.display_name || 'Unknown';
            n.field = topic.field?.display_name || 'Unknown';
            n.subfield = topic.subfield?.display_name || 'Unknown';
            
            success++;
          } else {
            failed++;
          }
        });
      } else failed += chunk.length; 
    } catch { failed += chunk.length; }
    
    await new Promise(resolve => setTimeout(resolve, 200)); 
  }
  
  store.recalculateMetrics(); 
  batchProgress.value = 100;
  batchReport.value = { success, failed };
  isBatchFetching.value = false;
}

const setType = (newType) => { if (editForm.type !== newType) isDirty.value = true; editForm.type = newType }
const attemptAction = (actionType, payload = null) => { if (isDirty.value) { pendingAction = { type: actionType, payload }; showConfirm.value = true } else { executeAction(actionType, payload) } }
const resolveConfirm = (res) => { showConfirm.value = false; if (res === 'save') store.updateNodeAttributes(editForm); isDirty.value = false; executeAction(pendingAction.type, pendingAction.payload); pendingAction = null }

const executeAction = (actionType, payload) => { 
  if (actionType === 'close') store.closeModal(); 
  else if (actionType === 'jump') { 
    store.setFocusedNode(payload); 
    store.openModal(payload, store.modalContextList.length > 0 ? store.modalContextList : null); 
  }
  else if (actionType === 'next' || actionType === 'prev') {
    const offset = actionType === 'next' ? 1 : -1;
    const target = activeContextNodes.value[currentIndex.value + offset];
    const targetId = target?.id;
    if (targetId) { 
      store.setFocusedNode(targetId); 
      store.openModal(targetId, store.modalContextList.length > 0 ? store.modalContextList : null); 
    }
  }
}
const saveChanges = () => { store.updateNodeAttributes(editForm); isDirty.value = false }
const traceInReverseLookup = () => {
  const node = store.inspectedNodes[0]
  if (!node) return
  store.closeModal()
  store.openReverseLookup('paper', { nodeId: node.id, query: node.title })
}
</script>

<style scoped>
#modal-overlay { position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.5); z-index: 999; }
#info-modal { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(15, 15, 25, 0.95); border: 1px solid #00bfff; padding: 25px; border-radius: 8px; z-index: 1000; width: 500px; max-height: 90vh; overflow-y: auto; box-shadow: 0 0 30px rgba(0, 191, 255, 0.2); backdrop-filter: blur(5px); }
#info-modal::-webkit-scrollbar { width: 4px; } #info-modal::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 2px; }
.modal-close { position: absolute; top: 15px; right: 15px; cursor: pointer; color: #aaa; font-size: 18px; font-weight: bold; }
.nav-header { margin-bottom: 15px; border-bottom: 1px dashed rgba(255,255,255,0.2); padding-bottom: 10px; }
.nav-counter { font-size: 14px; color: #fff; font-weight: bold; }

.field-group { margin-bottom: 15px; }
.separator { margin-top: 15px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.1); }
label { font-size: 11px; color: #aaa; text-transform: uppercase; display: block; margin-bottom: 5px; }
.meta-info { font-size: 12px; color: #ccc; margin: 0 0 5px 0; }
a { color: #f0ad4e; text-decoration: none; word-wrap: break-word; }
.edit-input { width: 100%; box-sizing: border-box; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.3); color: #fff; padding: 8px; border-radius: 4px; font-family: inherit; font-size: 13px; resize: vertical; }
.edit-input[readonly] { color: #888; font-style: italic; background: rgba(255,255,255,0.05); cursor: not-allowed; }
.edit-input:focus:not([readonly]) { outline: none; border-color: #00bfff; }

.type-buttons { display: flex; gap: 5px; flex-wrap: wrap; }
.type-btn { padding: 8px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.3); color: #fff; border-radius: 4px; cursor: pointer; font-size: 11px; flex: 1; text-align: center; }
.type-btn:hover { background: rgba(255,255,255,0.2); }
.active-core { background: rgba(0, 191, 255, 0.2); border-color: #00bfff; color: #00bfff; }
.active-canon { background: rgba(92, 184, 92, 0.2); border-color: #5cb85c; color: #5cb85c; }
.active-env { background: rgba(170, 170, 170, 0.2); border-color: #aaa; color: #aaa; }
.active-irr { background: rgba(139, 0, 0, 0.2); border-color: #d9534f; color: #d9534f; }

.btn-modal-save { width: 100%; padding: 10px; margin-top: 15px; border-radius: 4px; background: rgba(0, 191, 255, 0.2); border: 1px solid #00bfff; color: #00bfff; cursor: pointer; font-size: 13px; font-weight: bold; }
.nav-btn { padding: 6px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.3); color: #fff; border-radius: 4px; cursor: pointer; font-size: 11px; }
.nav-btn:hover:not(:disabled) { background: rgba(255,255,255,0.2); }
.fetch-btn { border-color: #f0ad4e; color: #f0ad4e; width: 100%; margin-top: 8px; }
.proposal-box { margin-top: 8px; padding: 10px; background: rgba(240, 173, 78, 0.1); border: 1px dashed #f0ad4e; border-radius: 4px; display: flex; flex-direction: column; gap: 8px; }
.proposed-text { font-size: 11px; color: #fff; font-style: italic; }
.accept-btn { background: rgba(92, 184, 92, 0.2); border-color: #5cb85c; color: #5cb85c; align-self: flex-start; }

.citers-box { max-height: 80px; overflow-y: auto; background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); padding: 8px; border-radius: 4px; font-size: 11px; }
.citers-box ul { list-style: none; padding: 0; margin: 0; }
.citers-box li { padding: 4px 0; border-bottom: 1px solid rgba(255,255,255,0.05); color: #ccc; cursor: pointer; }
.citers-box li:hover { color: #fff; text-decoration: underline; }
.empty-text { color: #666 !important; cursor: default !important; }

.analytics-box { background: rgba(0, 191, 255, 0.05); border: 1px dashed #00bfff; padding: 12px; border-radius: 4px; font-size: 11px; margin-top: 10px; }
.analytics-item { margin-bottom: 12px; } .analytics-item:last-child { margin-bottom: 0; }
.analytics-label { color: #aaa; text-transform: uppercase; font-size: 10px; display: block; margin-bottom: 3px; }
.analytics-verdict { color: #ccc; font-style: italic; margin-top: 3px; }
.highlight { color: #00bfff; font-weight: bold; } .highlight-success { color: #5cb85c; font-weight: bold; }
.author-list { list-style: none; padding: 0; margin: 5px 0 0 0; }
.author-list li { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(255,255,255,0.05); padding: 2px 0; }
.badge-success { background: rgba(92, 184, 92, 0.2); color: #5cb85c; padding: 2px 6px; border-radius: 4px; font-size: 9px; }
.badge-fail { background: rgba(217, 83, 79, 0.2); color: #d9534f; padding: 2px 6px; border-radius: 4px; font-size: 9px; }

#confirm-dialog { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: #1a1a24; border: 1px solid #d9534f; padding: 25px; border-radius: 8px; z-index: 1005; text-align: center; width: 300px; }
#confirm-dialog h3 { margin-top: 0; color: #d9534f; font-size: 16px; }
.btn-c { padding: 8px 12px; border-radius: 4px; border: none; cursor: pointer; font-size: 12px; font-weight: bold; margin: 5px; width: 90%; }
.btn-c-save { background: #5cb85c; color: #fff; } .btn-c-discard { background: #d9534f; color: #fff; } .btn-c-cancel { background: #555; color: #fff; }

/* Progress Bar Styles */
.progress-container {
  width: 100%;
  height: 32px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid #f0ad4e;
  border-radius: 4px;
  position: relative;
  overflow: hidden;
  margin-top: 8px;
}
.progress-bar {
  height: 100%;
  background: rgba(240, 173, 78, 0.4);
  transition: width 0.3s ease;
}
.progress-text {
  position: absolute;
  top: 0; left: 0;
  width: 100%; height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: #fff;
  font-weight: bold;
  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.8);
}

/* Temporal Timeline Histogram */
.temporal-timeline {
  margin-top: 8px;
  background: rgba(0, 0, 0, 0.2);
  padding: 6px;
  border-radius: 4px;
  max-height: 120px;
  overflow-y: auto;
  border: 1px solid rgba(255,255,255,0.05);
}
.temporal-timeline::-webkit-scrollbar { width: 4px; }
.temporal-timeline::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.2); border-radius: 2px; }

.timeline-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 3px;
}
.timeline-row:last-child { margin-bottom: 0; }
.timeline-year {
  font-size: 9px;
  color: #888;
  width: 28px;
}
.timeline-bar-wrapper {
  flex: 1;
  background: rgba(255,255,255,0.05);
  height: 6px;
  border-radius: 3px;
  overflow: hidden;
}
.timeline-bar {
  background: #00bfff;
  height: 100%;
  border-radius: 3px;
  min-width: 2px;
}
.timeline-count {
  font-size: 9px;
  color: #ccc;
  width: 20px;
  text-align: right;
}

/* GhostHunter Resolution Styles */
.ghost-section {
  background: rgba(0, 191, 255, 0.04);
  border: 1px dashed rgba(0, 191, 255, 0.4);
  padding: 12px;
  border-radius: 6px;
  margin-top: 15px;
}
.ghost-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}
.ghost-title {
  color: #00bfff;
  font-weight: bold;
  font-size: 13px;
  text-transform: uppercase;
}
.ghost-badge {
  font-size: 9px;
  background: rgba(0, 191, 255, 0.15);
  color: #00bfff;
  padding: 2px 6px;
  border-radius: 4px;
  border: 1px solid rgba(0, 191, 255, 0.3);
}
.ghost-desc {
  font-size: 11px;
  color: #aaa;
  margin: 0 0 10px 0;
  line-height: 1.4;
}
.ghost-filters {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 10px;
  background: rgba(0, 0, 0, 0.2);
  padding: 8px;
  border-radius: 4px;
}
.ghost-check {
  font-size: 11px;
  color: #ddd;
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  text-transform: none;
  margin-bottom: 0;
}
.ghost-check input[type="checkbox"] {
  cursor: pointer;
}
.ghost-trigger-btn {
  width: 100%;
  border-color: #00bfff;
  color: #00bfff;
  padding: 8px;
  font-weight: bold;
}
.ghost-trigger-btn:hover:not(:disabled) {
  background: rgba(0, 191, 255, 0.15);
}
.ghost-progress-container {
  width: 100%;
  height: 28px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid #00bfff;
  border-radius: 4px;
  position: relative;
  overflow: hidden;
  margin-top: 10px;
}
.ghost-progress-bar {
  height: 100%;
  background: rgba(0, 191, 255, 0.35);
  transition: width 0.3s ease;
}
.ghost-progress-text {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  color: #fff;
  font-weight: bold;
  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.8);
  padding: 0 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ghost-alert {
  margin-top: 10px;
  padding: 8px;
  border-radius: 4px;
  font-size: 11px;
}
.ghost-alert-error {
  background: rgba(217, 83, 79, 0.15);
  border: 1px solid #d9534f;
  color: #f2dede;
}
.ghost-alert-info {
  background: rgba(0, 191, 255, 0.1);
  border: 1px solid #00bfff;
  color: #d9edf7;
}
.ghost-results {
  margin-top: 12px;
}
.ghost-results-header {
  font-size: 11px;
  font-weight: bold;
  color: #ccc;
  text-transform: uppercase;
  margin-bottom: 6px;
}
.ghost-card {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 6px;
  padding: 10px;
  margin-bottom: 10px;
}
.ghost-card-high {
  border-color: #5cb85c;
  background: rgba(92, 184, 92, 0.04);
}
.ghost-card-raw {
  border-color: rgba(255, 255, 255, 0.1);
  opacity: 0.8;
}
.ghost-card-top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}
.ghost-type-badge {
  font-size: 9px;
  font-weight: bold;
  padding: 2px 6px;
  border-radius: 3px;
}
.badge-doi {
  background: rgba(92, 184, 92, 0.2);
  color: #5cb85c;
  border: 1px solid rgba(92, 184, 92, 0.3);
}
.badge-text {
  background: rgba(0, 191, 255, 0.2);
  color: #00bfff;
  border: 1px solid rgba(0, 191, 255, 0.3);
}
.ghost-cite-badge {
  font-size: 9px;
  color: #aaa;
  background: rgba(255, 255, 255, 0.05);
  padding: 2px 6px;
  border-radius: 3px;
}
.ghost-conf-badge {
  font-size: 9px;
  padding: 2px 6px;
  border-radius: 3px;
  margin-left: auto;
  font-weight: bold;
}
.badge-high {
  background: rgba(92, 184, 92, 0.2);
  color: #5cb85c;
}
.badge-mod {
  background: rgba(240, 173, 78, 0.2);
  color: #f0ad4e;
}
.ghost-work-title {
  font-size: 12px;
  color: #fff;
  font-weight: bold;
  margin-bottom: 4px;
  line-height: 1.3;
}
.ghost-work-meta {
  font-size: 11px;
  color: #ccc;
  margin-bottom: 4px;
}
.ghost-work-link {
  font-size: 10px;
  margin-bottom: 8px;
}
.ghost-work-link a {
  color: #00bfff;
}
.ghost-apply-btn {
  width: 100%;
  padding: 6px 12px;
  background: rgba(92, 184, 92, 0.2);
  border: 1px solid #5cb85c;
  color: #5cb85c;
  border-radius: 4px;
  cursor: pointer;
  font-size: 11px;
  font-weight: bold;
  transition: background 0.2s ease;
}
.ghost-apply-btn:hover {
  background: rgba(92, 184, 92, 0.35);
  color: #fff;
}
.ghost-raw-title {
  font-size: 11px;
  color: #bbb;
  font-style: italic;
  line-height: 1.3;
}
.ghost-abort-note {
  font-size: 10px;
  color: #f0ad4e;
  margin-top: 4px;
  background: rgba(240, 173, 78, 0.1);
  padding: 4px 6px;
  border-radius: 3px;
}

.role-badge { padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold; }
.role-badge.true { background: rgba(255, 170, 0, 0.2); color: #ffaa00; border: 1px solid #ffaa00; }
.role-badge.unresonated { background: rgba(217, 83, 79, 0.2); color: #d9534f; border: 1px solid #d9534f; }
.role-badge.orthodox { background: rgba(0, 191, 255, 0.2); color: #00bfff; border: 1px solid #00bfff; }
.role-badge.peripheral { background: rgba(170, 170, 170, 0.2); color: #aaa; border: 1px solid #aaa; }


.readonly-title {
  font-size: 14px;
  font-weight: 700;
  color: #fff;
  line-height: 1.4;
  padding: 6px 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 4px;
}

.readonly-meta-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ro-cat-pill {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 4px;
  text-transform: uppercase;
  background: rgba(255, 255, 255, 0.08);
  color: #cbd5e1;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

.ro-cat-pill.cat-incose_source {
  background: rgba(0, 191, 255, 0.15);
  color: #7dd3fc;
  border-color: rgba(0, 191, 255, 0.45);
}

.ro-cat-pill.cat-assimilated_canon {
  background: rgba(92, 184, 92, 0.15);
  color: #86efac;
  border-color: rgba(92, 184, 92, 0.45);
}

.ro-year-pill {
  font-size: 10.5px;
  font-family: monospace;
  color: #aaa;
  background: rgba(255, 255, 255, 0.06);
  padding: 2px 6px;
  border-radius: 3px;
}

.switch-curator-link {
  margin-left: auto;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.45);
  color: #fbbf24;
  font-size: 10px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 4px;
  cursor: pointer;
}

.switch-curator-link:hover {
  background: rgba(245, 158, 11, 0.28);
  color: #fff;
}


.trace-translators-bar {
  margin-top: 8px;
}
.trace-translators-btn {
  width: 100%;
  padding: 7px 10px;
  background: rgba(20, 184, 166, 0.16);
  border: 1px solid rgba(20, 184, 166, 0.65);
  border-radius: 4px;
  color: #2dd4bf;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}
.trace-translators-btn:hover {
  background: rgba(20, 184, 166, 0.32);
  color: #fff;
}

</style>
