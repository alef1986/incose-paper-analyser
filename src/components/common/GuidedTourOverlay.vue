<template>
  <Teleport to="body">
    <div v-if="store.isTourOpen && store.isLoaded" class="tour-layer">
      <!-- Non-blocking Pulsing UI Spotlight Ring -->
      <div
        v-if="spotlightRect"
        class="tour-spotlight"
        :style="{
          top: spotlightRect.top + 'px',
          left: spotlightRect.left + 'px',
          width: spotlightRect.width + 'px',
          height: spotlightRect.height + 'px'
        }"
      >
        <span v-if="activeStepLabel" class="spotlight-tag">{{ activeStepLabel }}</span>
      </div>

      <!-- Hidden HTML5 Audio Element -->
      <audio
        ref="audioRef"
        preload="metadata"
        @timeupdate="onAudioTimeUpdate"
        @loadedmetadata="onAudioLoaded"
        @ended="onAudioEnded"
        @error="onAudioError"
      />

      <!-- Floating Non-Blocking Tour Dock (Bottom-Right) -->
      <aside class="tour-dock" :class="{ 'is-collapsed': isCollapsed }" aria-label="Guided Audio Tour">
        <!-- Header -->
        <div class="td-header">
          <div class="td-brand">
            <span class="td-pulse" :class="{ playing: isPlaying }"></span>
            <span class="td-title">Guided Tour</span>
            <span class="td-step-badge">{{ currentChapterIdx + 1 }} / {{ TOUR_CHAPTERS.length }}</span>
          </div>
          <div class="td-head-btns">
            <button
              type="button"
              class="td-icon-btn"
              :class="{ active: showSubtitles }"
              @click="showSubtitles = !showSubtitles"
              title="Toggle Live Subtitles (CC)"
            >
              CC
            </button>
            <button
              type="button"
              class="td-icon-btn"
              :class="{ active: showTranscript }"
              @click="showTranscript = !showTranscript"
              title="Toggle Full Chapter Transcript"
            >
              ☰
            </button>
            <button
              type="button"
              class="td-icon-btn"
              @click="isCollapsed = !isCollapsed"
              :title="isCollapsed ? 'Expand Tour Player' : 'Minimise Tour Player'"
            >
              {{ isCollapsed ? '▲' : '▼' }}
            </button>
            <button
              type="button"
              class="td-icon-btn td-close"
              @click="exitTour"
              title="Close Guided Tour"
            >
              ✖
            </button>
          </div>
        </div>

        <!-- Chapter Selector & Step Badge -->
        <div class="td-chapter-row">
          <select
            class="td-chapter-select"
            :value="currentChapterIdx"
            @change="jumpToChapter(Number($event.target.value), true)"
            aria-label="Select Tour Chapter"
          >
            <option v-for="(ch, idx) in TOUR_CHAPTERS" :key="ch.id" :value="idx">
              {{ ch.title }} ({{ formatTime(ch.duration) }})
            </option>
          </select>
        </div>

        <template v-if="!isCollapsed">
          <!-- Audio Missing Notice (Graceful Silent Read-Along Mode) -->
          <div v-if="isSilentFallback" class="td-silent-banner">
            🔇 <b>Silent Read-Along Mode:</b> audio file <code>public/{{ currentChapter.audioFile }}</code> not found — subtitles &amp; live UI choreography are still running automatically.
          </div>

          <!-- Active Step Tag + Live Subtitle Box -->
          <div v-if="showSubtitles" class="td-subtitle-box">
            <div class="td-sub-meta">
              <span class="td-active-step">{{ activeStepLabel || currentChapter.shortTitle }}</span>
              <span class="td-time-readout">{{ formatTime(currentTime) }} / {{ formatTime(effectiveDuration) }}</span>
            </div>
            <p class="td-sub-text">
              {{ currentSubtitleText || currentChapter.summary }}
            </p>
          </div>

          <!-- Seekable Progress Bar with Step Markers -->
          <div class="td-progress-wrap" @click="onProgressClick" ref="progressBarRef" title="Click to seek">
            <div class="td-progress-track">
              <div class="td-progress-fill" :style="{ width: progressPercent + '%' }"></div>
              <span
                v-for="(st, sIdx) in currentChapter.steps"
                :key="sIdx"
                class="td-step-dot"
                :class="{ passed: currentTime >= st.at }"
                :style="{ left: Math.min(99, (st.at / Math.max(1, effectiveDuration)) * 100) + '%' }"
                :title="`${formatTime(st.at)} — ${st.label}`"
                @click.stop="seekTo(st.at)"
              ></span>
            </div>
          </div>

          <!-- Playback Controls -->
          <div class="td-controls">
            <button
              type="button"
              class="td-ctrl-btn"
              :disabled="currentChapterIdx === 0"
              @click="prevChapter"
              title="Previous Chapter"
            >
              ⏮
            </button>
            <button
              type="button"
              class="td-ctrl-btn td-play-btn"
              @click="togglePlay"
              :title="isPlaying ? 'Pause' : 'Play'"
            >
              {{ isPlaying ? '⏸ Pause' : '▶ Play' }}
            </button>
            <button
              type="button"
              class="td-ctrl-btn"
              @click="replayChapter"
              title="Restart current chapter"
            >
              ↺
            </button>
            <button
              type="button"
              class="td-ctrl-btn"
              :disabled="currentChapterIdx >= TOUR_CHAPTERS.length - 1"
              @click="nextChapter"
              title="Next Chapter"
            >
              ⏭
            </button>

            <button
              type="button"
              class="td-speed-btn"
              @click="cycleSpeed"
              title="Change playback speed"
            >
              {{ playbackRate }}×
            </button>

            <button
              v-if="!isSilentFallback"
              type="button"
              class="td-ctrl-btn"
              @click="toggleMute"
              :title="isMuted ? 'Unmute' : 'Mute'"
            >
              {{ isMuted ? '🔇' : '🔊' }}
            </button>

            <label class="td-auto-check" title="Automatically advance to the next chapter when finished">
              <input type="checkbox" v-model="autoAdvance" />
              <span>Auto</span>
            </label>
          </div>

          <!-- Try It Yourself Prompt -->
          <div class="td-try-box">
            <span class="td-try-lbl">Try it:</span>
            <span>{{ currentChapter.tryIt }}</span>
          </div>

          <!-- Collapsible Full Chapter Transcript -->
          <div v-if="showTranscript" class="td-transcript">
            <div
              v-for="(cue, cIdx) in currentChapter.cues"
              :key="cIdx"
              class="td-tr-line"
              :class="{ active: currentTime >= cue.start && currentTime <= cue.end + 0.2 }"
              @click="seekTo(cue.start)"
            >
              <span class="td-tr-ts">{{ formatTime(cue.start) }}</span>
              <span class="td-tr-tx">{{ cue.text }}</span>
            </div>
          </div>
        </template>
      </aside>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { useGraphStore } from '../../store/graphStore.js'
