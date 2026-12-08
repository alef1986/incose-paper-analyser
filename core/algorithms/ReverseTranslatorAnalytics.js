// core/algorithms/ReverseTranslatorAnalytics.js
import {
  cleanDoi,
  extractDoi,
  tokenize,
  jaccardSimilarity,
  queryOpenAlexByDoi,
  queryOpenAlexByText,
  formatOpenAlexWork,
  getOpenAlexHeaders
} from './GhostHunter.js'

const POLITE_EMAIL = 'alexander@efremov-systems.de'

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over',
  'under', 'about', 'using', 'based', 'towards', 'toward', 'between',
  'through', 'study', 'analysis', 'approach', 'perspective', 'journal',
  'proceedings', 'international', 'conference', 'symposium', 'press',
  'university', 'edition', 'vol', 'pp', 'doi', 'http', 'https', 'org'
])

function getAuthorSet(authorsStr) {
  if (!authorsStr || typeof authorsStr !== 'string') return new Set()
  return new Set(
    authorsStr
      .split(',')
      .map(s => s.trim().toLowerCase())
      .filter(s => s && s !== 'unknown' && s !== 'anonymous')
  )
}

export function shareAuthors(authorsA, authorsB) {
  const setA = getAuthorSet(authorsA)
  const setB = getAuthorSet(authorsB)
  if (setA.size === 0 || setB.size === 0) return false
  for (const a of setA) {
    if (setB.has(a)) return true
  }
  return false
}

export function getNodeYear(node) {
  if (!node) return null
  const raw = node.publicationYear ?? node.year
  if (raw === null || raw === undefined || raw === '') return null
  const y = parseInt(raw, 10)
  return !isNaN(y) && y >= 1800 && y <= 2100 ? y : null
}

export function isExternalNode(node) {
  return Boolean(node && node.type !== 'incose_source' && node.type !== 'irrelevant')
}

export function isEligibleCoreNode(node, ctx = {}) {
  if (!node || node.type !== 'incose_source') return false
  const { trackedIssns, selectedISSNs, activeYears } = ctx
  if (Array.isArray(trackedIssns) && Array.isArray(selectedISSNs)) {
    const nodeIssns = node.issns || []
    const hasTracked = nodeIssns.some(i => trackedIssns.includes(i))
    if (hasTracked && !nodeIssns.some(i => selectedISSNs.includes(i))) {
      return false
    }
  }
  if (Array.isArray(activeYears) && activeYears.length > 0) {
    const y = getNodeYear(node)
    if (y === null || !activeYears.includes(y)) return false
  }
  return true
}

export function computeScore(envCount, indepIn, mode = 'impact') {
  const e = Number(envCount) || 0
  const i = Number(indepIn) || 0
  if (e <= 0 || i <= 0) return 0
  if (mode === 'harmonic') {
    return (2 * e * i) / (e + i)
  }
  return i * Math.log2(1 + e)
}

function computeLagSummary(lags) {
  if (!lags || lags.length === 0) {
    return { median: null, mean: null, q1: null, q3: null, min: null, max: null }
  }
  const sorted = [...lags].sort((a, b) => a - b)
  const n = sorted.length
  const mean = sorted.reduce((acc, v) => acc + v, 0) / n
  const quantile = (q) => {
    const pos = (n - 1) * q
    const base = Math.floor(pos)
    const rest = pos - base
    return sorted[base + 1] !== undefined
      ? sorted[base] + rest * (sorted[base + 1] - sorted[base])
      : sorted[base]
  }
  return {
    median: quantile(0.5),
    mean,
    q1: quantile(0.25),
    q3: quantile(0.75),
    min: sorted[0],
    max: sorted[n - 1]
  }
}

