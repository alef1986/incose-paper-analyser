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

function findGroupForMember(memberId, workGroups) {
  if (!memberId || !Array.isArray(workGroups) || workGroups.length === 0) return null
  for (const g of workGroups) {
    if (Array.isArray(g.memberIds) && g.memberIds.includes(memberId)) {
      return g
    }
  }
  return null
}

function summarizeMatchedNode(graphModel, node, ctx) {
  if (!node) {
    return {
      status: 'Blind Spot: 0 refs',
      citingCoreCount: 0,
      verifiedTranslatorCount: 0,
      topTranslators: [],
      medianLag: null,
      matchedWorkGroup: null
    }
  }
  const wg = findGroupForMember(node.id, ctx?.workGroups)
  if (wg && Array.isArray(wg.memberIds) && wg.memberIds.length >= 2) {
    const groupAnalysis = analyzeWorkGroup(graphModel, wg, ctx)
    if (groupAnalysis) {
      return {
        status: groupAnalysis.status,
        citingCoreCount: groupAnalysis.citingCoreCount,
        verifiedTranslatorCount: groupAnalysis.verifiedTranslators.length,
        topTranslators: groupAnalysis.verifiedTranslators.slice(0, 3),
        medianLag: groupAnalysis.lagStats.median,
        matchedWorkGroup: {
          id: wg.id,
          title: wg.title,
          memberCount: groupAnalysis.memberNodes.length,
          deduplicatedEdgesCount: groupAnalysis.deduplicatedEdgesCount,
          lagMode: groupAnalysis.lagMode,
          canonicalYear: groupAnalysis.effectiveCanonicalYear
        }
      }
    }
  }
  const analysis = analyzeExternalPaper(graphModel, node.id, ctx)
  return {
    status: analysis.status,
    citingCoreCount: analysis.citingCoreCount,
    verifiedTranslatorCount: analysis.verifiedTranslators.length,
    topTranslators: analysis.verifiedTranslators.slice(0, 3),
    medianLag: analysis.lagStats.median,
    matchedWorkGroup: null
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


// =========================================================================
// NON-DESTRUCTIVE WORK GROUPS & CURATOR CANDIDATE FINDER (STAGE 21)
// =========================================================================

const TOPO_ONLY_TYPES = new Set([
  '',
  'unknown',
  'external_or_unknown',
  'assimilated_canon',
  'incose_source',
  'irrelevant'
])

export function normalizePubType(node) {
  if (!node) return 'unknown'
  const raw = String(node.pubType || '').trim().toLowerCase()
  if (!raw || TOPO_ONLY_TYPES.has(raw)) return 'unknown'
  return raw
}

function extractAllAuthorSurnames(authorsStr) {
  const out = new Set()
  if (!authorsStr || typeof authorsStr !== 'string' || authorsStr === 'Unknown') return out
  authorsStr.split(',').forEach(part => {
    const tokens = part.trim().split(/\s+/).filter(Boolean)
    if (tokens.length === 0) return
    const last = tokens[tokens.length - 1]
      .toLowerCase()
      .replace(/[^a-z\u00C0-\u024F\u0400-\u04FF-]/g, '')
    if (last.length >= 2 && last !== 'al' && last !== 'et') {
      out.add(last)
    }
  })
  return out
}

export function normalizeTitleForGrouping(title) {
  if (!title || typeof title !== 'string') return ''
  return title
    .toLowerCase()
    .replace(/\([^)]*(?:ed\.?|edition|reprint|rev\.?|vol\.?|paperback|hardcover|\d{4})[^)]*\)/gi, ' ')
    .replace(/\b(?:\d+(?:st|nd|rd|th)\s+edition|revised\s+edition|second\s+edition|third\s+edition|reprint)\b/gi, ' ')
    .replace(/[:\-–—].*$/, (sub) => (sub.length > 4 ? ' ' : sub))
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * 6. Sanity Guardrail Check before grouping external nodes into a Work Group.
 * Checks for:
 *  - Mixed publication types (e.g. book vs journal-article / book-chapter)
 *  - Large year spread (> 2 years)
 *  - Disjoint authors (no common author surname)
 */
export function evaluateWorkGroupGuardrails(graphModel, memberIds = []) {
  const uniqueIds = Array.from(new Set(memberIds || []))
  const items = []
  const years = []
  const pubTypeSet = new Set()
  const authorSets = []

  uniqueIds.forEach(id => {
    const n = graphModel?.nodes?.get(id)
    if (!n) return
    const yr = getNodeYear(n)
    const pt = normalizePubType(n)
    if (yr !== null) years.push(yr)
    if (pt !== 'unknown') pubTypeSet.add(pt)
    const surnames = extractAllAuthorSurnames(n.authors)
    if (surnames.size > 0) authorSets.push(surnames)

    items.push({
      id: n.id,
      doi: n.doi || extractDoi(n) || '',
      title: n.title || n.id,
      year: yr,
      pubType: pt,
      authors: n.authors || 'Unknown',
      domain: n.domain || 'Unknown',
      field: n.field || 'Unknown',
      subfield: n.subfield || 'Unknown',
      inDegree: n.inDegree || 0,
      type: n.type
    })
  })

  const earliestYear = years.length > 0 ? Math.min(...years) : null
  const latestYear = years.length > 0 ? Math.max(...years) : null
  const yearSpan = earliestYear !== null && latestYear !== null ? latestYear - earliestYear : 0
  const pubTypes = Array.from(pubTypeSet)

  const warnings = []

  if (pubTypes.length > 1) {
    warnings.push({
      code: 'mixed_pub_type',
      severity: 'high',
      title: 'Mixed publication types',
      message: `Selected nodes have different publication types (${pubTypes.join(' vs. ')}). Verify this is a verbatim reprint or deliberate conceptual grouping rather than distinct works (e.g. a book vs. a separate journal article).`
    })
  }

  if (yearSpan > 2) {
    warnings.push({
      code: 'large_year_spread',
      severity: 'medium',
      title: `Large year spread (${yearSpan} years: ${earliestYear}–${latestYear})`,
      message: `Publication years differ by more than 2 years. Confirm whether these are reprints/editions of the same work (set Canonical Year to ${earliestYear}) or conceptually distinct editions.`
    })
  }

  if (authorSets.length >= 2) {
    const anchor = authorSets[0]
    let hasDisconnectedAuthor = false
    for (let i = 1; i < authorSets.length; i++) {
      let overlaps = false
      for (const s of authorSets[i]) {
        if (anchor.has(s)) {
          overlaps = true
          break
        }
      }
      if (!overlaps) {
        hasDisconnectedAuthor = true
        break
      }
    }
    if (hasDisconnectedAuthor) {
      warnings.push({
        code: 'disjoint_authors',
        severity: 'high',
        title: 'Disjoint author surnames',
        message: 'At least two selected nodes share no common author surname. Double-check metadata to ensure unrelated publications are not accidentally combined.'
      })
    }
  }

  const bestAnchor = [...items].sort((a, b) => (b.inDegree || 0) - (a.inDegree || 0))[0]
  const suggestedTitle = bestAnchor
    ? `${bestAnchor.title}${earliestYear ? ` (${earliestYear})` : ''}`
    : 'Untitled Work Group'

  return {
    items,
    earliestYear,
    latestYear,
    yearSpan,
    pubTypes,
    warnings,
    hasWarnings: warnings.length > 0,
    suggestedTitle
  }
}

/**
 * 7. Non-Destructive Work Group Aggregation & Deduplicated Translator Analysis.
 * Never mutates graphModel.nodes or graphModel.links.
 * Deduplicates citing INCOSE Core papers by node.id (set union).
 * Supports two Citation Lag modes:
 *  - 'canonical': Core_Year - canonicalYear (default for reprints/duplicates)
 *  - 'exact_edition': Core_Year - min(year of specific editions cited by that Core paper)
 */
export function analyzeWorkGroup(graphModel, workGroupSpec, ctx = {}, options = {}) {
  if (!graphModel || !workGroupSpec) return null
  const rawIds = Array.isArray(workGroupSpec) ? workGroupSpec : (workGroupSpec.memberIds || [])
  const uniqueMemberIds = Array.from(new Set(rawIds)).filter(id => graphModel.nodes.has(id))
  if (uniqueMemberIds.length === 0) return null

  const memberNodes = uniqueMemberIds.map(id => graphModel.nodes.get(id)).filter(Boolean)
  const memberSet = new Set(uniqueMemberIds)
  const roles = ctx.nodeRoles || new Map()
  const scoringMode = ctx.translatorScoringMode || 'impact'

  const guardrails = evaluateWorkGroupGuardrails(graphModel, uniqueMemberIds)
  const lagMode = options.lagMode || workGroupSpec.lagMode || 'canonical'
  const parsedCanonical = workGroupSpec.canonicalYear !== undefined && workGroupSpec.canonicalYear !== null && workGroupSpec.canonicalYear !== ''
    ? parseInt(workGroupSpec.canonicalYear, 10)
    : NaN
  const effectiveCanonicalYear = !isNaN(parsedCanonical) && parsedCanonical >= 1800 && parsedCanonical <= 2100
    ? parsedCanonical
    : guardrails.earliestYear

  // Collect citing Core papers across ALL member nodes with strict set-union deduplication
  const coreCitationMap = new Map() // coreId -> { coreNode, citedMembers: Node[] }
  const memberStats = []
  let rawCitationEdgesCount = 0

  memberNodes.forEach(mNode => {
    const citingCore = getIncomingCoreNodes(graphModel, mNode.id, ctx)
    rawCitationEdgesCount += citingCore.length
    memberStats.push({
      node: mNode,
      year: getNodeYear(mNode),
      pubType: normalizePubType(mNode),
      doi: mNode.doi || extractDoi(mNode) || '',
      citingCoreCount: citingCore.length
    })

    citingCore.forEach(coreNode => {
      if (!coreCitationMap.has(coreNode.id)) {
        coreCitationMap.set(coreNode.id, { coreNode, citedMembers: [] })
      }
      coreCitationMap.get(coreNode.id).citedMembers.push(mNode)
    })
  })

  const uniqueCitingCount = coreCitationMap.size
  const deduplicatedEdgesCount = Math.max(0, rawCitationEdgesCount - uniqueCitingCount)

  const citingYears = []
  const lags = []
  const yearCounts = new Map()
  const verifiedTranslators = []
  const isolatedCiters = []
  const secondHopMap = new Map()

  coreCitationMap.forEach(({ coreNode, citedMembers }) => {
    const cYear = getNodeYear(coreNode)

    // Determine reference year for lag according to selected mode
    let refYear = effectiveCanonicalYear
    if (lagMode === 'exact_edition') {
      const editionYears = citedMembers.map(m => getNodeYear(m)).filter(y => y !== null)
      refYear = editionYears.length > 0 ? Math.min(...editionYears) : effectiveCanonicalYear
    }

    const lag = cYear !== null && refYear !== null && cYear >= refYear && (cYear - refYear) <= 150
      ? cYear - refYear
      : null

    if (cYear !== null) {
      citingYears.push(cYear)
      yearCounts.set(cYear, (yearCounts.get(cYear) || 0) + 1)
    }
    if (lag !== null) {
      lags.push(lag)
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
      lag,
      citedMemberCount: citedMembers.length,
      citedMemberYears: citedMembers.map(m => getNodeYear(m)).filter(y => y !== null),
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
  })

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

  const hasCanon = memberNodes.some(n => n.type === 'assimilated_canon')
  const status = hasCanon
    ? 'Canon'
    : (uniqueCitingCount === 0
        ? 'Blind Spot: 0 refs'
        : (verifiedTranslators.length > 0 ? 'Translated' : 'Isolated only'))

  // Anchor node for metadata display (highest local citers)
  const anchorStat = [...memberStats].sort((a, b) => b.citingCoreCount - a.citingCoreCount)[0]
  const anchorNode = anchorStat ? anchorStat.node : memberNodes[0]

  const groupTitle = (!Array.isArray(workGroupSpec) && workGroupSpec.title)
    ? workGroupSpec.title
    : guardrails.suggestedTitle

  // Other works by same author (excluding all nodes already in this group)
  const otherAuthorWorks = findOtherWorksByAuthor(graphModel, anchorNode.authors, null, ctx, 20)
    .filter(item => !memberSet.has(item.node.id))
    .slice(0, 15)

  const chainSpec = {
    mode: 'work_group',
    title: `Work Group Chain: ${groupTitle}`,
    subtitle: `${memberNodes.length} grouped nodes · ${verifiedTranslators.length} Verified Translators · ${secondHopCoreNodes.length} 2-Hop Core`,
    tier1Ids: uniqueMemberIds,
    tier2TranslatorIds: verifiedTranslators.slice(0, 35).map(t => t.node.id),
    tier2IsolatedIds: isolatedCiters.slice(0, 15).map(t => t.node.id),
    tier3Ids: secondHopCoreNodes.slice(0, 60).map(h => h.node.id)
  }

  return {
    isWorkGroup: true,
    isTemporary: Boolean(workGroupSpec?.isTemporary || Array.isArray(workGroupSpec)),
    workGroupId: Array.isArray(workGroupSpec) ? null : (workGroupSpec.id || null),
    workGroupTitle: groupTitle,
    rationale: Array.isArray(workGroupSpec) ? '' : (workGroupSpec.rationale || ''),
    lagMode,
    effectiveCanonicalYear,
    targetNode: anchorNode,
    targetYear: effectiveCanonicalYear,
    memberNodes,
    memberStats,
    guardrails,
    status,
    rawCitationEdgesCount,
    citingCoreCount: uniqueCitingCount,
    deduplicatedEdgesCount,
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
 * 8. Search saved Work Groups matching a query string.
 */
export function searchSavedWorkGroups(graphModel, rawQuery, workGroups = [], ctx = {}) {
  if (!graphModel || !Array.isArray(workGroups) || workGroups.length === 0) return []
  const qLower = (rawQuery || '').trim().toLowerCase()
  const matches = []

  workGroups.forEach(wg => {
    const validIds = (wg.memberIds || []).filter(id => graphModel.nodes.has(id))
    if (validIds.length === 0) return

    let matched = !qLower
    if (!matched) {
      if ((wg.title || '').toLowerCase().includes(qLower)) matched = true
      else if ((wg.rationale || '').toLowerCase().includes(qLower)) matched = true
      else {
        for (const id of validIds) {
          const n = graphModel.nodes.get(id)
          if (!n) continue
          if (
            (n.title || '').toLowerCase().includes(qLower) ||
            (n.authors || '').toLowerCase().includes(qLower) ||
            (n.doi || '').toLowerCase().includes(qLower) ||
            String(n.id || '').toLowerCase().includes(qLower)
          ) {
            matched = true
            break
          }
        }
      }
    }

    if (!matched) return
    const analysis = analyzeWorkGroup(graphModel, wg, ctx)
    if (!analysis) return

    matches.push({
      workGroup: wg,
      memberCount: analysis.memberNodes.length,
      citingCoreCount: analysis.citingCoreCount,
      verifiedTranslatorCount: analysis.verifiedTranslators.length,
      deduplicatedEdgesCount: analysis.deduplicatedEdgesCount,
      status: analysis.status,
      canonicalYear: analysis.effectiveCanonicalYear
    })
  })

  matches.sort((a, b) => b.citingCoreCount - a.citingCoreCount)
  return matches
}

/**
 * 9. Curator Mass Candidate Finder for Work Groups.
 * Uses inverse-guardrail + expanded scientometric signals with fast blocking indexes:
 *  - Exact normalized DOI match across distinct node IDs
 *  - Exact normalized core title (subtitle & edition stripped)
 *  - First-author surname blocking + title Jaccard / token containment
 *  - Shared co-citing INCOSE Core papers (strong duplicate/reprint signal)
 */
export function findWorkGroupCandidates(
  graphModel,
  {
    minCitations = 2,
    minTitleSimilarity = 0.55,
    includeReprints = true,
    includeCrossFormat = true,
    maxClusters = 80
  } = {},
  ctx = {}
) {
  if (!graphModel) return []

  const existingGroups = ctx.workGroups || []
  const alreadyGroupedPairs = new Set()
  const memberToExistingGroup = new Map()
  existingGroups.forEach(wg => {
    const ids = wg.memberIds || []
    ids.forEach(id => memberToExistingGroup.set(id, wg))
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const key = ids[i] < ids[j] ? `${ids[i]}|${ids[j]}` : `${ids[j]}|${ids[i]}`
        alreadyGroupedPairs.add(key)
      }
    }
  })

  // 1. Gather eligible external nodes and precompute features
  const pool = []
  const nodeMeta = new Map()
  const doiBlocks = new Map()
  const normTitleBlocks = new Map()
  const authorBlocks = new Map()

  graphModel.nodes.forEach(node => {
    if (!isExternalNode(node)) return
    const citingCore = getIncomingCoreNodes(graphModel, node.id, ctx)
    if (citingCore.length < minCitations) return

    const citingCoreIds = new Set(citingCore.map(c => c.id))
    const doi = node.doi || extractDoi(node) || ''
    const normTitle = normalizeTitleForGrouping(node.title || '')
    const tokens = significantTokens(normTitle || node.title || '')
    const fullTokens = significantTokens(node.title || '')
    const surnames = extractAllAuthorSurnames(node.authors)
    const firstSurname = extractFirstAuthorSurname(node.authors).toLowerCase()
    const year = getNodeYear(node)
    const pubType = normalizePubType(node)

    const meta = {
      node,
      citingCoreIds,
      citingCoreCount: citingCoreIds.size,
      doi,
      normTitle,
      tokens,
      fullTokens,
      surnames,
      firstSurname,
      year,
      pubType
    }

    pool.push(meta)
    nodeMeta.set(node.id, meta)

    if (doi) {
      if (!doiBlocks.has(doi)) doiBlocks.set(doi, [])
      doiBlocks.get(doi).push(meta)
    }
    if (normTitle.length >= 10) {
      if (!normTitleBlocks.has(normTitle)) normTitleBlocks.set(normTitle, [])
      normTitleBlocks.get(normTitle).push(meta)
    }
    if (firstSurname.length >= 3) {
      if (!authorBlocks.has(firstSurname)) authorBlocks.set(firstSurname, [])
      authorBlocks.get(firstSurname).push(meta)
    }
  })

  // 2. Union-Find to cluster strong candidate pairs
  const parent = new Map()
  const find = (x) => {
    if (!parent.has(x)) parent.set(x, x)
    let r = x
    while (parent.get(r) !== r) r = parent.get(r)
    let cur = x
    while (parent.get(cur) !== r) {
      const nxt = parent.get(cur)
      parent.set(cur, r)
      cur = nxt
    }
    return r
  }
  const union = (a, b) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent.set(rb, ra)
  }

  const pairReasons = new Map() // rootPairKey -> { score, reasons: Set, coCitingCount }
  const evaluatedPairs = new Set()

  const recordMatch = (a, b, score, reasons, coCitingCount) => {
    const key = a.node.id < b.node.id ? `${a.node.id}|${b.node.id}` : `${b.node.id}|${a.node.id}`
    if (alreadyGroupedPairs.has(key)) return
    union(a.node.id, b.node.id)
    const prev = pairReasons.get(key)
    if (!prev || score > prev.score) {
      pairReasons.set(key, { score, reasons: new Set(reasons), coCitingCount })
    } else {
      reasons.forEach(r => prev.reasons.add(r))
    }
  }

  const countSharedAuthors = (setA, setB) => {
    if (setA.size === 0 || setB.size === 0) return 0
    let cnt = 0
    for (const s of setA) if (setB.has(s)) cnt++
    return cnt
  }

  const countCoCiting = (setA, setB) => {
    const [small, large] = setA.size <= setB.size ? [setA, setB] : [setB, setA]
    let cnt = 0
    for (const id of small) if (large.has(id)) cnt++
    return cnt
  }

  const evaluatePair = (a, b) => {
    if (a.node.id === b.node.id) return
    const key = a.node.id < b.node.id ? `${a.node.id}|${b.node.id}` : `${b.node.id}|${a.node.id}`
    if (evaluatedPairs.has(key) || alreadyGroupedPairs.has(key)) return
    evaluatedPairs.add(key)

    const reasons = []
    const coCitingCount = countCoCiting(a.citingCoreIds, b.citingCoreIds)
    const sharedAuthorCount = countSharedAuthors(a.surnames, b.surnames)
    const yearDiff = a.year !== null && b.year !== null ? Math.abs(a.year - b.year) : null
    const mixedPubType = a.pubType !== 'unknown' && b.pubType !== 'unknown' && a.pubType !== b.pubType

    if (!includeReprints && yearDiff !== null && yearDiff > 2) return
    if (!includeCrossFormat && mixedPubType) return

    // Signal 1: Exact same normalized DOI
    if (a.doi && b.doi && a.doi === b.doi) {
      reasons.push('Same DOI')
      if (coCitingCount > 0) reasons.push(`Co-cited by ${coCitingCount} core`)
      recordMatch(a, b, 1.0, reasons, coCitingCount)
      return
    }

    // Signal 2: Exact normalized core title
    const sameNormTitle = a.normTitle.length >= 10 && a.normTitle === b.normTitle
    const jaccardCore = jaccardSimilarity(a.tokens, b.tokens)
    const jaccardFull = jaccardSimilarity(a.fullTokens, b.fullTokens)
    const bestSim = Math.max(jaccardCore, jaccardFull)

    // Token containment for truncated/subtitled variants (e.g. "Frame Analysis" vs "Frame Analysis: An Essay...")
    let containment = 0
    if (a.tokens.size >= 2 && b.tokens.size >= 2) {
      const [small, large] = a.tokens.size <= b.tokens.size ? [a.tokens, b.tokens] : [b.tokens, a.tokens]
      let inter = 0
      for (const t of small) if (large.has(t)) inter++
      containment = inter / small.size
    }

    if (sameNormTitle && (sharedAuthorCount > 0 || a.surnames.size === 0 || b.surnames.size === 0 || coCitingCount > 0)) {
      reasons.push('Identical normalized title')
      if (sharedAuthorCount > 0) reasons.push('Shared author')
      if (coCitingCount > 0) reasons.push(`Co-cited (${coCitingCount})`)
      const score = Math.min(0.98, 0.85 + (sharedAuthorCount > 0 ? 0.08 : 0) + (coCitingCount > 0 ? 0.05 : 0))
      recordMatch(a, b, score, reasons, coCitingCount)
      return
    }

    // Signal 3: Shared author + high title similarity or containment
    if (sharedAuthorCount > 0) {
      const effectiveSim = Math.max(bestSim, containment >= 0.85 ? 0.78 : 0)
      const threshold = coCitingCount > 0 ? Math.max(0.45, minTitleSimilarity - 0.1) : minTitleSimilarity

      if (effectiveSim >= threshold) {
        reasons.push(`Title match (${Math.round(effectiveSim * 100)}%)`)
        reasons.push('Shared author')
        if (coCitingCount > 0) reasons.push(`Co-cited (${coCitingCount})`)
        if (yearDiff !== null && yearDiff <= 2) reasons.push(`Close years (Δ${yearDiff}y)`)
        else if (yearDiff !== null && yearDiff > 2) reasons.push(`Multi-edition span (Δ${yearDiff}y)`)

        let score = effectiveSim * 0.75 + 0.12
        if (coCitingCount > 0) score += Math.min(0.15, coCitingCount * 0.05)
        if (yearDiff !== null && yearDiff <= 2) score += 0.06
        if (mixedPubType) score -= 0.08

        recordMatch(a, b, Math.min(0.96, Math.max(0.4, score)), reasons, coCitingCount)
      }
    }
  }

  // Run pairwise evaluations strictly within fast blocks
  const processBlockMap = (blockMap, maxBucket = 120) => {
    blockMap.forEach(list => {
      if (list.length < 2) return
      const capped = list.length > maxBucket
        ? [...list].sort((a, b) => b.citingCoreCount - a.citingCoreCount).slice(0, maxBucket)
        : list
      for (let i = 0; i < capped.length; i++) {
        for (let j = i + 1; j < capped.length; j++) {
          evaluatePair(capped[i], capped[j])
        }
      }
    })
  }

  processBlockMap(doiBlocks, 200)
  processBlockMap(normTitleBlocks, 100)
  processBlockMap(authorBlocks, 90)

  // 3. Assemble connected components as candidate clusters
  const components = new Map()
  parent.forEach((_, nodeId) => {
    const root = find(nodeId)
    if (!components.has(root)) components.set(root, [])
    components.get(root).push(nodeId)
  })

  const clusters = []
  components.forEach((memberIds) => {
    if (memberIds.length < 2 || memberIds.length > 15) return

    const guardrails = evaluateWorkGroupGuardrails(graphModel, memberIds)

    // Compute combined unique citing core & recoverable duplicate citations
    const unionCore = new Set()
    let rawEdges = 0
    const allReasons = new Set()
    let maxScore = 0
    let maxCoCite = 0

    memberIds.forEach(id => {
      const m = nodeMeta.get(id)
      if (!m) return
      rawEdges += m.citingCoreCount
      m.citingCoreIds.forEach(cId => unionCore.add(cId))
    })

    for (let i = 0; i < memberIds.length; i++) {
      for (let j = i + 1; j < memberIds.length; j++) {
        const key = memberIds[i] < memberIds[j]
          ? `${memberIds[i]}|${memberIds[j]}`
          : `${memberIds[j]}|${memberIds[i]}`
        const pr = pairReasons.get(key)
        if (pr) {
          if (pr.score > maxScore) maxScore = pr.score
          if (pr.coCitingCount > maxCoCite) maxCoCite = pr.coCitingCount
          pr.reasons.forEach(r => allReasons.add(r))
        }
      }
    }

    const duplicateRefsRecoverable = Math.max(0, rawEdges - unionCore.size)

    // Classify candidate category
    let category = 'Reprint / Variant'
    if (allReasons.has('Same DOI') || (maxScore >= 0.85 && guardrails.yearSpan <= 1 && !guardrails.warnings.some(w => w.code === 'mixed_pub_type'))) {
      category = 'Technical Duplicate'
    } else if (guardrails.warnings.some(w => w.code === 'mixed_pub_type')) {
      category = 'Cross-Format Reprint'
    } else if (guardrails.yearSpan > 2) {
      category = 'Multi-Edition Reprint'
    } else if (maxCoCite > 0) {
      category = 'Co-Cited Variant'
    }

    const existingGroupHit = memberIds.map(id => memberToExistingGroup.get(id)).find(Boolean) || null

    clusters.push({
      candidateId: `cand_${memberIds.slice().sort().join('_').slice(-24)}`,
      category,
      confidenceScore: Math.round(maxScore * 100),
      reasons: Array.from(allReasons),
      memberIds,
      suggestedTitle: guardrails.suggestedTitle,
      earliestYear: guardrails.earliestYear,
      yearSpan: guardrails.yearSpan,
      combinedCitingCore: unionCore.size,
      rawEdgesCount: rawEdges,
      duplicateRefsRecoverable,
      guardrails,
      existingGroupHit: existingGroupHit ? { id: existingGroupHit.id, title: existingGroupHit.title } : null
    })
  })

  clusters.sort((a, b) => {
    if (b.duplicateRefsRecoverable !== a.duplicateRefsRecoverable) {
      return b.duplicateRefsRecoverable - a.duplicateRefsRecoverable
    }
    if (b.confidenceScore !== a.confidenceScore) {
      return b.confidenceScore - a.confidenceScore
    }
    return b.combinedCitingCore - a.combinedCitingCore
  })

  return clusters.slice(0, maxClusters)
}