import { TOUR_CHAPTERS } from '../../utils/tourData.js'

const store = useGraphStore()

const audioRef = ref(null)
const progressBarRef = ref(null)

const currentChapterIdx = ref(0)
const currentTime = ref(0)
const audioDuration = ref(0)
const isPlaying = ref(false)
const isMuted = ref(false)
const isSilentFallback = ref(false)
const playbackRate = ref(1.0)
const autoAdvance = ref(true)
const showSubtitles = ref(true)
const showTranscript = ref(false)
const isCollapsed = ref(false)

const activeStepIdx = ref(-1)
const activeStepLabel = ref('')
const activeHighlightSelector = ref(null)
const spotlightRect = ref(null)

let silentTimerId = null
let spotlightTimerId = null

const currentChapter = computed(() => TOUR_CHAPTERS[currentChapterIdx.value] || TOUR_CHAPTERS[0])

const effectiveDuration = computed(() => {
  return audioDuration.value > 0 ? audioDuration.value : (currentChapter.value?.duration || 1)
})

const progressPercent = computed(() => {
  const d = effectiveDuration.value
  return d > 0 ? Math.min(100, Math.max(0, (currentTime.value / d) * 100)) : 0
})

const currentSubtitleText = computed(() => {
  const cues = currentChapter.value?.cues || []
  const t = currentTime.value
  for (let i = 0; i < cues.length; i++) {
    if (t >= cues[i].start - 0.08 && t <= cues[i].end + 0.35) {
      return cues[i].text
    }
  }
  return ''
})

