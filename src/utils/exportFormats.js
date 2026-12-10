// src/utils/exportFormats.js

function cleanLine(str) {
  return String(str || '').replace(/[\r\n|]+/g, ' ').trim()
}

function makeCiteKey(node) {
  const firstAuth = String(node.authors || 'unknown')
    .split(',')[0]
    .trim()
    .split(/\s+/)
    .pop()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '') || 'anon'
  const yr = node.publicationYear || node.year || 'nd'
  const shortId = String(node.id || '')
    .replace(/^https?:\/\/openalex\.org\//i, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(-6)
    .toLowerCase()
  return `${firstAuth}${yr}_${shortId || 'ref'}`
}

export function formatNodesToBibtex(nodes = []) {
  if (!Array.isArray(nodes) || nodes.length === 0) return ''
  const seen = new Set()
  const entries = []

  for (const raw of nodes) {
    const node = raw?.node || raw
    if (!node || !node.id || seen.has(node.id)) continue
    seen.add(node.id)

    const key = makeCiteKey(node)
    const year = node.publicationYear || node.year || ''
    const authorsBib = String(node.authors || 'Unknown')
      .split(',')
      .map(a => a.trim())
      .filter(Boolean)
      .join(' and ')
    const isProc = String(node.pubType || '').includes('proceedings')
    const entryType = isProc ? 'inproceedings' : 'article'
    const url = String(node.id || '').startsWith('http') ? node.id : `https://openalex.org/${node.id}`

    const lines = [
      `@${entryType}{${key},`,
      `  author = {${cleanLine(authorsBib)}},`,
      `  title = {{${cleanLine(node.title || 'Untitled')}}},`
    ]
    if (year) lines.push(`  year = {${year}},`)
    if (node.doi) lines.push(`  doi = {${node.doi}},`)
    lines.push(`  url = {${url}}`)
    lines.push('}')
    entries.push(lines.join('\n'))
  }

  return entries.join('\n\n')
}