function significantTokens(text) {
  const raw = tokenize(text || '')
  const out = new Set()
  for (const w of raw) {
    if (!STOP_WORDS.has(w)) out.add(w)
  }
  return out
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function extractFirstAuthorSurname(authorsStr) {
  if (!authorsStr || typeof authorsStr !== 'string' || authorsStr === 'Unknown') return ''
  const first = authorsStr.split(',')[0].trim()
  if (!first) return ''
  const parts = first.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''
  // Handle "Erving Goffman" -> "Goffman"
  return parts[parts.length - 1].replace(/[^A-Za-z\u00C0-\u024F\u0400-\u04FF-]/g, '')
}

function authorMatchesQuery(authorsStr, queryLower) {
  if (!authorsStr || authorsStr === 'Unknown' || !queryLower) return false
  const normalized = authorsStr.toLowerCase()
  const tokens = queryLower.split(/\s+/).filter(t => t.length >= 2)
  if (tokens.length === 0) return false
  return tokens.every(tok => {
    const re = new RegExp(`(?:^|[^\\p{L}])${escapeRegExp(tok)}(?:$|[^\\p{L}])`, 'iu')
    return re.test(normalized)
  })
}

function getIncomingCoreNodes(graphModel, targetId, ctx = {}) {
  if (!graphModel || !targetId) return []
  const adj = graphModel.adjacencyList.get(targetId) || []
  const seen = new Set()
  const coreNodes = []
  for (const l of adj) {
    const tId = typeof l.target === 'object' ? l.target.id : l.target
    if (tId !== targetId) continue
    const sId = typeof l.source === 'object' ? l.source.id : l.source
    if (seen.has(sId)) continue
    const sNode = graphModel.nodes.get(sId)
    if (isEligibleCoreNode(sNode, ctx)) {
      seen.add(sId)
      coreNodes.push(sNode)
    }
  }
  return coreNodes
}

function getIndependentCitingCore(graphModel, coreNode, ctx = {}) {
  if (!graphModel || !coreNode) return []
  const adj = graphModel.adjacencyList.get(coreNode.id) || []
  const seen = new Set()
  const citers = []
  for (const l of adj) {
    const tId = typeof l.target === 'object' ? l.target.id : l.target
    if (tId !== coreNode.id) continue
    const sId = typeof l.source === 'object' ? l.source.id : l.source
    if (sId === coreNode.id || seen.has(sId)) continue
    const sNode = graphModel.nodes.get(sId)
    if (!isEligibleCoreNode(sNode, ctx)) continue
    if (shareAuthors(sNode.authors, coreNode.authors)) continue
    seen.add(sId)
    citers.push(sNode)
  }
  return citers.sort((a, b) => (getNodeYear(b) || 0) - (getNodeYear(a) || 0))
}

function classifyStatus(targetNode, citingCoreCount, verifiedTranslatorCount) {
  if (targetNode?.type === 'assimilated_canon') return 'Canon'
  if (citingCoreCount === 0) return 'Blind Spot: 0 refs'
  if (verifiedTranslatorCount > 0) return 'Translated'
  return 'Isolated only'
}

/**
 * 1. Search local external/canon works by title, author, DOI, or OpenAlex ID.
 */
export function searchExternalWorks(graphModel, rawQuery, ctx = {}, limit = 40) {
  if (!graphModel || !rawQuery || !rawQuery.trim()) return []

  const q = rawQuery.trim()
  const qLower = q.toLowerCase()
  const qDoi = q.includes('10.') ? cleanDoi(q.match(/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/i)?.[0] || q) : ''
  const qOaId = q.match(/\bW\d{5,}\b/i)?.[0]?.toUpperCase() || ''
  const qTokens = significantTokens(q)
  const roles = ctx.nodeRoles || new Map()

  const matches = []

  graphModel.nodes.forEach(node => {
    if (!isExternalNode(node)) return

    let score = 0
    const nodeIdStr = String(node.id || '')
    const nodeDoi = node.doi || extractDoi(node) || ''
    const titleLower = (node.title || '').toLowerCase()
    const authorsLower = (node.authors || '').toLowerCase()

    if (qDoi && nodeDoi && nodeDoi === qDoi) {
      score = 1000
    } else if (qOaId && nodeIdStr.toUpperCase().includes(qOaId)) {
      score = 950
    } else {
      if (titleLower.includes(qLower)) score += 120
      if (authorsLower.includes(qLower)) score += 90
      if (qDoi && nodeDoi && nodeDoi.includes(qDoi)) score += 140

      if (qTokens.size > 0) {
        const nodeTokens = significantTokens(`${node.title || ''} ${node.authors || ''}`)
        let overlap = 0
        for (const t of qTokens) {
          if (nodeTokens.has(t)) overlap++
        }
        if (overlap > 0) {
          const coverage = overlap / qTokens.size
          const jaccard = jaccardSimilarity(qTokens, nodeTokens)
          if (coverage >= 0.5 || (qTokens.size === 1 && overlap === 1)) {
            score += coverage * 70 + jaccard * 40
          }
        }
      }
    }

    if (score <= 0) return

    const citingCore = getIncomingCoreNodes(graphModel, node.id, ctx)
    let verifiedCount = 0
    for (const c of citingCore) {
      if (roles.get(c.id)?.role === 'True Translator') verifiedCount++
    }

    // Small citation-volume tie-breaker
    const rankScore = score + Math.min(35, Math.log2(1 + citingCore.length) * 6)
    matches.push({
      node,
      score: rankScore,
      citingCoreCount: citingCore.length,
      verifiedTranslatorCount: verifiedCount,
      status: classifyStatus(node, citingCore.length, verifiedCount)
    })
  })

  matches.sort((a, b) => {
    if (Math.abs(b.score - a.score) > 0.5) return b.score - a.score
    return b.citingCoreCount - a.citingCoreCount
  })

  return matches.slice(0, limit)
}

/**
 * Finds other external works in the local graph written by the same author(s).
 */
export function findOtherWorksByAuthor(graphModel, authorStrOrQuery, excludeNodeId = null, ctx = {}, limit = 25) {
  if (!graphModel || !authorStrOrQuery) return []
  const surname = extractFirstAuthorSurname(authorStrOrQuery) || authorStrOrQuery.trim()
  if (!surname || surname.length < 3) return []

  const qLower = surname.toLowerCase()
  const roles = ctx.nodeRoles || new Map()
  const results = []

  graphModel.nodes.forEach(node => {
    if (!isExternalNode(node)) return
    if (excludeNodeId && node.id === excludeNodeId) return
    if (!authorMatchesQuery(node.authors, qLower)) return

    const citingCore = getIncomingCoreNodes(graphModel, node.id, ctx)
    let verifiedCount = 0
    for (const c of citingCore) {
      if (roles.get(c.id)?.role === 'True Translator') verifiedCount++
    }
    results.push({
      node,
      citingCoreCount: citingCore.length,
      verifiedTranslatorCount: verifiedCount,
      status: classifyStatus(node, citingCore.length, verifiedCount)
    })
  })

  results.sort((a, b) => b.citingCoreCount - a.citingCoreCount)
  return results.slice(0, limit)
}

/**
 * 2. Full External Paper -> Core Translators analysis + 2-hop adoption chain.
 */
export function analyzeExternalPaper(graphModel, targetNodeId, ctx = {}) {
  if (!graphModel || !targetNodeId) return null
  const targetNode = graphModel.nodes.get(targetNodeId)
  if (!targetNode) return null

  const roles = ctx.nodeRoles || new Map()
  const scoringMode = ctx.translatorScoringMode || 'impact'
  const citingCore = getIncomingCoreNodes(graphModel, targetNodeId, ctx)

  const targetYear = getNodeYear(targetNode)
  const citingYears = []
  const lags = []
  const yearCounts = new Map()

  const verifiedTranslators = []
  const isolatedCiters = []
  const secondHopMap = new Map() // coreId -> { node, viaTranslators: [] }

  for (const coreNode of citingCore) {
    const cYear = getNodeYear(coreNode)
    if (cYear !== null) {
      citingYears.push(cYear)
      yearCounts.set(cYear, (yearCounts.get(cYear) || 0) + 1)
      if (targetYear !== null && cYear >= targetYear && cYear - targetYear <= 150) {
        lags.push(cYear - targetYear)
      }
    }

    const roleObj = roles.get(coreNode.id) || {
      role: 'Peripheral / Normal',
      cInIndep: 0,
      eOut: 0,
      topDomain: 'None'
    }
    const downstreamCiters = getIndependentCitingCore(graphModel, coreNode, ctx)
    const isVerified = roleObj.role === 'True Translator'
    const score = computeScore(roleObj.eOut, roleObj.cInIndep, scoringMode)

    const entry = {
      node: coreNode,
      role: roleObj.role,
      eOut: roleObj.eOut || 0,
      cInIndep: roleObj.cInIndep || 0,
      score: Number(score.toFixed(2)),
      year: cYear,
      lag: targetYear !== null && cYear !== null && cYear >= targetYear ? cYear - targetYear : null,
      downstreamCiters,
      downstreamCount: downstreamCiters.length
    }

    if (isVerified) {
      verifiedTranslators.push(entry)
      downstreamCiters.forEach(dNode => {
        if (!secondHopMap.has(dNode.id)) {
          secondHopMap.set(dNode.id, { node: dNode, viaTranslators: [] })
        }
        secondHopMap.get(dNode.id).viaTranslators.push(coreNode)
      })
    } else {
      isolatedCiters.push(entry)
    }
  }

  verifiedTranslators.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (b.cInIndep !== a.cInIndep) return b.cInIndep - a.cInIndep
    return b.eOut - a.eOut
  })

  isolatedCiters.sort((a, b) => {
    if (b.cInIndep !== a.cInIndep) return b.cInIndep - a.cInIndep
    return (b.year || 0) - (a.year || 0)
  })

  const secondHopCoreNodes = Array.from(secondHopMap.values()).sort((a, b) => {
    if (b.viaTranslators.length !== a.viaTranslators.length) {
      return b.viaTranslators.length - a.viaTranslators.length
    }
    return (getNodeYear(b.node) || 0) - (getNodeYear(a.node) || 0)
  })

  const firstCitingYear = citingYears.length > 0 ? Math.min(...citingYears) : null
  const lastCitingYear = citingYears.length > 0 ? Math.max(...citingYears) : null
  const lifespan = firstCitingYear !== null && lastCitingYear !== null ? lastCitingYear - firstCitingYear : 0
  const lagStats = computeLagSummary(lags)

  const yearlyTimeline = Array.from(yearCounts.entries())
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => a.year - b.year)

  const otherAuthorWorks = findOtherWorksByAuthor(graphModel, targetNode.authors, targetNode.id, ctx, 15)
  const status = classifyStatus(targetNode, citingCore.length, verifiedTranslators.length)

  // Cap 3D chain size for crisp readability while prioritizing highest-impact nodes
  const chainSpec = {
    mode: 'paper',
    title: `Translation Chain: ${targetNode.title}`,
    subtitle: `${verifiedTranslators.length} Verified Translators · ${secondHopCoreNodes.length} 2-Hop Core Papers`,
    tier1Ids: [targetNode.id],
    tier2TranslatorIds: verifiedTranslators.slice(0, 35).map(t => t.node.id),
    tier2IsolatedIds: isolatedCiters.slice(0, 15).map(t => t.node.id),
    tier3Ids: secondHopCoreNodes.slice(0, 60).map(h => h.node.id)
  }

  return {
    targetNode,
    status,
    targetYear,
    citingCoreCount: citingCore.length,
    verifiedTranslators,
    isolatedCiters,
    secondHopCoreNodes,
    firstCitingYear,
    lastCitingYear,
    lifespan,
    lagStats,
    yearlyTimeline,
    otherAuthorWorks,
    chainSpec
  }
}

