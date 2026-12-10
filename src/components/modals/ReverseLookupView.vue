<template>
  <section v-if="store.activeWorkspace === 'reverse'" class="reverse-workspace" id="reverse-lookup-view">
    <!-- Header & Sub-Tabs -->
    <div class="rl-header">
      <div class="rl-title-row">
        <div class="title-group">
          <h2>Reverse Lookup: Bottom-Up Translator Tracing</h2>
          <span class="rl-badge">Micro-Level Audit</span>
          <HelpTip term="reverseLookup" />
        </div>
        <div class="header-actions">
          <span class="scoring-pill" title="Controlled from Left Panel -> Structural Filters">
            Scoring: <b>{{ store.translatorScoringMode === 'harmonic' ? '⚖ Harmonic F1' : '⚡ Impact Resonance' }}</b>
          </span>
          <button
            type="button"
            class="icon-btn"
            :class="{ copied: linkCopied }"
            @click="copyReverseLink($event)"
            title="Copy direct link to this Reverse Lookup view (Shift+Click to include access key)"
          >
            {{ linkCopied ? '✓ Link' : '🔗 Share' }}
          </button>
        </div>
      </div>
      <p class="rl-subtitle">
        Start from a specific external publication, Work Group, scholar, reference list, or pair of ideas and trace which INCOSE Core papers act as <b>Verified Translators</b> (Env Out &ge; 2 &amp; Indep. Core In &ge; 2) versus <b>Isolated Citers</b>. Respects active Journal &amp; Year filters in the left panel.
      </p>

      <div class="rl-tabs" role="tablist">
        <div class="rl-tab-wrap" :class="{ active: store.reverseLookupTab === 'paper' }">
          <button type="button" class="rl-tab-btn" @click="store.reverseLookupTab = 'paper'">
            📄 1. Paper &rarr; Translators
          </button>
          <HelpTip term="reversePaper" />
        </div>

        <div class="rl-tab-wrap" :class="{ active: store.reverseLookupTab === 'author' }">
          <button type="button" class="rl-tab-btn" @click="store.reverseLookupTab = 'author'">
            👤 2. Author Aggregator
          </button>
          <HelpTip term="reverseAuthor" />
        </div>

        <div class="rl-tab-wrap" :class="{ active: store.reverseLookupTab === 'batch' }">
          <button type="button" class="rl-tab-btn" @click="store.reverseLookupTab = 'batch'">
            📋 3. Batch Bibliography Audit
          </button>
          <HelpTip term="reverseBatch" />
        </div>

        <div class="rl-tab-wrap" :class="{ active: store.reverseLookupTab === 'cocitation' }">
          <button type="button" class="rl-tab-btn" @click="store.reverseLookupTab = 'cocitation'">
            🔗 4. Co-Citation Bridges
          </button>
          <HelpTip term="cocitationBridge" />
        </div>

        <div
          v-if="store.userMode === 'curator'"
          class="rl-tab-wrap tab-curator"
          :class="{ active: store.reverseLookupTab === 'candidates' }"
        >
          <button type="button" class="rl-tab-btn" @click="store.reverseLookupTab = 'candidates'">
            🛠 5. Group Candidates
            <span v-if="candidateClusters.length > 0" class="tab-cnt-pill">{{ candidateClusters.length }}</span>
          </button>
          <HelpTip term="workGroupCandidateFinder" />
        </div>
      </div>

      <!-- Contextual 1-line Mode Explainer -->
      <div class="mode-guide-bar">
        <template v-if="store.reverseLookupTab === 'paper'">
          <span class="mg-tag">How to use:</span>
          Search an external work or saved <b>Work Group</b>, or tick <b>&ge; 2 checkboxes</b> to combine fragmented duplicates/reprints non-destructively (with sanity guardrails &amp; deduplicated translators).
        </template>
        <template v-else-if="store.reverseLookupTab === 'author'">
          <span class="mg-tag">How to use:</span>
          Enter a scholar's surname to merge all their scattered editions/books into one cumulative INCOSE reception profile, yearly citation curve, and ranked list of translators.
        </template>
        <template v-else-if="store.reverseLookupTab === 'batch'">
          <span class="mg-tag">How to use:</span>
          Paste a reference list from Obsidian/Word (one per line) to classify every citation as <b>Canon</b>, <b>Translated</b>, <b>Isolated only</b>, or <b>Blind Spot</b> — saved <b>Work Groups</b> are applied automatically.
        </template>
        <template v-else-if="store.reverseLookupTab === 'cocitation'">
          <span class="mg-tag">How to use:</span>
          Pick any two external sources (<b>Author</b>, <b>Paper</b>, or <b>Discipline</b>) as A and B to find rare INCOSE bridge papers citing <b>both</b> simultaneously — or confirm a structural hole (0 bridges).
        </template>
        <template v-else>
          <span class="mg-tag mg-curator">Curator Mass Audit:</span>
          Scans external works using inverse-guardrail signals (same DOI, normalized title, shared author, co-citing INCOSE overlap) to surface duplicate/reprint clusters ready to save as non-destructive <b>Work Groups</b>.
        </template>
      </div>
    </div>

    <!-- ====================================================== -->
    <!-- TAB 1: EXTERNAL PAPER / WORK GROUP -> CORE TRANSLATORS -->
    <!-- ====================================================== -->
    <div v-if="store.reverseLookupTab === 'paper'" class="rl-body split-layout">
      <!-- Left Column: Search, Multi-Select Grouping, Saved Work Groups -->
      <div class="rl-col-search">
        <div class="search-box">
          <input
            type="text"
            v-model="paperQuery"
            @input="onPaperQueryInput"
            @keyup.enter="runPaperSearch"
            placeholder="Search external work, Work Group, DOI, or W-ID..."
            class="rl-input"
          />
          <button v-if="paperQuery" type="button" class="clear-x" @click="clearPaperSearch" title="Clear">✖</button>
        </div>

        <div class="quick-examples">
          <span class="qe-lbl">Try:</span>
          <button type="button" class="qe-chip" @click="setPaperExample('Goffman')">Goffman</button>
          <button type="button" class="qe-chip" @click="setPaperExample('Weick')">Weick</button>
          <button type="button" class="qe-chip" @click="setPaperExample('Luhmann')">Luhmann</button>
          <button type="button" class="qe-chip" @click="setPaperExample('Snowden')">Snowden</button>
        </div>

        <!-- Multi-Select Action Bar (visible when >= 2 external nodes checked) -->
        <div v-if="multiSelectedIds.length >= 2" class="multi-select-bar">
          <div class="msb-top">
            <span class="msb-count">✓ {{ multiSelectedIds.length }} works selected</span>
            <button type="button" class="msb-clear" @click="multiSelectedIds = []">Clear</button>
          </div>
          <div class="msb-actions">
            <button
              type="button"
              class="msb-btn msb-temp"
              @click="analyzeSelectedTemporary"
              title="Immediately build a deduplicated translator & 2-hop report for these nodes without saving"
            >
              ⚡ Analyze Together (Temp)
            </button>
            <button
              type="button"
              class="msb-btn msb-save"
              @click="openCreateWorkGroupDialog(multiSelectedIds)"
              title="Run Sanity Guardrails and save as a persistent non-destructive Work Group"
            >
              💾 Save as Work Group...
            </button>
          </div>
        </div>
        <div v-else-if="multiSelectedIds.length === 1" class="multi-select-hint">
          <span>1 node checked — tick 1 more work to Analyze Together or Save as Work Group.</span>
          <button type="button" class="msb-clear" @click="multiSelectedIds = []">Clear</button>
        </div>

        <!-- Saved Work Groups Drawer -->
        <div class="saved-groups-box">
          <div class="sg-header" @click="isSavedGroupsOpen = !isSavedGroupsOpen">
            <span class="sg-title">
              📦 Saved Work Groups ({{ store.workGroups.length }})
              <HelpTip term="workGroups" />
            </span>
            <div class="sg-tools" @click.stop>
              <button
                v-if="store.workGroups.length > 0"
                type="button"
                class="sg-mini-btn"
                @click="exportWorkGroupsJson"
                title="Export saved Work Groups to standalone JSON"
              >
                ⬇ JSON
              </button>
              <button
                type="button"
                class="sg-mini-btn"
                @click="triggerWorkGroupsImport"
                title="Import Work Groups from JSON file"
              >
                ⬆ Import
              </button>
              <input
                ref="wgImportInput"
                type="file"
                accept="application/json"
                style="display: none;"
                @change="onWorkGroupsFileSelected"
              />
              <span class="sg-toggle">{{ isSavedGroupsOpen ? '▼' : '▶' }}</span>
            </div>
          </div>

          <div v-show="isSavedGroupsOpen" class="sg-list">
            <div v-if="store.workGroups.length === 0" class="sg-empty">
              No saved Work Groups yet. Tick &ge; 2 editions in the results below to combine duplicates/reprints non-destructively.
            </div>
            <div
              v-for="wg in store.workGroups"
              :key="wg.id"
              class="sg-row"
              :class="{ selected: activeSelection?.kind === 'saved_group' && activeSelection.groupId === wg.id }"
              @click="selectSavedWorkGroup(wg.id)"
            >
              <div class="sg-row-main">
                <div class="sg-row-title">{{ truncate(wg.title, 44) }}</div>
                <div class="sg-row-meta">
                  <span class="wg-pill">Work Group ({{ wg.memberIds.length }} nodes)</span>
                  <span v-if="wg.canonicalYear">{{ wg.canonicalYear }}</span>
                </div>
              </div>
              <div class="sg-row-btns" @click.stop>
                <button type="button" class="sg-icon-btn" @click="openEditWorkGroupDialog(wg)" title="Edit Work Group & Guardrails">✎</button>
                <button type="button" class="sg-icon-btn sg-del" @click="confirmUngroup(wg)" title="Ungroup (remove virtual group; underlying nodes remain intact)">✖</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Local Graph Matches -->
        <div class="results-header">
          <span>Matches ({{ matchedWorkGroupsInSearch.length + paperMatches.length }})</span>
          <button
            v-if="paperQuery.trim().length >= 3"
            type="button"
            class="oa-check-mini-btn"
            :disabled="isCheckingOpenAlex"
            @click="triggerOpenAlexCheck"
            title="Check this query directly in OpenAlex API to inspect global citations & Paper-Level Blind Spot"
          >
            {{ isCheckingOpenAlex ? 'Checking...' : '🌐 Check in OpenAlex' }}
          </button>
        </div>

        <div class="results-list">
          <!-- Matching Saved Work Groups surfaced right in search results -->
          <div
            v-for="gm in matchedWorkGroupsInSearch"
            :key="'search-wg-' + gm.workGroup.id"
            class="match-card wg-match-card"
            :class="{ selected: activeSelection?.kind === 'saved_group' && activeSelection.groupId === gm.workGroup.id }"
            @click="selectSavedWorkGroup(gm.workGroup.id)"
          >
            <div class="mc-title">📦 {{ gm.workGroup.title }}</div>
            <div class="mc-meta">
              <span class="wg-pill">Work Group ({{ gm.memberCount }} nodes)</span>
              <span v-if="gm.canonicalYear"> · Canonical: {{ gm.canonicalYear }}</span>
              <span v-if="gm.deduplicatedEdgesCount > 0"> · {{ gm.deduplicatedEdgesCount }} dup refs collapsed</span>
            </div>
            <div class="mc-badges">
              <span class="status-pill" :class="statusClass(gm.status)">{{ gm.status }}</span>
              <span class="mini-stat">Core Citers: <b>{{ gm.citingCoreCount }}</b></span>
              <span class="mini-stat stat-cyan" v-if="gm.verifiedTranslatorCount > 0">
                Translators: <b>{{ gm.verifiedTranslatorCount }}</b>
              </span>
            </div>
          </div>

          <!-- Individual External Works with Multi-Select Checkbox -->
          <div
            v-for="item in paperMatches"
            :key="item.node.id"
            class="match-card match-card-checkable"
            :class="{
              selected: activeSelection?.kind === 'paper' && activeSelection.nodeId === item.node.id,
              'is-checked': multiSelectedIds.includes(item.node.id)
            }"
            @click="selectPaper(item.node.id)"
          >
            <input
              type="checkbox"
              class="mc-checkbox"
              :value="item.node.id"
              v-model="multiSelectedIds"
              @click.stop
              title="Select for non-destructive multi-edition grouping"
            />
            <div class="mc-body">
              <div class="mc-title">{{ item.node.title }}</div>
              <div class="mc-meta">
                <span>{{ item.node.publicationYear || 'n.d.' }} · {{ shortAuthors(item.node.authors) }}</span>
                <span v-if="nodeToGroupTitle.has(item.node.id)" class="in-group-tag" :title="`Member of Work Group: ${nodeToGroupTitle.get(item.node.id)}`">
                  📦 In Group
                </span>
              </div>
              <div class="mc-badges">
                <span class="status-pill" :class="statusClass(item.status)">{{ item.status }}</span>
                <span class="mini-stat">Core Citers: <b>{{ item.citingCoreCount }}</b></span>
                <span class="mini-stat stat-cyan" v-if="item.verifiedTranslatorCount > 0">
                  Translators: <b>{{ item.verifiedTranslatorCount }}</b>
                </span>
              </div>
            </div>
          </div>

          <!-- Not Found / Paper-Level Blind Spot Assistant -->
          <div v-if="paperQuery.trim().length >= 3 && paperMatches.length === 0 && matchedWorkGroupsInSearch.length === 0" class="not-found-box">
            <div class="nf-title">🕳 Exact work not found in INCOSE local graph</div>
            <p class="nf-desc">
              No external node matched <code>{{ paperQuery }}</code> directly. You can inspect other works by this author below or verify this work in OpenAlex.
            </p>
            <button
              type="button"
              class="primary-action-btn oa-btn"
              :disabled="isCheckingOpenAlex"
              @click="triggerOpenAlexCheck"
            >
              {{ isCheckingOpenAlex ? 'Querying OpenAlex API...' : '🌐 Check in OpenAlex (Paper-Level Blind Spot)' }}
            </button>

            <div v-if="fallbackAuthorWorks.length > 0" class="fallback-author-block">
              <div class="fab-title">Other works by matching author in graph ({{ fallbackAuthorWorks.length }}):</div>
              <div
                v-for="fw in fallbackAuthorWorks"
                :key="fw.node.id"
                class="match-card compact-card"
                @click="selectPaper(fw.node.id)"
              >
                <div class="mc-title">{{ fw.node.title }}</div>
                <div class="mc-meta">{{ fw.node.publicationYear || 'n.d.' }} · {{ fw.citingCoreCount }} INCOSE cites ({{ fw.verifiedTranslatorCount }} translators)</div>
              </div>
            </div>
          </div>

          <div v-if="paperQuery.trim().length < 2 && paperMatches.length === 0 && matchedWorkGroupsInSearch.length === 0" class="empty-hint-box">
            Type an external book, paper title, author surname, or DOI to trace its INCOSE translators — or select a Saved Work Group above.
          </div>
        </div>

        <!-- OpenAlex Paper-Level Blind Spot Verification Card -->
        <div v-if="openAlexResult" class="oa-result-card">
          <div class="oa-card-header">
            <span>🌐 OpenAlex Verification</span>
            <button type="button" class="clear-x-inline" @click="openAlexResult = null">✖</button>
          </div>
          <div v-if="openAlexResult.error || openAlexResult.notFound" class="oa-msg">
            {{ openAlexResult.error || openAlexResult.message }}
          </div>
          <template v-else-if="openAlexResult.work">
            <div class="oa-work-title">{{ openAlexResult.work.title }}</div>
            <div class="oa-work-meta">
              {{ openAlexResult.work.year || 'n.d.' }} · {{ shortAuthors(openAlexResult.work.authors) }}
            </div>
            <div class="oa-kpi-row">
              <span class="oa-kpi">Global Citations: <b>{{ (openAlexResult.work.citedByCount || 0).toLocaleString() }}</b></span>
              <span class="oa-kpi" :class="openAlexResult.inLocalGraph ? 'kpi-green' : 'kpi-red'">
                {{ openAlexResult.inLocalGraph ? 'Present in INCOSE' : 'Blind Spot: 0 INCOSE refs' }}
              </span>
            </div>
            <div class="oa-tax" v-if="openAlexResult.work.domain !== 'Unknown'">
              <b>Taxonomy:</b> {{ openAlexResult.work.domain }} &rarr; {{ openAlexResult.work.field }}
              <span v-if="openAlexResult.work.subfield !== 'Unknown'"> &rarr; {{ openAlexResult.work.subfield }}</span>
            </div>
            <div class="oa-actions">
              <button
                v-if="openAlexResult.inLocalGraph && openAlexResult.localNode"
                type="button"
                class="mini-action-btn"
                @click="selectPaper(openAlexResult.localNode.id)"
              >
                Open Local Card &rarr;
              </button>
              <button
                v-if="openAlexResult.localSubfieldStats"
                type="button"
                class="mini-action-btn accent-btn"
                @click="jumpToSubfieldTranslators(openAlexResult.localSubfieldStats)"
                :title="`Filter dashboard to ${openAlexResult.localSubfieldStats.pathString} and open its INCOSE Domain Translators`"
              >
                🌉 Inspect {{ openAlexResult.localSubfieldStats.name }} Translators ({{ openAlexResult.localSubfieldStats.translatorCount }}) &rarr;
              </button>
            </div>
          </template>
        </div>
      </div>

      <!-- Right Column: Detailed Single Paper OR Non-Destructive Work Group Card -->
      <div class="rl-col-detail">
        <div v-if="!activeAnalysis" class="detail-placeholder">
          <div class="dp-icon">📄</div>
          <div class="dp-title">Select an external work or Work Group on the left</div>
          <p class="dp-sub">
            Inspect Verified Translators vs. Isolated Citers, 2-hop internal adoption across INCOSE, citation lag, 3D Translation Chain, and 1-click Obsidian Markdown / BibTeX export. Tick &ge; 2 works to aggregate duplicates or book editions non-destructively.
          </p>
        </div>

        <template v-else>
          <!-- Target Paper / Work Group Header Card -->
          <div class="detail-hero" :class="{ 'hero-workgroup': activeAnalysis.isWorkGroup }">
            <div class="hero-top">
              <span class="status-pill large-pill" :class="statusClass(activeAnalysis.status)">{{ activeAnalysis.status }}</span>
              <span v-if="activeAnalysis.isWorkGroup" class="wg-hero-badge">
                {{ activeAnalysis.isTemporary ? '⚡ Temporary Group' : '📦 Work Group' }} ({{ activeAnalysis.memberNodes.length }} nodes)
              </span>
              <span class="tax-crumb" v-if="activeAnalysis.targetNode.domain !== 'Unknown'">
                {{ activeAnalysis.targetNode.domain }} &rarr; {{ activeAnalysis.targetNode.field }}
                <template v-if="activeAnalysis.targetNode.subfield !== 'Unknown'"> &rarr; {{ activeAnalysis.targetNode.subfield }}</template>
              </span>

              <div class="hero-btns">
                <button
                  v-if="activeAnalysis.isWorkGroup && activeAnalysis.isTemporary"
                  type="button"
                  class="action-btn btn-save-wg"
                  @click="openCreateWorkGroupDialog(activeAnalysis.memberNodes.map(n => n.id))"
                >
                  💾 Save as Work Group...
                </button>
                <button
                  v-if="activeAnalysis.isWorkGroup && !activeAnalysis.isTemporary"
                  type="button"
                  class="action-btn"
                  @click="editCurrentSavedGroup"
                >
                  ✎ Edit Group
                </button>
                <button
                  v-if="activeAnalysis.isWorkGroup && !activeAnalysis.isTemporary"
                  type="button"
                  class="action-btn btn-danger-soft"
                  @click="ungroupCurrentSavedGroup"
                >
                  ✖ Ungroup
                </button>
                <button
                  type="button"
                  class="action-btn btn-3d"
                  :disabled="activeAnalysis.citingCoreCount === 0"
                  @click="showChainIn3D(activeAnalysis.chainSpec)"
                  title="Isolate [External Source(s) ➔ Core Translators ➔ 2-Hop Citing Core] in the 3D Graph"
                >
                  🧊 Show Chain in 3D
                </button>
                <button
                  type="button"
                  class="action-btn"
                  :class="{ copied: copiedKey === 'paper-md' }"
                  @click="copyExport('paper-md', formatPaperAnalysisToMarkdown(activeAnalysis, store.translatorScoringMode))"
                >
                  {{ copiedKey === 'paper-md' ? '✓ MD Copied' : '📋 Copy MD' }}
                </button>
                <button
                  type="button"
                  class="action-btn"
                  :class="{ copied: copiedKey === 'paper-bib' }"
                  @click="copyExport('paper-bib', formatNodesToBibtex([...(activeAnalysis.isWorkGroup ? activeAnalysis.memberNodes : [activeAnalysis.targetNode]), ...activeAnalysis.verifiedTranslators, ...activeAnalysis.isolatedCiters]))"
                >
                  {{ copiedKey === 'paper-bib' ? '✓ BibTeX' : '📚 BibTeX' }}
                </button>
              </div>
            </div>

            <h3 class="hero-title">
              {{ activeAnalysis.isWorkGroup ? activeAnalysis.workGroupTitle : activeAnalysis.targetNode.title }}
            </h3>

            <div class="hero-meta">
              <span><b>Authors:</b> {{ activeAnalysis.targetNode.authors || 'Unknown' }}</span>
              <span v-if="!activeAnalysis.isWorkGroup"><b>Year:</b> {{ activeAnalysis.targetYear || 'Unknown' }}</span>
              <span v-else>
                <b>Deduplicated Core Citers:</b> {{ activeAnalysis.citingCoreCount }}
                <span v-if="activeAnalysis.deduplicatedEdgesCount > 0" class="dedup-pill">
                  ({{ activeAnalysis.deduplicatedEdgesCount }} cross-edition dup refs collapsed)
                </span>
              </span>
              <a
                v-if="!activeAnalysis.isWorkGroup"
                class="ext-link"
                :href="nodeHref(activeAnalysis.targetNode)"
                target="_blank"
                rel="noopener noreferrer"
              >
                ↗ Open Source
              </a>
            </div>

            <div v-if="activeAnalysis.isWorkGroup && activeAnalysis.rationale" class="wg-rationale-note">
              <b>Rationale:</b> {{ activeAnalysis.rationale }}
            </div>

            <!-- Work Group Lag Mode Switcher & Guardrail/Members Bar -->
            <div v-if="activeAnalysis.isWorkGroup" class="wg-controls-strip">
              <div class="wg-lag-control">
                <span class="wgl-lbl">
                  Citation Lag Mode
                  <HelpTip term="workGroupLagMode" />:
                </span>
                <div class="wgl-toggle">
                  <button
                    type="button"
                    class="mini-tab"
                    :class="{ active: activeLagMode === 'canonical' }"
                    @click="setActiveLagMode('canonical')"
                    :title="`Compute lag from Canonical / Original Year (${activeAnalysis.effectiveCanonicalYear || 'earliest'})`"
                  >
                    Canonical Year ({{ activeAnalysis.effectiveCanonicalYear || 'Earliest' }})
                  </button>
                  <button
                    type="button"
                    class="mini-tab"
                    :class="{ active: activeLagMode === 'exact_edition' }"
                    @click="setActiveLagMode('exact_edition')"
                    title="Compute lag from the exact edition year cited by each INCOSE paper (earliest cited if a paper cites multiple editions)"
                  >
                    Exact Cited Edition
                  </button>
                </div>
                <label v-if="activeLagMode === 'canonical'" class="inline-year-edit" title="Override canonical year for lag calculation">
                  <span>Year:</span>
                  <input
                    type="number"
                    class="tiny-year-input"
                    :value="activeCanonicalYearOverride ?? activeAnalysis.effectiveCanonicalYear"
                    @change="onCanonicalYearQuickChange($event.target.value)"
                    min="1800"
                    max="2035"
                  />
                </label>
              </div>

              <button
                type="button"
                class="members-toggle-btn"
                @click="showGroupedMembers = !showGroupedMembers"
              >
                {{ showGroupedMembers ? '▼ Hide' : '▶ Show' }} {{ activeAnalysis.memberStats.length }} Grouped Source Nodes
                <span v-if="activeAnalysis.guardrails?.hasWarnings" class="warn-dot" title="Sanity Guardrail warnings noted">⚠️</span>
              </button>
            </div>

            <!-- Expandable Provenance List of Grouped Source Nodes -->
            <div v-if="activeAnalysis.isWorkGroup && showGroupedMembers" class="wg-members-drawer">
              <div v-if="activeAnalysis.guardrails?.hasWarnings" class="wg-inline-warns">
                <span v-for="w in activeAnalysis.guardrails.warnings" :key="w.code" class="wi-chip" :title="w.message">
                  ⚠️ {{ w.title }}
                </span>
                <HelpTip term="workGroupGuardrails" />
              </div>
              <table class="wg-mini-table">
                <thead>
                  <tr>
                    <th>Year</th>
                    <th>Type</th>
                    <th>Original Node Title</th>
                    <th>ID / DOI</th>
                    <th class="num-col">Citers</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="ms in activeAnalysis.memberStats" :key="ms.node.id">
                    <td class="mono-col">{{ ms.year || 'n.d.' }}</td>
                    <td><span class="pt-mini">{{ ms.pubType }}</span></td>
                    <td>
                      <span class="member-jump" @click="selectPaper(ms.node.id)" title="Inspect this individual edition alone">
                        {{ ms.node.title }}
                      </span>
                    </td>
                    <td class="mono-col">
                      <a :href="nodeHref(ms.node)" target="_blank" rel="noopener noreferrer">
                        {{ ms.doi || String(ms.node.id).replace(/^https?:\/\/openalex\.org\//i, '') }}
                      </a>
                    </td>
                    <td class="num-col"><b>{{ ms.citingCoreCount }}</b></td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- 5 KPI Strip -->
            <div class="kpi-strip">
              <div class="kpi-tile">
                <span class="kt-lbl">Verified Translators</span>
                <span class="kt-val val-cyan">{{ activeAnalysis.verifiedTranslators.length }}</span>
              </div>
              <div class="kpi-tile">
                <span class="kt-lbl">Isolated Citers</span>
                <span class="kt-val val-muted">{{ activeAnalysis.isolatedCiters.length }}</span>
              </div>
              <div class="kpi-tile">
                <span class="kt-lbl">2-Hop Core Adoption</span>
                <span class="kt-val val-green">{{ activeAnalysis.secondHopCoreNodes.length }}</span>
              </div>
              <div class="kpi-tile">
                <span class="kt-lbl">Citation Span</span>
                <span class="kt-val">
                  {{ activeAnalysis.firstCitingYear ? `${activeAnalysis.firstCitingYear}–${activeAnalysis.lastCitingYear}` : '—' }}
                </span>
              </div>
              <div class="kpi-tile">
                <span class="kt-lbl">Median Lag</span>
                <span class="kt-val val-amber">
                  {{ activeAnalysis.lagStats.median !== null ? activeAnalysis.lagStats.median.toFixed(1) + ' yrs' : 'N/A' }}
                </span>
              </div>
            </div>
          </div>

          <!-- Visual 2-Hop Chain Summary Bar -->
          <div class="chain-flow-bar">
            <div class="cfb-node cfb-ext">
              <span class="cfb-step">Tier 1: External</span>
              <b>{{ activeAnalysis.isWorkGroup ? `${activeAnalysis.memberNodes.length} grouped nodes` : '1 work' }}</b>
              ({{ activeAnalysis.targetYear || 'n.d.' }})
            </div>
            <span class="cfb-arrow">&larr;</span>
            <div class="cfb-node cfb-tr">
              <span class="cfb-step">Tier 2: INCOSE Translators</span>
              <b>{{ activeAnalysis.verifiedTranslators.length }} verified</b> (+ {{ activeAnalysis.isolatedCiters.length }} isolated)
            </div>
            <span class="cfb-arrow">&larr;</span>
            <div class="cfb-node cfb-hop2">
              <span class="cfb-step">Tier 3: 2-Hop Core Adoption</span>
              <b>{{ activeAnalysis.secondHopCoreNodes.length }} independent papers</b>
            </div>
          </div>

          <!-- Section A: Verified Translators -->
          <div class="detail-section">
            <div class="ds-header">
              <h4 class="ds-title title-cyan">
                ◆ Verified Translators ({{ activeAnalysis.verifiedTranslators.length }})
              </h4>
              <span class="ds-hint">Env Out &ge; 2 &amp; Indep. Core In &ge; 2 (deduplicated, self-citations excluded)</span>
            </div>

            <div v-if="activeAnalysis.verifiedTranslators.length === 0" class="ds-empty">
              No verified INCOSE Translators cite this work yet (only isolated mentions or zero citations).
            </div>
            <div v-else class="paper-list">
              <div
                v-for="tr in activeAnalysis.verifiedTranslators"
                :key="tr.node.id"
                class="core-paper-row row-verified"
              >
                <div class="cpr-main">
                  <div class="cpr-title" @click="inspectCoreNode(tr.node.id)">{{ tr.node.title }}</div>
                  <div class="cpr-meta">
                    {{ tr.year || 'n.d.' }} · {{ shortAuthors(tr.node.authors) }}
                    <span v-if="tr.lag !== null" class="lag-tag">Lag: {{ tr.lag }}y</span>
                    <span v-if="tr.citedMemberCount && tr.citedMemberCount > 1" class="multi-cite-tag" title="This core paper cited multiple editions in the Work Group and is counted once">
                      (cited {{ tr.citedMemberCount }} editions → counted 1×)
                    </span>
                  </div>
                  <div v-if="tr.downstreamCount > 0" class="downstream-preview">
                    <span class="dp-lbl">2-Hop cited by ({{ tr.downstreamCount }}):</span>
                    <span
                      v-for="dn in tr.downstreamCiters.slice(0, 3)"
                      :key="dn.id"
                      class="dp-chip"
                      @click="inspectCoreNode(dn.id)"
                      :title="dn.title"
                    >
                      {{ shortFirstAuthor(dn.authors) }} ({{ dn.publicationYear || 'n.d.' }})
                    </span>
                    <span v-if="tr.downstreamCount > 3" class="dp-more">+{{ tr.downstreamCount - 3 }} more</span>
                  </div>
                </div>
                <div class="cpr-metrics">
                  <span class="metric-pill pill-score" title="Translator Score">★ {{ tr.score }}</span>
                  <span class="metric-pill pill-in" title="Independent INCOSE citations (no shared co-authors)">Indep: {{ tr.cInIndep }}</span>
                  <span class="metric-pill pill-env" title="Total external references">Env: {{ tr.eOut }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Section B: Isolated Citers -->
          <div class="detail-section">
            <div class="ds-header">
              <h4 class="ds-title title-muted">
                ● Isolated Citers ({{ activeAnalysis.isolatedCiters.length }})
              </h4>
              <span class="ds-hint">Indep. Core In &lt; 2 — mentions that did not yet spread through the INCOSE core</span>
            </div>
            <div v-if="activeAnalysis.isolatedCiters.length === 0" class="ds-empty">
              None — every INCOSE paper citing this source is a Verified Translator.
            </div>
            <div v-else class="paper-list compact-list">
              <div
                v-for="ic in activeAnalysis.isolatedCiters.slice(0, 40)"
                :key="ic.node.id"
                class="core-paper-row row-isolated"
              >
                <div class="cpr-main">
                  <div class="cpr-title" @click="inspectCoreNode(ic.node.id)">{{ ic.node.title }}</div>
                  <div class="cpr-meta">
                    {{ ic.year || 'n.d.' }} · {{ shortAuthors(ic.node.authors) }}
                    <span v-if="ic.lag !== null" class="lag-tag">Lag: {{ ic.lag }}y</span>
                    <span v-if="ic.citedMemberCount && ic.citedMemberCount > 1" class="multi-cite-tag">
                      ({{ ic.citedMemberCount }} editions → 1×)
                    </span>
                  </div>
                </div>
                <div class="cpr-metrics">
                  <span class="metric-pill pill-muted">Indep: {{ ic.cInIndep }}</span>
                  <span class="metric-pill pill-env">Env: {{ ic.eOut }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Section C: Other Works by Same Author in Local Graph (with quick Group / Add button) -->
          <div v-if="activeAnalysis.otherAuthorWorks.length > 0" class="detail-section">
            <div class="ds-header">
              <h4 class="ds-title">📚 Other Works by This Author in Graph ({{ activeAnalysis.otherAuthorWorks.length }})</h4>
              <span class="ds-hint">Click to open, or click "+ Group" to combine with the current work</span>
            </div>
            <div class="other-works-grid">
              <div
                v-for="ow in activeAnalysis.otherAuthorWorks"
                :key="ow.node.id"
                class="other-work-chip"
                @click="selectPaper(ow.node.id)"
                :title="ow.node.title"
              >
                <div class="ow-top">
                  <span class="ow-title">{{ truncate(ow.node.title, 44) }}</span>
                  <button
                    type="button"
                    class="ow-add-btn"
                    @click.stop="quickAddToCurrentGroup(ow.node.id)"
                    title="Combine this edition with the currently viewed work(s)"
                  >
                    + Group
                  </button>
                </div>
                <span class="ow-meta">{{ ow.node.publicationYear || 'n.d.' }} · {{ ow.citingCoreCount }} cites</span>
              </div>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- ====================================================== -->
    <!-- TAB 2: AUTHOR-LEVEL TRANSLATOR AGGREGATOR              -->
    <!-- ====================================================== -->
    <div v-else-if="store.reverseLookupTab === 'author'" class="rl-body single-col-body">
      <div class="author-search-bar">
        <input
          type="text"
          v-model="authorQuery"
          @keyup.enter="runAuthorAggregation"
          placeholder="Enter external scholar surname (e.g. Goffman, Weick, Orlikowski, Snowden, Bucciarelli)..."
          class="rl-input"
        />
        <button type="button" class="primary-action-btn" @click="runAuthorAggregation">
          Aggregate Author
        </button>
      </div>

      <div class="quick-examples">
        <span class="qe-lbl">Sociology / STS / Complexity Scholars:</span>
        <button v-for="name in sampleScholars" :key="name" type="button" class="qe-chip" @click="pickSampleAuthor(name)">
          {{ name }}
        </button>
      </div>

      <div v-if="!authorAnalysis" class="detail-placeholder">
        <div class="dp-icon">👤</div>
        <div class="dp-title">Author-Level Translator Aggregator</div>
        <p class="dp-sub">
          Merges all editions, books, and articles by an external scholar across the environment into a single INCOSE reception profile: top translators, annual citation trajectory, and 3D bridge chain.
        </p>
      </div>

      <template v-else>
        <div class="detail-hero">
          <div class="hero-top">
            <h3 class="hero-title" style="margin: 0;">Author Profile: {{ authorAnalysis.authorQuery }}</h3>
            <div class="hero-btns">
              <button
                type="button"
                class="action-btn btn-3d"
                :disabled="authorAnalysis.uniqueCitingCore === 0"
                @click="showChainIn3D(authorAnalysis.chainSpec)"
              >
                🧊 Show Author Chain in 3D
              </button>
              <button
                type="button"
                class="action-btn"
                :class="{ copied: copiedKey === 'author-md' }"
                @click="copyExport('author-md', formatAuthorAnalysisToMarkdown(authorAnalysis, store.translatorScoringMode))"
              >
                {{ copiedKey === 'author-md' ? '✓ MD Copied' : '📋 Copy MD' }}
              </button>
              <button
                type="button"
                class="action-btn"
                :class="{ copied: copiedKey === 'author-bib' }"
                @click="copyExport('author-bib', formatNodesToBibtex([...authorAnalysis.verifiedTranslators, ...authorAnalysis.matchedWorks.slice(0, 15)]))"
              >
                {{ copiedKey === 'author-bib' ? '✓ BibTeX' : '📚 BibTeX' }}
              </button>
            </div>
          </div>

          <div class="kpi-strip">
            <div class="kpi-tile">
              <span class="kt-lbl">Matched Works</span>
              <span class="kt-val">{{ authorAnalysis.totalWorks }}</span>
            </div>
            <div class="kpi-tile">
              <span class="kt-lbl">Total INCOSE Citations</span>
              <span class="kt-val">{{ authorAnalysis.totalCitations }}</span>
            </div>
            <div class="kpi-tile">
              <span class="kt-lbl">Verified Translators</span>
              <span class="kt-val val-cyan">{{ authorAnalysis.verifiedTranslators.length }}</span>
            </div>
            <div class="kpi-tile">
              <span class="kt-lbl">Isolated Citers</span>
              <span class="kt-val val-muted">{{ authorAnalysis.isolatedCiters.length }}</span>
            </div>
            <div class="kpi-tile">
              <span class="kt-lbl">Span &amp; Median Lag</span>
              <span class="kt-val val-amber">
                {{ authorAnalysis.firstCitingYear ? `${authorAnalysis.firstCitingYear}–${authorAnalysis.lastCitingYear}` : '—' }}
                <small v-if="authorAnalysis.lagStats.median !== null"> ({{ authorAnalysis.lagStats.median.toFixed(0) }}y)</small>
              </span>
            </div>
          </div>
        </div>

        <!-- Yearly Citation Bar Chart -->
        <div v-if="authorAnalysis.yearlyTimeline.length > 0" class="detail-section">
          <div class="ds-header">
            <h4 class="ds-title">📈 Citations to {{ authorAnalysis.authorQuery }} in INCOSE by Year</h4>
          </div>
          <div class="mini-bars-row">
            <div
              v-for="pt in authorAnalysis.yearlyTimeline"
              :key="pt.year"
              class="mini-bar-col"
              :title="`${pt.year}: ${pt.count} citation(s)`"
            >
              <span class="mb-cnt">{{ pt.count }}</span>
              <div class="mb-track">
                <div class="mb-fill" :style="{ height: Math.max(8, (pt.count / authorMaxYearCount) * 100) + '%' }"></div>
              </div>
              <span class="mb-yr">{{ String(pt.year).slice(-2) }}</span>
            </div>
          </div>
        </div>

        <div class="two-col-grid">
          <div class="detail-section">
            <div class="ds-header">
              <h4 class="ds-title title-cyan">◆ Top INCOSE Translators ({{ authorAnalysis.verifiedTranslators.length }})</h4>
              <span class="ds-hint">+ {{ authorAnalysis.isolatedCiters.length }} isolated citers</span>
            </div>
            <div v-if="authorAnalysis.verifiedTranslators.length === 0" class="ds-empty">
              No verified translators found for this author in current scope.
            </div>
            <div v-else class="paper-list">
              <div
                v-for="tr in authorAnalysis.verifiedTranslators"
                :key="tr.node.id"
                class="core-paper-row row-verified"
              >
                <div class="cpr-main">
                  <div class="cpr-title" @click="inspectCoreNode(tr.node.id)">{{ tr.node.title }}</div>
                  <div class="cpr-meta">{{ tr.year || 'n.d.' }} · {{ shortAuthors(tr.node.authors) }}</div>
                  <div class="cpr-works-cited" :title="tr.citedWorkTitles.join(' | ')">
                    Cites {{ tr.authorWorksCited }} work(s): {{ truncate(tr.citedWorkTitles[0], 55) }}<span v-if="tr.authorWorksCited > 1"> +{{ tr.authorWorksCited - 1 }}</span>
                  </div>
                </div>
                <div class="cpr-metrics">
                  <span class="metric-pill pill-score">★ {{ tr.score }}</span>
                  <span class="metric-pill pill-in">Indep: {{ tr.cInIndep }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="detail-section">
            <div class="ds-header">
              <h4 class="ds-title">📚 Matched Works in Environment ({{ authorAnalysis.matchedWorks.length }})</h4>
              <span class="ds-hint">Click any work to inspect its full 2-hop card</span>
            </div>
            <div v-if="authorAnalysis.matchedWorks.length === 0" class="ds-empty">
              No external works by "{{ authorAnalysis.authorQuery }}" found in the graph.
            </div>
            <div v-else class="paper-list">
              <div
                v-for="w in authorAnalysis.matchedWorks"
                :key="w.node.id"
                class="core-paper-row row-clickable"
                @click="openPaperFromOtherTab(w.node.id)"
              >
                <div class="cpr-main">
                  <div class="cpr-title">{{ w.node.title }}</div>
                  <div class="cpr-meta">{{ w.node.publicationYear || 'n.d.' }} · {{ shortAuthors(w.node.authors) }}</div>
                </div>
                <div class="cpr-metrics">
                  <span class="status-pill" :class="statusClass(w.status)">{{ w.status }}</span>
                  <span class="metric-pill pill-in">{{ w.citingCoreCount }} cites</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- ====================================================== -->
    <!-- TAB 3: BATCH BIBLIOGRAPHY AUDIT (WORK GROUP AWARE)     -->
    <!-- ====================================================== -->
    <div v-else-if="store.reverseLookupTab === 'batch'" class="rl-body single-col-body">
      <div class="batch-input-panel">
        <div class="bip-header">
          <span class="bip-title">
            Paste Reference List (one per line — Obsidian bullets, APA/IEEE, DOIs)
            <span v-if="store.workGroups.length > 0" class="wg-active-note">
              · 📦 {{ store.workGroups.length }} Saved Work Group(s) active
            </span>
          </span>
          <label class="oa-fallback-check">
            <input type="checkbox" v-model="batchUseOpenAlex" :disabled="isBatchAuditing" />
            <span>Enable OpenAlex API fallback for unmatched lines (Stage 3)</span>
          </label>
        </div>

        <textarea
          v-model="batchInputText"
          class="batch-textarea"
          rows="6"
          placeholder="- Goffman, E. (1959). The Presentation of Self in Everyday Life.&#10;- Weick, K. E. (1995). Sensemaking in Organizations.&#10;- Snowden, D. J., & Boone, M. E. (2007). A Leader's Framework for Decision Making.&#10;- 10.1002/sys.21466"
          :disabled="isBatchAuditing"
        ></textarea>

        <div class="bip-actions">
          <button
            type="button"
            class="primary-action-btn"
            :disabled="isBatchAuditing || !batchInputText.trim()"
            @click="runBatchAudit"
          >
            {{ isBatchAuditing ? `Auditing (${batchProgress.percent}%)...` : '▶ Run 3-Stage Bibliography Audit' }}
          </button>
          <button type="button" class="action-btn" @click="loadSampleBatch" :disabled="isBatchAuditing">
            Load Sample List
          </button>
          <button
            v-if="batchRows.length > 0"
            type="button"
            class="action-btn"
            :class="{ copied: copiedKey === 'batch-md' }"
            @click="copyExport('batch-md', formatBatchAuditToMarkdown(batchRows))"
          >
            {{ copiedKey === 'batch-md' ? '✓ Table Copied (MD)' : '📋 Copy Table (MD)' }}
          </button>
          <button
            v-if="batchRows.length > 0"
            type="button"
            class="action-btn"
            :class="{ copied: copiedKey === 'batch-bib' }"
            @click="copyExport('batch-bib', formatNodesToBibtex(batchExportNodes))"
          >
            {{ copiedKey === 'batch-bib' ? '✓ Translators BibTeX' : '📚 Copy Top Translators (BibTeX)' }}
          </button>
        </div>

        <div v-if="isBatchAuditing" class="batch-progress-bar">
          <div class="bpb-fill" :style="{ width: batchProgress.percent + '%' }"></div>
          <span class="bpb-text">{{ batchProgress.message }}</span>
        </div>
      </div>

      <!-- Summary Strip for Batch Results -->
      <div v-if="batchRows.length > 0" class="kpi-strip">
        <div class="kpi-tile">
          <span class="kt-lbl">Total References</span>
          <span class="kt-val">{{ batchRows.length }}</span>
        </div>
        <div class="kpi-tile">
          <span class="kt-lbl">Canon / Translated</span>
          <span class="kt-val val-green">{{ batchSummary.translatedOrCanon }}</span>
        </div>
        <div class="kpi-tile">
          <span class="kt-lbl">Isolated Only</span>
          <span class="kt-val val-amber">{{ batchSummary.isolated }}</span>
        </div>
        <div class="kpi-tile">
          <span class="kt-lbl">Blind Spots (0 refs)</span>
          <span class="kt-val val-red">{{ batchSummary.blindSpots }}</span>
        </div>
      </div>

      <!-- Audit Results Table -->
      <div v-if="batchRows.length > 0" class="batch-table-wrap">
        <table class="batch-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Input Reference</th>
              <th>Matched Local Node / Work Group (Manual Override)</th>
              <th>Match</th>
              <th>INCOSE Status</th>
              <th class="num-col">Citers</th>
              <th class="num-col">Lag</th>
              <th>Top INCOSE Translators</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, idx) in batchRows" :key="row.lineIndex">
              <td class="num-col">{{ row.lineIndex }}</td>
              <td class="ref-cell" :title="row.rawLine">
                {{ truncate(row.rawLine, 85) }}
              </td>
              <td class="match-cell">
                <div v-if="row.matchedWorkGroup" class="matched-wg-badge" @click="openWorkGroupFromBatch(row.matchedWorkGroup.id)">
                  📦 Work Group: {{ truncate(row.matchedWorkGroup.title, 52) }} ({{ row.matchedWorkGroup.memberCount }} nodes)
                </div>
                <div v-else-if="row.matchedNode" class="matched-link" @click="openPaperFromOtherTab(row.matchedNode.id)">
                  {{ truncate(row.matchedNode.title, 62) }} ({{ row.matchedNode.publicationYear || 'n.d.' }})
                </div>
                <div v-else-if="row.openAlexWork" class="oa-blind-info">
                  🌐 {{ truncate(row.openAlexWork.title, 56) }} ({{ row.openAlexWork.citedByCount.toLocaleString() }} global cites · {{ row.openAlexWork.subfield }})
                </div>
                <div v-else class="unmatched-lbl">No local match</div>

                <select
                  v-if="row.candidates && row.candidates.length > 0"
                  class="override-select"
                  :value="row.matchedNode ? row.matchedNode.id : ''"
                  @change="handleBatchOverride(idx, $event.target.value)"
                  title="Manually correct the matched node in the local graph"
                >
                  <option value="">— Treat as Blind Spot (No match) —</option>
                  <option v-for="c in row.candidates" :key="c.node.id" :value="c.node.id">
                    {{ truncate(c.node.title, 52) }} ({{ c.node.publicationYear || 'n.d.' }})
                  </option>
                </select>
              </td>
              <td>
                <span class="conf-pill" :class="confClass(row.confidence)" :title="row.matchMethod">
                  {{ row.confidence }}
                </span>
              </td>
              <td>
                <span class="status-pill" :class="statusClass(row.status)">{{ row.status }}</span>
              </td>
              <td class="num-col">
                <b>{{ row.citingCoreCount }}</b>
                <span v-if="row.verifiedTranslatorCount > 0" class="tr-sub"> ({{ row.verifiedTranslatorCount }}◆)</span>
              </td>
              <td class="num-col">
                {{ row.medianLag !== null && row.medianLag !== undefined ? row.medianLag.toFixed(1) + 'y' : '—' }}
              </td>
              <td class="translators-cell">
                <template v-if="row.topTranslators && row.topTranslators.length > 0">
                  <span
                    v-for="t in row.topTranslators"
                    :key="t.node.id"
                    class="dp-chip"
                    @click="inspectCoreNode(t.node.id)"
                    :title="t.node.title"
                  >
                    {{ shortFirstAuthor(t.node.authors) }} ({{ t.year || 'n.d.' }})
                  </span>
                </template>
                <span v-else class="muted-dash">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ====================================================== -->
    <!-- TAB 4: CO-CITATION BRIDGE FINDER                       -->
    <!-- ====================================================== -->
    <div v-else-if="store.reverseLookupTab === 'cocitation'" class="rl-body single-col-body">
      <div class="cocite-builder">
        <!-- Source A -->
        <div class="cocite-card card-a">
          <div class="cc-head">
            <span class="cc-badge badge-a">Source A</span>
            <div class="cc-kind-tabs">
              <button type="button" class="mini-tab" :class="{ active: sourceA.kind === 'author' }" @click="setSourceKind('A', 'author')">Author</button>
              <button type="button" class="mini-tab" :class="{ active: sourceA.kind === 'paper' }" @click="setSourceKind('A', 'paper')">Paper</button>
              <button type="button" class="mini-tab" :class="{ active: sourceA.kind === 'discipline' }" @click="setSourceKind('A', 'discipline')">Discipline</button>
            </div>
          </div>

          <template v-if="sourceA.kind === 'author'">
            <input type="text" v-model="sourceA.query" placeholder="Author surname (e.g. Snowden, Goffman, Weick)..." class="rl-input" />
          </template>
          <template v-else-if="sourceA.kind === 'paper'">
            <input type="text" v-model="sourceA.searchText" @input="searchCoCitePaper('A')" placeholder="Search external paper A..." class="rl-input" />
            <div v-if="sourceA.selectedLabel" class="selected-pill">✓ {{ truncate(sourceA.selectedLabel, 60) }}</div>
            <div v-if="sourceA.suggestions.length > 0" class="mini-suggestions">
              <div
                v-for="s in sourceA.suggestions"
                :key="s.node.id"
                class="ms-item"
                @click="pickCoCitePaper('A', s.node)"
              >
                {{ truncate(s.node.title, 60) }} ({{ s.node.publicationYear || 'n.d.' }}) · {{ s.citingCoreCount }} cites
              </div>
            </div>
          </template>
          <template v-else>
            <input type="text" v-model="sourceA.discFilter" placeholder="Filter discipline (e.g. Sociology, Psychology)..." class="rl-input" style="margin-bottom: 5px;" />
            <select v-model="sourceA.pathString" class="rl-select">
              <option value="">— Select OpenAlex Domain / Field / Subfield —</option>
              <option v-for="d in filteredDiscA" :key="d.pathString" :value="d.pathString">
                [{{ d.level }}] {{ d.pathString }} ({{ d.count }} works)
              </option>
            </select>
          </template>
        </div>

        <div class="cocite-intersect">∩</div>

        <!-- Source B -->
        <div class="cocite-card card-b">
          <div class="cc-head">
            <span class="cc-badge badge-b">Source B</span>
            <div class="cc-kind-tabs">
              <button type="button" class="mini-tab" :class="{ active: sourceB.kind === 'author' }" @click="setSourceKind('B', 'author')">Author</button>
              <button type="button" class="mini-tab" :class="{ active: sourceB.kind === 'paper' }" @click="setSourceKind('B', 'paper')">Paper</button>
              <button type="button" class="mini-tab" :class="{ active: sourceB.kind === 'discipline' }" @click="setSourceKind('B', 'discipline')">Discipline</button>
            </div>
          </div>

          <template v-if="sourceB.kind === 'author'">
            <input type="text" v-model="sourceB.query" placeholder="Author surname (e.g. Simon, Checkland, Luhmann)..." class="rl-input" />
          </template>
          <template v-else-if="sourceB.kind === 'paper'">
            <input type="text" v-model="sourceB.searchText" @input="searchCoCitePaper('B')" placeholder="Search external paper B..." class="rl-input" />
            <div v-if="sourceB.selectedLabel" class="selected-pill">✓ {{ truncate(sourceB.selectedLabel, 60) }}</div>
            <div v-if="sourceB.suggestions.length > 0" class="mini-suggestions">
              <div
                v-for="s in sourceB.suggestions"
                :key="s.node.id"
                class="ms-item"
                @click="pickCoCitePaper('B', s.node)"
              >
                {{ truncate(s.node.title, 60) }} ({{ s.node.publicationYear || 'n.d.' }}) · {{ s.citingCoreCount }} cites
              </div>
            </div>
          </template>
          <template v-else>
            <input type="text" v-model="sourceB.discFilter" placeholder="Filter discipline (e.g. Control and Systems Engineering)..." class="rl-input" style="margin-bottom: 5px;" />
            <select v-model="sourceB.pathString" class="rl-select">
              <option value="">— Select OpenAlex Domain / Field / Subfield —</option>
              <option v-for="d in filteredDiscB" :key="d.pathString" :value="d.pathString">
                [{{ d.level }}] {{ d.pathString }} ({{ d.count }} works)
              </option>
            </select>
          </template>
        </div>
      </div>

      <div class="cocite-run-row">
        <button type="button" class="primary-action-btn" @click="runCoCitationSearch">
          🔗 Find Co-Citation Bridges (A ∩ B)
        </button>
        <template v-if="coCitationResult">
          <button
            type="button"
            class="action-btn btn-3d"
            :disabled="coCitationResult.totalBridges === 0"
            @click="showChainIn3D(coCitationResult.chainSpec)"
          >
            🧊 Show Co-Citation Bridge in 3D
          </button>
          <button
            type="button"
            class="action-btn"
            :class="{ copied: copiedKey === 'cocite-md' }"
            @click="copyExport('cocite-md', formatCoCitationToMarkdown(coCitationResult, store.translatorScoringMode))"
          >
            {{ copiedKey === 'cocite-md' ? '✓ MD Copied' : '📋 Copy MD' }}
          </button>
          <button
            type="button"
            class="action-btn"
            :class="{ copied: copiedKey === 'cocite-bib' }"
            @click="copyExport('cocite-bib', formatNodesToBibtex([...coCitationResult.verifiedBridges, ...coCitationResult.isolatedBridges]))"
          >
            {{ copiedKey === 'cocite-bib' ? '✓ BibTeX' : '📚 BibTeX' }}
          </button>
        </template>
      </div>

      <div v-if="coCitationResult" class="detail-section" style="flex: 1; display: flex; flex-direction: column; min-height: 0;">
        <div class="kpi-strip" style="margin-bottom: 10px;">
          <div class="kpi-tile">
            <span class="kt-lbl">Source A Pool</span>
            <span class="kt-val val-amber">{{ coCitationResult.sourceACount }} works</span>
          </div>
          <div class="kpi-tile">
            <span class="kt-lbl">Source B Pool</span>
            <span class="kt-val val-red">{{ coCitationResult.sourceBCount }} works</span>
          </div>
          <div class="kpi-tile">
            <span class="kt-lbl">Verified Bridge Translators</span>
            <span class="kt-val val-cyan">{{ coCitationResult.verifiedBridges.length }}</span>
          </div>
          <div class="kpi-tile">
            <span class="kt-lbl">Isolated Co-Citers</span>
            <span class="kt-val val-muted">{{ coCitationResult.isolatedBridges.length }}</span>
          </div>
        </div>

        <div v-if="coCitationResult.totalBridges === 0" class="ds-empty">
          No INCOSE Core papers simultaneously cite both "{{ coCitationResult.targetA.label }}" and "{{ coCitationResult.targetB.label }}" in the current scope — a genuine co-citation structural hole!
        </div>

        <div v-else class="paper-list" style="overflow-y: auto; flex: 1;">
          <div
            v-for="b in [...coCitationResult.verifiedBridges, ...coCitationResult.isolatedBridges]"
            :key="b.node.id"
            class="core-paper-row"
            :class="b.role === 'True Translator' ? 'row-verified' : 'row-isolated'"
          >
            <div class="cpr-main">
              <div class="cpr-title" @click="inspectCoreNode(b.node.id)">
                {{ b.role === 'True Translator' ? '◆ ' : '● ' }}{{ b.node.title }}
              </div>
              <div class="cpr-meta">{{ b.year || 'n.d.' }} · {{ shortAuthors(b.node.authors) }} · {{ b.role }}</div>
              <div class="bridge-refs-line">
                <span class="br-a">A ({{ b.citesACount }}): {{ b.citedANodes.map(x => shortFirstAuthor(x.authors)).join(', ') }}</span>
                <span class="br-b">B ({{ b.citesBCount }}): {{ b.citedBNodes.map(x => shortFirstAuthor(x.authors)).join(', ') }}</span>
              </div>
            </div>
            <div class="cpr-metrics">
              <span class="metric-pill pill-score" v-if="b.score > 0">★ {{ b.score }}</span>
              <span class="metric-pill pill-in">Indep: {{ b.cInIndep }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ====================================================== -->
    <!-- TAB 5 (CURATOR ONLY): MASS WORK GROUP CANDIDATE FINDER -->
    <!-- ====================================================== -->
    <div v-else-if="store.reverseLookupTab === 'candidates' && store.userMode === 'curator'" class="rl-body single-col-body">
      <div class="cand-controls-panel">
        <div class="cand-controls-row">
          <label class="cand-field">
            <span>Min Citers / Node:</span>
            <input type="number" v-model.number="candOpts.minCitations" min="1" max="50" class="tiny-year-input" />
          </label>
          <label class="cand-field">
            <span>Title Similarity (&ge;):</span>
            <input type="number" v-model.number="candOpts.minTitleSimilarity" min="0.35" max="0.95" step="0.05" class="tiny-year-input" />
          </label>
          <label class="cand-check">
            <input type="checkbox" v-model="candOpts.includeReprints" />
            <span>Include Multi-Edition Reprints (&gt;2y spread)</span>
          </label>
          <label class="cand-check">
            <input type="checkbox" v-model="candOpts.includeCrossFormat" />
            <span>Include Cross-Format (Mixed pubType)</span>
          </label>
          <button
            type="button"
            class="primary-action-btn curator-scan-btn"
            :disabled="isScanningCandidates"
            @click="runCandidateScan"
          >
            {{ isScanningCandidates ? 'Scanning...' : '🔍 Scan Corpus for Grouping Candidates' }}
          </button>
        </div>
      </div>

      <div v-if="!hasScannedCandidates" class="detail-placeholder">
        <div class="dp-icon">🛠</div>
        <div class="dp-title">Curator Mass Work Group Candidate Finder</div>
        <p class="dp-sub">
          Click <b>Scan Corpus for Grouping Candidates</b> to detect fragmented OpenAlex duplicates, verbatim reprints, and multi-edition classics across the external environment using inverse-guardrail heuristics (DOI, normalized title, author surname, and co-citing INCOSE overlap).
        </p>
      </div>

      <template v-else>
        <div class="kpi-strip">
          <div class="kpi-tile">
            <span class="kt-lbl">Candidate Clusters</span>
            <span class="kt-val val-amber">{{ visibleCandidates.length }}</span>
          </div>
          <div class="kpi-tile">
            <span class="kt-lbl">Technical Duplicates</span>
            <span class="kt-val val-cyan">{{ candidateStats.techDups }}</span>
          </div>
          <div class="kpi-tile">
            <span class="kt-lbl">Multi-Edition / Reprints</span>
            <span class="kt-val val-green">{{ candidateStats.reprints }}</span>
          </div>
          <div class="kpi-tile">
            <span class="kt-lbl">Recoverable Dup Refs</span>
            <span class="kt-val val-red">{{ candidateStats.recoverableDupRefs }}</span>
          </div>
        </div>

        <div v-if="visibleCandidates.length === 0" class="ds-empty">
          No ungrouped candidate clusters match the current thresholds. Try lowering Min Citers or Title Similarity.
        </div>

        <div v-else class="cand-list">
          <div
            v-for="cand in visibleCandidates"
            :key="cand.candidateId"
            class="cand-card"
          >
            <div class="cand-card-head">
              <span class="cand-cat-pill" :class="candCatClass(cand.category)">{{ cand.category }}</span>
              <span class="cand-conf">Match: <b>{{ cand.confidenceScore }}%</b></span>
              <span class="cand-stat">Unique Core Citers: <b>{{ cand.combinedCitingCore }}</b></span>
              <span v-if="cand.duplicateRefsRecoverable > 0" class="dedup-pill">
                {{ cand.duplicateRefsRecoverable }} duplicate ref(s) collapsible
              </span>
              <div class="cand-actions">
                <button
                  type="button"
                  class="action-btn"
                  @click="previewCandidateInPaperTab(cand)"
                  title="Preview combined deduplicated translator report immediately"
                >
                  ⚡ Preview Together
                </button>
                <button
                  type="button"
                  class="action-btn btn-save-wg"
                  @click="openCreateWorkGroupDialog(cand.memberIds, cand.suggestedTitle, `Auto-detected (${cand.category}): ${cand.reasons.join(', ')}`)"
                  title="Inspect Guardrails and save as a Work Group"
                >
                  💾 Review &amp; Save Group...
                </button>
                <button
                  type="button"
                  class="action-btn btn-danger-soft"
                  @click="dismissCandidate(cand.candidateId)"
                  title="Dismiss this candidate for the current session"
                >
                  ✖ Dismiss
                </button>
              </div>
            </div>

            <div class="cand-reasons-row">
              <span v-for="r in cand.reasons" :key="r" class="reason-chip">{{ r }}</span>
              <span
                v-for="w in cand.guardrails.warnings"
                :key="w.code"
                class="wi-chip"
                :title="w.message"
              >
                ⚠️ {{ w.title }}
              </span>
            </div>

            <table class="wg-mini-table">
              <thead>
                <tr>
                  <th>Year</th>
                  <th>Type</th>
                  <th>Title</th>
                  <th>Authors</th>
                  <th class="num-col">Citers</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in cand.guardrails.items" :key="item.id">
                  <td class="mono-col">{{ item.year || 'n.d.' }}</td>
                  <td><span class="pt-mini">{{ item.pubType }}</span></td>
                  <td class="title-col">{{ item.title }}</td>
                  <td class="auth-col">{{ shortAuthors(item.authors) }}</td>
                  <td class="num-col"><b>{{ item.inDegree }}</b></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </template>
    </div>

    <!-- Non-Destructive Work Group Save / Edit Dialog with Sanity Guardrails -->
    <WorkGroupDialog
      :isOpen="wgDialog.isOpen"
      :initialGroup="wgDialog.group"
      :initialMemberIds="wgDialog.memberIds"
      :initialTitle="wgDialog.title"
      :initialRationale="wgDialog.rationale"
      @close="wgDialog.isOpen = false"
      @saved="onWorkGroupSaved"
    />
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { useGraphStore } from '../../store/graphStore.js'
import HelpTip from '../common/HelpTip.vue'
import WorkGroupDialog from './WorkGroupDialog.vue'
import { buildShareUrl, copyTextToClipboard } from '../../utils/urlState.js'
import {
  searchExternalWorks,
  searchSavedWorkGroups,
  findOtherWorksByAuthor,
  analyzeExternalPaper,
  analyzeWorkGroup,
  checkPaperInOpenAlex,
  aggregateAuthorReception,
  auditBibliographyBatch,
  overrideBatchAuditRow,
  buildDisciplineCatalog,
  findCoCitationBridges,
  findWorkGroupCandidates
} from '../../../core/algorithms/ReverseTranslatorAnalytics.js'
import {
  formatPaperAnalysisToMarkdown,
  formatAuthorAnalysisToMarkdown,
  formatBatchAuditToMarkdown,
  formatCoCitationToMarkdown,
  formatNodesToBibtex
} from '../../utils/exportFormats.js'

const store = useGraphStore()

const linkCopied = ref(false)
const copiedKey = ref('')
let copyTimer = null

const getAnalysisContext = () => ({
  nodeRoles: store.nodeRoles,
  translatorScoringMode: store.translatorScoringMode,
  trackedIssns: store.trackedIssns,
  selectedISSNs: store.selectedISSNs,
  activeYears: store.activeFilters.years,
  workGroups: store.workGroups
})

// ---- Helpers ----
const truncate = (str, len = 60) => {
  if (!str) return ''
  return str.length > len ? str.substring(0, len - 1) + '…' : str
}

const shortAuthors = (authors) => {
  if (!authors || authors === 'Unknown') return 'Unknown'
  const parts = String(authors).split(', ')
  return parts.length > 2 ? `${parts[0]}, ${parts[1]} et al.` : parts.join(', ')
}

const shortFirstAuthor = (authors) => {
  if (!authors || authors === 'Unknown') return 'Anon'
  const first = String(authors).split(',')[0].trim()
  const parts = first.split(/\s+/)
  return parts[parts.length - 1] || first
}

const nodeHref = (node) => {
  if (!node) return '#'
  if (node.doi) return `https://doi.org/${node.doi}`
  return String(node.id || '').startsWith('http') ? node.id : `https://openalex.org/${node.id}`
}

const statusClass = (status) => {
  if (status === 'Canon') return 'st-canon'
  if (status === 'Translated') return 'st-translated'
  if (status === 'Isolated only') return 'st-isolated'
  return 'st-blindspot'
}

const confClass = (conf) => {
  if (conf === 'Exact DOI' || conf === 'Exact ID' || conf === 'High' || conf === 'Manual') return 'cf-high'
  if (conf === 'Medium' || conf === 'OpenAlex') return 'cf-med'
  return 'cf-none'
}

const candCatClass = (cat) => {
  if (cat === 'Technical Duplicate') return 'cat-dup'
  if (cat === 'Cross-Format Reprint') return 'cat-cross'
  if (cat === 'Multi-Edition Reprint') return 'cat-rep'
  return 'cat-var'
}

const copyExport = async (key, text) => {
  if (!text) return
  const ok = await copyTextToClipboard(text)
  if (ok) {
    copiedKey.value = key
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => { copiedKey.value = '' }, 1800)
  }
}

const copyReverseLink = async (evt) => {
  const overrides = {
    modal: 'reverse',
    tab: store.reverseLookupTab
  }
  if (store.reverseLookupTab === 'paper') {
    if (activeSelection.value?.kind === 'paper') overrides.targetNode = activeSelection.value.nodeId
    if (paperQuery.value.trim()) overrides.q = paperQuery.value.trim()
  } else if (store.reverseLookupTab === 'author' && authorQuery.value.trim()) {
    overrides.q = authorQuery.value.trim()
  }
  const url = buildShareUrl(store, overrides, { includeKey: Boolean(evt?.shiftKey) })
  const ok = await copyTextToClipboard(url)
  if (ok) {
    linkCopied.value = true
    setTimeout(() => { linkCopied.value = false }, 1800)
  }
}

const inspectCoreNode = (nodeId) => {
  store.openModal(nodeId)
}

const showChainIn3D = (chainSpec) => {
  if (!chainSpec) return
  store.setFocusedChain(chainSpec)
}

// ==========================================================
// TAB 1: Paper / Work Group -> Translators
// ==========================================================
const paperQuery = ref('')
const paperMatches = ref([])
const multiSelectedIds = ref([])
const isSavedGroupsOpen = ref(false)
const showGroupedMembers = ref(false)
const wgImportInput = ref(null)

// activeSelection: { kind: 'paper', nodeId } | { kind: 'temp_group', memberIds, title } | { kind: 'saved_group', groupId } | null
const activeSelection = ref(null)
const activeLagMode = ref('canonical')
const activeCanonicalYearOverride = ref(null)

const openAlexResult = ref(null)
const isCheckingOpenAlex = ref(false)
let searchDebounce = null

const wgDialog = reactive({
  isOpen: false,
  group: null,
  memberIds: [],
  title: '',
  rationale: ''
})

const nodeToGroupTitle = computed(() => {
  const map = new Map()
  ;(store.workGroups || []).forEach(wg => {
    ;(wg.memberIds || []).forEach(id => map.set(id, wg.title))
  })
  return map
})

const matchedWorkGroupsInSearch = computed(() => {
  if (!store.graphModel || !paperQuery.value.trim() || paperQuery.value.trim().length < 2) return []
  void store.workGroups
  void store.selectedISSNs
  void store.activeFilters.years
  return searchSavedWorkGroups(store.graphModel, paperQuery.value, store.workGroups, getAnalysisContext())
})

const runPaperSearch = () => {
  if (!store.graphModel || paperQuery.value.trim().length < 2) {
    paperMatches.value = []
    return
  }
  paperMatches.value = searchExternalWorks(store.graphModel, paperQuery.value, getAnalysisContext(), 40)
}

const onPaperQueryInput = () => {
  openAlexResult.value = null
  if (searchDebounce) clearTimeout(searchDebounce)
  searchDebounce = setTimeout(runPaperSearch, 180)
}

const clearPaperSearch = () => {
  paperQuery.value = ''
  paperMatches.value = []
  activeSelection.value = null
  openAlexResult.value = null
}

const setPaperExample = (term) => {
  paperQuery.value = term
  runPaperSearch()
  if (paperMatches.value.length > 0) {
    selectPaper(paperMatches.value[0].node.id)
  }
}

const selectPaper = (nodeId) => {
  activeSelection.value = { kind: 'paper', nodeId }
  showGroupedMembers.value = false
}

const selectSavedWorkGroup = (groupId) => {
  const wg = store.workGroups.find(g => g.id === groupId)
  if (!wg) return
  activeSelection.value = { kind: 'saved_group', groupId }
  activeLagMode.value = wg.lagMode || 'canonical'
  activeCanonicalYearOverride.value = wg.canonicalYear ?? null
  showGroupedMembers.value = true
}

const analyzeSelectedTemporary = () => {
  if (multiSelectedIds.value.length < 2) return
  activeSelection.value = {
    kind: 'temp_group',
    memberIds: [...multiSelectedIds.value]
  }
  activeLagMode.value = 'canonical'
  activeCanonicalYearOverride.value = null
  showGroupedMembers.value = true
}

const openCreateWorkGroupDialog = (memberIds, title = '', rationale = '') => {
  wgDialog.group = null
  wgDialog.memberIds = Array.from(new Set(memberIds || []))
  wgDialog.title = title
  wgDialog.rationale = rationale
  wgDialog.isOpen = true
}

const openEditWorkGroupDialog = (wg) => {
  wgDialog.group = wg
  wgDialog.memberIds = [...(wg.memberIds || [])]
  wgDialog.title = wg.title || ''
  wgDialog.rationale = wg.rationale || ''
  wgDialog.isOpen = true
}

const onWorkGroupSaved = (savedGroup) => {
  wgDialog.isOpen = false
  multiSelectedIds.value = []
  isSavedGroupsOpen.value = true
  store.reverseLookupTab = 'paper'
  selectSavedWorkGroup(savedGroup.id)
}

const editCurrentSavedGroup = () => {
  if (activeSelection.value?.kind !== 'saved_group') return
  const wg = store.workGroups.find(g => g.id === activeSelection.value.groupId)
  if (wg) openEditWorkGroupDialog(wg)
}

const confirmUngroup = (wg) => {
  if (!wg) return
  store.deleteWorkGroup(wg.id)
  if (activeSelection.value?.kind === 'saved_group' && activeSelection.value.groupId === wg.id) {
    activeSelection.value = null
  }
}

const ungroupCurrentSavedGroup = () => {
  if (activeSelection.value?.kind !== 'saved_group') return
  const wg = store.workGroups.find(g => g.id === activeSelection.value.groupId)
  if (wg) confirmUngroup(wg)
}

const quickAddToCurrentGroup = (newNodeId) => {
  if (!activeAnalysis.value || !newNodeId) return
  const currentIds = activeAnalysis.value.isWorkGroup
    ? activeAnalysis.value.memberNodes.map(n => n.id)
    : [activeAnalysis.value.targetNode.id]
  const combined = Array.from(new Set([...currentIds, newNodeId]))
  if (activeSelection.value?.kind === 'saved_group') {
    const wg = store.workGroups.find(g => g.id === activeSelection.value.groupId)
    if (wg) {
      openEditWorkGroupDialog({ ...wg, memberIds: combined })
      return
    }
  }
  activeSelection.value = { kind: 'temp_group', memberIds: combined }
  activeLagMode.value = 'canonical'
  activeCanonicalYearOverride.value = null
  showGroupedMembers.value = true
}

const setActiveLagMode = (mode) => {
  activeLagMode.value = mode
  if (activeSelection.value?.kind === 'saved_group') {
    const wg = store.workGroups.find(g => g.id === activeSelection.value.groupId)
    if (wg) {
      store.saveWorkGroup({ ...wg, lagMode: mode })
    }
  }
}

const onCanonicalYearQuickChange = (val) => {
  const parsed = parseInt(val, 10)
  if (isNaN(parsed) || parsed < 1800 || parsed > 2035) return
  activeCanonicalYearOverride.value = parsed
  if (activeSelection.value?.kind === 'saved_group') {
    const wg = store.workGroups.find(g => g.id === activeSelection.value.groupId)
    if (wg) {
      store.saveWorkGroup({ ...wg, canonicalYear: parsed })
    }
  }
}

const exportWorkGroupsJson = () => {
  const dataStr = JSON.stringify({ workGroups: store.workGroups }, null, 2)
  const blob = new Blob([dataStr], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'incose_work_groups.json'
  a.click()
  URL.revokeObjectURL(url)
}

const triggerWorkGroupsImport = () => {
  if (wgImportInput.value) {
    wgImportInput.value.value = ''
    wgImportInput.value.click()
  }
}

const onWorkGroupsFileSelected = (e) => {
  const file = e.target.files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = (evt) => {
    try {
      const parsed = JSON.parse(evt.target.result)
      const list = Array.isArray(parsed) ? parsed : parsed?.workGroups
      const count = store.importWorkGroups(list, 'merge')
      if (count > 0) {
        isSavedGroupsOpen.value = true
      } else {
        alert('No valid workGroups found in JSON file.')
      }
    } catch {
      alert('Failed to parse Work Groups JSON file.')
    }
  }
  reader.readAsText(file)
}

const activeAnalysis = computed(() => {
  if (!store.graphModel || !activeSelection.value) return null
  void store.translatorScoringMode
  void store.selectedISSNs
  void store.activeFilters.years
  void store.workGroups

  const sel = activeSelection.value
  if (sel.kind === 'paper') {
    return analyzeExternalPaper(store.graphModel, sel.nodeId, getAnalysisContext())
  }
  if (sel.kind === 'temp_group') {
    return analyzeWorkGroup(
      store.graphModel,
      {
        isTemporary: true,
        memberIds: sel.memberIds,
        canonicalYear: activeCanonicalYearOverride.value,
        lagMode: activeLagMode.value
      },
      getAnalysisContext(),
      { lagMode: activeLagMode.value }
    )
  }
  if (sel.kind === 'saved_group') {
    const wg = store.workGroups.find(g => g.id === sel.groupId)
    if (!wg) return null
    return analyzeWorkGroup(
      store.graphModel,
      {
        ...wg,
        canonicalYear: activeCanonicalYearOverride.value ?? wg.canonicalYear
      },
      getAnalysisContext(),
      { lagMode: activeLagMode.value }
    )
  }
  return null
})

const fallbackAuthorWorks = computed(() => {
  if (!store.graphModel || paperMatches.value.length > 0 || paperQuery.value.trim().length < 3) return []
  return findOtherWorksByAuthor(store.graphModel, paperQuery.value, null, getAnalysisContext(), 10)
})

const triggerOpenAlexCheck = async () => {
  if (!paperQuery.value.trim()) return
  isCheckingOpenAlex.value = true
  openAlexResult.value = null
  try {
    openAlexResult.value = await checkPaperInOpenAlex(paperQuery.value, store.graphModel, getAnalysisContext())
  } finally {
    isCheckingOpenAlex.value = false
  }
}

const jumpToSubfieldTranslators = (sfStats) => {
  if (!sfStats || !sfStats.pathString) return
  store.setTaxonomyFilter(sfStats.level, sfStats.name, sfStats.pathString)
  store.setRightPanelTab('translators')
  store.setWorkspace('explore')
}

const openPaperFromOtherTab = (nodeId) => {
  const n = store.graphModel?.nodes?.get(nodeId)
  if (!n) return
  paperQuery.value = n.title || ''
  selectPaper(nodeId)
  store.reverseLookupTab = 'paper'
  runPaperSearch()
}

const openWorkGroupFromBatch = (groupId) => {
  store.reverseLookupTab = 'paper'
  isSavedGroupsOpen.value = true
  selectSavedWorkGroup(groupId)
}

// ==========================================================
// TAB 2: Author Aggregator
// ==========================================================
const authorQuery = ref('')
const activeAuthorTerm = ref('')
const sampleScholars = ['Goffman', 'Weick', 'Orlikowski', 'Snowden', 'Bucciarelli', 'Luhmann', 'Checkland']

const runAuthorAggregation = () => {
  if (!authorQuery.value.trim()) return
  activeAuthorTerm.value = authorQuery.value.trim()
}

const pickSampleAuthor = (name) => {
  authorQuery.value = name
  activeAuthorTerm.value = name
}

const authorAnalysis = computed(() => {
  if (!store.graphModel || !activeAuthorTerm.value) return null
  void store.translatorScoringMode
  void store.selectedISSNs
  void store.activeFilters.years
  return aggregateAuthorReception(store.graphModel, activeAuthorTerm.value, getAnalysisContext())
})

const authorMaxYearCount = computed(() => {
  if (!authorAnalysis.value || authorAnalysis.value.yearlyTimeline.length === 0) return 1
  return Math.max(...authorAnalysis.value.yearlyTimeline.map(d => d.count))
})

// ==========================================================
// TAB 3: Batch Bibliography Audit
// ==========================================================
const batchInputText = ref('')
const batchUseOpenAlex = ref(false)
const isBatchAuditing = ref(false)
const batchProgress = reactive({ current: 0, total: 0, percent: 0, message: '' })
const batchRows = ref([])

const loadSampleBatch = () => {
  batchInputText.value = [
    '- Goffman, E. (1959). The Presentation of Self in Everyday Life.',
    '- Weick, K. E. (1995). Sensemaking in Organizations.',
    '- Bucciarelli, L. L. (1994). Designing Engineers.',
    '- Snowden, D. J., & Boone, M. E. (2007). A Leader\'s Framework for Decision Making.',
    '- Checkland, P. (1981). Systems Thinking, Systems Practice.',
    '- Luhmann, N. (1995). Social Systems.'
  ].join('\n')
}

const runBatchAudit = async () => {
  if (!store.graphModel || !batchInputText.value.trim() || isBatchAuditing.value) return
  isBatchAuditing.value = true
  batchProgress.percent = 0
  batchProgress.message = 'Starting bibliography audit...'
  try {
    batchRows.value = await auditBibliographyBatch(
      batchInputText.value,
      store.graphModel,
      getAnalysisContext(),
      {
        useOpenAlexFallback: batchUseOpenAlex.value,
        onProgress: (p) => {
          batchProgress.current = p.current
          batchProgress.total = p.total
          batchProgress.percent = p.percent
          batchProgress.message = p.message
        }
      }
    )
  } finally {
    isBatchAuditing.value = false
  }
}

const handleBatchOverride = (rowIdx, newNodeId) => {
  const row = batchRows.value[rowIdx]
  if (!row) return
  batchRows.value[rowIdx] = overrideBatchAuditRow(row, newNodeId || null, store.graphModel, getAnalysisContext())
}

const batchSummary = computed(() => {
  let translatedOrCanon = 0
  let isolated = 0
  let blindSpots = 0
  batchRows.value.forEach(r => {
    if (r.status === 'Canon' || r.status === 'Translated') translatedOrCanon++
    else if (r.status === 'Isolated only') isolated++
    else blindSpots++
  })
  return { translatedOrCanon, isolated, blindSpots }
})

const batchExportNodes = computed(() => {
  const nodes = []
  batchRows.value.forEach(r => {
    if (r.topTranslators) {
      r.topTranslators.forEach(t => nodes.push(t.node))
    }
  })
  return nodes
})

// ==========================================================
// TAB 4: Co-Citation Bridge Finder
// ==========================================================
const sourceA = reactive({
  kind: 'author',
  query: 'Snowden',
  searchText: '',
  selectedId: null,
  selectedLabel: '',
  suggestions: [],
  discFilter: '',
  pathString: ''
})

const sourceB = reactive({
  kind: 'discipline',
  query: '',
  searchText: '',
  selectedId: null,
  selectedLabel: '',
  suggestions: [],
  discFilter: '',
  pathString: 'Physical Sciences > Engineering > Control and Systems Engineering'
})

const disciplineCatalog = computed(() => {
  if (!store.graphModel) return []
  return buildDisciplineCatalog(store.graphModel)
})

const filterDisciplines = (q) => {
  const list = disciplineCatalog.value
  if (!q || !q.trim()) return list.slice(0, 120)
  const lower = q.trim().toLowerCase()
  return list.filter(d => d.pathString.toLowerCase().includes(lower)).slice(0, 120)
}

const filteredDiscA = computed(() => filterDisciplines(sourceA.discFilter))
const filteredDiscB = computed(() => filterDisciplines(sourceB.discFilter))

const setSourceKind = (which, kind) => {
  const src = which === 'A' ? sourceA : sourceB
  src.kind = kind
  src.suggestions = []
}

const searchCoCitePaper = (which) => {
  const src = which === 'A' ? sourceA : sourceB
  if (!store.graphModel || src.searchText.trim().length < 2) {
    src.suggestions = []
    return
  }
  src.suggestions = searchExternalWorks(store.graphModel, src.searchText, getAnalysisContext(), 8)
}

const pickCoCitePaper = (which, node) => {
  const src = which === 'A' ? sourceA : sourceB
  src.selectedId = node.id
  src.selectedLabel = `${node.title} (${node.publicationYear || 'n.d.'})`
  src.searchText = node.title
  src.suggestions = []
}

const activeCoCitePair = ref(null)

const buildTargetSpec = (src) => {
  if (src.kind === 'author' && src.query.trim()) {
    return { kind: 'author', query: src.query.trim(), label: `Author: ${src.query.trim()}` }
  }
  if (src.kind === 'paper' && src.selectedId) {
    return { kind: 'paper', id: src.selectedId, label: src.selectedLabel || src.selectedId }
  }
  if (src.kind === 'discipline' && src.pathString) {
    const parts = src.pathString.split(' > ')
    return { kind: 'discipline', pathString: src.pathString, label: parts[parts.length - 1] }
  }
  return null
}

const runCoCitationSearch = () => {
  const tA = buildTargetSpec(sourceA)
  const tB = buildTargetSpec(sourceB)
  if (!tA || !tB) {
    alert('Please configure both Source A and Source B.')
    return
  }
  activeCoCitePair.value = { tA, tB }
}

const coCitationResult = computed(() => {
  if (!store.graphModel || !activeCoCitePair.value) return null
  void store.translatorScoringMode
  void store.selectedISSNs
  void store.activeFilters.years
  return findCoCitationBridges(
    store.graphModel,
    activeCoCitePair.value.tA,
    activeCoCitePair.value.tB,
    getAnalysisContext()
  )
})

// ==========================================================
// TAB 5 (CURATOR MODE): Mass Work Group Candidate Finder
// ==========================================================
const candOpts = reactive({
  minCitations: 2,
  minTitleSimilarity: 0.55,
  includeReprints: true,
  includeCrossFormat: true
})
const isScanningCandidates = ref(false)
const hasScannedCandidates = ref(false)
const candidateClusters = ref([])
const dismissedCandidateIds = ref(new Set())

const runCandidateScan = () => {
  if (!store.graphModel) return
  isScanningCandidates.value = true
  setTimeout(() => {
    try {
      candidateClusters.value = findWorkGroupCandidates(
        store.graphModel,
        {
          minCitations: Math.max(1, Number(candOpts.minCitations) || 2),
          minTitleSimilarity: Math.max(0.35, Math.min(0.95, Number(candOpts.minTitleSimilarity) || 0.55)),
          includeReprints: candOpts.includeReprints,
          includeCrossFormat: candOpts.includeCrossFormat,
          maxClusters: 100
        },
        getAnalysisContext()
      )
      hasScannedCandidates.value = true
    } finally {
      isScanningCandidates.value = false
    }
  }, 20)
}

const visibleCandidates = computed(() => {
  const existingPairSet = new Set()
  ;(store.workGroups || []).forEach(wg => {
    const ids = wg.memberIds || []
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        existingPairSet.add(ids[i] < ids[j] ? `${ids[i]}|${ids[j]}` : `${ids[j]}|${ids[i]}`)
      }
    }
  })

  return candidateClusters.value.filter(c => {
    if (dismissedCandidateIds.value.has(c.candidateId)) return false
    // Hide candidate automatically once all its members are grouped together
    const ids = c.memberIds || []
    if (ids.length >= 2) {
      let allGrouped = true
      for (let i = 0; i < ids.length - 1; i++) {
        const k = ids[i] < ids[i + 1] ? `${ids[i]}|${ids[i + 1]}` : `${ids[i + 1]}|${ids[i]}`
        if (!existingPairSet.has(k)) { allGrouped = false; break }
      }
      if (allGrouped) return false
    }
    return true
  })
})

const candidateStats = computed(() => {
  let techDups = 0
  let reprints = 0
  let recoverableDupRefs = 0
  visibleCandidates.value.forEach(c => {
    if (c.category === 'Technical Duplicate') techDups++
    else reprints++
    recoverableDupRefs += c.duplicateRefsRecoverable || 0
  })
  return { techDups, reprints, recoverableDupRefs }
})

const dismissCandidate = (candId) => {
  const next = new Set(dismissedCandidateIds.value)
  next.add(candId)
  dismissedCandidateIds.value = next
}

const previewCandidateInPaperTab = (cand) => {
  activeSelection.value = { kind: 'temp_group', memberIds: [...cand.memberIds] }
  activeLagMode.value = 'canonical'
  activeCanonicalYearOverride.value = null
  showGroupedMembers.value = true
  store.reverseLookupTab = 'paper'
}

// Switch away from Curator-only tab if user switches back to Analyst mode
watch(
  () => store.userMode,
  (mode) => {
    if (mode !== 'curator' && store.reverseLookupTab === 'candidates') {
      store.reverseLookupTab = 'paper'
    }
  }
)

// Consume intents from NodeInfoModal ("Trace Translators") or deep URL links
watch(
  () => store.reverseLookupIntent,
  (intent) => {
    if (!intent) return
    if (intent.tab) store.reverseLookupTab = intent.tab
    if (intent.tab === 'author' && intent.query) {
      authorQuery.value = intent.query
      activeAuthorTerm.value = intent.query
    } else if (intent.workGroupId) {
      selectSavedWorkGroup(intent.workGroupId)
    } else if (intent.nodeId) {
      selectPaper(intent.nodeId)
      const n = store.graphModel?.nodes?.get(intent.nodeId)
      paperQuery.value = intent.query || n?.title || ''
      runPaperSearch()
    } else if (intent.query) {
      paperQuery.value = intent.query
      runPaperSearch()
    }
    store.reverseLookupIntent = null
  },
  { immediate: true }
)

// Guided Audio Tour live choreography inside Reverse Lookup
watch(
  () => store.tourCommand,
  (cmd) => {
    if (!cmd || !store.graphModel) return
    const t = cmd.type

    if (t === 'reverse_close_dialog') {
      wgDialog.isOpen = false
      return
    }

    if (t === 'reverse_demo_paper') {
      wgDialog.isOpen = false
      store.reverseLookupTab = 'paper'
      const candidates = ['Goffman', 'Weick', 'Snowden', 'Checkland', 'Simon']
      let found = []
      let usedQ = ''
      for (const q of candidates) {
        const res = searchExternalWorks(store.graphModel, q, getAnalysisContext(), 20)
        if (res.length > 0) { found = res; usedQ = q; break }
      }
      if (found.length > 0) {
        paperQuery.value = usedQ
        paperMatches.value = found
        selectPaper(found[0].node.id)
      }
      return
    }

    if (t === 'reverse_demo_author') {
      wgDialog.isOpen = false
      store.reverseLookupTab = 'author'
      const scholars = ['Weick', 'Goffman', 'Snowden', 'Luhmann', 'Checkland']
      for (const s of scholars) {
        const res = aggregateAuthorReception(store.graphModel, s, getAnalysisContext())
        if (res && res.totalWorks > 0) {
          authorQuery.value = s
          activeAuthorTerm.value = s
          break
        }
      }
      return
    }

    if (t === 'reverse_demo_multi_prep' || t === 'reverse_demo_multi_select' || t === 'reverse_demo_open_wg_dialog' || t === 'reverse_demo_temp_group') {
      store.reverseLookupTab = 'paper'
      if (paperMatches.value.length < 2) {
        const queries = ['Goffman', 'Weick', 'Snowden', 'Systems']
        for (const q of queries) {
          const res = searchExternalWorks(store.graphModel, q, getAnalysisContext(), 25)
          if (res.length >= 2) {
            paperQuery.value = q
            paperMatches.value = res
            break
          }
        }
      }
      const pickedIds = paperMatches.value.slice(0, Math.min(3, paperMatches.value.length)).map(m => m.node.id)
      if (t === 'reverse_demo_multi_prep') {
        wgDialog.isOpen = false
        multiSelectedIds.value = []
        if (pickedIds[0]) selectPaper(pickedIds[0])
      } else if (t === 'reverse_demo_multi_select') {
        wgDialog.isOpen = false
        multiSelectedIds.value = pickedIds
      } else if (t === 'reverse_demo_open_wg_dialog') {
        multiSelectedIds.value = pickedIds
        if (pickedIds.length >= 2) {
          openCreateWorkGroupDialog(pickedIds)
        }
      } else if (t === 'reverse_demo_temp_group') {
        wgDialog.isOpen = false
        multiSelectedIds.value = pickedIds
        if (pickedIds.length >= 2) {
          analyzeSelectedTemporary()
        }
      }
      return
    }

    if (t === 'reverse_demo_lag_canonical') {
      wgDialog.isOpen = false
      activeLagMode.value = 'canonical'
      return
    }

    if (t === 'reverse_demo_lag_exact') {
      wgDialog.isOpen = false
      activeLagMode.value = 'exact_edition'
      return
    }

    if (t === 'reverse_demo_batch') {
      wgDialog.isOpen = false
      store.reverseLookupTab = 'batch'
      if (!batchInputText.value.trim()) loadSampleBatch()
      if (batchRows.value.length === 0) runBatchAudit()
      return
    }

    if (t === 'reverse_demo_cocitation') {
      wgDialog.isOpen = false
      store.reverseLookupTab = 'cocitation'
      runCoCitationSearch()
      return
    }

    if (t === 'reverse_demo_candidates') {
      wgDialog.isOpen = false
      if (store.userMode === 'curator') {
        store.reverseLookupTab = 'candidates'
        if (!hasScannedCandidates.value) runCandidateScan()
      }
    }
  }
)
</script>

<style scoped>
.reverse-workspace {
  position: fixed;
  top: 52px;
  left: 320px;
  right: 0;
  bottom: 0;
  background: #080a13;
  padding: 16px 22px 14px 22px;
  z-index: 18;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #e5e7eb;
  box-sizing: border-box;
}

.rl-header {
  border-bottom: 1px dashed rgba(255, 255, 255, 0.14);
  padding-bottom: 10px;
  margin-bottom: 12px;
  flex-shrink: 0;
}

.rl-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.title-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.title-group h2 {
  margin: 0;
  font-size: 16.5px;
  color: #2dd4bf;
  font-weight: 700;
}

.rl-badge {
  font-size: 9.5px;
  padding: 2px 7px;
  border-radius: 4px;
  background: rgba(20, 184, 166, 0.16);
  border: 1px solid rgba(20, 184, 166, 0.45);
  color: #5eead4;
  text-transform: uppercase;
  font-weight: 700;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.scoring-pill {
  font-size: 10.5px;
  padding: 3px 8px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #9ca3af;
}

.scoring-pill b { color: #7dd3fc; }

.icon-btn {
  padding: 4px 9px;
  font-size: 11px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 4px;
  color: #d1d5db;
  cursor: pointer;
}
.icon-btn:hover { border-color: #00bfff; color: #fff; }
.icon-btn.copied,
.action-btn.copied {
  background: rgba(92, 184, 92, 0.24) !important;
  border-color: #5cb85c !important;
  color: #86efac !important;
}

.rl-subtitle {
  margin: 5px 0 10px 0;
  font-size: 11px;
  color: #9ca3af;
  line-height: 1.45;
}

.rl-tabs {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.rl-tab-wrap {
  display: inline-flex;
  align-items: center;
  padding: 0 7px 0 0;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 5px;
  transition: all 0.15s ease;
}

.rl-tab-wrap:hover {
  background: rgba(20, 184, 166, 0.12);
  border-color: rgba(20, 184, 166, 0.45);
}

.rl-tab-wrap.active {
  background: rgba(20, 184, 166, 0.22);
  border-color: #14b8a6;
}

.rl-tab-wrap.tab-curator {
  border-color: rgba(245, 158, 11, 0.4);
}
.rl-tab-wrap.tab-curator.active {
  background: rgba(245, 158, 11, 0.2);
  border-color: #f59e0b;
}

.rl-tab-btn {
  padding: 6px 6px 6px 11px;
  font-size: 11.5px;
  font-weight: 600;
  background: transparent;
  border: none;
  color: #9ca3af;
  cursor: pointer;
  font-family: inherit;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.rl-tab-wrap:hover .rl-tab-btn { color: #fff; }
.rl-tab-wrap.active .rl-tab-btn { color: #2dd4bf; }
.rl-tab-wrap.tab-curator.active .rl-tab-btn { color: #fbbf24; }

.tab-cnt-pill {
  font-size: 9.5px;
  padding: 0 5px;
  border-radius: 8px;
  background: rgba(245, 158, 11, 0.28);
  color: #fde68a;
}

.mode-guide-bar {
  margin-top: 8px;
  padding: 6px 10px;
  border-radius: 5px;
  background: rgba(20, 184, 166, 0.08);
  border: 1px dashed rgba(20, 184, 166, 0.35);
  font-size: 11px;
  color: #cbd5e1;
  line-height: 1.4;
}

.mg-tag {
  color: #2dd4bf;
  font-weight: 700;
  text-transform: uppercase;
  font-size: 10px;
  letter-spacing: 0.4px;
  margin-right: 5px;
}

.mg-tag.mg-curator { color: #fbbf24; }

/* Body Layouts */
.rl-body { flex: 1 1 0%; min-height: 0; overflow: hidden; }
.split-layout { display: grid; grid-template-columns: 375px 1fr; gap: 16px; }
.single-col-body { display: flex; flex-direction: column; gap: 10px; overflow-y: auto; padding-right: 4px; }

.rl-col-search {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow: hidden;
  border-right: 1px dashed rgba(255, 255, 255, 0.12);
  padding-right: 14px;
}

.rl-col-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
}

/* Search Controls */
.search-box { position: relative; display: flex; align-items: center; }

.rl-input,
.rl-select {
  width: 100%;
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 5px;
  color: #fff;
  padding: 8px 28px 8px 10px;
  font-size: 12px;
  font-family: inherit;
}
.rl-select { padding-right: 8px; }
.rl-input:focus, .rl-select:focus { outline: none; border-color: #14b8a6; }

.clear-x {
  position: absolute;
  right: 8px;
  background: transparent;
  border: none;
  color: #888;
  cursor: pointer;
}
.clear-x:hover { color: #fff; }

.quick-examples { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.qe-lbl { font-size: 10px; color: #888; text-transform: uppercase; }
.qe-chip {
  font-size: 10px;
  padding: 2px 7px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #cbd5e1;
  cursor: pointer;
}
.qe-chip:hover { border-color: #2dd4bf; color: #2dd4bf; }

/* Multi-Select Action Bar */
.multi-select-bar {
  background: rgba(20, 184, 166, 0.14);
  border: 1px solid #14b8a6;
  border-radius: 6px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.msb-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.msb-count {
  font-size: 11px;
  font-weight: 700;
  color: #5eead4;
}

.msb-clear {
  background: transparent;
  border: none;
  color: #9ca3af;
  font-size: 10px;
  cursor: pointer;
  text-decoration: underline;
}
.msb-clear:hover { color: #fff; }

.msb-actions {
  display: flex;
  gap: 6px;
}

.msb-btn {
  flex: 1;
  padding: 5px 7px;
  font-size: 10.5px;
  font-weight: 700;
  border-radius: 4px;
  cursor: pointer;
  font-family: inherit;
}

.msb-temp {
  background: rgba(0, 191, 255, 0.18);
  border: 1px solid #00bfff;
  color: #7dd3fc;
}
.msb-temp:hover { background: #00bfff; color: #050510; }

.msb-save {
  background: rgba(20, 184, 166, 0.25);
  border: 1px solid #14b8a6;
  color: #5eead4;
}
.msb-save:hover { background: #14b8a6; color: #050510; }

.multi-select-hint {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 5px 8px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px dashed rgba(20, 184, 166, 0.4);
  border-radius: 5px;
  font-size: 10px;
  color: #9ca3af;
}

/* Saved Work Groups Drawer */
.saved-groups-box {
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  overflow: hidden;
  flex-shrink: 0;
}

.sg-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 9px;
  cursor: pointer;
  user-select: none;
  background: rgba(255, 255, 255, 0.03);
}

.sg-title {
  font-size: 10.5px;
  font-weight: 700;
  color: #5eead4;
  text-transform: uppercase;
  display: inline-flex;
  align-items: center;
}

.sg-tools {
  display: flex;
  align-items: center;
  gap: 5px;
}

.sg-mini-btn {
  padding: 1px 6px;
  font-size: 9.5px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 3px;
  color: #cbd5e1;
  cursor: pointer;
}
.sg-mini-btn:hover { border-color: #14b8a6; color: #fff; }
.sg-toggle { font-size: 9px; color: #888; margin-left: 3px; }

.sg-list {
  max-height: 145px;
  overflow-y: auto;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  border-top: 1px dashed rgba(255, 255, 255, 0.08);
}

.sg-empty {
  font-size: 10px;
  color: #777;
  font-style: italic;
  padding: 4px;
}

.sg-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 5px 7px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(255, 255, 255, 0.07);
  cursor: pointer;
}

.sg-row:hover { border-color: rgba(20, 184, 166, 0.5); }
.sg-row.selected { background: rgba(20, 184, 166, 0.2); border-color: #14b8a6; }

.sg-row-main { flex: 1; min-width: 0; }
.sg-row-title { font-size: 11px; font-weight: 600; color: #f3f4f6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sg-row-meta { font-size: 9.5px; color: #9ca3af; display: flex; align-items: center; gap: 5px; margin-top: 2px; }

.wg-pill {
  display: inline-block;
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(20, 184, 166, 0.2);
  border: 1px solid rgba(20, 184, 166, 0.45);
  color: #5eead4;
  font-size: 9px;
  font-weight: 700;
}

.sg-row-btns { display: flex; gap: 3px; flex-shrink: 0; }
.sg-icon-btn {
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #cbd5e1;
  border-radius: 3px;
  padding: 2px 5px;
  font-size: 10px;
  cursor: pointer;
}
.sg-icon-btn:hover { border-color: #00bfff; color: #fff; }
.sg-icon-btn.sg-del:hover { border-color: #ef4444; color: #fca5a5; }

.results-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10.5px;
  color: #9ca3af;
  text-transform: uppercase;
  font-weight: 700;
}

.oa-check-mini-btn {
  padding: 2px 7px;
  font-size: 10px;
  font-weight: 600;
  background: rgba(0, 191, 255, 0.14);
  border: 1px solid rgba(0, 191, 255, 0.45);
  border-radius: 4px;
  color: #7dd3fc;
  cursor: pointer;
}
.oa-check-mini-btn:hover:not(:disabled) { background: rgba(0, 191, 255, 0.3); color: #fff; }

.results-list {
  flex: 1 1 0%;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.match-card {
  padding: 8px 10px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.09);
  cursor: pointer;
  transition: all 0.15s ease;
}

.match-card-checkable {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.mc-checkbox {
  margin-top: 3px;
  cursor: pointer;
  accent-color: #14b8a6;
  flex-shrink: 0;
}

.mc-body { flex: 1; min-width: 0; }

.wg-match-card {
  border-left: 3px solid #14b8a6;
  background: rgba(20, 184, 166, 0.06);
}

.match-card:hover { background: rgba(20, 184, 166, 0.1); border-color: rgba(20, 184, 166, 0.45); }
.match-card.selected { background: rgba(20, 184, 166, 0.18); border-color: #14b8a6; }
.match-card.is-checked { border-color: rgba(20, 184, 166, 0.65); }

.mc-title { font-size: 11.5px; font-weight: 600; color: #f3f4f6; line-height: 1.3; }
.mc-meta { font-size: 10px; color: #9ca3af; margin-top: 3px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.mc-badges { display: flex; align-items: center; gap: 6px; margin-top: 5px; flex-wrap: wrap; }
.mini-stat { font-size: 10px; color: #cbd5e1; }
.stat-cyan b { color: #00bfff; }

.in-group-tag {
  font-size: 9px;
  padding: 0 5px;
  border-radius: 3px;
  background: rgba(20, 184, 166, 0.18);
  color: #5eead4;
  font-weight: 700;
}

/* Status Pills */
.status-pill { display: inline-block; padding: 1px 6px; border-radius: 3px; font-size: 9.5px; font-weight: 700; text-transform: uppercase; }
.large-pill { padding: 3px 8px; font-size: 10.5px; }
.st-canon { background: rgba(92, 184, 92, 0.22); border: 1px solid #5cb85c; color: #86efac; }
.st-translated { background: rgba(0, 191, 255, 0.2); border: 1px solid #00bfff; color: #7dd3fc; }
.st-isolated { background: rgba(245, 158, 11, 0.2); border: 1px solid #f59e0b; color: #fcd34d; }
.st-blindspot { background: rgba(239, 68, 68, 0.2); border: 1px solid #ef4444; color: #fca5a5; }

/* Not Found & OpenAlex Card */
.not-found-box, .oa-result-card {
  background: rgba(0, 0, 0, 0.35);
  border: 1px dashed rgba(0, 191, 255, 0.4);
  border-radius: 6px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.nf-title { font-size: 12px; font-weight: 700; color: #fca5a5; }
.nf-desc { margin: 0; font-size: 11px; color: #9ca3af; }
.oa-card-header { display: flex; justify-content: space-between; align-items: center; font-size: 11px; font-weight: 700; color: #7dd3fc; }
.clear-x-inline { background: transparent; border: none; color: #888; cursor: pointer; }
.oa-work-title { font-size: 12px; font-weight: 700; color: #fff; }
.oa-work-meta, .oa-tax { font-size: 10.5px; color: #cbd5e1; }
.oa-kpi-row { display: flex; gap: 8px; flex-wrap: wrap; }
.oa-kpi { font-size: 10px; padding: 2px 6px; border-radius: 3px; background: rgba(255, 255, 255, 0.07); }
.oa-kpi.kpi-green { color: #86efac; border: 1px solid rgba(92, 184, 92, 0.4); }
.oa-kpi.kpi-red { color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.4); }
.oa-actions { display: flex; flex-direction: column; gap: 6px; }
.mini-action-btn { padding: 6px 8px; font-size: 10.5px; font-weight: 600; border-radius: 4px; background: rgba(255, 255, 255, 0.08); border: 1px solid rgba(255, 255, 255, 0.2); color: #e5e7eb; cursor: pointer; text-align: left; }
.mini-action-btn.accent-btn { background: rgba(20, 184, 166, 0.18); border-color: #14b8a6; color: #5eead4; }
.mini-action-btn:hover { filter: brightness(1.18); }

.empty-hint-box, .detail-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 36px 20px;
  color: #888;
  font-size: 12px;
  border: 1px dashed rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  flex: 1;
}
.dp-icon { font-size: 32px; margin-bottom: 8px; }
.dp-title { font-size: 14px; font-weight: 700; color: #d1d5db; margin-bottom: 6px; }
.dp-sub { max-width: 500px; margin: 0; font-size: 11.5px; color: #9ca3af; line-height: 1.5; }

/* Detail Hero Card */
.detail-hero {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 8px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.detail-hero.hero-workgroup {
  border-color: rgba(20, 184, 166, 0.55);
  background: rgba(20, 184, 166, 0.04);
}

.hero-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.wg-hero-badge {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 4px;
  background: rgba(20, 184, 166, 0.2);
  border: 1px solid #14b8a6;
  color: #5eead4;
}
.tax-crumb { font-size: 10.5px; color: #86efac; }
.hero-btns { margin-left: auto; display: flex; gap: 6px; flex-wrap: wrap; }
.hero-title { margin: 0; font-size: 15px; font-weight: 700; color: #fff; line-height: 1.35; }
.hero-meta { display: flex; gap: 14px; flex-wrap: wrap; font-size: 11px; color: #cbd5e1; align-items: center; }
.ext-link { color: #f59e0b; font-weight: 600; text-decoration: underline; }

.dedup-pill {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 4px;
  background: rgba(92, 184, 92, 0.15);
  border: 1px solid rgba(92, 184, 92, 0.4);
  color: #86efac;
  font-weight: 600;
}

.wg-rationale-note {
  font-size: 11px;
  color: #cbd5e1;
  background: rgba(0, 0, 0, 0.24);
  padding: 5px 8px;
  border-radius: 4px;
  border-left: 2px solid #14b8a6;
}

.wg-controls-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 7px 10px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.09);
}

.wg-lag-control {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.wgl-lbl {
  font-size: 10px;
  text-transform: uppercase;
  font-weight: 700;
  color: #9ca3af;
  display: inline-flex;
  align-items: center;
}

.wgl-toggle { display: flex; gap: 4px; }

.inline-year-edit {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  color: #9ca3af;
}

.tiny-year-input {
  width: 66px;
  background: #070810;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 4px;
  color: #fcd34d;
  padding: 3px 6px;
  font-size: 11px;
  font-family: monospace;
  text-align: center;
}

.members-toggle-btn {
  padding: 4px 9px;
  font-size: 10.5px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  color: #e5e7eb;
  cursor: pointer;
}
.members-toggle-btn:hover { border-color: #14b8a6; color: #fff; }
.warn-dot { margin-left: 4px; }

.wg-members-drawer {
  background: rgba(0, 0, 0, 0.32);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.wg-inline-warns {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.wi-chip {
  font-size: 9.5px;
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(245, 158, 11, 0.45);
  color: #fde68a;
  font-weight: 600;
}

.wg-mini-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 10.5px;
}
.wg-mini-table th, .wg-mini-table td {
  padding: 5px 7px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  text-align: left;
}
.wg-mini-table th { color: #888; font-size: 9px; text-transform: uppercase; }
.mono-col { font-family: monospace; color: #fcd34d; white-space: nowrap; }
.pt-mini { font-size: 9px; padding: 1px 5px; border-radius: 3px; background: rgba(255, 255, 255, 0.08); color: #cbd5e1; white-space: nowrap; }
.member-jump { color: #7dd3fc; cursor: pointer; font-weight: 600; }
.member-jump:hover { text-decoration: underline; color: #fff; }

.primary-action-btn, .action-btn {
  padding: 6px 11px;
  font-size: 11px;
  font-weight: 700;
  border-radius: 5px;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.15s ease;
}

.primary-action-btn {
  background: rgba(20, 184, 166, 0.22);
  border: 1px solid #14b8a6;
  color: #2dd4bf;
  white-space: nowrap;
}
.primary-action-btn:hover:not(:disabled) { background: #14b8a6; color: #050510; }

.curator-scan-btn {
  background: rgba(245, 158, 11, 0.22);
  border-color: #f59e0b;
  color: #fbbf24;
}
.curator-scan-btn:hover:not(:disabled) { background: #f59e0b; color: #050510; }

.action-btn {
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #e5e7eb;
  white-space: nowrap;
}
.action-btn:hover:not(:disabled) { border-color: #00bfff; color: #fff; }

.action-btn.btn-3d { background: rgba(0, 191, 255, 0.16); border-color: #00bfff; color: #7dd3fc; }
.action-btn.btn-3d:hover:not(:disabled) { background: #00bfff; color: #050510; }

.action-btn.btn-save-wg { background: rgba(20, 184, 166, 0.2); border-color: #14b8a6; color: #5eead4; }
.action-btn.btn-save-wg:hover:not(:disabled) { background: #14b8a6; color: #050510; }

.action-btn.btn-danger-soft { border-color: rgba(239, 68, 68, 0.45); color: #fca5a5; }
.action-btn.btn-danger-soft:hover:not(:disabled) { background: rgba(239, 68, 68, 0.25); color: #fff; }

.primary-action-btn:disabled, .action-btn:disabled { opacity: 0.35; cursor: not-allowed; }

/* KPI Strip */
.kpi-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; }
.kpi-tile { background: rgba(0, 0, 0, 0.28); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 5px; padding: 7px 9px; display: flex; flex-direction: column; gap: 2px; }
.kt-lbl { font-size: 9px; text-transform: uppercase; color: #888; }
.kt-val { font-size: 14px; font-weight: 700; color: #f3f4f6; }
.val-cyan { color: #00bfff; }
.val-green { color: #86efac; }
.val-amber { color: #fbbf24; }
.val-red { color: #fca5a5; }
.val-muted { color: #94a3b8; }

/* 2-Hop Flow Bar */
.chain-flow-bar { display: flex; align-items: center; gap: 8px; background: rgba(0, 0, 0, 0.25); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 6px; padding: 8px 12px; }
.cfb-node { flex: 1; padding: 6px 10px; border-radius: 5px; font-size: 11px; display: flex; flex-direction: column; gap: 2px; }
.cfb-step { font-size: 9px; text-transform: uppercase; color: #9ca3af; }
.cfb-ext { background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.35); color: #fcd34d; }
.cfb-tr { background: rgba(0, 191, 255, 0.12); border: 1px solid rgba(0, 191, 255, 0.4); color: #7dd3fc; }
.cfb-hop2 { background: rgba(92, 184, 92, 0.12); border: 1px solid rgba(92, 184, 92, 0.35); color: #86efac; }
.cfb-arrow { font-size: 16px; color: #6b7280; font-weight: 700; }

/* Detail Sections */
.detail-section { background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 6px; padding: 10px 12px; }
.ds-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
.ds-title { margin: 0; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; color: #e5e7eb; }
.title-cyan { color: #00bfff; }
.title-muted { color: #94a3b8; }
.ds-hint { font-size: 10px; color: #777; font-style: italic; }
.ds-empty { font-size: 11px; color: #777; font-style: italic; padding: 8px 4px; }

.paper-list { display: flex; flex-direction: column; gap: 6px; }
.core-paper-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; padding: 8px 10px; border-radius: 5px; background: rgba(0, 0, 0, 0.25); border: 1px solid rgba(255, 255, 255, 0.07); }
.row-verified { border-left: 3px solid #00bfff; }
.row-isolated { border-left: 3px solid #64748b; }
.row-clickable { cursor: pointer; }
.row-clickable:hover { background: rgba(20, 184, 166, 0.1); }
.cpr-main { flex: 1; min-width: 0; }
.cpr-title { font-size: 12px; font-weight: 600; color: #7dd3fc; cursor: pointer; line-height: 1.3; }
.cpr-title:hover { text-decoration: underline; color: #fff; }
.cpr-meta { font-size: 10.5px; color: #9ca3af; margin-top: 2px; }
.lag-tag { margin-left: 8px; color: #fbbf24; font-family: monospace; }
.multi-cite-tag { margin-left: 6px; color: #5eead4; font-size: 9.5px; font-weight: 600; }
.cpr-works-cited { font-size: 10px; color: #5eead4; margin-top: 3px; }
.downstream-preview { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; margin-top: 5px; }
.dp-lbl { font-size: 9.5px; color: #86efac; font-weight: 600; }
.dp-chip { font-size: 9.5px; padding: 1px 6px; border-radius: 3px; background: rgba(92, 184, 92, 0.14); border: 1px solid rgba(92, 184, 92, 0.35); color: #bbf7d0; cursor: pointer; }
.dp-chip:hover { background: rgba(92, 184, 92, 0.3); color: #fff; }
.dp-more { font-size: 9.5px; color: #888; }
.cpr-metrics { display: flex; gap: 4px; flex-shrink: 0; flex-wrap: wrap; justify-content: flex-end; }
.metric-pill { font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; white-space: nowrap; }
.pill-score { background: rgba(20, 184, 166, 0.2); border: 1px solid #14b8a6; color: #5eead4; }
.pill-in { background: rgba(0, 191, 255, 0.16); border: 1px solid rgba(0, 191, 255, 0.4); color: #7dd3fc; }
.pill-env { background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.35); color: #fcd34d; }
.pill-muted { background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.15); color: #94a3b8; }

.other-works-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 6px; }
.other-work-chip {
  text-align: left;
  padding: 6px 8px;
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #e5e7eb;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.other-work-chip:hover { border-color: #14b8a6; }
.ow-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; }
.ow-title { font-size: 10.5px; font-weight: 600; line-height: 1.25; }
.ow-add-btn {
  padding: 1px 6px;
  font-size: 9.5px;
  font-weight: 700;
  border-radius: 3px;
  background: rgba(20, 184, 166, 0.18);
  border: 1px solid rgba(20, 184, 166, 0.55);
  color: #5eead4;
  cursor: pointer;
  flex-shrink: 0;
}
.ow-add-btn:hover { background: #14b8a6; color: #050510; }
.ow-meta { font-size: 9.5px; color: #888; }

/* Author Tab */
.author-search-bar { display: flex; gap: 8px; }
.two-col-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
.mini-bars-row { display: flex; align-items: flex-end; gap: 5px; height: 92px; padding: 6px 4px 2px 4px; overflow-x: auto; }
.mini-bar-col { display: flex; flex-direction: column; align-items: center; min-width: 24px; height: 100%; }
.mb-cnt { font-size: 9px; color: #9ca3af; }
.mb-track { flex: 1; width: 14px; display: flex; align-items: flex-end; background: rgba(255, 255, 255, 0.04); border-radius: 3px; overflow: hidden; margin: 2px 0; }
.mb-fill { width: 100%; background: #14b8a6; border-radius: 2px; }
.mb-yr { font-size: 9px; color: #777; font-family: monospace; }

/* Batch Audit Tab */
.batch-input-panel { background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 6px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.bip-header { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
.bip-title { font-size: 11px; color: #cbd5e1; font-weight: 600; }
.wg-active-note { color: #5eead4; font-weight: 700; }
.oa-fallback-check { display: flex; align-items: center; gap: 5px; font-size: 10.5px; color: #7dd3fc; cursor: pointer; }
.batch-textarea { width: 100%; box-sizing: border-box; background: rgba(0, 0, 0, 0.45); border: 1px solid rgba(255, 255, 255, 0.18); border-radius: 5px; color: #f3f4f6; padding: 8px 10px; font-size: 11.5px; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; resize: vertical; }
.bip-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.batch-progress-bar { position: relative; height: 22px; background: rgba(0, 0, 0, 0.4); border: 1px solid rgba(20, 184, 166, 0.5); border-radius: 4px; overflow: hidden; }
.bpb-fill { height: 100%; background: rgba(20, 184, 166, 0.35); transition: width 0.2s ease; }
.bpb-text { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 10.5px; color: #fff; font-weight: 600; }
.batch-table-wrap { border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 6px; overflow: auto; background: rgba(0, 0, 0, 0.25); }
.batch-table { width: 100%; border-collapse: collapse; font-size: 11px; }
.batch-table th, .batch-table td { padding: 7px 8px; border-bottom: 1px solid rgba(255, 255, 255, 0.06); text-align: left; vertical-align: top; }
.batch-table th { background: #131624; color: #9ca3af; font-size: 9.5px; text-transform: uppercase; position: sticky; top: 0; }
.num-col { text-align: center !important; white-space: nowrap; }
.ref-cell { max-width: 240px; color: #cbd5e1; }
.match-cell { min-width: 220px; }
.matched-link { color: #7dd3fc; font-weight: 600; cursor: pointer; margin-bottom: 4px; }
.matched-link:hover { text-decoration: underline; }
.matched-wg-badge {
  color: #5eead4;
  font-weight: 700;
  cursor: pointer;
  margin-bottom: 4px;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(20, 184, 166, 0.15);
  border: 1px solid rgba(20, 184, 166, 0.4);
  display: inline-block;
}
.matched-wg-badge:hover { background: rgba(20, 184, 166, 0.3); color: #fff; }
.oa-blind-info { color: #fcd34d; font-size: 10.5px; margin-bottom: 4px; }
.unmatched-lbl { color: #777; font-style: italic; margin-bottom: 4px; }
.override-select { width: 100%; max-width: 260px; background: #070810; color: #d1d5db; border: 1px solid rgba(255, 255, 255, 0.16); border-radius: 3px; font-size: 10px; padding: 2px 4px; }
.conf-pill { display: inline-block; padding: 1px 6px; border-radius: 3px; font-size: 9.5px; font-weight: 700; white-space: nowrap; }
.cf-high { background: rgba(92, 184, 92, 0.2); color: #86efac; }
.cf-med { background: rgba(245, 158, 11, 0.2); color: #fcd34d; }
.cf-none { background: rgba(255, 255, 255, 0.07); color: #94a3b8; }
.tr-sub { color: #00bfff; font-size: 10px; }
.translators-cell { display: flex; flex-wrap: wrap; gap: 4px; }
.muted-dash { color: #666; }

/* Co-Citation Tab */
.cocite-builder { display: grid; grid-template-columns: 1fr 32px 1fr; gap: 10px; align-items: stretch; }
.cocite-card { background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 6px; padding: 10px 12px; display: flex; flex-direction: column; gap: 7px; }
.card-a { border-top: 2px solid #f59e0b; }
.card-b { border-top: 2px solid #f43f5e; }
.cc-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cc-badge { font-size: 10px; font-weight: 800; text-transform: uppercase; padding: 2px 7px; border-radius: 4px; }
.badge-a { background: rgba(245, 158, 11, 0.2); color: #fcd34d; }
.badge-b { background: rgba(244, 63, 94, 0.2); color: #fda4af; }
.cc-kind-tabs { display: flex; gap: 4px; }
.mini-tab { padding: 3px 7px; font-size: 10px; background: rgba(255, 255, 255, 0.05); border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 3px; color: #aaa; cursor: pointer; }
.mini-tab.active { background: rgba(0, 191, 255, 0.2); border-color: #00bfff; color: #7dd3fc; font-weight: 700; }
.cocite-intersect { display: flex; align-items: center; justify-content: center; font-size: 22px; font-weight: 800; color: #2dd4bf; }
.selected-pill { font-size: 10.5px; color: #86efac; background: rgba(92, 184, 92, 0.12); padding: 3px 7px; border-radius: 4px; }
.mini-suggestions { max-height: 130px; overflow-y: auto; background: #070912; border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 4px; }
.ms-item { padding: 5px 8px; font-size: 10.5px; color: #d1d5db; cursor: pointer; border-bottom: 1px solid rgba(255, 255, 255, 0.05); }
.ms-item:hover { background: rgba(0, 191, 255, 0.16); color: #fff; }
.cocite-run-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.bridge-refs-line { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 4px; font-size: 10px; }
.br-a { color: #fcd34d; }
.br-b { color: #fda4af; }

/* Curator Mass Candidate Finder Tab */
.cand-controls-panel {
  background: rgba(245, 158, 11, 0.06);
  border: 1px solid rgba(245, 158, 11, 0.35);
  border-radius: 6px;
  padding: 10px 12px;
}

.cand-controls-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.cand-field {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #cbd5e1;
}

.cand-check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #d1d5db;
  cursor: pointer;
}

.cand-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cand-card {
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-left: 3px solid #f59e0b;
  border-radius: 6px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cand-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.cand-cat-pill {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 4px;
  text-transform: uppercase;
}
.cat-dup { background: rgba(0, 191, 255, 0.2); border: 1px solid #00bfff; color: #7dd3fc; }
.cat-rep { background: rgba(20, 184, 166, 0.2); border: 1px solid #14b8a6; color: #5eead4; }
.cat-cross { background: rgba(239, 68, 68, 0.2); border: 1px solid #ef4444; color: #fca5a5; }
.cat-var { background: rgba(245, 158, 11, 0.2); border: 1px solid #f59e0b; color: #fcd34d; }

.cand-conf, .cand-stat { font-size: 11px; color: #cbd5e1; }
.cand-actions { margin-left: auto; display: flex; gap: 6px; flex-wrap: wrap; }

.cand-reasons-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.reason-chip {
  font-size: 9.5px;
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(0, 191, 255, 0.12);
  border: 1px solid rgba(0, 191, 255, 0.35);
  color: #7dd3fc;
}

.title-col { color: #f3f4f6; font-weight: 600; }
.auth-col { color: #9ca3af; }
</style>