const formatTime = (sec) => {
  const s = Math.max(0, Math.floor(sec || 0))
  const m = Math.floor(s / 60)
  const rem = s % 60
  return `${m}:${rem < 10 ? '0' : ''}${rem}`
}

const getAudioUrl = (relPath) => {
  const base = (import.meta.env?.BASE_URL || './').replace(/\/?$/, '/')
  return `${base}${relPath.replace(/^\/+/, '')}`
}

// ==========================================================
// Spotlight Position Tracking
// ==========================================================
const updateSpotlightRect = () => {
  const sel = activeHighlightSelector.value
  if (!sel || !store.isTourOpen) {
    spotlightRect.value = null
    return
  }
  const el = document.querySelector(sel)
  if (!el) {
    spotlightRect.value = null
    return
  }
  const r = el.getBoundingClientRect()
  if (r.width <= 0 || r.height <= 0) {
    spotlightRect.value = null
    return
  }
  spotlightRect.value = {
    top: Math.max(2, r.top - 3),
    left: Math.max(2, r.left - 3),
    width: Math.min(window.innerWidth - 4, r.width + 6),
    height: Math.min(window.innerHeight - 4, r.height + 6)
  }
}

const startSpotlightLoop = () => {
  stopSpotlightLoop()
  spotlightTimerId = setInterval(updateSpotlightRect, 220)
  window.addEventListener('resize', updateSpotlightRect)
}

const stopSpotlightLoop = () => {
  if (spotlightTimerId) {
    clearInterval(spotlightTimerId)
    spotlightTimerId = null
  }
  window.removeEventListener('resize', updateSpotlightRect)
  spotlightRect.value = null
}

// ==========================================================
// Live Workbench Choreography Engine
// ==========================================================
const findFirstSocialScienceTranslatorId = () => {
  const macro = store.macroLandscapeGraph
  if (macro?.nodes) {
    const tr = macro.nodes.find(n => n.type === 'macro_translator')
    if (tr) return tr.id
  }
  if (store.nodeRoles) {
    for (const [id, r] of store.nodeRoles.entries()) {
      if (r.role === 'True Translator') return id
    }
  }
  return null
}