/**
 * Check an arbitrary paper/DOI in OpenAlex (Paper-Level Blind Spot Inspector).
 */
export async function checkPaperInOpenAlex(rawQuery, graphModel = null, ctx = {}) {
  const q = (rawQuery || '').trim()
  if (!q) return { error: 'Enter a title, author + title, or DOI to check in OpenAlex.' }

  let work = null
  const doiMatch = q.match(/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/i)

  if (doiMatch) {
    work = await queryOpenAlexByDoi(doiMatch[0])
  }

  if (!work) {
    const textRes = await queryOpenAlexByText(q)
    if (textRes && textRes.work) {
      work = textRes.work
    }
  }

  // Fallback for shorter classic book titles (e.g. "Frame Analysis Goffman")
  if (!work) {
    try {
      const cleaned = q.replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim()
      if (cleaned.length >= 3) {
        const url = `https://api.openalex.org/works?search=${encodeURIComponent(cleaned)}&per-page=3&mailto=${POLITE_EMAIL}`
        const res = await fetch(url, { headers: getOpenAlexHeaders() })
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data.results) && data.results.length > 0) {
            work = data.results[0]
          }
        }
      }
    } catch (err) {
      return { error: `OpenAlex request failed: ${err.message}` }
    }
  }

  if (!work) {
    return { notFound: true, message: 'No matching publication found in OpenAlex.' }
  }

  const formatted = formatOpenAlexWork(work)
  let localNode = null
  if (graphModel && graphModel.nodes) {
    localNode = graphModel.nodes.get(formatted.id) || null
    if (!localNode && formatted.doi) {
      for (const n of graphModel.nodes.values()) {
        if (n.doi === formatted.doi || extractDoi(n) === formatted.doi) {
          localNode = n
          break
        }
      }
    }
  }

  // Compute local INCOSE coverage & translator count for the OpenAlex subfield/field
  let localSubfieldStats = null
  if (graphModel && formatted.domain !== 'Unknown') {
    const roles = ctx.nodeRoles || new Map()
    const targetLevel = formatted.subfield !== 'Unknown' ? 'subfield' : (formatted.field !== 'Unknown' ? 'field' : 'domain')
    const targetName = formatted[targetLevel]
    const pathString =
      targetLevel === 'subfield'
        ? `${formatted.domain} > ${formatted.field} > ${formatted.subfield}`
        : targetLevel === 'field'
          ? `${formatted.domain} > ${formatted.field}`
          : formatted.domain

    let citationCount = 0
    const translatorIds = new Set()
    const uniqueWorkIds = new Set()

    graphModel.links.forEach(l => {
      const sId = typeof l.source === 'object' ? l.source.id : l.source
      const tId = typeof l.target === 'object' ? l.target.id : l.target
      const sNode = graphModel.nodes.get(sId)
      const tNode = graphModel.nodes.get(tId)
      if (!isEligibleCoreNode(sNode, ctx) || !isExternalNode(tNode)) return
      if (tNode[targetLevel] === targetName) {
        citationCount++
        uniqueWorkIds.add(tId)
        if (roles.get(sId)?.role === 'True Translator') {
          translatorIds.add(sId)
        }
      }
    })

    localSubfieldStats = {
      level: targetLevel,
      name: targetName,
      pathString,
      citationCount,
      uniqueWorks: uniqueWorkIds.size,
      translatorCount: translatorIds.size
    }
  }

  return {
    work: formatted,
    inLocalGraph: Boolean(localNode),
    localNode,
    localSubfieldStats
  }
}

