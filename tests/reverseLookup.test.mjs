import test from 'node:test'
import assert from 'node:assert/strict'
import { parseIncoseJson } from '../core/parsers/JsonAdapter.js'
import {
  searchExternalWorks,
  analyzeExternalPaper,
  aggregateAuthorReception,
  auditBibliographyBatch,
  overrideBatchAuditRow,
  findCoCitationBridges,
  evaluateWorkGroupGuardrails,
  analyzeWorkGroup,
  searchSavedWorkGroups,
  findWorkGroupCandidates
} from '../core/algorithms/ReverseTranslatorAnalytics.js'
import {
  formatPaperAnalysisToMarkdown,
  formatBatchAuditToMarkdown,
  formatNodesToBibtex
} from '../src/utils/exportFormats.js'

function buildFixtureGraph() {
  const raw = {
    nodes: [
      // External works
      {
        id: 'https://openalex.org/W1001',
        doi: '10.1000/goffman1959',
        title: 'The Presentation of Self in Everyday Life',
        type: 'external_or_unknown',
        year: 1959,
        authors: 'Erving Goffman',
        domain: 'Social Sciences',
        field: 'Sociology',
        subfield: 'Sociology and Political Science'
      },
      {
        id: 'https://openalex.org/W1002',
        title: 'Frame Analysis: An Essay on the Organization of Experience',
        type: 'assimilated_canon',
        year: 1974,
        authors: 'Erving Goffman',
        domain: 'Social Sciences',
        field: 'Sociology',
        subfield: 'Sociology and Political Science'
      },
      {
        id: 'https://openalex.org/W1003',
        doi: '10.1000/iso42010',
        title: 'ISO/IEC/IEEE 42010 Systems and software engineering Architecture description',
        type: 'external_or_unknown',
        year: 2011,
        authors: 'David Emery, Rich Hilliard',
        domain: 'Physical Sciences',
        field: 'Engineering',
        subfield: 'Control and Systems Engineering'
      },
      // Core INCOSE papers
      {
        id: 'https://openalex.org/W2001',
        title: 'Dramaturgical Interfaces in Systems Engineering Teams',
        type: 'incose_source',
        year: 2020,
        authors: 'Alice Smith, Bob Jones',
        issns: ['1520-6858']
      },
      {
        id: 'https://openalex.org/W2002',
        title: 'One-Off Mention of Goffman in Requirements',
        type: 'incose_source',
        year: 2021,
        authors: 'Charlie Brown',
        issns: ['2334-5837']
      },
      // 2-hop independent citers of W2001
      {
        id: 'https://openalex.org/W2003',
        title: 'Socio-Technical Architecture Adoption',
        type: 'incose_source',
        year: 2022,
        authors: 'Diana Prince',
        issns: ['1520-6858']
      },
      {
        id: 'https://openalex.org/W2004',
        title: 'Human Interfaces in MBSE Governance',
        type: 'incose_source',
        year: 2024,
        authors: 'Evan Wright',
        issns: ['1520-6858']
      },
      // Self-citation of W2001 (shares author Alice Smith -> MUST be excluded from independent 2-hop!)
      {
        id: 'https://openalex.org/W2005',
        title: 'Follow-up Self-Citation Study',
        type: 'incose_source',
        year: 2023,
        authors: 'Alice Smith, Frank Miller',
        issns: ['1520-6858']
      }
    ],
    links: [
      // W2001 cites W1001, W1002, and W1003 (Env Out = 3, Co-citation bridge!)
      { source: 'https://openalex.org/W2001', target: 'https://openalex.org/W1001' },
      { source: 'https://openalex.org/W2001', target: 'https://openalex.org/W1002' },
      { source: 'https://openalex.org/W2001', target: 'https://openalex.org/W1003' },
      // W2002 cites W1001 only (Isolated citer)
      { source: 'https://openalex.org/W2002', target: 'https://openalex.org/W1001' },
      // 2-hop citations to W2001 (2 independent + 1 self-citation)
      { source: 'https://openalex.org/W2003', target: 'https://openalex.org/W2001' },
      { source: 'https://openalex.org/W2004', target: 'https://openalex.org/W2001' },
      { source: 'https://openalex.org/W2005', target: 'https://openalex.org/W2001' }
    ]
  }

  const graph = parseIncoseJson(raw)
  const nodeRoles = new Map([
    ['https://openalex.org/W2001', { role: 'True Translator', eOut: 3, cInIndep: 2, topDomain: 'Social Sciences' }],
    ['https://openalex.org/W2002', { role: 'Peripheral / Normal', eOut: 1, cInIndep: 0, topDomain: 'Social Sciences' }],
    ['https://openalex.org/W2003', { role: 'Peripheral / Normal', eOut: 0, cInIndep: 0, topDomain: 'None' }],
    ['https://openalex.org/W2004', { role: 'Peripheral / Normal', eOut: 0, cInIndep: 0, topDomain: 'None' }],
    ['https://openalex.org/W2005', { role: 'Peripheral / Normal', eOut: 0, cInIndep: 0, topDomain: 'None' }]
  ])

  const ctx = {
    nodeRoles,
    translatorScoringMode: 'impact',
    trackedIssns: ['1520-6858', '2334-5837'],
    selectedISSNs: ['1520-6858', '2334-5837'],
    activeYears: []
  }

  return { graph, ctx }
}