export function formatPaperAnalysisToMarkdown(analysis, scoringMode = 'impact') {
  if (!analysis || !analysis.targetNode) return ''
  const n = analysis.targetNode
  const scoreLabel = scoringMode === 'harmonic' ? 'Harmonic F1' : 'Impact Resonance'
  const lagStr = analysis.lagStats?.median !== null
    ? `${analysis.lagStats.median.toFixed(1)} yrs (IQR ${analysis.lagStats.q1?.toFixed(0)}–${analysis.lagStats.q3?.toFixed(0)})`
    : 'N/A'

  const lines = []

  if (analysis.isWorkGroup) {
    const groupKind = analysis.isTemporary ? 'Temporary Analysis Group' : 'Saved Work Group'
    const lagModeLabel = analysis.lagMode === 'exact_edition'
      ? 'Exact Cited Edition Year (earliest cited per core paper)'
      : `Canonical / Earliest Year (${analysis.effectiveCanonicalYear || 'n.d.'})`

    lines.push(`## External Work Group → INCOSE Translators (${groupKind})`)
    lines.push(``)
    lines.push(`- **Work Group:** ${cleanLine(analysis.workGroupTitle)} (${analysis.memberNodes.length} non-destructively grouped nodes)`)
    if (analysis.rationale) {
      lines.push(`- **Grouping Rationale:** ${cleanLine(analysis.rationale)}`)
    }
    lines.push(`- **Citation Lag Mode:** ${lagModeLabel}`)
    lines.push(`- **INCOSE Status:** \`${analysis.status}\` — **${analysis.citingCoreCount} deduplicated citing core papers** (${analysis.deduplicatedEdgesCount} cross-edition duplicate refs collapsed from ${analysis.rawCitationEdgesCount} raw refs)`)
    lines.push(`- **Breakdown:** ${analysis.verifiedTranslators.length} Verified Translators · ${analysis.isolatedCiters.length} Isolated Citers · ${analysis.secondHopCoreNodes.length} 2-Hop Independent Core Papers`)
    lines.push(`- **Temporal Span:** ${analysis.firstCitingYear || '—'}–${analysis.lastCitingYear || '—'} | **Median Lag:** ${lagStr}`)
    if (analysis.guardrails?.warnings?.length > 0) {
      lines.push(`- **Audit Guardrails Noted:** ${analysis.guardrails.warnings.map(w => w.title).join('; ')}`)
    }
    lines.push(``)
    lines.push(`### Grouped Source Nodes (Non-Destructive Provenance)`)
    lines.push(`| Year | Type | Title | Authors | ID / DOI | Core Citers |`)
    lines.push(`| :---: | :--- | :--- | :--- | :--- | :---: |`)
    ;(analysis.memberStats || []).forEach(ms => {
      const idOrDoi = ms.doi ? `doi:${ms.doi}` : String(ms.node.id || '').replace(/^https?:\/\/openalex\.org\//i, '')
      lines.push(
        `| ${ms.year || 'n.d.'} | ${cleanLine(ms.pubType)} | ${cleanLine(ms.node.title)} | ${cleanLine(ms.node.authors)} | \`${cleanLine(idOrDoi)}\` | ${ms.citingCoreCount} |`
      )
    })
    lines.push(``)
  } else {
    lines.push(`## External Paper → INCOSE Translators`)
    lines.push(``)
    lines.push(`- **Source:** ${cleanLine(n.title)} (${analysis.targetYear || 'n.d.'})`)
    lines.push(`- **Authors:** ${cleanLine(n.authors)}`)
    lines.push(`- **Taxonomy:** ${n.domain || 'Unknown'} → ${n.field || 'Unknown'} → ${n.subfield || 'Unknown'}`)
    lines.push(`- **INCOSE Status:** \`${analysis.status}\` (${analysis.citingCoreCount} citing core papers: ${analysis.verifiedTranslators.length} Verified Translators, ${analysis.isolatedCiters.length} Isolated Citers)`)
    lines.push(`- **Temporal Span:** ${analysis.firstCitingYear || '—'}–${analysis.lastCitingYear || '—'} | **Median Lag:** ${lagStr}`)
    lines.push(`- **2-Hop Core Adoption:** ${analysis.secondHopCoreNodes.length} independent INCOSE papers citing the translators`)
    lines.push(``)
  }

  if (analysis.verifiedTranslators.length > 0) {
    lines.push(`### Verified Translators (Ranked by ${scoreLabel})`)
    lines.push(`| Year | Translator Paper | Authors | Env Out | Indep. Core In | Score | 2-Hop Citers |`)
    lines.push(`| :--- | :--- | :--- | :---: | :---: | :---: | :---: |`)
    analysis.verifiedTranslators.slice(0, 30).forEach(t => {
      lines.push(
        `| ${t.year || '—'} | ${cleanLine(t.node.title)} | ${cleanLine(t.node.authors)} | ${t.eOut} | ${t.cInIndep} | ${t.score} | ${t.downstreamCount} |`
      )
    })
    lines.push('')
  }

  if (analysis.isolatedCiters.length > 0) {
    lines.push(`### Isolated Citers (Indep. Core In < 2)`)
    lines.push(`| Year | Paper | Authors | Indep. Core In |`)
    lines.push(`| :--- | :--- | :--- | :---: |`)
    analysis.isolatedCiters.slice(0, 20).forEach(c => {
      lines.push(`| ${c.year || '—'} | ${cleanLine(c.node.title)} | ${cleanLine(c.node.authors)} | ${c.cInIndep} |`)
    })
    lines.push('')
  }

  return lines.join('\n')
}

export function formatAuthorAnalysisToMarkdown(analysis, scoringMode = 'impact') {
  if (!analysis) return ''
  const scoreLabel = scoringMode === 'harmonic' ? 'Harmonic F1' : 'Impact Resonance'
  const lines = [
    `## Author Reception in INCOSE: ${analysis.authorQuery}`,
    ``,
    `- **Matched Works in Graph:** ${analysis.totalWorks}`,
    `- **Total Citations from INCOSE Core:** ${analysis.totalCitations} across ${analysis.uniqueCitingCore} unique core papers`,
    `- **Verified Translators:** ${analysis.verifiedTranslators.length} | **Isolated Citers:** ${analysis.isolatedCiters.length}`,
    `- **Span:** ${analysis.firstCitingYear || '—'}–${analysis.lastCitingYear || '—'} | **Median Lag:** ${analysis.lagStats?.median !== null ? analysis.lagStats.median.toFixed(1) + ' yrs' : 'N/A'}`,
    ``
  ]

  if (analysis.verifiedTranslators.length > 0) {
    lines.push(`### Top INCOSE Translators of ${analysis.authorQuery} (${scoreLabel})`)
    lines.push(`| Year | Translator Paper | Authors | Works Cited | Indep. Core In | Score |`)
    lines.push(`| :--- | :--- | :--- | :---: | :---: | :---: |`)
    analysis.verifiedTranslators.slice(0, 30).forEach(t => {
      lines.push(
        `| ${t.year || '—'} | ${cleanLine(t.node.title)} | ${cleanLine(t.node.authors)} | ${t.authorWorksCited} | ${t.cInIndep} | ${t.score} |`
      )
    })
    lines.push('')
  }

  if (analysis.matchedWorks.length > 0) {
    lines.push(`### Cited Works by ${analysis.authorQuery}`)
    lines.push(`| Year | Title | Status | Core Citers | Verified Translators |`)
    lines.push(`| :--- | :--- | :--- | :---: | :---: |`)
    analysis.matchedWorks.slice(0, 25).forEach(w => {
      lines.push(
        `| ${w.node.publicationYear || '—'} | ${cleanLine(w.node.title)} | ${w.status} | ${w.citingCoreCount} | ${w.verifiedTranslatorCount} |`
      )
    })
    lines.push('')
  }

  return lines.join('\n')
}

export function formatBatchAuditToMarkdown(rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) return ''
  const lines = [
    `## Batch Bibliography Audit (INCOSE Reception)`,
    ``,
    `| # | Reference | Matched Work | Match | INCOSE Status | Core Citers | Verified Translators | Median Lag | Top Translator |`,
    `| :-: | :--- | :--- | :--- | :--- | :---: | :---: | :---: | :--- |`
  ]

  rows.forEach(r => {
    const matchedTitle = r.matchedWorkGroup
      ? `[Work Group: ${cleanLine(r.matchedWorkGroup.title)} (${r.matchedWorkGroup.memberCount} nodes)]`
      : r.matchedNode
        ? `${cleanLine(r.matchedNode.title)} (${r.matchedNode.publicationYear || 'n.d.'})`
        : (r.openAlexWork ? `[OpenAlex] ${cleanLine(r.openAlexWork.title)} (${r.openAlexWork.citedByCount} global cites)` : '—')
    const topTr = r.topTranslators && r.topTranslators.length > 0
      ? `${cleanLine(r.topTranslators[0].node.authors.split(',')[0])} (${r.topTranslators[0].year || 'n.d.'})`
      : '—'
    const lag = r.medianLag !== null && r.medianLag !== undefined ? `${r.medianLag.toFixed(1)} yrs` : '—'
    lines.push(
      `| ${r.lineIndex} | ${cleanLine(r.rawLine).slice(0, 80)} | ${matchedTitle} | ${r.confidence} | ${r.status} | ${r.citingCoreCount} | ${r.verifiedTranslatorCount} | ${lag} | ${topTr} |`
    )
  })

  return lines.join('\n')
}