const executeStepAction = (step) => {
  if (!step) return
  activeStepLabel.value = step.label || ''
  activeHighlightSelector.value = step.highlight || null

  const act = step.action
  const payload = step.payload

  switch (act) {
    case 'reset_explore':
      store.dispatchTourCommand('reverse_close_dialog')
      store.dispatchTourCommand('close_structural_filters')
      store.setUserMode('analyst')
      store.applyUseCasePreset('reset')
      store.mainView = 'graph'
      store.vizSettings.globalViewMode = 'macro'
      store.setRightPanelTab('hubs')
      store.setWorkspace('explore')
      break

    case 'apply_preset':
      store.mainView = 'graph'
      store.setWorkspace('explore')
      store.applyUseCasePreset(payload || 'reset')
      break

    case 'set_main_view':
      store.setWorkspace('explore')
      store.mainView = payload === 'sunburst' ? 'sunburst' : 'graph'
      break

    case 'open_structural_filters':
      store.mainView = 'graph'
      store.setWorkspace('explore')
      store.dispatchTourCommand('open_structural_filters')
      break

    case 'slice_social_sciences':
      store.setWorkspace('explore')
      store.mainView = 'graph'
      store.focusedNodeId = null
      store.focusedClique = null
      store.focusedChain = null
      store.setTaxonomyFilter('domain', 'Social Sciences', 'Social Sciences')
      break

    case 'focus_top_translator': {
      store.setWorkspace('explore')
      store.mainView = 'graph'
      store.vizSettings.layoutMode = 'translationFlow'
      const topId = findFirstSocialScienceTranslatorId()
      if (topId) store.setFocusedNode(topId)
      break
    }

    case 'set_right_tab':
      store.setWorkspace('explore')
      store.setRightPanelTab(payload || 'hubs')
      break

    case 'focus_first_cluster':
      store.setWorkspace('explore')
      store.setRightPanelTab('clusters')
      if (store.echoChambers && store.echoChambers.length > 0) {
        store.setFocusedClique(store.echoChambers[0])
      }
      break

    case 'open_blindspots':
      store.dispatchTourCommand('reverse_close_dialog')
      store.applyUseCasePreset('reset')
      store.modalUrlIntent = { modal: 'blindspots', tab: payload || 'table' }
      store.setWorkspace('blindspots')
      break

    case 'open_trends':
      store.dispatchTourCommand('reverse_close_dialog')
      store.activeFilters.taxonomy = null
      store.modalUrlIntent = { modal: 'trends', tab: payload || 'all' }
      store.setWorkspace('trends')
      break

    case 'trends_social_slice':
      store.setWorkspace('trends')
      store.setTaxonomyFilter('domain', 'Social Sciences', 'Social Sciences')
      break

    case 'open_reverse_clean':
      store.applyUseCasePreset('reset')
      store.dispatchTourCommand('reverse_close_dialog')
      store.openReverseLookup(payload || 'paper')
      break

    case 'reverse_demo_paper':
    case 'reverse_demo_author':
    case 'reverse_demo_multi_prep':
    case 'reverse_demo_multi_select':
    case 'reverse_demo_open_wg_dialog':
    case 'reverse_demo_temp_group':
    case 'reverse_demo_lag_canonical':
    case 'reverse_demo_lag_exact':
    case 'reverse_demo_batch':
    case 'reverse_demo_cocitation':
      store.setWorkspace('reverse')
      store.dispatchTourCommand(act)
      break

    case 'enable_curator_mode':
      store.dispatchTourCommand('reverse_close_dialog')
      store.setUserMode('curator')
      store.setWorkspace('reverse')
      break

    case 'reverse_demo_candidates':
      store.setUserMode('curator')
      store.setWorkspace('reverse')
      store.dispatchTourCommand('reverse_demo_candidates')
      break

    case 'tour_outro_clean':
      store.dispatchTourCommand('reverse_close_dialog')
      store.setUserMode('analyst')
      store.applyUseCasePreset('reset')
      store.setWorkspace('explore')
      break

    default:
      break
  }

  nextTick(() => {
    setTimeout(updateSpotlightRect, 120)
  })
}

const syncChoreographyAtTime = (t, force = false) => {
  const steps = currentChapter.value?.steps || []
  let targetIdx = -1
  for (let i = 0; i < steps.length; i++) {
    if (t >= steps[i].at - 0.15) {
      targetIdx = i
    }
  }
  if (targetIdx >= 0 && (force || targetIdx !== activeStepIdx.value)) {
    activeStepIdx.value = targetIdx
    executeStepAction(steps[targetIdx])
  }
}

// ==========================================================
// Silent Read-Along Timer (fallback if MP3 missing)
// ==========================================================
const stopSilentTimer = () => {
  if (silentTimerId) {
    clearInterval(silentTimerId)
    silentTimerId = null
  }
}