/**
 * 3. Author-Level Translator Aggregator.
 */
export function aggregateAuthorReception(graphModel, authorQuery, ctx = {}) {
  if (!graphModel || !authorQuery || !authorQuery.trim()) return null
  const q = authorQuery.trim()
  const qLower = q.toLowerCase()
  const roles = ctx.nodeRoles || new Map()
  const scoringMode = ctx.translatorScoringMode || 'impact'

  const matchedWorks = []
  const matchedWorkIds = new Set()

  graphModel.nodes.forEach(node => {
    if (!isExternalNode(node)) return
    if (!authorMatchesQuery(node.authors, qLower)) return
    matchedWorkIds.add(node.id)
    const citingCore = getIncomingCoreNodes(graphModel, node.id, ctx)
    let verifiedCount = 0
    for (const c of citingCore) {
      if (roles.get(c.id)?.role === 'True Translator') verifiedCount++
    }
    matchedWorks.push({
      node,
      citingCoreCount: citingCore.length,
      verifiedTranslatorCount: verifiedCount,
      status: classifyStatus(node, citingCore.length, verifiedCount)
    })
  })

  matchedWorks.sort((a, b) => b.citingCoreCount - a.citingCoreCount)

  // Map citing core papers across all matched works of this author
  const coreCitationMap = new Map() // coreId -> { node, citedWorkIds: Set, citedWorkTitles: [], lags: [] }
  const yearCounts = new Map()
  const allLags = []
  let totalCitations = 0

  matchedWorks.forEach(wItem => {
    const extNode = wItem.node
    const extYear = getNodeYear(extNode)
    const citingCore = getIncomingCoreNodes(graphModel, extNode.id, ctx)

    citingCore.forEach(coreNode => {
      totalCitations++
      const cYear = getNodeYear(coreNode)
      if (cYear !== null) {
        yearCounts.set(cYear, (yearCounts.get(cYear) || 0) + 1)
        if (extYear !== null && cYear >= extYear && cYear - extYear <= 150) {
          allLags.push(cYear - extYear)
        }
      }

      if (!coreCitationMap.has(coreNode.id)) {
        coreCitationMap.set(coreNode.id, {
          node: coreNode,
          citedWorkIds: new Set(),
          citedWorkTitles: []
        })
      }
      const rec = coreCitationMap.get(coreNode.id)
      if (!rec.citedWorkIds.has(extNode.id)) {
        rec.citedWorkIds.add(extNode.id)
        rec.citedWorkTitles.push(extNode.title || extNode.id)
      }
    })
  })

  const verifiedTranslators = []
  const isolatedCiters = []
  const secondHopMap = new Map()

  coreCitationMap.forEach(({ node: coreNode, citedWorkIds, citedWorkTitles }) => {
    const roleObj = roles.get(coreNode.id) || { role: 'Peripheral / Normal', cInIndep: 0, eOut: 0 }
    const downstreamCiters = getIndependentCitingCore(graphModel, coreNode, ctx)
    const authorWorksCited = citedWorkIds.size
    const score = computeScore(authorWorksCited, roleObj.cInIndep, scoringMode)

    const entry = {
      node: coreNode,
      role: roleObj.role,
      authorWorksCited,
      citedWorkTitles,
      eOut: roleObj.eOut || 0,
      cInIndep: roleObj.cInIndep || 0,
      score: Number(score.toFixed(2)),
      year: getNodeYear(coreNode),
      downstreamCount: downstreamCiters.length
    }

    if (roleObj.role === 'True Translator') {
      verifiedTranslators.push(entry)
      downstreamCiters.forEach(dNode => {
        if (!secondHopMap.has(dNode.id)) {
          secondHopMap.set(dNode.id, { node: dNode, viaTranslators: [] })
        }
        secondHopMap.get(dNode.id).viaTranslators.push(coreNode)
      })
    } else {
      isolatedCiters.push(entry)
    }
  })

  verifiedTranslators.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    if (b.authorWorksCited !== a.authorWorksCited) return b.authorWorksCited - a.authorWorksCited
    return b.cInIndep - a.cInIndep
  })

  isolatedCiters.sort((a, b) => {
    if (b.authorWorksCited !== a.authorWorksCited) return b.authorWorksCited - a.authorWorksCited
    return (b.year || 0) - (a.year || 0)
  })

  const secondHopCoreNodes = Array.from(secondHopMap.values()).sort(
    (a, b) => b.viaTranslators.length - a.viaTranslators.length
  )

  const yearlyTimeline = Array.from(yearCounts.entries())
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => a.year - b.year)

  const yearsOnly = yearlyTimeline.map(d => d.year)
  const lagStats = computeLagSummary(allLags)

  const chainSpec = {
    mode: 'author',
    title: `Author Reception Chain: ${q}`,
    subtitle: `${matchedWorks.length} works · ${verifiedTranslators.length} Verified Translators`,
    tier1Ids: matchedWorks.slice(0, 25).map(w => w.node.id),
    tier2TranslatorIds: verifiedTranslators.slice(0, 35).map(t => t.node.id),
    tier2IsolatedIds: isolatedCiters.slice(0, 12).map(t => t.node.id),
    tier3Ids: secondHopCoreNodes.slice(0, 50).map(h => h.node.id)
  }

  return {
    authorQuery: q,
    matchedWorks,
    totalWorks: matchedWorks.length,
    totalCitations,
    uniqueCitingCore: coreCitationMap.size,
    verifiedTranslators,
    isolatedCiters,
    secondHopCoreNodes,
    firstCitingYear: yearsOnly.length > 0 ? yearsOnly[0] : null,
    lastCitingYear: yearsOnly.length > 0 ? yearsOnly[yearsOnly.length - 1] : null,
    lagStats,
    yearlyTimeline,
    chainSpec
  }
}

