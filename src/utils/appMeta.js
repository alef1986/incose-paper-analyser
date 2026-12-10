// src/utils/appMeta.js
export const APP_NAME = 'INCOSE Bibliometric Workbench'
export const APP_VERSION = '1.0.0'
export const RELEASE_DATE = '2026-12-10'
export const GITHUB_REPO_URL = 'https://github.com/Alef1986/incose-paper-analyser'
export const GITHUB_RELEASES_URL = `${GITHUB_REPO_URL}/releases`

export const CHANGELOG_ENTRIES = [
  {
    version: '1.0.0',
    date: '2026-12-10',
    tag: 'v1.0.0',
    headline: 'Public Release — Guided Audio Tour, Reverse Lookup & Non-Destructive Work Groups',
    sections: [
      {
        type: 'Added',
        items: [
          'Interactive 9-chapter Guided Audio Tour (▶ Tour) with live cleaned subtitles, glowing UI spotlights, automated workspace/tab choreography, playback speed controls, and silent read-along fallback.',
          'Non-Destructive Work Groups in Reverse Lookup: multi-select external editions/duplicates with Sanity Guardrails (mixed pubType, >2y spread, disjoint authors), Core-paper deduplication, dual Citation Lag modes (Canonical Year vs. Exact Cited Edition), localStorage/JSON persistence, and automatic Batch Audit integration.',
          'Curator Mass Candidate Finder (🛠 Group Candidates): fast block-indexed duplicate & multi-edition detector ranked by recoverable duplicate citations.',
          'Reverse Lookup Workspace (🔎): Paper → Translators (2-hop adoption + OpenAlex Paper-Level Blind Spot check), Author Aggregator, 3-stage Batch Bibliography Audit, Co-Citation Bridges (A ∩ B), 3D Translation Chains, and 1-click Obsidian Markdown / BibTeX export.',
          'Analyst / Curator role separation, 52px Global Workspace Bar across Explore, Reverse Lookup, Blind Spots, and 30Y Trends, plus 30 interactive HelpTip (?) popovers and reproducible URL sharing (🔗 Share).',
          'In-app Version History modal and direct GitHub repository link.'
        ]
      },
      {
        type: 'Fixed',
        items: [
          'Replaced 100vh/100vw panel layout with fixed top/bottom constraints and stage ResizeObserver to eliminate viewport clipping of the 3D legend and right-panel footer button.',
          'Fixed 3D Translation Chain isolation routing and camera alignment in ForceGraph3D.vue.'
        ]
      }
    ]
  }
]