const startSilentTimer = () => {
  stopSilentTimer()
  isPlaying.value = true
  silentTimerId = setInterval(() => {
    if (!isPlaying.value) return
    currentTime.value = Math.min(effectiveDuration.value, currentTime.value + 0.25 * playbackRate.value)
    syncChoreographyAtTime(currentTime.value)
    if (currentTime.value >= effectiveDuration.value) {
      stopSilentTimer()
      onAudioEnded()
    }
  }, 250)
}

// ==========================================================
// Audio Controls
// ==========================================================
const loadChapter = async (idx, shouldPlay = true) => {
  stopSilentTimer()
  currentChapterIdx.value = Math.max(0, Math.min(TOUR_CHAPTERS.length - 1, idx))
  currentTime.value = 0
  audioDuration.value = 0
  activeStepIdx.value = -1
  isSilentFallback.value = false

  syncChoreographyAtTime(0, true)

  await nextTick()
  const el = audioRef.value
  if (!el) return

  el.pause()
  el.src = getAudioUrl(currentChapter.value.audioFile)
  el.playbackRate = playbackRate.value
  el.muted = isMuted.value
  el.load()

  if (shouldPlay) {
    try {
      await el.play()
      isPlaying.value = true
    } catch {
      // Autoplay blocked or file missing; onAudioError will switch to silent fallback if missing
      isPlaying.value = false
    }
  } else {
    isPlaying.value = false
  }
}

const togglePlay = async () => {
  if (isSilentFallback.value) {
    if (isPlaying.value) {
      isPlaying.value = false
      stopSilentTimer()
    } else {
      if (currentTime.value >= effectiveDuration.value - 0.2) currentTime.value = 0
      startSilentTimer()
    }
    return
  }

  const el = audioRef.value
  if (!el) return
  if (isPlaying.value) {
    el.pause()
    isPlaying.value = false
  } else {
    try {
      await el.play()
      isPlaying.value = true
    } catch {
      isSilentFallback.value = true
      startSilentTimer()
    }
  }
}

const seekTo = (sec) => {
  const clamped = Math.max(0, Math.min(effectiveDuration.value, sec))
  currentTime.value = clamped
  if (!isSilentFallback.value && audioRef.value) {
    audioRef.value.currentTime = clamped
  }
  syncChoreographyAtTime(clamped, true)
}

const onProgressClick = (evt) => {
  if (!progressBarRef.value) return
  const rect = progressBarRef.value.getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (evt.clientX - rect.left) / rect.width))
  seekTo(ratio * effectiveDuration.value)
}

const jumpToChapter = (idx, shouldPlay = true) => {
  loadChapter(idx, shouldPlay)
}

const prevChapter = () => {
  if (currentChapterIdx.value > 0) loadChapter(currentChapterIdx.value - 1, true)
}

const nextChapter = () => {
  if (currentChapterIdx.value < TOUR_CHAPTERS.length - 1) loadChapter(currentChapterIdx.value + 1, true)
}

const replayChapter = () => {
  loadChapter(currentChapterIdx.value, true)
}

const cycleSpeed = () => {
  const speeds = [1.0, 1.25, 1.5, 0.85]
  const next = speeds[(speeds.indexOf(playbackRate.value) + 1) % speeds.length]
  playbackRate.value = next
  if (audioRef.value) audioRef.value.playbackRate = next
}

const toggleMute = () => {
  isMuted.value = !isMuted.value
  if (audioRef.value) audioRef.value.muted = isMuted.value
}

const onAudioLoaded = () => {
  if (audioRef.value && Number.isFinite(audioRef.value.duration)) {
    audioDuration.value = audioRef.value.duration
  }
}

const onAudioTimeUpdate = () => {
  if (!audioRef.value || isSilentFallback.value) return
  currentTime.value = audioRef.value.currentTime
  syncChoreographyAtTime(currentTime.value)
}