test('1. JsonAdapter preserves normalized DOI and searchExternalWorks finds by DOI & title', () => {
  const { graph, ctx } = buildFixtureGraph()
  const n = graph.nodes.get('https://openalex.org/W1001')
  assert.equal(n.doi, '10.1000/goffman1959')

  const doiHits = searchExternalWorks(graph, 'https://doi.org/10.1000/goffman1959', ctx)
  assert.equal(doiHits.length, 1)
  assert.equal(doiHits[0].node.id, 'https://openalex.org/W1001')
  assert.equal(doiHits[0].status, 'Translated')
})

test('2. analyzeExternalPaper splits Verified Translators vs Isolated Citers & excludes self-citations in 2-hop chain', () => {
  const { graph, ctx } = buildFixtureGraph()
  const res = analyzeExternalPaper(graph, 'https://openalex.org/W1001', ctx)

  assert.equal(res.status, 'Translated')
  assert.equal(res.verifiedTranslators.length, 1)
  assert.equal(res.verifiedTranslators[0].node.id, 'https://openalex.org/W2001')
  assert.equal(res.isolatedCiters.length, 1)
  assert.equal(res.isolatedCiters[0].node.id, 'https://openalex.org/W2002')

  // Self-citation W2005 shares author Alice Smith and MUST NOT appear in 2-hop adoption
  assert.equal(res.secondHopCoreNodes.length, 2)
  const hop2Ids = new Set(res.secondHopCoreNodes.map(x => x.node.id))
  assert.ok(hop2Ids.has('https://openalex.org/W2003'))
  assert.ok(hop2Ids.has('https://openalex.org/W2004'))
  assert.ok(!hop2Ids.has('https://openalex.org/W2005'))

  // Citation lag & span
  assert.equal(res.firstCitingYear, 2020)
  assert.equal(res.lastCitingYear, 2021)
  assert.equal(res.lagStats.median, 61.5)

  // Other works by Erving Goffman
  assert.equal(res.otherAuthorWorks.length, 1)
  assert.equal(res.otherAuthorWorks[0].node.id, 'https://openalex.org/W1002')

  // 3D Translation Chain subgraph
  const chain = graph.getTranslationChainNetwork(res.chainSpec)
  assert.equal(chain.nodes.length, 5) // W1001 + W2001 + W2002 + W2003 + W2004
  assert.equal(chain.links.length, 4) // 2 hop-1 + 2 hop-2
})

test('3. aggregateAuthorReception merges multiple editions by Erving Goffman', () => {
  const { graph, ctx } = buildFixtureGraph()
  const res = aggregateAuthorReception(graph, 'Goffman', ctx)

  assert.equal(res.totalWorks, 2)
  assert.equal(res.totalCitations, 3)
  assert.equal(res.verifiedTranslators.length, 1)
  assert.equal(res.verifiedTranslators[0].authorWorksCited, 2)
  assert.equal(res.isolatedCiters.length, 1)
})