export function formatCoCitationToMarkdown(analysis, scoringMode = 'impact') {
  if (!analysis) return ''
  const scoreLabel = scoringMode === 'harmonic' ? 'Harmonic F1' : 'Impact Resonance'
  const lines = [
    `## Co-Citation Bridges: ${analysis.targetA.label} ∩ ${analysis.targetB.label}`,
    ``,
    `- **Source A Pool:** ${analysis.targetA.label} (${analysis.sourceACount} works)`,
    `- **Source B Pool:** ${analysis.targetB.label} (${analysis.sourceBCount} works)`,
    `- **Co-Citing INCOSE Papers:** ${analysis.totalBridges} (${analysis.verifiedBridges.length} Verified Translators, ${analysis.isolatedBridges.length} Isolated)`,
    ``,
    `### Bridge Papers (${scoreLabel})`,
    `| Year | Paper | Authors | Role | Refs A | Refs B | Indep. Core In | Score |`,
    `| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: |`
  ]

  ;[...analysis.verifiedBridges, ...analysis.isolatedBridges].slice(0, 40).forEach(b => {
    lines.push(
      `| ${b.year || '—'} | ${cleanLine(b.node.title)} | ${cleanLine(b.node.authors)} | ${b.role} | ${b.citesACount} | ${b.citesBCount} | ${b.cInIndep} | ${b.score} |`
    )
  })

  return lines.join('\n')
}
