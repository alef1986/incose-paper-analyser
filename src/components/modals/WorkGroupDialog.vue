<template>
  <div v-if="isOpen" class="wg-dialog-root">
    <div class="wg-overlay" @click="emit('close')"></div>

    <div class="wg-modal" role="dialog" aria-modal="true" aria-label="Save Work Group">
      <div class="wg-header">
        <div class="wg-title-wrap">
          <h3>{{ isEditing ? '✎ Edit Work Group' : '📦 Save as Non-Destructive Work Group' }}</h3>
          <HelpTip term="workGroups" />
        </div>
        <button type="button" class="wg-close" @click="emit('close')" title="Close">✖</button>
      </div>

      <p class="wg-desc">
        Groups selected external records into one virtual work for deduplicated translator analysis. Underlying nodes, IDs, years, and publication types in the graph remain <b>completely untouched</b>.
      </p>

      <!-- Guardrail Warnings Banner -->
      <div v-if="guardrails && guardrails.hasWarnings" class="wg-warnings-box">
        <div class="wg-warn-head">
          <span>⚠️ Sanity Guardrails Triggered ({{ guardrails.warnings.length }})</span>
          <HelpTip term="workGroupGuardrails" />
        </div>
        <div
          v-for="w in guardrails.warnings"
          :key="w.code"
          class="wg-warn-item"
          :class="'sev-' + w.severity"
        >
          <div class="wg-wi-title">⚠️ {{ w.title }}</div>
          <div class="wg-wi-msg">{{ w.message }}</div>
        </div>
      </div>
      <div v-else-if="guardrails && guardrails.items.length >= 2" class="wg-clean-box">
        ✓ Sanity Guardrails passed: consistent authors, compatible publication types, and close publication years.
        <HelpTip term="workGroupGuardrails" />
      </div>

      <!-- Metadata Comparison Table -->
      <div class="wg-table-wrap">
        <table class="wg-table">
          <thead>
            <tr>
              <th>Year</th>
              <th>Type</th>
              <th>Title</th>
              <th>Authors</th>
              <th>Taxonomy</th>
              <th class="num-col">Citers</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in (guardrails?.items || [])" :key="item.id">
              <td class="mono-col">{{ item.year || 'n.d.' }}</td>
              <td>
                <span class="pt-pill" :class="{ 'pt-warn': guardrails.pubTypes.length > 1 && item.pubType !== 'unknown' }">
                  {{ item.pubType }}
                </span>
              </td>
              <td class="title-col" :title="item.title">{{ item.title }}</td>
              <td class="auth-col" :title="item.authors">{{ shortAuthors(item.authors) }}</td>
              <td class="tax-col">{{ item.field !== 'Unknown' ? item.field : item.domain }}</td>
              <td class="num-col"><b>{{ item.inDegree }}</b></td>
              <td class="rm-col">
                <button
                  type="button"
                  class="rm-btn"
                  :disabled="localMemberIds.length <= 2"
                  @click="removeMember(item.id)"
                  :title="localMemberIds.length <= 2 ? 'A Work Group requires at least 2 nodes' : 'Remove node from group'"
                >
                  ✖
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Configuration Form -->
      <div class="wg-form">
        <label class="wg-field">
          <span class="wg-lbl">Work Group Title</span>
          <input type="text" v-model="form.title" class="wg-input" placeholder="e.g. Goffman — Presentation of Self (1959)" />
        </label>

        <div class="wg-two-col">
          <label class="wg-field">
            <span class="wg-lbl">
              Canonical / Original Year
              <span v-if="guardrails?.earliestYear" class="wg-hint">(Earliest in group: {{ guardrails.earliestYear }})</span>
            </span>
            <input
              type="number"
              v-model.number="form.canonicalYear"
              min="1800"
              max="2035"
              class="wg-input"
              placeholder="e.g. 1959"
            />
          </label>

          <label class="wg-field">
            <span class="wg-lbl wg-lbl-flex">
              Default Citation Lag Mode
              <HelpTip term="workGroupLagMode" />
            </span>
            <select v-model="form.lagMode" class="wg-select">
              <option value="canonical">Canonical / Earliest Year (Reprints &amp; Duplicates)</option>
              <option value="exact_edition">Exact Cited Edition Year</option>
            </select>
          </label>
        </div>

        <label class="wg-field">
          <span class="wg-lbl">Grouping Rationale (Methodological Audit Note)</span>
          <textarea
            v-model="form.rationale"
            rows="2"
            class="wg-textarea"
            placeholder="e.g. Technical duplicate DOI + 1990 Penguin reprint of the 1959 monograph..."
          ></textarea>
        </label>
      </div>

      <div class="wg-footer">
        <span class="wg-foot-meta">
          {{ localMemberIds.length }} source nodes selected · Non-destructive metadata layer
        </span>
        <div class="wg-foot-btns">
          <button type="button" class="btn-cancel" @click="emit('close')">Cancel</button>
          <button
            type="button"
            class="btn-save"
            :disabled="localMemberIds.length < 2 || !form.title.trim()"
            @click="handleSave"
          >
            {{ isEditing ? '💾 Update Work Group' : '💾 Save Work Group' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { useGraphStore } from '../../store/graphStore.js'
import { evaluateWorkGroupGuardrails } from '../../../core/algorithms/ReverseTranslatorAnalytics.js'
import HelpTip from '../common/HelpTip.vue'

const props = defineProps({
  isOpen: { type: Boolean, default: false },
  initialGroup: { type: Object, default: null }, // existing WorkGroup when editing
  initialMemberIds: { type: Array, default: () => [] },
  initialTitle: { type: String, default: '' },
  initialRationale: { type: String, default: '' }
})

const emit = defineEmits(['close', 'saved'])
const store = useGraphStore()

const localMemberIds = ref([])
const form = reactive({
  id: null,
  title: '',
  canonicalYear: null,
  lagMode: 'canonical',
  rationale: '',
  createdAt: null
})

const isEditing = computed(() => Boolean(form.id))

const guardrails = computed(() => {
  if (!store.graphModel || localMemberIds.value.length === 0) return null
  return evaluateWorkGroupGuardrails(store.graphModel, localMemberIds.value)
})

const shortAuthors = (authors) => {
  if (!authors || authors === 'Unknown') return 'Unknown'
  const parts = String(authors).split(', ')
  return parts.length > 2 ? `${parts[0]}, ${parts[1]} et al.` : parts.join(', ')
}

watch(
  () => props.isOpen,
  (open) => {
    if (!open) return
    if (props.initialGroup) {
      localMemberIds.value = [...(props.initialGroup.memberIds || [])]
      const g = store.graphModel ? evaluateWorkGroupGuardrails(store.graphModel, localMemberIds.value) : null
      form.id = props.initialGroup.id || null
      form.title = props.initialGroup.title || g?.suggestedTitle || ''
      form.canonicalYear = props.initialGroup.canonicalYear ?? g?.earliestYear ?? null
      form.lagMode = props.initialGroup.lagMode || 'canonical'
      form.rationale = props.initialGroup.rationale || ''
      form.createdAt = props.initialGroup.createdAt || null
    } else {
      localMemberIds.value = Array.from(new Set(props.initialMemberIds || []))
      const g = store.graphModel ? evaluateWorkGroupGuardrails(store.graphModel, localMemberIds.value) : null
      form.id = null
      form.title = props.initialTitle || g?.suggestedTitle || ''
      form.canonicalYear = g?.earliestYear ?? null
      form.lagMode = 'canonical'
      form.rationale = props.initialRationale || ''
      form.createdAt = null
    }
  },
  { immediate: true }
)

const removeMember = (id) => {
  if (localMemberIds.value.length <= 2) return
  localMemberIds.value = localMemberIds.value.filter(x => x !== id)
}

const handleSave = () => {
  if (localMemberIds.value.length < 2 || !form.title.trim()) return
  const saved = store.saveWorkGroup({
    id: form.id,
    title: form.title.trim(),
    memberIds: localMemberIds.value,
    canonicalYear: form.canonicalYear,
    lagMode: form.lagMode,
    rationale: form.rationale.trim(),
    createdAt: form.createdAt
  })
  if (saved) {
    emit('saved', saved)
  }
}
</script>

<style scoped>
.wg-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(4px);
  z-index: 1099;
}

.wg-modal {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 820px;
  max-width: 94vw;
  max-height: 88vh;
  background: rgba(14, 17, 29, 0.98);
  border: 1px solid #14b8a6;
  border-radius: 8px;
  padding: 20px 22px;
  z-index: 1100;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: 0 0 32px rgba(20, 184, 166, 0.25);
  color: #e5e7eb;
  box-sizing: border-box;
  overflow-y: auto;
}

.wg-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.14);
  padding-bottom: 8px;
}