test('4. auditBibliographyBatch performs DOI, Fuzzy, Blind Spot detection and Manual Override', async () => {
  const { graph, ctx } = buildFixtureGraph()
  const pasted = [
    '- Goffman, E. (1959). The Presentation of Self in Everyday Life. doi:10.1000/goffman1959',
    '2. Goffman, E. (1974). Frame Analysis: An Essay on the Organization of Experience.',
    '- Bourdieu, P. (1984). Distinction: A Social Critique of the Judgement of Taste.'
  ].join('\n')

  const rows = await auditBibliographyBatch(pasted, graph, ctx, { useOpenAlexFallback: false })
  assert.equal(rows.length, 3)

  assert.equal(rows[0].confidence, 'Exact DOI')
  assert.equal(rows[0].status, 'Translated')

  assert.equal(rows[1].matchedNode?.id, 'https://openalex.org/W1002')
  assert.equal(rows[1].status, 'Canon')

  assert.equal(rows[2].matchedNode, null)
  assert.equal(rows[2].status, 'Blind Spot: 0 refs')

  // Manual override test
  const cleared = overrideBatchAuditRow(rows[1], null, graph, ctx)
  assert.equal(cleared.status, 'Blind Spot: 0 refs')
  assert.equal(cleared.confidence, 'None')
})

test('5. findCoCitationBridges detects Core papers citing Author A and Discipline B simultaneously', () => {
  const { graph, ctx } = buildFixtureGraph()
  const res = findCoCitationBridges(
    graph,
    { kind: 'author', query: 'Goffman', label: 'Author: Goffman' },
    { kind: 'discipline', pathString: 'Physical Sciences > Engineering > Control and Systems Engineering', label: 'Control and Systems Engineering' },
    ctx
  )

  assert.equal(res.totalBridges, 1)
  assert.equal(res.verifiedBridges.length, 1)
  assert.equal(res.verifiedBridges[0].node.id, 'https://openalex.org/W2001')
  assert.equal(res.verifiedBridges[0].citesACount, 2)
  assert.equal(res.verifiedBridges[0].citesBCount, 1)
})

test('6. Markdown & BibTeX export helpers produce valid Obsidian-ready output', async () => {
  const { graph, ctx } = buildFixtureGraph()
  const analysis = analyzeExternalPaper(graph, 'https://openalex.org/W1001', ctx)

  const md = formatPaperAnalysisToMarkdown(analysis, 'impact')
  assert.ok(md.includes('Verified Translators'))
  assert.ok(md.includes('Dramaturgical Interfaces in Systems Engineering Teams'))

  const bib = formatNodesToBibtex([analysis.targetNode, ...analysis.verifiedTranslators])
  assert.ok(bib.includes('@article{'))
  assert.ok(bib.includes('10.1000/goffman1959'))

  const rows = await auditBibliographyBatch('- Goffman, E. (1959). doi:10.1000/goffman1959', graph, ctx)
  const batchMd = formatBatchAuditToMarkdown(rows)
  assert.ok(batchMd.includes('| 1 |'))
  assert.ok(batchMd.includes('Translated'))
})


