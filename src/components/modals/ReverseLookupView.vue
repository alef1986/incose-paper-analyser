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
        Start from a specific external publication, scholar, reference list, or pair of ideas and trace which INCOSE Core papers act as <b>Verified Translators</b> (Env Out &ge; 2 &amp; Indep. Core In &ge; 2) versus <b>Isolated Citers</b>. Respects active Journal &amp; Year filters in the left panel.
      </p>

      <div class="rl-tabs" role="tablist">
        <div class="rl-tab-wrap" :class="{ active: store.reverseLookupTab === 'paper' }">
          <button
            type="button"
            class="rl-tab-btn"
            @click="store.reverseLookupTab = 'paper'"
          >
            📄 1. Paper &rarr; Translators
          </button>
          <HelpTip term="reversePaper" />
        </div>

        <div class="rl-tab-wrap" :class="{ active: store.reverseLookupTab === 'author' }">
          <button
            type="button"
            class="rl-tab-btn"
            @click="store.reverseLookupTab = 'author'"
          >
            👤 2. Author Aggregator
          </button>
          <HelpTip term="reverseAuthor" />
        </div>

        <div class="rl-tab-wrap" :class="{ active: store.reverseLookupTab === 'batch' }">
          <button
            type="button"
            class="rl-tab-btn"
            @click="store.reverseLookupTab = 'batch'"
          >
            📋 3. Batch Bibliography Audit
          </button>
          <HelpTip term="reverseBatch" />
        </div>

        <div class="rl-tab-wrap" :class="{ active: store.reverseLookupTab === 'cocitation' }">
          <button
            type="button"
            class="rl-tab-btn"
            @click="store.reverseLookupTab = 'cocitation'"
          >
            🔗 4. Co-Citation Bridges
          </button>
          <HelpTip term="cocitationBridge" />
        </div>
      </div>

      <!-- Contextual 1-line Mode Explainer -->
      <div class="mode-guide-bar">
        <template v-if="store.reverseLookupTab === 'paper'">
          <span class="mg-tag">How to use:</span>
          Search one specific external paper/book (or DOI) to see which INCOSE <b>Verified Translators</b> imported it, who cited those translators (2-hop), or check a missing work in <b>OpenAlex</b>.
        </template>
        <template v-else-if="store.reverseLookupTab === 'author'">
          <span class="mg-tag">How to use:</span>
          Enter a scholar's surname to merge all their scattered editions/books into one cumulative INCOSE reception profile, yearly citation curve, and ranked list of translators.
        </template>
        <template v-else-if="store.reverseLookupTab === 'batch'">
          <span class="mg-tag">How to use:</span>
          Paste a reference list from Obsidian/Word (one per line) to instantly classify every citation as <b>Canon</b>, <b>Translated</b>, <b>Isolated only</b>, or <b>Blind Spot (0 refs)</b> and export Markdown/BibTeX.
        </template>
        <template v-else>
          <span class="mg-tag">How to use:</span>
          Pick any two external sources (<b>Author</b>, <b>Paper</b>, or <b>Discipline</b>) as A and B to find rare INCOSE bridge papers citing <b>both</b> simultaneously — or confirm a structural hole (0 bridges).
        </template>
      </div>
    </div>

    <!-- ====================================================== -->
    <!-- TAB 1: EXTERNAL PAPER -> CORE TRANSLATORS              -->
    <!-- ====================================================== -->
    <div v-if="store.reverseLookupTab === 'paper'" class="rl-body split-layout">
      <!-- Left Column: Search & Results + Blind Spot Fallback -->
      <div class="rl-col-search">
        <div class="search-box">
          <input
            type="text"
            v-model="paperQuery"
            @input="onPaperQueryInput"
            @keyup.enter="runPaperSearch"
            placeholder="Search external work by title, author, DOI, or W-ID..."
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

        <!-- Local Graph Matches -->
        <div class="results-header">
          <span>Local Graph Matches ({{ paperMatches.length }})</span>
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
          <div
            v-for="item in paperMatches"
            :key="item.node.id"
            class="match-card"
            :class="{ selected: selectedPaperId === item.node.id }"
            @click="selectPaper(item.node.id)"
          >
            <div class="mc-title">{{ item.node.title }}</div>
            <div class="mc-meta">
              <span>{{ item.node.publicationYear || 'n.d.' }} · {{ shortAuthors(item.node.authors) }}</span>
            </div>
            <div class="mc-badges">
              <span class="status-pill" :class="statusClass(item.status)">{{ item.status }}</span>
              <span class="mini-stat">Core Citers: <b>{{ item.citingCoreCount }}</b></span>
              <span class="mini-stat stat-cyan" v-if="item.verifiedTranslatorCount > 0">
                Translators: <b>{{ item.verifiedTranslatorCount }}</b>
              </span>
            </div>
          </div>

          <!-- Not Found / Paper-Level Blind Spot Assistant -->
          <div v-if="paperQuery.trim().length >= 3 && paperMatches.length === 0" class="not-found-box">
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

          <div v-if="paperQuery.trim().length < 2 && paperMatches.length === 0" class="empty-hint-box">
            Type an external book, paper title, author surname, or DOI to trace its INCOSE translators.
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

      <!-- Right Column: Detailed Paper Card & 2-Hop Adoption Chain -->
      <div class="rl-col-detail">
        <div v-if="!paperAnalysis" class="detail-placeholder">
          <div class="dp-icon">📄</div>
          <div class="dp-title">Select an external work on the left</div>
          <p class="dp-sub">
            Inspect Verified Translators vs. Isolated Citers, 2-hop internal adoption across INCOSE, citation lag, 3D Translation Chain, and 1-click Obsidian Markdown / BibTeX export.
          </p>
        </div>

        <template v-else>
          <!-- Target Paper Header Card -->
          <div class="detail-hero">
            <div class="hero-top">
              <span class="status-pill large-pill" :class="statusClass(paperAnalysis.status)">{{ paperAnalysis.status }}</span>
              <span class="tax-crumb" v-if="paperAnalysis.targetNode.domain !== 'Unknown'">
                {{ paperAnalysis.targetNode.domain }} &rarr; {{ paperAnalysis.targetNode.field }}
                <template v-if="paperAnalysis.targetNode.subfield !== 'Unknown'"> &rarr; {{ paperAnalysis.targetNode.subfield }}</template>
              </span>
              <div class="hero-btns">
                <button
                  type="button"
                  class="action-btn btn-3d"
                  :disabled="paperAnalysis.citingCoreCount === 0"
                  @click="showChainIn3D(paperAnalysis.chainSpec)"
                  title="Isolate [External Paper ➔ Core Translators ➔ 2-Hop Citing Core] in the 3D Graph"
                >
                  🧊 Show Chain in 3D
                </button>
                <button
                  type="button"
                  class="action-btn"
                  :class="{ copied: copiedKey === 'paper-md' }"
                  @click="copyExport('paper-md', formatPaperAnalysisToMarkdown(paperAnalysis, store.translatorScoringMode))"
                >
                  {{ copiedKey === 'paper-md' ? '✓ MD Copied' : '📋 Copy MD' }}
                </button>
                <button
                  type="button"
                  class="action-btn"
                  :class="{ copied: copiedKey === 'paper-bib' }"
                  @click="copyExport('paper-bib', formatNodesToBibtex([paperAnalysis.targetNode, ...paperAnalysis.verifiedTranslators, ...paperAnalysis.isolatedCiters]))"
                >
                  {{ copiedKey === 'paper-bib' ? '✓ BibTeX' : '📚 BibTeX' }}
                </button>
              </div>
            </div>

            <h3 class="hero-title">{{ paperAnalysis.targetNode.title }}</h3>
            <div class="hero-meta">
              <span><b>Authors:</b> {{ paperAnalysis.targetNode.authors || 'Unknown' }}</span>
              <span><b>Year:</b> {{ paperAnalysis.targetYear || 'Unknown' }}</span>
              <a
                class="ext-link"
                :href="nodeHref(paperAnalysis.targetNode)"
                target="_blank"
                rel="noopener noreferrer"
              >
                ↗ Open Source
              </a>
            </div>

            <!-- 5 KPI Strip -->
            <div class="kpi-strip">
              <div class="kpi-tile">
                <span class="kt-lbl">Verified Translators</span>
                <span class="kt-val val-cyan">{{ paperAnalysis.verifiedTranslators.length }}</span>
              </div>
              <div class="kpi-tile">
                <span class="kt-lbl">Isolated Citers</span>
                <span class="kt-val val-muted">{{ paperAnalysis.isolatedCiters.length }}</span>
              </div>
              <div class="kpi-tile">
                <span class="kt-lbl">2-Hop Core Adoption</span>
                <span class="kt-val val-green">{{ paperAnalysis.secondHopCoreNodes.length }}</span>
              </div>
              <div class="kpi-tile">
                <span class="kt-lbl">Citation Span</span>
                <span class="kt-val">
                  {{ paperAnalysis.firstCitingYear ? `${paperAnalysis.firstCitingYear}–${paperAnalysis.lastCitingYear}` : '—' }}
                </span>
              </div>
              <div class="kpi-tile">
                <span class="kt-lbl">Median Lag</span>
                <span class="kt-val val-amber">
                  {{ paperAnalysis.lagStats.median !== null ? paperAnalysis.lagStats.median.toFixed(1) + ' yrs' : 'N/A' }}
                </span>
              </div>
            </div>
          </div>

          <!-- Visual 2-Hop Chain Summary Bar -->
          <div class="chain-flow-bar">
            <div class="cfb-node cfb-ext">
              <span class="cfb-step">Tier 1: External</span>
              <b>1 work</b> ({{ paperAnalysis.targetYear || 'n.d.' }})
            </div>
            <span class="cfb-arrow">&larr;</span>
            <div class="cfb-node cfb-tr">
              <span class="cfb-step">Tier 2: INCOSE Translators</span>
              <b>{{ paperAnalysis.verifiedTranslators.length }} verified</b> (+ {{ paperAnalysis.isolatedCiters.length }} isolated)
            </div>
            <span class="cfb-arrow">&larr;</span>
            <div class="cfb-node cfb-hop2">
              <span class="cfb-step">Tier 3: 2-Hop Core Adoption</span>
              <b>{{ paperAnalysis.secondHopCoreNodes.length }} independent papers</b>
            </div>
          </div>

          <!-- Section A: Verified Translators -->
          <div class="detail-section">
            <div class="ds-header">
              <h4 class="ds-title title-cyan">
                ◆ Verified Translators ({{ paperAnalysis.verifiedTranslators.length }})
              </h4>
              <span class="ds-hint">Env Out &ge; 2 &amp; Indep. Core In &ge; 2 (self-citations excluded)</span>
            </div>

            <div v-if="paperAnalysis.verifiedTranslators.length === 0" class="ds-empty">
              No verified INCOSE Translators cite this work yet (only isolated mentions or zero citations).
            </div>
            <div v-else class="paper-list">
              <div
                v-for="tr in paperAnalysis.verifiedTranslators"
                :key="tr.node.id"
                class="core-paper-row row-verified"
              >
                <div class="cpr-main">
                  <div class="cpr-title" @click="inspectCoreNode(tr.node.id)">{{ tr.node.title }}</div>
                  <div class="cpr-meta">
                    {{ tr.year || 'n.d.' }} · {{ shortAuthors(tr.node.authors) }}
                    <span v-if="tr.lag !== null" class="lag-tag">Lag: {{ tr.lag }}y</span>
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
                ● Isolated Citers ({{ paperAnalysis.isolatedCiters.length }})
              </h4>
              <span class="ds-hint">Indep. Core In &lt; 2 — mentions that did not yet spread through the INCOSE core</span>
            </div>
            <div v-if="paperAnalysis.isolatedCiters.length === 0" class="ds-empty">
              None — every INCOSE paper citing this source is a Verified Translator.
            </div>
            <div v-else class="paper-list compact-list">
              <div
                v-for="ic in paperAnalysis.isolatedCiters.slice(0, 40)"
                :key="ic.node.id"
                class="core-paper-row row-isolated"
              >
                <div class="cpr-main">
                  <div class="cpr-title" @click="inspectCoreNode(ic.node.id)">{{ ic.node.title }}</div>
                  <div class="cpr-meta">
                    {{ ic.year || 'n.d.' }} · {{ shortAuthors(ic.node.authors) }}
                    <span v-if="ic.lag !== null" class="lag-tag">Lag: {{ ic.lag }}y</span>
                  </div>
                </div>
                <div class="cpr-metrics">
                  <span class="metric-pill pill-muted">Indep: {{ ic.cInIndep }}</span>
                  <span class="metric-pill pill-env">Env: {{ ic.eOut }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Section C: Other Works by Same Author in Local Graph -->
          <div v-if="paperAnalysis.otherAuthorWorks.length > 0" class="detail-section">
            <div class="ds-header">
              <h4 class="ds-title">📚 Other Works by This Author in Graph ({{ paperAnalysis.otherAuthorWorks.length }})</h4>
            </div>
            <div class="other-works-grid">
              <button
                v-for="ow in paperAnalysis.otherAuthorWorks"
                :key="ow.node.id"
                type="button"
                class="other-work-chip"
                @click="selectPaper(ow.node.id)"
                :title="ow.node.title"
              >
                <span class="ow-title">{{ truncate(ow.node.title, 48) }}</span>
                <span class="ow-meta">{{ ow.node.publicationYear || 'n.d.' }} · {{ ow.citingCoreCount }} cites</span>
              </button>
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
          <!-- Left: Top Translators of this Author -->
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

          <!-- Right: Aggregated Editions / Works in Environment -->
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
    <!-- TAB 3: BATCH BIBLIOGRAPHY AUDIT (OBSIDIAN / TEXT)      -->
    <!-- ====================================================== -->
    <div v-else-if="store.reverseLookupTab === 'batch'" class="rl-body single-col-body">
      <div class="batch-input-panel">
        <div class="bip-header">
          <span class="bip-title">Paste Reference List (one reference per line — Obsidian bullets, numbered list, APA/IEEE, or DOIs)</span>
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
              <th>Matched Local Node (Manual Override)</th>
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
                <div v-if="row.matchedNode" class="matched-link" @click="openPaperFromOtherTab(row.matchedNode.id)">
                  {{ truncate(row.matchedNode.title, 62) }} ({{ row.matchedNode.publicationYear || 'n.d.' }})
                </div>
                <div v-else-if="row.openAlexWork" class="oa-blind-info">
                  🌐 {{ truncate(row.openAlexWork.title, 56) }} ({{ row.openAlexWork.citedByCount.toLocaleString() }} global cites · {{ row.openAlexWork.subfield }})
                </div>
                <div v-else class="unmatched-lbl">No local match</div>

                <!-- Manual Override Selector when multiple candidates exist -->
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
  </section>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { useGraphStore } from '../../store/graphStore.js'
import HelpTip from '../common/HelpTip.vue'
import { buildShareUrl, copyTextToClipboard } from '../../utils/urlState.js'
import {
  searchExternalWorks,
  findOtherWorksByAuthor,
  analyzeExternalPaper,
  checkPaperInOpenAlex,
  aggregateAuthorReception,
  auditBibliographyBatch,
  overrideBatchAuditRow,
  buildDisciplineCatalog,
  findCoCitationBridges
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
  activeYears: store.activeFilters.years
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
    if (selectedPaperId.value) overrides.targetNode = selectedPaperId.value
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
// TAB 1: Paper -> Translators
// ==========================================================
const paperQuery = ref('')
const paperMatches = ref([])
const selectedPaperId = ref(null)
const openAlexResult = ref(null)
const isCheckingOpenAlex = ref(false)
let searchDebounce = null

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
  selectedPaperId.value = null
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
  selectedPaperId.value = nodeId
}

const paperAnalysis = computed(() => {
  if (!store.graphModel || !selectedPaperId.value) return null
  // Depend on reactive filters so changing left-panel journals/years/scoring updates live
  void store.translatorScoringMode
  void store.selectedISSNs
  void store.activeFilters.years
  return analyzeExternalPaper(store.graphModel, selectedPaperId.value, getAnalysisContext())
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
  selectedPaperId.value = nodeId
  store.reverseLookupTab = 'paper'
  runPaperSearch()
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

// Consume intents from NodeInfoModal ("Trace Translators") or deep URL links
watch(
  () => store.reverseLookupIntent,
  (intent) => {
    if (!intent) return
    if (intent.tab) store.reverseLookupTab = intent.tab
    if (intent.tab === 'author' && intent.query) {
      authorQuery.value = intent.query
      activeAuthorTerm.value = intent.query
    } else if (intent.nodeId) {
      selectedPaperId.value = intent.nodeId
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

.scoring-pill b {
  color: #7dd3fc;
}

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

.icon-btn:hover {
  border-color: #00bfff;
  color: #fff;
}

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

.rl-tab-btn {
  padding: 6px 6px 6px 11px;
  font-size: 11.5px;
  font-weight: 600;
  background: transparent;
  border: none;
  color: #9ca3af;
  cursor: pointer;
  font-family: inherit;
}

.rl-tab-wrap:hover .rl-tab-btn {
  color: #fff;
}

.rl-tab-wrap.active .rl-tab-btn {
  color: #2dd4bf;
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

/* Body Layouts */
.rl-body {
  flex: 1 1 0%;
  min-height: 0;
  overflow: hidden;
}

.split-layout {
  display: grid;
  grid-template-columns: 360px 1fr;
  gap: 16px;
}

.single-col-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  padding-right: 4px;
}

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
.search-box {
  position: relative;
  display: flex;
  align-items: center;
}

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

.rl-select {
  padding-right: 8px;
}

.rl-input:focus,
.rl-select:focus {
  outline: none;
  border-color: #14b8a6;
}

.clear-x {
  position: absolute;
  right: 8px;
  background: transparent;
  border: none;
  color: #888;
  cursor: pointer;
}

.clear-x:hover { color: #fff; }

.quick-examples {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.qe-lbl {
  font-size: 10px;
  color: #888;
  text-transform: uppercase;
}

.qe-chip {
  font-size: 10px;
  padding: 2px 7px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.15);
  color: #cbd5e1;
  cursor: pointer;
}

.qe-chip:hover {
  border-color: #2dd4bf;
  color: #2dd4bf;
}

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

.oa-check-mini-btn:hover:not(:disabled) {
  background: rgba(0, 191, 255, 0.3);
  color: #fff;
}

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

.match-card:hover {
  background: rgba(20, 184, 166, 0.1);
  border-color: rgba(20, 184, 166, 0.45);
}

.match-card.selected {
  background: rgba(20, 184, 166, 0.18);
  border-color: #14b8a6;
}

.mc-title {
  font-size: 11.5px;
  font-weight: 600;
  color: #f3f4f6;
  line-height: 1.3;
}

.mc-meta {
  font-size: 10px;
  color: #9ca3af;
  margin-top: 3px;
}

.mc-badges {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 5px;
  flex-wrap: wrap;
}

.mini-stat {
  font-size: 10px;
  color: #cbd5e1;
}

.stat-cyan b {
  color: #00bfff;
}

/* Status Pills */
.status-pill {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 9.5px;
  font-weight: 700;
  text-transform: uppercase;
}

.large-pill {
  padding: 3px 8px;
  font-size: 10.5px;
}

.st-canon {
  background: rgba(92, 184, 92, 0.22);
  border: 1px solid #5cb85c;
  color: #86efac;
}

.st-translated {
  background: rgba(0, 191, 255, 0.2);
  border: 1px solid #00bfff;
  color: #7dd3fc;
}

.st-isolated {
  background: rgba(245, 158, 11, 0.2);
  border: 1px solid #f59e0b;
  color: #fcd34d;
}

.st-blindspot {
  background: rgba(239, 68, 68, 0.2);
  border: 1px solid #ef4444;
  color: #fca5a5;
}

/* Not Found & OpenAlex Card */
.not-found-box,
.oa-result-card {
  background: rgba(0, 0, 0, 0.35);
  border: 1px dashed rgba(0, 191, 255, 0.4);
  border-radius: 6px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.nf-title {
  font-size: 12px;
  font-weight: 700;
  color: #fca5a5;
}

.nf-desc {
  margin: 0;
  font-size: 11px;
  color: #9ca3af;
}

.oa-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11px;
  font-weight: 700;
  color: #7dd3fc;
}

.clear-x-inline {
  background: transparent;
  border: none;
  color: #888;
  cursor: pointer;
}

.oa-work-title {
  font-size: 12px;
  font-weight: 700;
  color: #fff;
}

.oa-work-meta,
.oa-tax {
  font-size: 10.5px;
  color: #cbd5e1;
}

.oa-kpi-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.oa-kpi {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 3px;
  background: rgba(255, 255, 255, 0.07);
}

.oa-kpi.kpi-green { color: #86efac; border: 1px solid rgba(92, 184, 92, 0.4); }
.oa-kpi.kpi-red { color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.4); }

.oa-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mini-action-btn {
  padding: 6px 8px;
  font-size: 10.5px;
  font-weight: 600;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #e5e7eb;
  cursor: pointer;
  text-align: left;
}

.mini-action-btn.accent-btn {
  background: rgba(20, 184, 166, 0.18);
  border-color: #14b8a6;
  color: #5eead4;
}

.mini-action-btn:hover {
  filter: brightness(1.18);
}

.empty-hint-box,
.detail-placeholder {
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
.dp-sub { max-width: 480px; margin: 0; font-size: 11.5px; color: #9ca3af; line-height: 1.5; }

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

.hero-top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.tax-crumb {
  font-size: 10.5px;
  color: #86efac;
}

.hero-btns {
  margin-left: auto;
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.hero-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #fff;
  line-height: 1.35;
}

.hero-meta {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
  font-size: 11px;
  color: #cbd5e1;
}

.ext-link {
  color: #f59e0b;
  font-weight: 600;
  text-decoration: underline;
}

.primary-action-btn,
.action-btn {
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

.primary-action-btn:hover:not(:disabled) {
  background: #14b8a6;
  color: #050510;
}

.action-btn {
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #e5e7eb;
  white-space: nowrap;
}

.action-btn:hover:not(:disabled) {
  border-color: #00bfff;
  color: #fff;
}

.action-btn.btn-3d {
  background: rgba(0, 191, 255, 0.16);
  border-color: #00bfff;
  color: #7dd3fc;
}

.action-btn.btn-3d:hover:not(:disabled) {
  background: #00bfff;
  color: #050510;
}

.primary-action-btn:disabled,
.action-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* KPI Strip */
.kpi-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 8px;
}

.kpi-tile {
  background: rgba(0, 0, 0, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 5px;
  padding: 7px 9px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.kt-lbl {
  font-size: 9px;
  text-transform: uppercase;
  color: #888;
}

.kt-val {
  font-size: 14px;
  font-weight: 700;
  color: #f3f4f6;
}

.val-cyan { color: #00bfff; }
.val-green { color: #86efac; }
.val-amber { color: #fbbf24; }
.val-red { color: #fca5a5; }
.val-muted { color: #94a3b8; }

/* 2-Hop Flow Bar */
.chain-flow-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  padding: 8px 12px;
}

.cfb-node {
  flex: 1;
  padding: 6px 10px;
  border-radius: 5px;
  font-size: 11px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cfb-step {
  font-size: 9px;
  text-transform: uppercase;
  color: #9ca3af;
}

.cfb-ext { background: rgba(245, 158, 11, 0.12); border: 1px solid rgba(245, 158, 11, 0.35); color: #fcd34d; }
.cfb-tr { background: rgba(0, 191, 255, 0.12); border: 1px solid rgba(0, 191, 255, 0.4); color: #7dd3fc; }
.cfb-hop2 { background: rgba(92, 184, 92, 0.12); border: 1px solid rgba(92, 184, 92, 0.35); color: #86efac; }

.cfb-arrow {
  font-size: 16px;
  color: #6b7280;
  font-weight: 700;
}

/* Detail Sections */
.detail-section {
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  padding: 10px 12px;
}

.ds-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.ds-title {
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  color: #e5e7eb;
}

.title-cyan { color: #00bfff; }
.title-muted { color: #94a3b8; }

.ds-hint {
  font-size: 10px;
  color: #777;
  font-style: italic;
}

.ds-empty {
  font-size: 11px;
  color: #777;
  font-style: italic;
  padding: 8px 4px;
}

.paper-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.core-paper-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 5px;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.row-verified {
  border-left: 3px solid #00bfff;
}

.row-isolated {
  border-left: 3px solid #64748b;
}

.row-clickable {
  cursor: pointer;
}

.row-clickable:hover {
  background: rgba(20, 184, 166, 0.1);
}

.cpr-main {
  flex: 1;
  min-width: 0;
}

.cpr-title {
  font-size: 12px;
  font-weight: 600;
  color: #7dd3fc;
  cursor: pointer;
  line-height: 1.3;
}

.cpr-title:hover {
  text-decoration: underline;
  color: #fff;
}

.cpr-meta {
  font-size: 10.5px;
  color: #9ca3af;
  margin-top: 2px;
}

.lag-tag {
  margin-left: 8px;
  color: #fbbf24;
  font-family: monospace;
}

.cpr-works-cited {
  font-size: 10px;
  color: #5eead4;
  margin-top: 3px;
}

.downstream-preview {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 5px;
}

.dp-lbl {
  font-size: 9.5px;
  color: #86efac;
  font-weight: 600;
}

.dp-chip {
  font-size: 9.5px;
  padding: 1px 6px;
  border-radius: 3px;
  background: rgba(92, 184, 92, 0.14);
  border: 1px solid rgba(92, 184, 92, 0.35);
  color: #bbf7d0;
  cursor: pointer;
}

.dp-chip:hover {
  background: rgba(92, 184, 92, 0.3);
  color: #fff;
}

.dp-more {
  font-size: 9.5px;
  color: #888;
}

.cpr-metrics {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.metric-pill {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  white-space: nowrap;
}

.pill-score { background: rgba(20, 184, 166, 0.2); border: 1px solid #14b8a6; color: #5eead4; }
.pill-in { background: rgba(0, 191, 255, 0.16); border: 1px solid rgba(0, 191, 255, 0.4); color: #7dd3fc; }
.pill-env { background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.35); color: #fcd34d; }
.pill-muted { background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.15); color: #94a3b8; }

.other-works-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 6px;
}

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
  gap: 2px;
}

.other-work-chip:hover {
  border-color: #14b8a6;
}

.ow-title { font-size: 10.5px; font-weight: 600; }
.ow-meta { font-size: 9.5px; color: #888; }

/* Author Tab */
.author-search-bar {
  display: flex;
  gap: 8px;
}

.two-col-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.mini-bars-row {
  display: flex;
  align-items: flex-end;
  gap: 5px;
  height: 92px;
  padding: 6px 4px 2px 4px;
  overflow-x: auto;
}

.mini-bar-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 24px;
  height: 100%;
}

.mb-cnt { font-size: 9px; color: #9ca3af; }
.mb-track {
  flex: 1;
  width: 14px;
  display: flex;
  align-items: flex-end;
  background: rgba(255, 255, 255, 0.04);
  border-radius: 3px;
  overflow: hidden;
  margin: 2px 0;
}
.mb-fill { width: 100%; background: #14b8a6; border-radius: 2px; }
.mb-yr { font-size: 9px; color: #777; font-family: monospace; }

/* Batch Audit Tab */
.batch-input-panel {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bip-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.bip-title { font-size: 11px; color: #cbd5e1; font-weight: 600; }

.oa-fallback-check {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  color: #7dd3fc;
  cursor: pointer;
}

.batch-textarea {
  width: 100%;
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 5px;
  color: #f3f4f6;
  padding: 8px 10px;
  font-size: 11.5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  resize: vertical;
}

.bip-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.batch-progress-bar {
  position: relative;
  height: 22px;
  background: rgba(0, 0, 0, 0.4);
  border: 1px solid rgba(20, 184, 166, 0.5);
  border-radius: 4px;
  overflow: hidden;
}

.bpb-fill {
  height: 100%;
  background: rgba(20, 184, 166, 0.35);
  transition: width 0.2s ease;
}

.bpb-text {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10.5px;
  color: #fff;
  font-weight: 600;
}

.batch-table-wrap {
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  overflow: auto;
  background: rgba(0, 0, 0, 0.25);
}

.batch-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}

.batch-table th,
.batch-table td {
  padding: 7px 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  text-align: left;
  vertical-align: top;
}

.batch-table th {
  background: #131624;
  color: #9ca3af;
  font-size: 9.5px;
  text-transform: uppercase;
  position: sticky;
  top: 0;
}

.num-col { text-align: center !important; white-space: nowrap; }
.ref-cell { max-width: 240px; color: #cbd5e1; }
.match-cell { min-width: 220px; }

.matched-link {
  color: #7dd3fc;
  font-weight: 600;
  cursor: pointer;
  margin-bottom: 4px;
}
.matched-link:hover { text-decoration: underline; }
.oa-blind-info { color: #fcd34d; font-size: 10.5px; margin-bottom: 4px; }
.unmatched-lbl { color: #777; font-style: italic; margin-bottom: 4px; }

.override-select {
  width: 100%;
  max-width: 260px;
  background: #070810;
  color: #d1d5db;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 3px;
  font-size: 10px;
  padding: 2px 4px;
}

.conf-pill {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 9.5px;
  font-weight: 700;
  white-space: nowrap;
}

.cf-high { background: rgba(92, 184, 92, 0.2); color: #86efac; }
.cf-med { background: rgba(245, 158, 11, 0.2); color: #fcd34d; }
.cf-none { background: rgba(255, 255, 255, 0.07); color: #94a3b8; }

.tr-sub { color: #00bfff; font-size: 10px; }
.translators-cell { display: flex; flex-wrap: wrap; gap: 4px; }
.muted-dash { color: #666; }

/* Co-Citation Tab */
.cocite-builder {
  display: grid;
  grid-template-columns: 1fr 32px 1fr;
  gap: 10px;
  align-items: stretch;
}

.cocite-card {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 6px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.card-a { border-top: 2px solid #f59e0b; }
.card-b { border-top: 2px solid #f43f5e; }

.cc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cc-badge {
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  padding: 2px 7px;
  border-radius: 4px;
}

.badge-a { background: rgba(245, 158, 11, 0.2); color: #fcd34d; }
.badge-b { background: rgba(244, 63, 94, 0.2); color: #fda4af; }

.cc-kind-tabs {
  display: flex;
  gap: 4px;
}

.mini-tab {
  padding: 3px 7px;
  font-size: 10px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 3px;
  color: #aaa;
  cursor: pointer;
}

.mini-tab.active {
  background: rgba(0, 191, 255, 0.2);
  border-color: #00bfff;
  color: #7dd3fc;
  font-weight: 700;
}

.cocite-intersect {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  font-weight: 800;
  color: #2dd4bf;
}

.selected-pill {
  font-size: 10.5px;
  color: #86efac;
  background: rgba(92, 184, 92, 0.12);
  padding: 3px 7px;
  border-radius: 4px;
}

.mini-suggestions {
  max-height: 130px;
  overflow-y: auto;
  background: #070912;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 4px;
}

.ms-item {
  padding: 5px 8px;
  font-size: 10.5px;
  color: #d1d5db;
  cursor: pointer;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}
.ms-item:hover {
  background: rgba(0, 191, 255, 0.16);
  color: #fff;
}

.cocite-run-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.bridge-refs-line {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 4px;
  font-size: 10px;
}

.br-a { color: #fcd34d; }
.br-b { color: #fda4af; }
</style>
