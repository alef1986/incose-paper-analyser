<template>
  <div v-if="store.isChangelogOpen" class="cl-root">
    <div class="cl-overlay" @click="store.isChangelogOpen = false"></div>

    <div class="cl-modal" role="dialog" aria-modal="true" aria-label="Version History and Changelog">
      <div class="cl-header">
        <div class="cl-title-group">
          <h2>{{ APP_NAME }}</h2>
          <span class="cl-ver-pill">v{{ APP_VERSION }}</span>
          <span class="cl-date">{{ RELEASE_DATE }}</span>
        </div>
        <button type="button" class="cl-close" @click="store.isChangelogOpen = false" title="Close">✖</button>
      </div>

      <div class="cl-links-bar">
        <a :href="GITHUB_REPO_URL" target="_blank" rel="noopener noreferrer" class="cl-gh-link">
          <svg class="gh-svg" viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
            <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/>
          </svg>
          GitHub Repository
        </a>
        <a :href="GITHUB_RELEASES_URL" target="_blank" rel="noopener noreferrer" class="cl-gh-link secondary">
          🏷 GitHub Releases &amp; Tags
        </a>
        <button type="button" class="cl-tour-btn" @click="launchTourFromChangelog">
          ▶ Start Guided Audio Tour
        </button>
      </div>

      <div class="cl-body">
        <article v-for="entry in CHANGELOG_ENTRIES" :key="entry.version" class="cl-release">
          <div class="cl-rel-head">
            <span class="cl-rel-tag">{{ entry.tag }}</span>
            <span class="cl-rel-headline">{{ entry.headline }}</span>
            <span class="cl-rel-date">{{ entry.date }}</span>
          </div>

          <div v-for="sec in entry.sections" :key="sec.type" class="cl-section">
            <h4 class="cl-sec-title" :class="'sec-' + sec.type.toLowerCase()">{{ sec.type }}</h4>
            <ul class="cl-list">
              <li v-for="(item, idx) in sec.items" :key="idx">{{ item }}</li>
            </ul>
          </div>
        </article>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useGraphStore } from '../../store/graphStore.js'
import {
  APP_NAME,
  APP_VERSION,
  RELEASE_DATE,
  GITHUB_REPO_URL,
  GITHUB_RELEASES_URL,
  CHANGELOG_ENTRIES
} from '../../utils/appMeta.js'

const store = useGraphStore()

const launchTourFromChangelog = () => {
  store.isChangelogOpen = false
  store.openTour()
}
</script>

<style scoped>
.cl-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.72);
  backdrop-filter: blur(4px);
  z-index: 1200;
}

.cl-modal {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 720px;
  max-width: 92vw;
  max-height: 84vh;
  background: rgba(13, 16, 28, 0.98);
  border: 1px solid #00bfff;
  border-radius: 10px;
  padding: 20px 22px;
  z-index: 1201;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: 0 0 36px rgba(0, 191, 255, 0.22);
  color: #e5e7eb;
  box-sizing: border-box;
}

.cl-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.14);
  padding-bottom: 10px;
}

.cl-title-group {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}

.cl-title-group h2 {
  margin: 0;
  font-size: 16px;
  color: #fff;
  font-weight: 700;
}

.cl-ver-pill {
  padding: 2px 8px;
  border-radius: 12px;
  background: rgba(0, 191, 255, 0.18);
  border: 1px solid rgba(0, 191, 255, 0.55);
  color: #7dd3fc;
  font-size: 11px;
  font-weight: 700;
  font-family: monospace;
}

.cl-date {
  font-size: 11px;
  color: #888;
  font-family: monospace;
}

.cl-close {
  background: transparent;
  border: none;
  color: #9ca3af;
  font-size: 16px;
  cursor: pointer;
}
.cl-close:hover { color: #fff; }

.cl-links-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.cl-gh-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #e5e7eb;
  font-size: 11px;
  font-weight: 600;
  text-decoration: none;
}

.cl-gh-link:hover {
  border-color: #00bfff;
  color: #fff;
  background: rgba(0, 191, 255, 0.16);
}

.cl-tour-btn {
  margin-left: auto;
  padding: 5px 11px;
  border-radius: 5px;
  background: rgba(20, 184, 166, 0.2);
  border: 1px solid #14b8a6;
  color: #2dd4bf;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.cl-tour-btn:hover {
  background: #14b8a6;
  color: #050510;
}

.cl-body {
  flex: 1 1 0%;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-right: 4px;
}

.cl-release {
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 7px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cl-rel-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  padding-bottom: 7px;
}

.cl-rel-tag {
  font-family: monospace;
  font-size: 11px;
  font-weight: 700;
  color: #5eead4;
  background: rgba(20, 184, 166, 0.16);
  border: 1px solid rgba(20, 184, 166, 0.45);
  padding: 1px 7px;
  border-radius: 4px;
}

.cl-rel-headline {
  font-size: 12.5px;
  font-weight: 700;
  color: #f3f4f6;
}

.cl-rel-date {
  margin-left: auto;
  font-size: 10.5px;
  color: #888;
  font-family: monospace;
}

.cl-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cl-sec-title {
  margin: 0;
  font-size: 10.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #7dd3fc;
}

.cl-sec-title.sec-added { color: #86efac; }
.cl-sec-title.sec-fixed { color: #fcd34d; }

.cl-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 11.5px;
  line-height: 1.45;
  color: #d1d5db;
}
</style>
