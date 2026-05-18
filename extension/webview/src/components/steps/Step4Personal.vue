<script setup lang="ts">
/**
 * ステップ4: 個人設定（キャラクター設定）
 * この設定は .gitignore で Git 管理外となる
 */
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useProjectConfigStore } from '@/stores/projectConfig';
import { usePersonalConfigStore, AGENT_ROLE_LABELS, SPEAKING_STYLE_PRESETS, PERSONALITY_PRESETS } from '@/stores/personalConfig';
import NeonCard from '@/components/layout/NeonCard.vue';
import NeonTextarea from '@/components/common/NeonTextarea.vue';
import type { AgentRole } from '../../../../src/types';

const projectStore = useProjectConfigStore();
const personalStore = usePersonalConfigStore();
const { enabledAgents } = storeToRefs(projectStore);
const { personalities } = storeToRefs(personalStore);

/** 有効なエージェントのみ表示する */
const enabledRoles = computed(() =>
  enabledAgents.value.map((a) => a.role)
);

function getPersonality(role: AgentRole) {
  return personalities.value.find((p) => p.role === role)!;
}

function applyPreset(role: AgentRole, field: 'speakingStyle' | 'personality', value: string): void {
  personalStore.updatePersonality(role, { [field]: value });
}
</script>

<template>
  <div class="step fade-in">
    <div class="step-header">
      <h2 class="step-title glow-purple">04 — 個人設定</h2>
      <p class="step-desc">
        各エージェントのキャラクター（口調・人柄）を設定します。<br />
        <span class="notice">
          🔒 この設定は <code>.vscode/ai-agent-personal.json</code> に保存され、
          <code>.gitignore</code> に自動追記されます（チームと共有されません）。
        </span>
      </p>
    </div>

    <div v-if="enabledRoles.length === 0" class="empty-state">
      ステップ3でエージェントを有効にすると設定できます。
    </div>

    <div v-for="role in enabledRoles" :key="role">
      <NeonCard :title="`${AGENT_ROLE_LABELS[role as AgentRole]}`" accent="purple">
        <div class="personality-form">
          <!-- 口調 -->
          <div class="field-group">
            <label class="field-label">口調・話し方</label>
            <div class="preset-buttons">
              <button
                v-for="preset in SPEAKING_STYLE_PRESETS"
                :key="preset"
                class="preset-btn"
                @click="applyPreset(role as AgentRole, 'speakingStyle', preset)"
              >
                {{ preset }}
              </button>
            </div>
            <NeonTextarea
              :model-value="getPersonality(role as AgentRole).speakingStyle"
              :rows="2"
              placeholder="例: 丁寧語で話す（〜です・ます調）"
              @update:model-value="(v) => personalStore.updatePersonality(role as AgentRole, { speakingStyle: v })"
            />
          </div>

          <!-- 人柄 -->
          <div class="field-group">
            <label class="field-label">人柄・キャラクター</label>
            <div class="preset-buttons">
              <button
                v-for="preset in PERSONALITY_PRESETS"
                :key="preset"
                class="preset-btn"
                @click="applyPreset(role as AgentRole, 'personality', preset)"
              >
                {{ preset }}
              </button>
            </div>
            <NeonTextarea
              :model-value="getPersonality(role as AgentRole).personality"
              :rows="2"
              placeholder="例: 几帳面で慎重、ミスを嫌う"
              @update:model-value="(v) => personalStore.updatePersonality(role as AgentRole, { personality: v })"
            />
          </div>

          <!-- プライベート指示 -->
          <div class="field-group">
            <label class="field-label">個人向け追加指示（非公開）</label>
            <NeonTextarea
              :model-value="getPersonality(role as AgentRole).privateInstructions"
              :rows="2"
              placeholder="チームと共有しない個人的な指示（ニックネームで呼ばれたいなど）"
              @update:model-value="(v) => personalStore.updatePersonality(role as AgentRole, { privateInstructions: v })"
            />
          </div>
        </div>
      </NeonCard>
    </div>
  </div>
</template>

<style scoped>
.step-header { margin-bottom: 20px; }
.step-title { font-size: 20px; font-weight: 700; letter-spacing: 0.05em; margin-bottom: 6px; }
.step-desc { font-size: 13px; color: var(--text-secondary); line-height: 1.7; }

.notice {
  display: inline-block;
  margin-top: 6px;
  padding: 6px 10px;
  background: rgba(191, 95, 255, 0.08);
  border: 1px solid rgba(191, 95, 255, 0.3);
  border-radius: var(--radius-sm);
  font-size: 12px;
  color: var(--neon-purple);
}
.notice code {
  background: rgba(191, 95, 255, 0.15);
  padding: 1px 4px;
  border-radius: 3px;
  font-family: inherit;
}

.empty-state {
  text-align: center;
  color: var(--text-muted);
  padding: 40px;
  font-size: 13px;
}

.personality-form { display: flex; flex-direction: column; gap: 14px; }

.field-group { display: flex; flex-direction: column; gap: 6px; }

.field-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.preset-buttons { display: flex; flex-wrap: wrap; gap: 4px; }
.preset-btn {
  padding: 2px 8px;
  background: rgba(191, 95, 255, 0.06);
  border: 1px solid rgba(191, 95, 255, 0.25);
  border-radius: 20px;
  color: var(--text-muted);
  font-size: 11px;
  font-family: inherit;
  cursor: pointer;
  transition: all var(--transition-fast);
}
.preset-btn:hover {
  background: rgba(191, 95, 255, 0.15);
  color: var(--neon-purple);
  border-color: rgba(191, 95, 255, 0.5);
}
</style>
