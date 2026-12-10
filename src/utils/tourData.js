// src/utils/tourData.js
// Auto-generated from cleaned ElevenLabs SRT subtitles with time-synced workbench choreography.

export const TOUR_CHAPTERS = [
  {
    "id": "ch1-anatomy",
    "index": 1,
    "title": "1. Purpose, Theoretical Lens & Screen Anatomy",
    "shortTitle": "1. Screen Anatomy",
    "audioFile": "tour/chapter-01.mp3",
    "summary": "Luhmannian theoretical lens and the spatial division of labour: Top Workspace Bar, Left Scope Panel, Centre Stage, Right Contextual Readout, and Analyst vs. Curator roles.",
    "tryIt": "Hover over the Scope Funnel and try toggling between Analyst and Curator mode in the top-right corner.",
    "steps": [
      {
        "at": 0.0,
        "action": "reset_explore",
        "highlight": null,
        "label": "INCOSE Bibliometric Workbench Overview"
      },
      {
        "at": 79.0,
        "action": "noop",
        "highlight": ".top-workspace-bar",
        "label": "Global Workspace Bar"
      },
      {
        "at": 83.0,
        "action": "noop",
        "highlight": ".workspace-tabs",
        "label": "4 Analytical Workspaces"
      },
      {
        "at": 93.9,
        "action": "noop",
        "highlight": ".scope-funnel",
        "label": "Live Scope Funnel & Reset"
      },
      {
        "at": 106.3,
        "action": "noop",
        "highlight": ".role-switch",
        "label": "Analyst vs. Curator Mode"
      },
      {
        "at": 126.3,
        "action": "noop",
        "highlight": "#left-panel",
        "label": "Left Panel: Scope & Filters"
      },
      {
        "at": 141.0,
        "action": "noop",
        "highlight": ".graph-wrapper",
        "label": "Centre Stage (3D / Full Workspaces)"
      },
      {
        "at": 151.0,
        "action": "noop",
        "highlight": "#right-panel",
        "label": "Right Panel: Contextual Readout"
      }
    ],
    "cues": [
      {
        "start": 0.0,
        "end": 4.0,
        "text": "Welcome to the INCOSE Bibliometric Workbench."
      },
      {
        "start": 4.08,
        "end": 7.99,
        "text": "This tool was built to answer a deceptively simple question:"
      },
      {
        "start": 8.84,
        "end": 13.67,
        "text": "how open is Systems Engineering to the wider world of science?"
      },
      {
        "start": 14.66,
        "end": 18.58,
        "text": "Across more than eleven thousand core publications from the International"
      },
      {
        "start": 18.58,
        "end": 21.46,
        "text": "Council on Systems Engineering —"
      },
      {
        "start": 21.46,
        "end": 26.25,
        "text": "spanning the Systems Engineering journal, INSIGHT, and the INCOSE International"
      },
      {
        "start": 26.25,
        "end": 28.28,
        "text": "Symposium —"
      },
      {
        "start": 28.28,
        "end": 33.27,
        "text": "this workbench maps every outgoing citation into the external scientific"
      },
      {
        "start": 33.27,
        "end": 36.92,
        "text": "literature indexed by OpenAlex."
      },
      {
        "start": 36.98,
        "end": 41.68,
        "text": "Rather than treating citations as raw counts, the entire interface is grounded"
      },
      {
        "start": 41.68,
        "end": 45.52,
        "text": "in Niklas Luhmann's social systems theory."
      },
      {
        "start": 45.6,
        "end": 50.34,
        "text": "It allows you to observe how a discipline balances internal self-reference against"
      },
      {
        "start": 50.34,
        "end": 52.74,
        "text": "external borrowing,"
      },
      {
        "start": 52.77,
        "end": 57.71,
        "text": "how passing cognitive irritations either vanish or condense into shared community"
      },
      {
        "start": 57.71,
        "end": 59.51,
        "text": "memory,"
      },
      {
        "start": 59.59,
        "end": 63.91,
        "text": "and how temporal lag — what Luhmann called Eigenzeit — shapes the"
      },
      {
        "start": 63.91,
        "end": 68.7,
        "text": "discipline's relationship with contemporary research."
      },
      {
        "start": 68.84,
        "end": 73.11,
        "text": "Before we explore the data, let's look at the layout of the screen."
      },
      {
        "start": 73.93,
        "end": 78.21,
        "text": "Every part of the workbench follows a strict spatial division of labour."
      },
      {
        "start": 79.06,
        "end": 83.0,
        "text": "At the very top is the Global Workspace Bar."
      },
      {
        "start": 83.0,
        "end": 87.69,
        "text": "On the left, you can switch between four analytical workspaces:"
      },
      {
        "start": 87.81,
        "end": 90.86,
        "text": "Explore, Reverse Lookup, Blind"
      },
      {
        "start": 90.86,
        "end": 93.9,
        "text": "Spots, and Thirty-Year Trends."
      },
      {
        "start": 93.98,
        "end": 98.85,
        "text": "In the centre of the top bar sits the live Scope Funnel, which always shows how"
      },
      {
        "start": 98.85,
        "end": 103.78,
        "text": "many core papers and external works are active in your current slice, along with"
      },
      {
        "start": 103.78,
        "end": 105.34,
        "text": "a one-click Reset button."
      },
      {
        "start": 106.34,
        "end": 110.28,
        "text": "And on the right, you can switch between two roles:"
      },
      {
        "start": 110.29,
        "end": 114.65,
        "text": "Analyst Mode, which provides a clean, read-only environment for readers,"
      },
      {
        "start": 114.65,
        "end": 117.59,
        "text": "researchers, and reviewers,"
      },
      {
        "start": 117.69,
        "end": 123.32,
        "text": "and Curator Mode, which unlocks metadata editing, automated duplicate detection,"
      },
      {
        "start": 123.32,
        "end": 126.25,
        "text": "and dataset export."
      },
      {
        "start": 126.31,
        "end": 130.41,
        "text": "Down the left-hand side is the Scope and Filters panel."
      },
      {
        "start": 130.41,
        "end": 135.67,
        "text": "It stays visible across every workspace, so any change you make here immediately"
      },
      {
        "start": 135.67,
        "end": 140.06,
        "text": "recalculates the charts, tables, and graphs everywhere else."
      },
      {
        "start": 141.0,
        "end": 146.02,
        "text": "The centre of the screen is your active Stage — displaying either the interactive"
      },
      {
        "start": 146.02,
        "end": 150.85,
        "text": "3D citation landscape or a full-width analytical workspace."
      },
      {
        "start": 150.98,
        "end": 155.96,
        "text": "And in Explore mode, the right-hand panel acts as your Contextual Readout,"
      },
      {
        "start": 155.96,
        "end": 161.08,
        "text": "revealing the translators, hubs, and citation clusters behind whatever slice"
      },
      {
        "start": 161.08,
        "end": 163.81,
        "text": "you are examining."
      }
    ],
    "duration": 163.81
  },
  {
    "id": "ch2-scope",
    "index": 2,
    "title": "2. Scoping, Domain Sunburst & Structural Filters",
    "shortTitle": "2. Scope & Sunburst",
    "audioFile": "tour/chapter-02.mp3",
    "summary": "Live corpus metrics ribbon, Quick Presets (Translators, Classics, 5Y Frontier), ISSN Journals filter, 3-tier OpenAlex Sunburst, and Structural Filters.",
    "tryIt": "Click any sector of the External Domains Sunburst or toggle Unique Authors under Structural Filters.",
    "steps": [
      {
        "at": 0.0,
        "action": "reset_explore",
        "highlight": "#left-panel",
        "label": "Scope & Filters Panel"
      },
      {
        "at": 4.9,
        "action": "noop",
        "highlight": ".compact-metrics",
        "label": "Live Corpus Metrics Ribbon"
      },
      {
        "at": 27.8,
        "action": "noop",
        "highlight": ".presets-grid",
        "label": "Quick Discovery Presets"
      },
      {
        "at": 33.3,
        "action": "apply_preset",
        "payload": "bridges",
        "highlight": ".presets-grid",
        "label": "Preset: Domain Translators"
      },
      {
        "at": 39.6,
        "action": "apply_preset",
        "payload": "classics",
        "highlight": ".presets-grid",
        "label": "Preset: Time-Tested Classics (8+ yrs)"
      },
      {
        "at": 47.3,
        "action": "apply_preset",
        "payload": "frontier",
        "highlight": ".presets-grid",
        "label": "Preset: Recent 5Y Frontier"
      },
      {
        "at": 54.1,
        "action": "apply_preset",
        "payload": "reset",
        "highlight": ".custom-dropdown",
        "label": "Journals (INCOSE Venues by ISSN)"
      },
      {
        "at": 70.6,
        "action": "noop",
        "highlight": ".sunburst-wrapper",
        "label": "External Domains 3-Tier Sunburst"
      },
      {
        "at": 94.5,
        "action": "set_main_view",
        "payload": "sunburst",
        "highlight": ".is-fullscreen-canvas",
        "label": "Maximised Sunburst + 3D Picture-in-Picture"
      },
      {
        "at": 103.8,
        "action": "open_structural_filters",
        "highlight": "#structural-filters-section",
        "label": "Structural Filters & Temporal Durability"
      },
      {
        "at": 138.3,
        "action": "noop",
        "highlight": "#translator-lens-block",
        "label": "Translator Lens & Scoring Formula"
      }
    ],
    "cues": [
      {
        "start": 0.0,
        "end": 4.02,
        "text": "Let's begin on the left-hand side, in the Scope and Filters panel."
      },
      {
        "start": 4.89,
        "end": 9.81,
        "text": "At the top, a compact metrics ribbon tracks the active counts of INCOSE Core"
      },
      {
        "start": 9.81,
        "end": 14.61,
        "text": "papers, Assimilated Canon, External Environment works, and citation edges."
      },
      {
        "start": 15.99,
        "end": 20.86,
        "text": "Whenever a structural filter is active, the original baseline remains crossed out"
      },
      {
        "start": 20.86,
        "end": 25.66,
        "text": "above the filtered number, so you never lose sight of how much of the corpus you"
      },
      {
        "start": 25.66,
        "end": 27.73,
        "text": "have pruned."
      },
      {
        "start": 27.83,
        "end": 32.07,
        "text": "Just below are three Quick Presets designed for common research questions:"
      },
      {
        "start": 33.29,
        "end": 38.53,
        "text": "Translators isolates realised imports carried by verified bridge papers;"
      },
      {
        "start": 39.57,
        "end": 43.7,
        "text": "Classics filters for foundational external works cited across at least"
      },
      {
        "start": 43.7,
        "end": 47.35,
        "text": "eight years by independent author teams;"
      },
      {
        "start": 47.35,
        "end": 52.62,
        "text": "and Five-Year Frontier narrows the corpus to the five most recent publication"
      },
      {
        "start": 52.62,
        "end": 53.03,
        "text": "years."
      },
      {
        "start": 54.12,
        "end": 59.58,
        "text": "Next, the Journals dropdown lets you isolate specific INCOSE venues by ISSN —"
      },
      {
        "start": 61.1,
        "end": 65.34,
        "text": "for example, comparing peer-reviewed articles in the Systems Engineering"
      },
      {
        "start": 65.34,
        "end": 69.58,
        "text": "journal against conference proceedings from the International Symposium."
      },
      {
        "start": 70.59,
        "end": 75.08,
        "text": "Below that sits the External Domains Sunburst chart."
      },
      {
        "start": 75.08,
        "end": 79.83,
        "text": "It visualises OpenAlex's canonical three-tier taxonomy:"
      },
      {
        "start": 79.97,
        "end": 84.43,
        "text": "four broad scientific Domains in the inner ring, twenty-six Fields in the"
      },
      {
        "start": 84.43,
        "end": 88.89,
        "text": "middle ring, and two hundred and fifty-two Subfields along the outer rim."
      },
      {
        "start": 90.27,
        "end": 95.21,
        "text": "Clicking any sector slices the entire workbench to that discipline, while the"
      },
      {
        "start": 95.21,
        "end": 100.28,
        "text": "Maximize button swaps the Sunburst into the main stage and shrinks the 3D graph"
      },
      {
        "start": 100.28,
        "end": 103.85,
        "text": "into a picture-in-picture preview."
      },
      {
        "start": 103.85,
        "end": 108.73,
        "text": "Further down, you can filter by Core Publication Years, or open Structural"
      },
      {
        "start": 108.73,
        "end": 113.27,
        "text": "Filters to test deeper bibliometric hypotheses."
      },
      {
        "start": 113.34,
        "end": 117.78,
        "text": "Citation Frequency removes one-off mentions cited only once."
      },
      {
        "start": 118.8,
        "end": 123.18,
        "text": "Unique Authors requires at least two disjoint author teams, stripping out"
      },
      {
        "start": 123.18,
        "end": 126.28,
        "text": "personal self-citation habits."
      },
      {
        "start": 126.28,
        "end": 131.33,
        "text": "Active Years Count and Lifespan measure sustained temporal attention — and you"
      },
      {
        "start": 131.33,
        "end": 136.51,
        "text": "can even animate those sliders or apply Lifespan to the Canon to test structural"
      },
      {
        "start": 136.51,
        "end": 137.24,
        "text": "forgetting."
      },
      {
        "start": 138.32,
        "end": 142.95,
        "text": "Finally, the Translator Lens restricts the view to realised structural coupling,"
      },
      {
        "start": 144.28,
        "end": 149.05,
        "text": "and the Translator Scoring Formula lets you rank bridge papers either by Impact"
      },
      {
        "start": 149.05,
        "end": 153.81,
        "text": "Resonance — which weights independent internal citations times the logarithm of"
      },
      {
        "start": 153.81,
        "end": 156.38,
        "text": "external references —"
      },
      {
        "start": 156.38,
        "end": 161.47,
        "text": "or by Harmonic F1 Balance, which rewards a symmetric ratio between external"
      },
      {
        "start": 161.47,
        "end": 165.06,
        "text": "breadth and internal influence."
      },
      {
        "start": 165.06,
        "end": 171.2,
        "text": "Crucially, both formulas strictly exclude self-citations whenever citing and cited"
      },
      {
        "start": 171.2,
        "end": 174.69,
        "text": "papers share a co-author."
      }
    ],
    "duration": 174.69
  },
  {
    "id": "ch3-explore-3d",
    "index": 3,
    "title": "3. 3D Macro Landscape, Translation Flow & Readout",
    "shortTitle": "3. 3D Map & Readout",
    "audioFile": "tour/chapter-03.mp3",
    "summary": "Domain-balanced 3D Macro Landscape (Disciplines × True Translator crystals), 3-Tier Translation Flow (Left → Centre → Right), viewport tools, and the 3 readout tabs.",
    "tryIt": "Drag to orbit the 3D scene, click Fit View, or inspect a Citation Cluster in the right-hand panel.",
    "steps": [
      {
        "at": 0.0,
        "action": "reset_explore",
        "highlight": ".graph-wrapper",
        "label": "3D Macro Landscape Map"
      },
      {
        "at": 51.6,
        "action": "slice_social_sciences",
        "highlight": ".graph-wrapper",
        "label": "Filtering by Discipline Sphere (Social Sciences)"
      },
      {
        "at": 57.1,
        "action": "focus_top_translator",
        "highlight": ".graph-wrapper",
        "label": "3-Tier Translation Flow (Left → Centre → Right)"
      },
      {
        "at": 86.1,
        "action": "noop",
        "highlight": ".viewport-3d-tools",
        "label": "Fit View, ⚙ 3D Settings & High-Res PNG Export"
      },
      {
        "at": 119.9,
        "action": "noop",
        "highlight": "#right-panel",
        "label": "Right-Hand Contextual Readout (3 Tabs)"
      },
      {
        "at": 126.1,
        "action": "set_right_tab",
        "payload": "translators",
        "highlight": "#right-panel",
        "label": "Tab 1: Diffusion, Citation Age & Translators"
      },
      {
        "at": 141.5,
        "action": "set_right_tab",
        "payload": "hubs",
        "highlight": "#right-panel",
        "label": "Tab 2: Context Subgraph Hubs & Inspect"
      },
      {
        "at": 159.4,
        "action": "set_right_tab",
        "payload": "clusters",
        "highlight": "#right-panel",
        "label": "Tab 3: Citation Clusters & Core Insularity"
      },
      {
        "at": 175.8,
        "action": "focus_first_cluster",
        "highlight": ".graph-wrapper",
        "label": "Isolating a Citation Cluster in 3D"
      }
    ],
    "cues": [
      {
        "start": 0.0,
        "end": 4.4,
        "text": "Now let's turn to the centre stage in the Explore workspace."
      },
      {
        "start": 4.47,
        "end": 9.48,
        "text": "By default, when no single paper is selected, the 3D canvas displays the"
      },
      {
        "start": 9.48,
        "end": 12.37,
        "text": "Macro Landscape Map."
      },
      {
        "start": 12.44,
        "end": 17.31,
        "text": "The coloured spheres represent external scientific disciplines, colour-coded"
      },
      {
        "start": 17.31,
        "end": 21.98,
        "text": "across Physical, Social, Life, and Health Sciences."
      },
      {
        "start": 21.98,
        "end": 27.13,
        "text": "Connected to them are cyan octahedron crystals: these are INCOSE's verified"
      },
      {
        "start": 27.13,
        "end": 29.92,
        "text": "True Translators —"
      },
      {
        "start": 29.92,
        "end": 34.21,
        "text": "core papers that import external literature and subsequently earn"
      },
      {
        "start": 34.21,
        "end": 37.36,
        "text": "independent citations from other INCOSE authors."
      },
      {
        "start": 38.44,
        "end": 44.07,
        "text": "Selection is domain-balanced, so smaller domains such as Psychology, Sociology, or"
      },
      {
        "start": 44.07,
        "end": 48.79,
        "text": "Life Sciences remain clearly visible rather than being drowned out by"
      },
      {
        "start": 48.79,
        "end": 51.64,
        "text": "Engineering volume."
      },
      {
        "start": 51.64,
        "end": 55.88,
        "text": "Clicking any discipline sphere filters the entire dashboard to that field."
      },
      {
        "start": 57.1,
        "end": 62.47,
        "text": "Clicking a cyan crystal switches the 3D scene into Three-Tier Translation Flow."
      },
      {
        "start": 64.0,
        "end": 66.66,
        "text": "Read it from left to right:"
      },
      {
        "start": 66.75,
        "end": 71.14,
        "text": "on the left are the external sources the paper draws upon;"
      },
      {
        "start": 71.16,
        "end": 74.68,
        "text": "in the centre stands the focal translator;"
      },
      {
        "start": 74.69,
        "end": 79.6,
        "text": "and on the right are the independent INCOSE core papers that picked up and"
      },
      {
        "start": 79.6,
        "end": 84.7,
        "text": "diffused that translation, with animated particles tracing the flow of ideas."
      },
      {
        "start": 86.11,
        "end": 90.55,
        "text": "In the upper right corner of the 3D viewport, three compact tools keep the"
      },
      {
        "start": 90.55,
        "end": 92.61,
        "text": "stage clean:"
      },
      {
        "start": 92.62,
        "end": 97.41,
        "text": "Fit View automatically aligns the camera along the optimal plane of spread;"
      },
      {
        "start": 98.24,
        "end": 103.91,
        "text": "the 3D settings popover controls layout modes, hop depth, particle animation, raw"
      },
      {
        "start": 103.91,
        "end": 109.65,
        "text": "subgraph rendering, and Backbone Mode for hiding orphan leaves;"
      },
      {
        "start": 109.79,
        "end": 114.39,
        "text": "and the PNG button exports a high-resolution, publication-ready image"
      },
      {
        "start": 114.39,
        "end": 119.73,
        "text": "complete with non-overlapping labels and a contextual legend."
      },
      {
        "start": 119.93,
        "end": 124.77,
        "text": "Meanwhile, the right-hand panel organises your readout into three focused tabs."
      },
      {
        "start": 126.07,
        "end": 130.75,
        "text": "The Translators tab shows Knowledge Diffusion, Median and Interquartile"
      },
      {
        "start": 130.75,
        "end": 136.03,
        "text": "Citation Age, a Concept Rooting timeline with optional volume normalisation, and"
      },
      {
        "start": 136.03,
        "end": 141.45,
        "text": "the ranked list of Domain Translators for your active slice."
      },
      {
        "start": 141.54,
        "end": 146.16,
        "text": "The Hubs tab lists the most cited papers in the current context — splitting"
      },
      {
        "start": 146.16,
        "end": 150.84,
        "text": "cleanly into Target Environment and Citing Core whenever a taxonomy slice is"
      },
      {
        "start": 150.84,
        "end": 155.78,
        "text": "active — with an Inspect button at the bottom that opens a paper's full metadata"
      },
      {
        "start": 155.78,
        "end": 159.4,
        "text": "card and on-demand Luhmann Analytics."
      },
      {
        "start": 159.41,
        "end": 164.04,
        "text": "And the Clusters tab runs multi-run seeded Label Propagation to uncover"
      },
      {
        "start": 164.04,
        "end": 169.08,
        "text": "tightly inter-citing sub-communities inside INCOSE, measuring Core Insularity"
      },
      {
        "start": 169.08,
        "end": 174.37,
        "text": "against Total Closure and revealing each cluster's external disciplinary profile."
      },
      {
        "start": 175.76,
        "end": 180.95,
        "text": "Clicking any cluster isolates it in 3D, where you can view every member or"
      },
      {
        "start": 180.95,
        "end": 185.56,
        "text": "collapse the group into a single super-node."
      }
    ],
    "duration": 185.56
  },
  {
    "id": "ch4-blindspots",
    "index": 4,
    "title": "4. Macro Blind Spots & 2×2 Coupling Quadrants",
    "shortTitle": "4. Blind Spots",
    "audioFile": "tour/chapter-04.mp3",
    "summary": "3-tier OpenAlex hierarchical audit table, 2×2 Coupling Quadrants (Live Coupling, Frozen Classics, Transient Hype, Deep Blind Spots), and Canonical Coverage across 252 subfields.",
    "tryIt": "Switch between Fields and Subfields in the 2×2 Quadrants or click Filter on any discipline row.",
    "steps": [
      {
        "at": 0.0,
        "action": "open_blindspots",
        "payload": "table",
        "highlight": ".ws-blindspots",
        "label": "Blind Spots Workspace"
      },
      {
        "at": 18.8,
        "action": "open_blindspots",
        "payload": "table",
        "highlight": null,
        "label": "Tab 1: 3-Tier Hierarchical Audit Table"
      },
      {
        "at": 55.5,
        "action": "open_blindspots",
        "payload": "quadrants",
        "highlight": null,
        "label": "Tab 2: 2×2 Coupling Quadrant Chart"
      },
      {
        "at": 102.2,
        "action": "open_blindspots",
        "payload": "absent",
        "highlight": null,
        "label": "Tab 3: Canonical OpenAlex Coverage (252 Subfields)"
      }
    ],
    "cues": [
      {
        "start": 0.0,
        "end": 5.38,
        "text": "Let's move from exploration to systematic auditing by switching to the Blind Spots"
      },
      {
        "start": 5.38,
        "end": 7.04,
        "text": "workspace in the top bar."
      },
      {
        "start": 8.13,
        "end": 13.31,
        "text": "Here, the left-hand Scope panel remains active, while the main stage opens a"
      },
      {
        "start": 13.31,
        "end": 17.73,
        "text": "comprehensive macro-level audit of INCOSE's external environment."
      },
      {
        "start": 18.81,
        "end": 23.52,
        "text": "The first tab presents a three-tier hierarchical table covering Domains,"
      },
      {
        "start": 23.52,
        "end": 26.37,
        "text": "Fields, and Subfields."
      },
      {
        "start": 26.37,
        "end": 31.32,
        "text": "For every discipline, you can compare Total Citations, Unique External Works,"
      },
      {
        "start": 31.32,
        "end": 34.44,
        "text": "the One-Off Citation Rate —"
      },
      {
        "start": 34.44,
        "end": 38.86,
        "text": "which measures how many external works were cited only once and never condensed"
      },
      {
        "start": 38.86,
        "end": 41.18,
        "text": "into shared memory —"
      },
      {
        "start": 41.19,
        "end": 45.33,
        "text": "the Translator-Backed Share, and the Median Citation Age with its"
      },
      {
        "start": 45.33,
        "end": 47.98,
        "text": "interquartile range."
      },
      {
        "start": 48.06,
        "end": 53.6,
        "text": "Clicking Filter on any row slices the entire workbench to that discipline in a"
      },
      {
        "start": 53.6,
        "end": 54.54,
        "text": "single click."
      },
      {
        "start": 55.53,
        "end": 60.13,
        "text": "The second tab plots disciplines onto a Two-by-Two Coupling Quadrant chart."
      },
      {
        "start": 61.52,
        "end": 66.34,
        "text": "This separates external fields into four distinct regimes:"
      },
      {
        "start": 66.43,
        "end": 71.37,
        "text": "Live Coupling, where recent literature is actively translated;"
      },
      {
        "start": 71.58,
        "end": 76.35,
        "text": "Frozen Classics, where INCOSE relies on ageing foundational works;"
      },
      {
        "start": 77.38,
        "end": 82.76,
        "text": "Transient Hype, marked by fresh but isolated citations;"
      },
      {
        "start": 82.84,
        "end": 88.28,
        "text": "and Deep Blind Spots, where engagement is both sparse and outdated."
      },
      {
        "start": 89.41,
        "end": 94.16,
        "text": "You can toggle between Fields and Subfields, switch the vertical axis"
      },
      {
        "start": 94.16,
        "end": 99.91,
        "text": "metric, hide extreme outliers, and export crisp, three-hundred-DPI figures straight"
      },
      {
        "start": 99.91,
        "end": 101.16,
        "text": "into a manuscript."
      },
      {
        "start": 102.18,
        "end": 107.82,
        "text": "The third tab audits Canonical OpenAlex Coverage, contrasting all two hundred and"
      },
      {
        "start": 107.82,
        "end": 112.96,
        "text": "fifty-two scientific subfields against what INCOSE actually cites — making"
      },
      {
        "start": 112.96,
        "end": 117.96,
        "text": "genuine disciplinary silences immediately visible."
      }
    ],
    "duration": 117.96
  },
  {
    "id": "ch5-trends",
    "index": 5,
    "title": "5. Thirty-Year Longitudinal Trends (Eigenzeit)",
    "shortTitle": "5. 30Y Trends",
    "audioFile": "tour/chapter-05.mp3",
    "summary": "30-year evolution of Self-Reference Rate, Price Index vs. Median Citation Age (Luhmann’s Eigenzeit), and Shannon Diversity Index with live left-panel scoping.",
    "tryIt": "Uncheck INCOSE Int. Symp. in the left Journals dropdown to compare peer-reviewed journal trends against proceedings.",
    "steps": [
      {
        "at": 0.0,
        "action": "open_trends",
        "payload": "all",
        "highlight": ".ws-trends",
        "label": "30-Year Longitudinal Trends"
      },
      {
        "at": 14.5,
        "action": "open_trends",
        "payload": "closure",
        "highlight": null,
        "label": "1. Self-Reference Rate (Internal Citation Share)"
      },
      {
        "at": 37.0,
        "action": "open_trends",
        "payload": "eigenzeit",
        "highlight": null,
        "label": "2. Price Index vs. Median Citation Age (Eigenzeit)"
      },
      {
        "at": 66.6,
        "action": "open_trends",
        "payload": "diversity",
        "highlight": null,
        "label": "3. Shannon Diversity Index (Interdisciplinarity)"
      },
      {
        "at": 87.1,
        "action": "trends_social_slice",
        "highlight": "#left-panel",
        "label": "Live Recalculation via Left Scope Panel"
      }
    ],
    "cues": [
      {
        "start": 0.0,
        "end": 4.42,
        "text": "Next, let's open the Thirty-Year Trends workspace."
      },
      {
        "start": 4.5,
        "end": 9.0,
        "text": "While Blind Spots gives you a structural cross-section, this view tracks how"
      },
      {
        "start": 9.0,
        "end": 13.68,
        "text": "Systems Engineering's citation behaviour has evolved over three decades."
      },
      {
        "start": 14.53,
        "end": 19.22,
        "text": "First, the Self-Reference Rate chart tracks the balance between internal"
      },
      {
        "start": 19.22,
        "end": 24.05,
        "text": "Core-to-Core citations and external references year by year, alongside the"
      },
      {
        "start": 24.05,
        "end": 28.47,
        "text": "number of audited papers with parsed OpenAlex bibliographies."
      },
      {
        "start": 29.4,
        "end": 34.61,
        "text": "A rising curve signals growing internal canon reliance and disciplinary"
      },
      {
        "start": 34.61,
        "end": 35.88,
        "text": "self-containment."
      },
      {
        "start": 36.98,
        "end": 41.98,
        "text": "Second, the Price Index versus Median Citation Age chart brings Luhmann's"
      },
      {
        "start": 41.98,
        "end": 46.08,
        "text": "concept of Eigenzeit into sharp focus."
      },
      {
        "start": 46.15,
        "end": 50.55,
        "text": "Derek de Solla Price's Index measures the percentage of external references that"
      },
      {
        "start": 50.55,
        "end": 53.39,
        "text": "are five years old or younger."
      },
      {
        "start": 53.39,
        "end": 58.13,
        "text": "Plotting it directly against Median Citation Age shows whether Systems"
      },
      {
        "start": 58.13,
        "end": 62.67,
        "text": "Engineering is keeping pace with contemporary research frontiers or"
      },
      {
        "start": 62.67,
        "end": 65.63,
        "text": "gradually ageing into a retrospective canon."
      },
      {
        "start": 66.63,
        "end": 71.34,
        "text": "Third, the Shannon Diversity Index measures how evenly INCOSE distributes"
      },
      {
        "start": 71.34,
        "end": 75.86,
        "text": "its external citations across scientific fields."
      },
      {
        "start": 75.86,
        "end": 81.0,
        "text": "Higher entropy indicates broad, balanced interdisciplinary engagement, whereas a"
      },
      {
        "start": 81.0,
        "end": 86.15,
        "text": "falling curve warns of concentration into a narrow technical monoculture."
      },
      {
        "start": 87.15,
        "end": 92.24,
        "text": "And because the left-hand Scope panel stays live, you can uncheck conference"
      },
      {
        "start": 92.24,
        "end": 97.47,
        "text": "proceedings or select a single external domain — such as Social Sciences — and"
      },
      {
        "start": 97.47,
        "end": 102.77,
        "text": "watch all thirty-year curves recalculate instantaneously."
      }
    ],
    "duration": 102.77
  },
  {
    "id": "ch6-reverse-paper-author",
    "index": 6,
    "title": "6. Reverse Lookup: Paper & Author Tracing",
    "shortTitle": "6. Reverse Lookup",
    "audioFile": "tour/chapter-06.mp3",
    "summary": "Bottom-up tracing from an external book, DOI, or scholar to INCOSE Verified Translators, Isolated Citers, 2-hop adoption chains, and live OpenAlex Paper-Level Blind Spot checks.",
    "tryIt": "Click Show Chain in 3D on any work, or search an external book not yet cited in INCOSE and click Check in OpenAlex.",
    "steps": [
      {
        "at": 0.0,
        "action": "open_reverse_clean",
        "payload": "paper",
        "highlight": ".ws-reverse",
        "label": "Reverse Lookup Workspace (Bottom-Up)"
      },
      {
        "at": 29.2,
        "action": "reverse_demo_paper",
        "highlight": ".rl-col-search",
        "label": "Tab 1: Paper → Translators Search"
      },
      {
        "at": 46.0,
        "action": "noop",
        "highlight": ".rl-col-detail",
        "label": "Verified Translators vs. Isolated Citers & 2-Hop Chain"
      },
      {
        "at": 72.4,
        "action": "noop",
        "highlight": ".btn-3d",
        "label": "Isolating 3-Tier Pathway in 3D"
      },
      {
        "at": 87.8,
        "action": "noop",
        "highlight": ".oa-check-mini-btn",
        "label": "Live OpenAlex Paper-Level Blind Spot Check"
      },
      {
        "at": 109.4,
        "action": "reverse_demo_author",
        "highlight": null,
        "label": "Tab 2: Author-Level Translator Aggregator"
      }
    ],
    "cues": [
      {
        "start": 0.0,
        "end": 4.79,
        "text": "Everything we have seen so far works top-down — moving from macro disciplines"
      },
      {
        "start": 4.79,
        "end": 7.76,
        "text": "down to individual papers."
      },
      {
        "start": 7.76,
        "end": 12.21,
        "text": "But when you are actually writing a paper or reviewing literature, you often start"
      },
      {
        "start": 12.21,
        "end": 14.9,
        "text": "from the opposite direction:"
      },
      {
        "start": 14.92,
        "end": 19.83,
        "text": "you have a specific book, article, or scholar in mind, and you want to know"
      },
      {
        "start": 19.83,
        "end": 23.8,
        "text": "whether — and through whom — those ideas ever entered INCOSE."
      },
      {
        "start": 24.8,
        "end": 29.22,
        "text": "That is the purpose of the Reverse Lookup workspace."
      },
      {
        "start": 29.22,
        "end": 34.78,
        "text": "In the first tab, Paper to Translators, you can search any external work by"
      },
      {
        "start": 34.78,
        "end": 39.59,
        "text": "title, author, DOI, or OpenAlex identifier."
      },
      {
        "start": 39.59,
        "end": 44.22,
        "text": "Selecting a work immediately splits every citing INCOSE paper into two clear"
      },
      {
        "start": 44.22,
        "end": 46.01,
        "text": "groups:"
      },
      {
        "start": 46.02,
        "end": 51.12,
        "text": "Verified Translators — core papers whose bridge work resonated independently"
      },
      {
        "start": 51.12,
        "end": 53.64,
        "text": "inside INCOSE —"
      },
      {
        "start": 53.65,
        "end": 59.15,
        "text": "versus Isolated Citers, whose mentions did not yet spread."
      },
      {
        "start": 59.22,
        "end": 63.78,
        "text": "Below that, the workbench traces the full two-hop adoption chain, listing"
      },
      {
        "start": 63.78,
        "end": 68.54,
        "text": "independent INCOSE papers that later cited those translators, while strictly"
      },
      {
        "start": 68.54,
        "end": 72.34,
        "text": "filtering out co-author self-citations."
      },
      {
        "start": 72.41,
        "end": 78.67,
        "text": "Clicking Show Chain in 3D isolates that exact three-tier pathway directly inside"
      },
      {
        "start": 78.67,
        "end": 81.67,
        "text": "the WebGL stage."
      },
      {
        "start": 81.69,
        "end": 86.19,
        "text": "What if a famous book or recent article does not appear in the local graph at"
      },
      {
        "start": 86.19,
        "end": 87.73,
        "text": "all?"
      },
      {
        "start": 87.81,
        "end": 90.87,
        "text": "Click Check in OpenAlex."
      },
      {
        "start": 90.94,
        "end": 96.01,
        "text": "The Paper-Level Blind Spot inspector queries OpenAlex live, reports the work's"
      },
      {
        "start": 96.01,
        "end": 100.81,
        "text": "global citation count and taxonomy, confirms its zero-reference blind-spot"
      },
      {
        "start": 100.81,
        "end": 105.21,
        "text": "status inside INCOSE, and offers a one-click jump to existing INCOSE"
      },
      {
        "start": 105.21,
        "end": 109.42,
        "text": "translators working in that exact subfield."
      },
      {
        "start": 109.42,
        "end": 114.69,
        "text": "The second tab, Author Aggregator, solves a classic bibliometric headache."
      },
      {
        "start": 115.69,
        "end": 120.77,
        "text": "Influential thinkers — such as Erving Goffman, Karl Weick, Niklas Luhmann, or"
      },
      {
        "start": 120.77,
        "end": 125.66,
        "text": "Dave Snowden — are frequently scattered across dozens of book editions and"
      },
      {
        "start": 125.66,
        "end": 128.47,
        "text": "reprints in OpenAlex."
      },
      {
        "start": 128.47,
        "end": 133.65,
        "text": "Entering a surname merges all of their works in the environment into a single"
      },
      {
        "start": 133.65,
        "end": 138.76,
        "text": "reception profile, complete with a yearly citation trajectory, ranked INCOSE"
      },
      {
        "start": 138.76,
        "end": 143.46,
        "text": "translators, and a dedicated 3D reception chain."
      }
    ],
    "duration": 143.46
  },
  {
    "id": "ch7-work-groups",
    "index": 7,
    "title": "7. Non-Destructive Work Groups & Sanity Guardrails",
    "shortTitle": "7. Work Groups",
    "audioFile": "tour/chapter-07.mp3",
    "summary": "Combine fragmented duplicates and book reprints without mutating the graph: Sanity Guardrails, strict Core-paper deduplication, and Canonical vs. Exact Cited Edition Lag modes.",
    "tryIt": "Toggle between Canonical Year and Exact Cited Edition in the Work Group banner and watch Median Lag update live.",
    "steps": [
      {
        "at": 0.0,
        "action": "reverse_demo_multi_prep",
        "highlight": null,
        "label": "Non-Destructive Work Groups"
      },
      {
        "at": 38.4,
        "action": "reverse_demo_multi_select",
        "highlight": ".multi-select-bar",
        "label": "Multi-Selecting Fragmented Records"
      },
      {
        "at": 55.6,
        "action": "reverse_demo_open_wg_dialog",
        "highlight": null,
        "label": "Sanity Guardrails Comparison Dialog"
      },
      {
        "at": 93.5,
        "action": "reverse_demo_temp_group",
        "highlight": ".detail-hero",
        "label": "Deduplicated Work Group Report"
      },
      {
        "at": 111.4,
        "action": "reverse_demo_lag_canonical",
        "highlight": ".wg-controls-strip",
        "label": "Citation Lag Mode: Canonical / Original Year"
      },
      {
        "at": 127.9,
        "action": "reverse_demo_lag_exact",
        "highlight": ".wg-controls-strip",
        "label": "Citation Lag Mode: Exact Cited Edition"
      },
      {
        "at": 135.1,
        "action": "reverse_demo_lag_canonical",
        "highlight": ".saved-groups-box",
        "label": "Persistent Saved Work Groups & JSON Export"
      }
    ],
    "cues": [
      {
        "start": 0.0,
        "end": 3.9,
        "text": "Closely tied to Reverse Lookup is one of the workbench's most careful"
      },
      {
        "start": 3.9,
        "end": 6.6,
        "text": "methodological safeguards:"
      },
      {
        "start": 6.66,
        "end": 8.66,
        "text": "Non-Destructive Work Groups."
      },
      {
        "start": 9.75,
        "end": 14.76,
        "text": "In real-world OpenAlex data, a single intellectual work often fragments into"
      },
      {
        "start": 14.76,
        "end": 17.37,
        "text": "multiple records:"
      },
      {
        "start": 17.46,
        "end": 21.76,
        "text": "technical duplicates with two identifiers, verbatim reprints across a"
      },
      {
        "start": 21.76,
        "end": 26.06,
        "text": "chapter and a journal, or a nineteen-fifty-nine monograph paired with"
      },
      {
        "start": 26.06,
        "end": 29.79,
        "text": "its nineteen-ninety paperback reprint."
      },
      {
        "start": 29.79,
        "end": 34.07,
        "text": "Physically merging those nodes would destroy bibliographic provenance — you"
      },
      {
        "start": 34.07,
        "end": 38.35,
        "text": "should never overwrite a book with a journal article."
      },
      {
        "start": 38.44,
        "end": 42.89,
        "text": "Instead, in the Paper to Translators search list, you can simply tick the"
      },
      {
        "start": 42.89,
        "end": 47.27,
        "text": "checkboxes next to two or more fragmented records."
      },
      {
        "start": 47.27,
        "end": 51.45,
        "text": "An action bar immediately appears with two options:"
      },
      {
        "start": 51.46,
        "end": 55.62,
        "text": "Analyze Together builds an instant temporary report,"
      },
      {
        "start": 55.62,
        "end": 59.85,
        "text": "while Save as Work Group opens the Sanity Guardrails dialog."
      },
      {
        "start": 60.95,
        "end": 65.64,
        "text": "Before you save, the dialog compares every selected node side by side —"
      },
      {
        "start": 65.64,
        "end": 70.81,
        "text": "checking year, publication type, authors, and taxonomy —"
      },
      {
        "start": 70.82,
        "end": 74.26,
        "text": "and explicitly flags potential hazards:"
      },
      {
        "start": 74.35,
        "end": 77.83,
        "text": "mixed publication types, a year spread wider than"
      },
      {
        "start": 77.83,
        "end": 81.16,
        "text": "two years, or disjoint author surnames."
      },
      {
        "start": 81.85,
        "end": 87.02,
        "text": "You can set a Canonical Year, record a transparent methodological rationale, and"
      },
      {
        "start": 87.02,
        "end": 92.06,
        "text": "save the group without altering a single node or edge in the underlying graph."
      },
      {
        "start": 93.46,
        "end": 97.9,
        "text": "In the resulting Work Group report, citing INCOSE core papers are strictly"
      },
      {
        "start": 97.9,
        "end": 100.04,
        "text": "deduplicated:"
      },
      {
        "start": 100.04,
        "end": 104.87,
        "text": "if a core paper cites two editions in the group, it is counted exactly once, and"
      },
      {
        "start": 104.87,
        "end": 109.45,
        "text": "the banner explicitly shows how many duplicate cross-edition references were"
      },
      {
        "start": 109.45,
        "end": 111.4,
        "text": "collapsed."
      },
      {
        "start": 111.41,
        "end": 115.51,
        "text": "You also have a live toggle for Citation Lag Mode:"
      },
      {
        "start": 115.59,
        "end": 119.87,
        "text": "Canonical Year measures true idea age from the original publication —"
      },
      {
        "start": 119.87,
        "end": 124.83,
        "text": "preventing a twenty-twenty citation to a twenty-fifteen reprint from reporting a"
      },
      {
        "start": 124.83,
        "end": 127.79,
        "text": "misleading five-year lag —"
      },
      {
        "start": 127.87,
        "end": 132.53,
        "text": "while Exact Cited Edition measures lag against the specific edition each paper"
      },
      {
        "start": 132.53,
        "end": 135.01,
        "text": "actually referenced."
      },
      {
        "start": 135.09,
        "end": 140.51,
        "text": "Saved Work Groups persist in your browser, export cleanly as JSON, appear"
      },
      {
        "start": 140.51,
        "end": 145.94,
        "text": "at the top of search results, and seamlessly drive 3D Translation Chains."
      }
    ],
    "duration": 145.94
  },
  {
    "id": "ch8-batch-cocitation",
    "index": 8,
    "title": "8. Batch Bibliography Audit, Co-Citation & Obsidian Export",
    "shortTitle": "8. Batch & Co-Citation",
    "audioFile": "tour/chapter-08.mp3",
    "summary": "3-stage bibliography auditing (with automatic Work Group resolution and manual overrides), Co-Citation Bridge Finder (A ∩ B), and 1-click Obsidian Markdown & BibTeX export.",
    "tryIt": "Paste your own Obsidian references into Tab 3 or test a custom Source A ∩ Source B pair in Tab 4.",
    "steps": [
      {
        "at": 0.0,
        "action": "reverse_demo_batch",
        "highlight": null,
        "label": "Tab 3: 3-Stage Batch Bibliography Audit"
      },
      {
        "at": 66.5,
        "action": "reverse_demo_cocitation",
        "highlight": null,
        "label": "Tab 4: Co-Citation Bridge Finder (A ∩ B)"
      },
      {
        "at": 113.9,
        "action": "noop",
        "highlight": ".cocite-run-row",
        "label": "1-Click Obsidian Markdown & BibTeX Export"
      }
    ],
    "cues": [
      {
        "start": 0.0,
        "end": 4.57,
        "text": "Let's look at the third and fourth tabs of Reverse Lookup, built specifically for"
      },
      {
        "start": 4.57,
        "end": 7.94,
        "text": "active writing and research synthesis."
      },
      {
        "start": 8.02,
        "end": 13.07,
        "text": "In Batch Bibliography Audit, you can paste an entire reference list — straight"
      },
      {
        "start": 13.07,
        "end": 18.25,
        "text": "from an Obsidian note, a Word draft, or a list of DOIs — one reference per line."
      },
      {
        "start": 19.62,
        "end": 23.64,
        "text": "The workbench runs a three-stage matching pipeline:"
      },
      {
        "start": 23.65,
        "end": 28.21,
        "text": "first checking exact DOIs and OpenAlex IDs,"
      },
      {
        "start": 28.3,
        "end": 32.92,
        "text": "then running fast local fuzzy matching across year, first author, and title"
      },
      {
        "start": 32.92,
        "end": 34.72,
        "text": "tokens,"
      },
      {
        "start": 34.73,
        "end": 40.11,
        "text": "with an optional third stage that queries the OpenAlex API for unmatched lines."
      },
      {
        "start": 41.55,
        "end": 46.57,
        "text": "Even better, whenever a pasted reference matches any edition belonging to a saved"
      },
      {
        "start": 46.57,
        "end": 50.83,
        "text": "Work Group, the audit automatically applies that group's deduplicated"
      },
      {
        "start": 50.83,
        "end": 52.89,
        "text": "statistics."
      },
      {
        "start": 52.97,
        "end": 58.25,
        "text": "Every line is classified as Canon, Translated, Isolated only, or Blind Spot,"
      },
      {
        "start": 58.25,
        "end": 63.66,
        "text": "with a manual override dropdown under every row so you stay in full control of"
      },
      {
        "start": 63.66,
        "end": 66.47,
        "text": "ambiguous matches."
      },
      {
        "start": 66.48,
        "end": 71.91,
        "text": "The fourth tab, Co-Citation Bridges, lets you search for rare integrative papers at"
      },
      {
        "start": 71.91,
        "end": 75.89,
        "text": "the intersection of two distinct ideas."
      },
      {
        "start": 75.89,
        "end": 81.23,
        "text": "Choose any combination of Author, Paper, or OpenAlex Discipline as Source A and"
      },
      {
        "start": 81.23,
        "end": 83.43,
        "text": "Source B —"
      },
      {
        "start": 83.44,
        "end": 87.96,
        "text": "for instance, complexity theorist Dave Snowden intersected with Control and"
      },
      {
        "start": 87.96,
        "end": 90.46,
        "text": "Systems Engineering."
      },
      {
        "start": 90.52,
        "end": 95.15,
        "text": "The workbench surfaces every INCOSE core paper citing both traditions"
      },
      {
        "start": 95.15,
        "end": 100.05,
        "text": "simultaneously, ranks the verified bridge translators, and visualises the"
      },
      {
        "start": 100.05,
        "end": 103.46,
        "text": "two-source convergence in 3D."
      },
      {
        "start": 103.46,
        "end": 108.8,
        "text": "And if the intersection returns zero papers, you have empirically identified a"
      },
      {
        "start": 108.8,
        "end": 112.9,
        "text": "structural hole — a genuine opportunity for novel synthesis."
      },
      {
        "start": 113.91,
        "end": 118.69,
        "text": "Across every tab in Reverse Lookup, one-click Copy Markdown and BibTeX"
      },
      {
        "start": 118.69,
        "end": 124.24,
        "text": "buttons let you drop structured tables — complete with Work Group provenance, lag"
      },
      {
        "start": 124.24,
        "end": 129.31,
        "text": "modes, and deduplication counts — directly into Obsidian or your reference"
      },
      {
        "start": 129.31,
        "end": 131.39,
        "text": "manager."
      }
    ],
    "duration": 131.39
  },
  {
    "id": "ch9-curator-sharing",
    "index": 9,
    "title": "9. Curator Mode, HelpTips & Reproducible Sharing",
    "shortTitle": "9. Curator & Share",
    "audioFile": "tour/chapter-09.mp3",
    "summary": "Curator Mode data-stewardship toolkit (Mass Group Candidate Finder, node editing, GhostHunter, JSON export), interactive HelpTip (?) popovers, and reproducible URL sharing.",
    "tryIt": "Click any ? icon to inspect formulas, or press Shift + Click on Share to copy a private-preview deep link.",
    "steps": [
      {
        "at": 0.0,
        "action": "enable_curator_mode",
        "highlight": ".role-switch",
        "label": "Switching to Curator Mode"
      },
      {
        "at": 15.4,
        "action": "reverse_demo_candidates",
        "highlight": null,
        "label": "Tab 5: Curator Mass Group Candidate Finder"
      },
      {
        "at": 54.8,
        "action": "noop",
        "highlight": ".curator-section",
        "label": "Curator Tools, Node Editing & GhostHunter"
      },
      {
        "at": 84.2,
        "action": "noop",
        "highlight": ".rl-header .help-tip-trigger",
        "label": "Interactive HelpTip (?) Glossary Popovers"
      },
      {
        "at": 99.4,
        "action": "noop",
        "highlight": ".share-link-btn",
        "label": "Reproducible URL Sharing (Shift+Click for Key)"
      },
      {
        "at": 119.1,
        "action": "tour_outro_clean",
        "highlight": null,
        "label": "Ready to Explore"
      }
    ],
    "cues": [
      {
        "start": 0.0,
        "end": 4.84,
        "text": "Finally, let's switch the top-right toggle from Analyst Mode to Curator Mode."
      },
      {
        "start": 6.27,
        "end": 11.13,
        "text": "While Analyst Mode keeps the workspace uncluttered for everyday reading, Curator"
      },
      {
        "start": 11.13,
        "end": 15.31,
        "text": "Mode unlocks the full data-stewardship toolkit."
      },
      {
        "start": 15.39,
        "end": 19.79,
        "text": "Inside Reverse Lookup, a fifth tab appears: Group Candidates."
      },
      {
        "start": 20.78,
        "end": 26.31,
        "text": "Powered by fast blocking indexes across DOIs, normalised titles, author surnames,"
      },
      {
        "start": 26.31,
        "end": 31.29,
        "text": "and co-citing INCOSE overlap, it scans the entire external environment to"
      },
      {
        "start": 31.29,
        "end": 36.54,
        "text": "surface technical duplicates, verbatim reprints, and multi-edition classics —"
      },
      {
        "start": 37.99,
        "end": 42.33,
        "text": "ranked by how many double-counted citations grouping them will eliminate."
      },
      {
        "start": 43.67,
        "end": 48.88,
        "text": "From each candidate card, you can preview the combined translators immediately,"
      },
      {
        "start": 48.88,
        "end": 53.83,
        "text": "review Sanity Guardrails and save a Work Group, or dismiss false positives."
      },
      {
        "start": 54.82,
        "end": 60.11,
        "text": "Curator Mode also unlocks full metadata and taxonomy editing inside any node's"
      },
      {
        "start": 60.11,
        "end": 65.61,
        "text": "detail card, batch OpenAlex enrichment, JSON dataset export — which automatically"
      },
      {
        "start": 65.61,
        "end": 69.25,
        "text": "bundles your saved Work Groups —"
      },
      {
        "start": 69.25,
        "end": 74.56,
        "text": "and GhostHunter, a Crossref-by-OpenAlex pipeline that resolves unindexed citation"
      },
      {
        "start": 74.56,
        "end": 79.8,
        "text": "stubs by intersecting the bibliographies of citing papers."
      },
      {
        "start": 79.8,
        "end": 84.22,
        "text": "Two final touches tie the entire workbench together."
      },
      {
        "start": 84.22,
        "end": 89.53,
        "text": "First, look for the small question-mark icons next to metrics, filters, and tabs:"
      },
      {
        "start": 89.53,
        "end": 94.51,
        "text": "every one opens an interactive HelpTip popover explaining the exact formula,"
      },
      {
        "start": 94.51,
        "end": 99.29,
        "text": "sociological interpretation, and reference literature."
      },
      {
        "start": 99.43,
        "end": 105.09,
        "text": "Second, the Share button in the top bar serialises your exact workspace, active"
      },
      {
        "start": 105.09,
        "end": 110.75,
        "text": "filters, taxonomy slice, and focal view into a clean, reproducible URL —"
      },
      {
        "start": 111.79,
        "end": 116.49,
        "text": "and holding Shift while clicking Share includes the session access key for"
      },
      {
        "start": 116.49,
        "end": 119.13,
        "text": "private peer review."
      },
      {
        "start": 119.13,
        "end": 123.27,
        "text": "Everything you need to trace how Systems Engineering observes its scientific"
      },
      {
        "start": 123.27,
        "end": 126.53,
        "text": "environment is now at your fingertips."
      },
      {
        "start": 126.53,
        "end": 131.78,
        "text": "Feel free to jump to any chapter, pause the tour, or start exploring the corpus"
      },
      {
        "start": 131.78,
        "end": 132.53,
        "text": "right away."
      }
    ],
    "duration": 132.53
  }
]