const onAudioEnded = () => {
  isPlaying.value = false
  if (autoAdvance.value && currentChapterIdx.value < TOUR_CHAPTERS.length - 1) {
    loadChapter(currentChapterIdx.value + 1, true)
  }
}

const onAudioError = () => {
  // Audio asset not yet placed in public/tour/ -> run seamless silent read-along mode
  if (!store.isTourOpen) return
  isSilentFallback.value = true
  startSilentTimer()
}

const exitTour = () => {
  stopSilentTimer()
  stopSpotlightLoop()
  if (audioRef.value) {
    audioRef.value.pause()
  }
  isPlaying.value = false
  activeHighlightSelector.value = null
  store.dispatchTourCommand('reverse_close_dialog')
  store.closeTour()
}

watch(
  () => store.isTourOpen,
  (open) => {
    if (open) {
      isCollapsed.value = false
      startSpotlightLoop()
      loadChapter(0, true)
    } else {
      stopSilentTimer()
      stopSpotlightLoop()
      if (audioRef.value) audioRef.value.pause()
      isPlaying.value = false
    }
  }
)

onBeforeUnmount(() => {
  stopSilentTimer()
  stopSpotlightLoop()
  if (audioRef.value) audioRef.value.pause()
})
</script>

<style scoped>
.tour-layer {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 1150;
}

/* Pulsing Non-Blocking UI Spotlight */
.tour-spotlight {
  position: fixed;
  border: 2px solid #2dd4bf;
  border-radius: 8px;
  box-shadow: 0 0 0 3px rgba(20, 184, 166, 0.28), 0 0 22px rgba(0, 191, 255, 0.55);
  pointer-events: none;
  transition: all 0.25s ease;
  animation: tourPulse 2s ease-in-out infinite;
  z-index: 1151;
}

@keyframes tourPulse {
  0%, 100% { box-shadow: 0 0 0 2px rgba(20, 184, 166, 0.25), 0 0 18px rgba(0, 191, 255, 0.45); }
  50% { box-shadow: 0 0 0 5px rgba(20, 184, 166, 0.42), 0 0 28px rgba(0, 191, 255, 0.78); }
}

.spotlight-tag {
  position: absolute;
  top: -22px;
  left: 6px;
  padding: 2px 8px;
  border-radius: 4px;
  background: #0d1526;
  border: 1px solid #2dd4bf;
  color: #5eead4;
  font-size: 10px;
  font-weight: 700;
  white-space: nowrap;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.65);
}

/* Floating Bottom-Right Tour Dock */
.tour-dock {
  position: fixed;
  right: 18px;
  bottom: 18px;
  width: 420px;
  max-width: calc(100vw - 36px);
  background: rgba(11, 14, 24, 0.96);
  border: 1px solid #14b8a6;
  border-radius: 10px;
  padding: 12px 14px;
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.75), 0 0 20px rgba(20, 184, 166, 0.22);
  backdrop-filter: blur(10px);
  pointer-events: auto;
  z-index: 1160;
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: #e5e7eb;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  box-sizing: border-box;
}

.td-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.td-brand {
  display: flex;
  align-items: center;
  gap: 7px;
}

.td-pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #64748b;
}

.td-pulse.playing {
  background: #2dd4bf;
  box-shadow: 0 0 8px #2dd4bf;
}

.td-title {
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #2dd4bf;
}

.td-step-badge {
  font-size: 10px;
  font-family: monospace;
  padding: 1px 6px;
  border-radius: 10px;
  background: rgba(20, 184, 166, 0.18);
  border: 1px solid rgba(20, 184, 166, 0.45);
  color: #5eead4;
}

.td-head-btns {
  display: flex;
  align-items: center;
  gap: 4px;
}

.td-icon-btn {
  padding: 2px 6px;
  font-size: 10.5px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 4px;
  color: #9ca3af;
  cursor: pointer;
}

