# Changelog

All notable changes to the **INCOSE Bibliometric Workbench** (`incose-paper-analyser`) will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-10

First complete public release of the **INCOSE Bibliometric Workbench**, integrating macro-level Luhmannian scientometrics, 3D citation visualisations, bottom-up reverse translator tracing, non-destructive Work Groups, and an interactive narrated audio tour.

### Added
- **Interactive Guided Audio Tour (`▶ Tour`):** 9-chapter narrated walkthrough with cleaned live subtitles, playback speed control, chapter jumping, glowing UI spotlighting, real-time automated workspace/tab choreography, and graceful silent read-along fallback.
- **Version History & GitHub Integration:** Clickable `v1.0.0` version badge with in-app Changelog modal and direct GitHub repository link in the Global Workspace Bar.
- **Non-Destructive Work Groups & Sanity Guardrails:** Multi-select checkboxes in `Reverse Lookup` to combine fragmented OpenAlex duplicates, verbatim reprints, and multi-edition classics without mutating the underlying graph; includes Sanity Guardrail checks (mixed `pubType`, >2-year spread, disjoint authors), strict Core-paper deduplication, dual Citation Lag modes (`Canonical / Earliest Year` vs. `Exact Cited Edition`), `localStorage` + JSON persistence, and automatic Work Group resolution inside `Batch Bibliography Audit`.
- **Curator Mass Candidate Finder (`🛠 Group Candidates`):** Fast block-indexed scanner (DOI, normalised title, first-author surname, and co-citing INCOSE overlap) surfacing duplicate and multi-edition clusters ranked by recoverable duplicate citations.
- **Reverse Lookup Workspace (`🔎 Reverse Lookup`):** Bottom-up tracing suite with 4 core analytical tabs (`Paper → Translators` with 2-hop adoption chains & live OpenAlex Paper-Level Blind Spot verification, `Author Aggregator`, 3-stage `Batch Bibliography Audit` with manual override, and `Co-Citation Bridges A ∩ B`), 3D Translation Chain isolation, and 1-click Obsidian Markdown & BibTeX export.
- **Analyst / Curator Role Separation & Workspace Bar:** Fixed 52px Global Workspace Bar switching between `🌐 Explore`, `🔎 Reverse Lookup`, `👁 Blind Spots`, and `📈 30Y Trends`, paired with a persistent left-hand `Scope & Filters` panel, live Scope Funnel, and read-only `🔬 Analyst` vs. editing `🛠 Curator` modes.
- **3D Macro Landscape & 3-Tier Translation Flow:** Domain-balanced bipartite 3D Macro Landscape (Disciplines × True Translator crystals), `Left → Centre → Right` Translation Flow, PCA-aligned `⌖ Fit View`, in-viewport `⚙ 3D` settings popover, and high-resolution labelled `📷 PNG` export.
- **Macro Blind Spots & 30-Year Longitudinal Trends:** 3-tier OpenAlex hierarchical audit table, `2×2 Coupling Quadrants`, `Canonical OpenAlex Coverage` (252 subfields), and 30-year Self-Reference Rate, Price Index vs. Median Citation Age (*Eigenzeit*), and Shannon Diversity Index with 300 DPI publication export.
- **Reproducible Deep Links & HelpTip Glossary:** Full URL state serialisation (`🔗 Share`, with `Shift+Click` session access key inclusion) and 30 interactive `?` scientometric HelpTip popovers.

### Fixed
- **Viewport Layout & Flex Containment:** Replaced `100vh`/`100vw` panel sizing with fixed `top/bottom` constraints and a stage `ResizeObserver` so the 3D legend and right-panel footer button never clip off-screen.
- **3D Translation Chain Routing & Lint Cleanliness:** Fixed `focusedChain` handling in `ForceGraph3D.vue` and resolved the ESLint `no-useless-assignment` warning in `export3DPng`.