/**
 * Parses a pasted bibliography text block (Obsidian bullets, numbered lists, APA/IEEE lines).
 */
export function parseBibliographyLines(rawText) {
  if (!rawText || typeof rawText !== 'string') return []
  return rawText
    .split(/\r?\n/)
    .map(line =>
      line
        .trim()
        .replace(/^[-*•]\s+/, '')
        .replace(/^\[\d+\]\s*/, '')
        .replace(/^\d+[.)]\s+/, '')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/[*_`]/g, '')
        .trim()
    )
    .filter(line => line.length >= 8)
}

function extractSurnameFromRefLine(line) {
  // Common reference starts: "Goffman, E. (1974)..." or "Weick, K. E. 1995..." or "E. Goffman..."
  const commaMatch = line.match(/^([A-Z\u00C0-\u024F\u0400-\u04FF][A-Za-z\u00C0-\u024F\u0400-\u04FF'-]{2,})\s*,/)
  if (commaMatch) return commaMatch[1].toLowerCase()
  const leadWords = line.split(/\s+/).slice(0, 3)
  for (const w of leadWords) {
    const cleaned = w.replace(/[^A-Za-z\u00C0-\u024F\u0400-\u04FF'-]/g, '')
    if (cleaned.length >= 3 && !STOP_WORDS.has(cleaned.toLowerCase())) {
      return cleaned.toLowerCase()
    }
  }
  return ''
}

function summarizeMatchedNode(graphModel, node, ctx) {
  if (!node) {
    return {
      status: 'Blind Spot: 0 refs',
      citingCoreCount: 0,
      verifiedTranslatorCount: 0,
      topTranslators: [],
      medianLag: null
    }
  }
  const analysis = analyzeExternalPaper(graphModel, node.id, ctx)
  return {
    status: analysis.status,
    citingCoreCount: analysis.citingCoreCount,
    verifiedTranslatorCount: analysis.verifiedTranslators.length,
    topTranslators: analysis.verifiedTranslators.slice(0, 3),
    medianLag: analysis.lagStats.median
  }
}

/**
 * 4. Batch Bibliography Audit (3-stage matching: DOI -> Local Fuzzy -> optional OpenAlex fallback).
 */
export async function auditBibliographyBatch(
  rawText,
  graphModel,
  ctx = {},
  { useOpenAlexFallback = false, onProgress = () => {} } = {}
) {
  const lines = parseBibliographyLines(rawText)
  if (!graphModel || lines.length === 0) return []

  // Build fast local indexes once
  const doiIndex = new Map()
  const oaIdIndex = new Map()
  const externalPool = []

  graphModel.nodes.forEach(node => {
    if (!isExternalNode(node)) return
    const d = node.doi || extractDoi(node)
    if (d) doiIndex.set(d, node)
    const oaShort = String(node.id || '').replace(/^https?:\/\/openalex\.org\//i, '').toUpperCase()
    if (oaShort) oaIdIndex.set(oaShort, node)

    externalPool.push({
      node,
      year: getNodeYear(node),
      titleTokens: significantTokens(node.title || ''),
      authorsLower: (node.authors || '').toLowerCase()
    })
  })

  const results = []

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i]
    onProgress({
      current: i + 1,
      total: lines.length,
      percent: Math.round(((i + 1) / lines.length) * 100),
      message: `Auditing reference ${i + 1} of ${lines.length}...`
    })

    const doiMatch = rawLine.match(/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/i)
    const parsedDoi = doiMatch ? cleanDoi(doiMatch[0].replace(/[.,;)\]]+$/, '')) : ''
    const oaMatch = rawLine.match(/\bW\d{5,}\b/i)
    const parsedOaId = oaMatch ? oaMatch[0].toUpperCase() : ''
    const yearMatch = rawLine.match(/\b(19\d{2}|20[0-2]\d)\b/)
    const parsedYear = yearMatch ? parseInt(yearMatch[1], 10) : null
    const parsedSurname = extractSurnameFromRefLine(rawLine)
    const lineTokens = significantTokens(rawLine)

    let matchedNode = null
    let confidence = 'None'
    let matchMethod = 'Unmatched'
    let candidates = []
    let openAlexWork = null

    // Stage 1: Exact DOI or OpenAlex ID match in local graph
    if (parsedDoi && doiIndex.has(parsedDoi)) {
      matchedNode = doiIndex.get(parsedDoi)
      confidence = 'Exact DOI'
      matchMethod = 'Local DOI'
    } else if (parsedOaId && oaIdIndex.has(parsedOaId)) {
      matchedNode = oaIdIndex.get(parsedOaId)
      confidence = 'Exact ID'
      matchMethod = 'Local OpenAlex ID'
    }

    // Stage 2: Local fuzzy matching (year + first author surname + title token Jaccard/containment)
    if (!matchedNode && lineTokens.size > 0) {
      const scored = []
      for (const item of externalPool) {
        if (item.titleTokens.size === 0) continue

        let overlap = 0
        for (const t of item.titleTokens) {
          if (lineTokens.has(t)) overlap++
        }
        if (overlap === 0) continue

        const titleCoverage = overlap / item.titleTokens.size
        const jaccard = jaccardSimilarity(lineTokens, item.titleTokens)
        const yearMatchScore = parsedYear && item.year ? (Math.abs(parsedYear - item.year) <= 1 ? 0.2 : -0.1) : 0
        const authorBonus = parsedSurname && item.authorsLower.includes(parsedSurname) ? 0.25 : 0

        const totalScore = titleCoverage * 0.55 + jaccard * 0.45 + yearMatchScore + authorBonus
        if (totalScore >= 0.32 && (overlap >= 2 || titleCoverage >= 0.6)) {
          scored.push({ node: item.node, score: totalScore, overlap, titleCoverage })
        }
      }

      scored.sort((a, b) => b.score - a.score)
      candidates = scored.slice(0, 6)

      if (candidates.length > 0) {
        const best = candidates[0]
        if (best.score >= 0.72) {
          matchedNode = best.node
          confidence = 'High'
          matchMethod = 'Local Fuzzy'
        } else if (best.score >= 0.48) {
          matchedNode = best.node
          confidence = 'Medium'
          matchMethod = 'Local Fuzzy'
        }
      }
    }

    // Stage 3: Optional OpenAlex API fallback for unmatched rows (or DOI not in local index)
    if (!matchedNode && useOpenAlexFallback) {
      const oaRes = await checkPaperInOpenAlex(parsedDoi || rawLine, graphModel, ctx)
      if (oaRes && oaRes.work) {
        openAlexWork = oaRes.work
        if (oaRes.localNode) {
          matchedNode = oaRes.localNode
          confidence = 'OpenAlex'
          matchMethod = parsedDoi ? 'OpenAlex DOI → Local' : 'OpenAlex Text → Local'
        } else {
          confidence = 'OpenAlex Blind Spot'
          matchMethod = 'OpenAlex Verified (0 in INCOSE)'
        }
      }
      if (i < lines.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 140))
      }
    }

    // Ensure matchedNode appears in candidates list for easy manual override UI
    if (matchedNode && !candidates.some(c => c.node.id === matchedNode.id)) {
      candidates.unshift({ node: matchedNode, score: 1.0 })
    }

    const summary = summarizeMatchedNode(graphModel, matchedNode, ctx)

    results.push({
      lineIndex: i + 1,
      rawLine,
      parsedDoi,
      parsedYear,
      matchedNode,
      confidence,
      matchMethod,
      candidates,
      openAlexWork,
      ...summary
    })
  }

  return results
}

/**
 * Re-computes a single Batch Audit row after manual user override of matchedNodeId.
 */
export function overrideBatchAuditRow(row, newNodeId, graphModel, ctx = {}) {
  const newNode = newNodeId ? graphModel?.nodes?.get(newNodeId) || null : null
  const summary = summarizeMatchedNode(graphModel, newNode, ctx)
  return {
    ...row,
    matchedNode: newNode,
    confidence: newNode ? 'Manual' : 'None',
    matchMethod: newNode ? 'Manual Override' : 'Cleared',
    ...summary
  }
}

/**
 * Builds catalog of available external disciplines (Domain / Field / Subfield) for Co-Citation dropdowns.
 */
export function buildDisciplineCatalog(graphModel) {
  if (!graphModel) return []
  const map = new Map()

  graphModel.nodes.forEach(n => {
    if (!isExternalNode(n)) return
    const d = n.domain && n.domain !== 'Unknown' ? n.domain : null
    if (!d) return

    const addEntry = (level, name, pathString) => {
      if (!map.has(pathString)) {
        map.set(pathString, { level, name, pathString, count: 0 })
      }
      map.get(pathString).count++
    }

    addEntry('domain', d, d)
    if (n.field && n.field !== 'Unknown') {
      addEntry('field', n.field, `${d} > ${n.field}`)
      if (n.subfield && n.subfield !== 'Unknown') {
        addEntry('subfield', n.subfield, `${d} > ${n.field} > ${n.subfield}`)
      }
    }
  })

  return Array.from(map.values()).sort((a, b) => b.count - a.count)
}

function resolveCoCitationTargetIds(graphModel, target) {
  const ids = new Set()
  if (!graphModel || !target) return ids

  if (target.kind === 'paper' && target.id) {
    if (graphModel.nodes.has(target.id)) ids.add(target.id)
    return ids
  }

  if (target.kind === 'author' && target.query) {
    const qLower = target.query.trim().toLowerCase()
    graphModel.nodes.forEach(n => {
      if (isExternalNode(n) && authorMatchesQuery(n.authors, qLower)) {
        ids.add(n.id)
      }
    })
    return ids
  }

  if (target.kind === 'discipline' && target.pathString) {
    const parts = target.pathString.split(' > ')
    graphModel.nodes.forEach(n => {
      if (!isExternalNode(n)) return
      const matchD = !parts[0] || n.domain === parts[0]
      const matchF = !parts[1] || n.field === parts[1]
      const matchSf = !parts[2] || n.subfield === parts[2]
      if (matchD && matchF && matchSf) ids.add(n.id)
    })
  }

  return ids
}

/**
 * 5. Co-Citation Bridge Finder: finds INCOSE Core papers citing BOTH Target A and Target B.
 */
export function findCoCitationBridges(graphModel, targetA, targetB, ctx = {}) {
  if (!graphModel || !targetA || !targetB) return null

  const setA = resolveCoCitationTargetIds(graphModel, targetA)
  const setB = resolveCoCitationTargetIds(graphModel, targetB)
  const roles = ctx.nodeRoles || new Map()
  const scoringMode = ctx.translatorScoringMode || 'impact'

  // Collect core -> cited nodes in A and B
  const coreCitesA = new Map() // coreId -> Set(extId)
  const coreCitesB = new Map() // coreId -> Set(extId)

  graphModel.links.forEach(l => {
    const sId = typeof l.source === 'object' ? l.source.id : l.source
    const tId = typeof l.target === 'object' ? l.target.id : l.target
    const sNode = graphModel.nodes.get(sId)
    if (!isEligibleCoreNode(sNode, ctx)) return

    if (setA.has(tId)) {
      if (!coreCitesA.has(sId)) coreCitesA.set(sId, new Set())
      coreCitesA.get(sId).add(tId)
    }
    if (setB.has(tId)) {
      if (!coreCitesB.has(sId)) coreCitesB.set(sId, new Set())
      coreCitesB.get(sId).add(tId)
    }
  })

  const verifiedBridges = []
  const isolatedBridges = []
  const usedAIds = new Set()
  const usedBIds = new Set()
  const secondHopMap = new Map()

  coreCitesA.forEach((citedA, coreId) => {
    const citedB = coreCitesB.get(coreId)
    if (!citedB || citedB.size === 0) return

    // If A and B overlap, make sure the core paper cites at least 2 distinct nodes across A U B
    const unionCited = new Set([...citedA, ...citedB])
    if (unionCited.size < 2 && !(setA.size === 1 && setB.size === 1 && targetA.id === targetB.id)) {
      return
    }

    const coreNode = graphModel.nodes.get(coreId)
    if (!coreNode) return

    citedA.forEach(id => usedAIds.add(id))
    citedB.forEach(id => usedBIds.add(id))

    const roleObj = roles.get(coreId) || { role: 'Peripheral / Normal', cInIndep: 0, eOut: 0 }
    const downstreamCiters = getIndependentCitingCore(graphModel, coreNode, ctx)
    const localBridgeEnv = unionCited.size
    const score = computeScore(localBridgeEnv, roleObj.cInIndep, scoringMode)

    const entry = {
      node: coreNode,
      role: roleObj.role,
      citesACount: citedA.size,
      citesBCount: citedB.size,
      citedANodes: Array.from(citedA).slice(0, 5).map(id => graphModel.nodes.get(id)).filter(Boolean),
      citedBNodes: Array.from(citedB).slice(0, 5).map(id => graphModel.nodes.get(id)).filter(Boolean),
      eOut: roleObj.eOut || 0,
      cInIndep: roleObj.cInIndep || 0,
      score: Number(score.toFixed(2)),
      year: getNodeYear(coreNode),
      downstreamCount: downstreamCiters.length
    }

    if (roleObj.role === 'True Translator') {
      verifiedBridges.push(entry)
      downstreamCiters.forEach(dNode => {
        if (!secondHopMap.has(dNode.id)) {
          secondHopMap.set(dNode.id, { node: dNode, viaTranslators: [] })
        }
        secondHopMap.get(dNode.id).viaTranslators.push(coreNode)
      })
    } else {
      isolatedBridges.push(entry)
    }
  })

  verifiedBridges.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    return (b.citesACount + b.citesBCount) - (a.citesACount + a.citesBCount)
  })

  isolatedBridges.sort((a, b) => {
    const sumDiff = (b.citesACount + b.citesBCount) - (a.citesACount + a.citesBCount)
    if (sumDiff !== 0) return sumDiff
    return (b.year || 0) - (a.year || 0)
  })

  const secondHopCoreNodes = Array.from(secondHopMap.values()).sort(
    (a, b) => b.viaTranslators.length - a.viaTranslators.length
  )

  const chainSpec = {
    mode: 'cocitation',
    title: `Co-Citation Bridge: ${targetA.label} ∩ ${targetB.label}`,
    subtitle: `${verifiedBridges.length} Verified Bridges · ${isolatedBridges.length} Isolated Co-Citers`,
    tier1Ids: Array.from(usedAIds).slice(0, 18),
    tier1GroupBIds: Array.from(usedBIds).filter(id => !usedAIds.has(id)).slice(0, 18),
    tier2TranslatorIds: verifiedBridges.slice(0, 30).map(b => b.node.id),
    tier2IsolatedIds: isolatedBridges.slice(0, 15).map(b => b.node.id),
    tier3Ids: secondHopCoreNodes.slice(0, 45).map(h => h.node.id)
  }

  return {
    targetA,
    targetB,
    sourceACount: setA.size,
    sourceBCount: setB.size,
    totalBridges: verifiedBridges.length + isolatedBridges.length,
    verifiedBridges,
    isolatedBridges,
    secondHopCoreNodes,
    chainSpec
  }
}