.wg-title-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}

.wg-title-wrap h3 {
  margin: 0;
  font-size: 15px;
  color: #2dd4bf;
  font-weight: 700;
}

.wg-close {
  background: transparent;
  border: none;
  color: #999;
  font-size: 15px;
  cursor: pointer;
}
.wg-close:hover { color: #fff; }

.wg-desc {
  margin: 0;
  font-size: 11.5px;
  color: #9ca3af;
  line-height: 1.45;
}

.wg-warnings-box {
  background: rgba(245, 158, 11, 0.08);
  border: 1px solid rgba(245, 158, 11, 0.55);
  border-radius: 6px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.wg-warn-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 700;
  color: #fbbf24;
  text-transform: uppercase;
  letter-spacing: 0.4px;
}

.wg-warn-item {
  padding: 6px 8px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.28);
  border-left: 3px solid #f59e0b;
}

.wg-warn-item.sev-high {
  border-left-color: #ef4444;
  background: rgba(239, 68, 68, 0.1);
}

.wg-wi-title {
  font-size: 11px;
  font-weight: 700;
  color: #fde68a;
}

.wg-warn-item.sev-high .wg-wi-title {
  color: #fca5a5;
}

.wg-wi-msg {
  font-size: 10.5px;
  color: #d1d5db;
  margin-top: 2px;
  line-height: 1.4;
}