.td-icon-btn:hover { color: #fff; border-color: #2dd4bf; }
.td-icon-btn.active { background: rgba(20, 184, 166, 0.22); border-color: #14b8a6; color: #5eead4; }
.td-icon-btn.td-close:hover { border-color: #ef4444; color: #fca5a5; }

.td-chapter-select {
  width: 100%;
  background: #060812;
  color: #f3f4f6;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 5px;
  padding: 6px 8px;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.td-silent-banner {
  font-size: 10px;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.12);
  border: 1px dashed rgba(245, 158, 11, 0.45);
  border-radius: 5px;
  padding: 5px 8px;
  line-height: 1.35;
}

.td-silent-banner code {
  color: #7dd3fc;
}

.td-subtitle-box {
  background: rgba(0, 0, 0, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-left: 3px solid #00bfff;
  border-radius: 5px;
  padding: 7px 9px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.td-sub-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}

.td-active-step {
  font-size: 9.5px;
  font-weight: 700;
  text-transform: uppercase;
  color: #7dd3fc;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.td-time-readout {
  font-size: 10px;
  font-family: monospace;
  color: #9ca3af;
  flex-shrink: 0;
}

.td-sub-text {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  color: #f8fafc;
  min-height: 35px;
}

.td-progress-wrap {
  padding: 6px 0;
  cursor: pointer;
}

.td-progress-track {
  position: relative;
  height: 6px;
  background: rgba(255, 255, 255, 0.12);
  border-radius: 3px;
}

.td-progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #14b8a6, #00bfff);
  border-radius: 3px;
  transition: width 0.15s linear;
}

.td-step-dot {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #334155;
  border: 1px solid #94a3b8;
  cursor: pointer;
}

.td-step-dot.passed {
  background: #2dd4bf;
  border-color: #fff;
}

.td-controls {
  display: flex;
  align-items: center;
  gap: 5px;
}

.td-ctrl-btn,
.td-speed-btn {
  padding: 5px 8px;
  font-size: 11px;
  font-weight: 700;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 5px;
  color: #e5e7eb;
  cursor: pointer;
}

.td-ctrl-btn:hover:not(:disabled),
.td-speed-btn:hover {
  border-color: #2dd4bf;
  color: #fff;
}

.td-ctrl-btn:disabled {
  opacity: 0.32;
  cursor: not-allowed;
}

.td-play-btn {
  background: rgba(20, 184, 166, 0.24);
  border-color: #14b8a6;
  color: #5eead4;
  min-width: 78px;
}
.td-play-btn:hover { background: #14b8a6; color: #050510; }

.td-speed-btn {
  font-family: monospace;
  font-size: 10.5px;
  color: #7dd3fc;
}

.td-auto-check {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  color: #9ca3af;
  cursor: pointer;
}

.td-try-box {
  font-size: 10.5px;
  color: #cbd5e1;
  background: rgba(255, 255, 255, 0.03);
  border: 1px dashed rgba(255, 255, 255, 0.14);
  border-radius: 5px;
  padding: 5px 8px;
  line-height: 1.35;
}

.td-try-lbl {
  color: #fbbf24;
  font-weight: 700;
  text-transform: uppercase;
  font-size: 9.5px;
  margin-right: 5px;
}

.td-transcript {
  max-height: 145px;
  overflow-y: auto;
  background: rgba(0, 0, 0, 0.35);
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 5px;
  padding: 5px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.td-tr-line {
  display: flex;
  gap: 7px;
  padding: 3px 5px;
  border-radius: 3px;
  font-size: 10.5px;
  color: #9ca3af;
  cursor: pointer;
  line-height: 1.35;
}

.td-tr-line:hover { background: rgba(255, 255, 255, 0.06); color: #e5e7eb; }
.td-tr-line.active { background: rgba(0, 191, 255, 0.18); color: #fff; font-weight: 600; }
.td-tr-ts { font-family: monospace; color: #7dd3fc; font-size: 9.5px; flex-shrink: 0; }
</style>