function buildWorkGroupFixture() {
  const raw = {
    nodes: [
      // Goffman 1959 original book + 1990 reprint book + 2000 journal-article review
      {
        id: 'https://openalex.org/W3001',
        doi: '10.1000/goffman1959',
        title: 'The Presentation of Self in Everyday Life',
        type: 'external_or_unknown',
        type_crossref: 'book',
        year: 1959,
        authors: 'Erving Goffman',
        domain: 'Social Sciences',
        field: 'Sociology',
        subfield: 'Sociology and Political Science'
      },
      {
        id: 'https://openalex.org/W3002',
        title: 'The Presentation of Self in Everyday Life (Penguin Reprint)',
        type: 'external_or_unknown',
        type_crossref: 'book',
        year: 1990,
        authors: 'Erving Goffman',
        domain: 'Social Sciences',
        field: 'Sociology',
        subfield: 'Sociology and Political Science'
      },
      // Technical duplicate of W3001 (same DOI!)
      {
        id: 'https://openalex.org/W3003',
        doi: '10.1000/goffman1959',
        title: 'The Presentation of Self in Everyday Life',
        type: 'external_or_unknown',
        type_crossref: 'book',
        year: 1959,
        authors: 'Erving Goffman',
        domain: 'Social Sciences',
        field: 'Sociology',
        subfield: 'Sociology and Political Science'
      },
      // Separate journal article with different author to test mixed pubType + disjoint author guardrails
      {
        id: 'https://openalex.org/W3004',
        title: 'Dramaturgy in Software Engineering Teams',
        type: 'external_or_unknown',
        type_crossref: 'journal-article',
        year: 2018,
        authors: 'Jane Doe',
        domain: 'Physical Sciences',
        field: 'Computer Science',
        subfield: 'Software'
      },
      // Core paper Axelsson 2022 citing BOTH W3001 (1959) and W3002 (1990) -> must count ONCE!
      {
        id: 'https://openalex.org/W4001',
        title: 'Socio-Technical Dramaturgy in Systems Engineering',
        type: 'incose_source',
        year: 2022,
        authors: 'Jakob Axelsson',
        issns: ['1520-6858']
      },
      // Core paper Smith 2020 citing ONLY W3002 (1990 reprint) -> tests Canonical (61y) vs Exact Edition (30y) lag!
      {
        id: 'https://openalex.org/W4002',
        title: 'Frontstage and Backstage in Design Reviews',
        type: 'incose_source',
        year: 2020,
        authors: 'Laura Smith',
        issns: ['2334-5837']
      },
      // Core paper citing W3003 (tech dup) so W3003 has >= 2 citations with Axelsson
      {
        id: 'https://openalex.org/W4003',
        title: 'Another Paper Citing Duplicate Stub',
        type: 'incose_source',
        year: 2023,
        authors: 'Markus Weber',
        issns: ['1520-6858']
      },
      // 2-hop independent citer of Axelsson (W4001)
      {
        id: 'https://openalex.org/W4004',
        title: 'Independent Follow-up on Socio-Technical Dramaturgy',
        type: 'incose_source',
        year: 2024,
        authors: 'Nils Klowait',
        issns: ['1520-6858']
      }
    ],
    links: [
      { source: 'https://openalex.org/W4001', target: 'https://openalex.org/W3001' },
      { source: 'https://openalex.org/W4001', target: 'https://openalex.org/W3002' },
      { source: 'https://openalex.org/W4001', target: 'https://openalex.org/W3003' },
      { source: 'https://openalex.org/W4002', target: 'https://openalex.org/W3002' },
      { source: 'https://openalex.org/W4003', target: 'https://openalex.org/W3003' },
      { source: 'https://openalex.org/W4003', target: 'https://openalex.org/W3001' },
      { source: 'https://openalex.org/W4004', target: 'https://openalex.org/W4001' }
    ]
  }

  const graph = parseIncoseJson(raw)
  const nodeRoles = new Map([
    ['https://openalex.org/W4001', { role: 'True Translator', eOut: 3, cInIndep: 2, topDomain: 'Social Sciences' }],
    ['https://openalex.org/W4002', { role: 'Peripheral / Normal', eOut: 1, cInIndep: 0, topDomain: 'Social Sciences' }],
    ['https://openalex.org/W4003', { role: 'Peripheral / Normal', eOut: 2, cInIndep: 0, topDomain: 'Social Sciences' }],
    ['https://openalex.org/W4004', { role: 'Peripheral / Normal', eOut: 0, cInIndep: 0, topDomain: 'None' }]
  ])
  const ctx = {
    nodeRoles,
    translatorScoringMode: 'impact',
    trackedIssns: ['1520-6858', '2334-5837'],
    selectedISSNs: ['1520-6858', '2334-5837'],
    activeYears: []
  }
  return { graph, ctx }
}

test('7. evaluateWorkGroupGuardrails flags mixed pubType, large year spread, and disjoint authors', () => {
  const { graph } = buildWorkGroupFixture()
  const g = evaluateWorkGroupGuardrails(graph, [
    'https://openalex.org/W3001',
    'https://openalex.org/W3002',
    'https://openalex.org/W3004'
  ])

  const codes = new Set(g.warnings.map(w => w.code))
  assert.ok(codes.has('mixed_pub_type'))
  assert.ok(codes.has('large_year_spread'))
  assert.ok(codes.has('disjoint_authors'))
  assert.equal(g.earliestYear, 1959)
  assert.equal(g.latestYear, 2018)
})