.wg-clean-box {
  background: rgba(92, 184, 92, 0.1);
  border: 1px solid rgba(92, 184, 92, 0.45);
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 11px;
  color: #86efac;
  display: flex;
  align-items: center;
  gap: 6px;
}

.wg-table-wrap {
  max-height: 200px;
  overflow: auto;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.25);
}

.wg-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}

.wg-table th,
.wg-table td {
  padding: 6px 8px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
  text-align: left;
}

.wg-table th {
  background: #131624;
  color: #9ca3af;
  font-size: 9.5px;
  text-transform: uppercase;
  position: sticky;
  top: 0;
}

.mono-col { font-family: monospace; color: #fcd34d; white-space: nowrap; }
.title-col { max-width: 260px; color: #f3f4f6; font-weight: 600; }
.auth-col { max-width: 150px; color: #9ca3af; }
.tax-col { max-width: 130px; color: #86efac; font-size: 10px; }
.num-col { text-align: center !important; }
.rm-col { width: 28px; text-align: center !important; }

.pt-pill {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 9.5px;
  background: rgba(255, 255, 255, 0.08);
  color: #cbd5e1;
  white-space: nowrap;
}

.pt-pill.pt-warn {
  background: rgba(239, 68, 68, 0.2);
  border: 1px solid rgba(239, 68, 68, 0.5);
  color: #fca5a5;
  font-weight: 700;
}

.rm-btn {
  background: transparent;
  border: none;
  color: #9ca3af;
  cursor: pointer;
  font-size: 11px;
}
.rm-btn:hover:not(:disabled) { color: #f87171; }
.rm-btn:disabled { opacity: 0.25; cursor: not-allowed; }

.wg-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.wg-two-col {
  display: grid;
  grid-template-columns: 1fr 1.3fr;
  gap: 10px;
}

.wg-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.wg-lbl {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  color: #9ca3af;
  font-weight: 700;
}

.wg-lbl-flex {
  display: inline-flex;
  align-items: center;
}

.wg-hint {
  text-transform: none;
  font-weight: normal;
  color: #7dd3fc;
  margin-left: 4px;
}

.wg-input,
.wg-select,
.wg-textarea {
  width: 100%;
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 5px;
  color: #fff;
  padding: 7px 9px;
  font-size: 12px;
  font-family: inherit;
}

.wg-input:focus,
.wg-select:focus,
.wg-textarea:focus {
  outline: none;
  border-color: #14b8a6;
}

.wg-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.wg-foot-meta {
  font-size: 10.5px;
  color: #888;
}

.wg-foot-btns {
  display: flex;
  gap: 8px;
}

.btn-cancel {
  padding: 7px 14px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 5px;
  color: #d1d5db;
  font-size: 11.5px;
  cursor: pointer;
}
.btn-cancel:hover { background: rgba(255, 255, 255, 0.16); color: #fff; }

.btn-save {
  padding: 7px 16px;
  background: rgba(20, 184, 166, 0.24);
  border: 1px solid #14b8a6;
  border-radius: 5px;
  color: #2dd4bf;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}
.btn-save:hover:not(:disabled) { background: #14b8a6; color: #050510; }
.btn-save:disabled { opacity: 0.35; cursor: not-allowed; }
</style>