test('8. analyzeWorkGroup deduplicates citing core papers, preserves graphModel untouched, and switches Lag modes', () => {
  const { graph, ctx } = buildWorkGroupFixture()
  const initialNodeCount = graph.nodes.size
  const initialLinkCount = graph.links.length

  const wg = {
    id: 'wg_goffman_1959',
    title: 'Goffman — Presentation of Self (1959)',
    memberIds: ['https://openalex.org/W3001', 'https://openalex.org/W3002', 'https://openalex.org/W3003'],
    canonicalYear: 1959,
    lagMode: 'canonical',
    rationale: 'Original 1959 monograph + technical duplicate + 1990 Penguin reprint'
  }

  // Canonical Year mode
  const resCanon = analyzeWorkGroup(graph, wg, ctx, { lagMode: 'canonical' })
  assert.equal(resCanon.citingCoreCount, 3) // W4001, W4002, W4003 (deduplicated from 6 raw edges!)
  assert.equal(resCanon.rawCitationEdgesCount, 6)
  assert.equal(resCanon.deduplicatedEdgesCount, 3)
  assert.equal(resCanon.verifiedTranslators.length, 1)
  assert.equal(resCanon.verifiedTranslators[0].node.id, 'https://openalex.org/W4001')
  assert.equal(resCanon.verifiedTranslators[0].citedMemberCount, 3)
  assert.equal(resCanon.secondHopCoreNodes.length, 1) // W4004

  // Lags in canonical mode (from 1959): W4002 (2020-1959=61), W4001 (2022-1959=63), W4003 (2023-1959=64) -> median = 63
  assert.equal(resCanon.lagStats.median, 63)

  // Exact Cited Edition mode:
  // W4001 cites 1959 & 1990 -> earliest cited is 1959 -> 2022 - 1959 = 63
  // W4002 cites ONLY 1990 -> 2020 - 1990 = 30
  // W4003 cites 1959 -> 2023 - 1959 = 64
  // Sorted lags: [30, 63, 64] -> mean = 52.33, min = 30
  const resExact = analyzeWorkGroup(graph, wg, ctx, { lagMode: 'exact_edition' })
  assert.equal(resExact.lagStats.min, 30)
  assert.equal(resExact.lagStats.median, 63)

  // Non-destructive invariant check
  assert.equal(graph.nodes.size, initialNodeCount)
  assert.equal(graph.links.length, initialLinkCount)

  // Markdown export includes provenance table, lag mode, and deduplication stats
  const md = formatPaperAnalysisToMarkdown(resCanon, 'impact')
  assert.ok(md.includes('Grouped Source Nodes'))
  assert.ok(md.includes('Canonical / Earliest Year (1959)'))
  assert.ok(md.includes('3 deduplicated citing core papers'))
})

test('9. Batch Bibliography Audit automatically resolves matched editions through Saved Work Groups', async () => {
  const { graph, ctx } = buildWorkGroupFixture()
  const wg = {
    id: 'wg_goffman_1959',
    title: 'Goffman — Presentation of Self (1959)',
    memberIds: ['https://openalex.org/W3001', 'https://openalex.org/W3002', 'https://openalex.org/W3003'],
    canonicalYear: 1959,
    lagMode: 'canonical'
  }
  const ctxWithGroups = { ...ctx, workGroups: [wg] }

  const rows = await auditBibliographyBatch(
    '- Goffman, E. (1990). The Presentation of Self in Everyday Life (Penguin Reprint).',
    graph,
    ctxWithGroups
  )
  assert.equal(rows.length, 1)
  assert.ok(rows[0].matchedWorkGroup)
  assert.equal(rows[0].matchedWorkGroup.id, 'wg_goffman_1959')
  assert.equal(rows[0].citingCoreCount, 3) // Full deduplicated Work Group count!
  assert.equal(rows[0].status, 'Translated')

  const foundGroups = searchSavedWorkGroups(graph, 'Goffman', [wg], ctxWithGroups)
  assert.equal(foundGroups.length, 1)
  assert.equal(foundGroups[0].citingCoreCount, 3)
})

test('10. Curator findWorkGroupCandidates detects technical duplicates and multi-edition reprints', () => {
  const { graph, ctx } = buildWorkGroupFixture()
  const candidates = findWorkGroupCandidates(
    graph,
    { minCitations: 2, minTitleSimilarity: 0.55, includeReprints: true, includeCrossFormat: true },
    ctx
  )

  assert.equal(candidates.length, 1)
  const cluster = candidates[0]
  assert.equal(cluster.memberIds.length, 3)
  assert.equal(cluster.combinedCitingCore, 3)
  assert.equal(cluster.duplicateRefsRecoverable, 3)
  assert.ok(cluster.reasons.some(r => r.includes('Same DOI') || r.includes('Identical normalized title')))
})
