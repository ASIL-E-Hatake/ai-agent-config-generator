<script setup lang="ts">
/**
 * ステップ5: プレビューと生成
 * 設定の概要を表示して最終確認・生成を行う
 */
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useProjectConfigStore } from '@/stores/projectConfig';
import { usePersonalConfigStore, AGENT_ROLE_LABELS } from '@/stores/personalConfig';
import NeonCard from '@/components/layout/NeonCard.vue';
import type { AgentRole } from '../../../../src/types';

defineProps<{
  isGenerating: boolean;
}>();

const emit = defineEmits<{
  generate: [];
}>();

const projectStore = useProjectConfigStore();
const personalStore = usePersonalConfigStore();
const { project, enabledAgents, options, orchestrationMode, validationErrors, isValid } = storeToRefs(projectStore);

/** 生成されるファイルの一覧（プレビュー） */
const outputFiles = computed(() => {
  const files = [
    { path: '.vscode/ai-agent-config.json', desc: 'チーム共有設定' },
    { path: '.vscode/ai-agent-personal.json', desc: '個人設定（.gitignore対象）' },
  ];
  for (const agent of enabledAgents.value) {
    files.push({
      path: `.claude/agents/${agent.role}.md`,
      desc: `${AGENT_ROLE_LABELS[agent.role as AgentRole]} の定義ファイル`,
    });
  }
  return files;
});

const ORCHESTRATION_LABELS = {
  centralized: '統括型',
  mesh: 'メッシュ型',
  hybrid: 'ハイブリッド型',
};
</script>

<template>
  <div class="step fade-in">
    <div class="step-header">
      <h2 class="step-title glow-cyan">05 — プレビュー・生成</h2>
      <p class="step-desc">内容を確認して「エージェントを生成」ボタンを押してください。</p>
    </div>

    <!-- バリデーションエラー -->
    <div v-if="validationErrors.length > 0" class="validation-errors">
      <p class="validation-errors__title">⚠️ 入力に問題があります</p>
      <ul>
        <li v-for="err in validationErrors" :key="err">{{ err }}</li>
      </ul>
    </div>

    <!-- プロジェクト情報サマリ -->
    <NeonCard title="プロジェクト情報" accent="cyan">
      <dl class="summary-list">
        <div class="summary-item">
          <dt>プロジェクト名</dt>
          <dd>{{ project.name || '（未入力）' }}</dd>
        </div>
        <div class="summary-item">
          <dt>成果物</dt>
          <dd>{{ project.artifacts.join('、') || '（未選択）' }}</dd>
        </div>
        <div class="summary-item">
          <dt>使用言語</dt>
          <dd>
            <span v-if="project.languages.length > 0">
              {{ project.languages.map((l) => `${l.label} ${l.version}`).join(' / ') }}
            </span>
            <span v-else>（未設定）</span>
          </dd>
        </div>
        <div class="summary-item" v-if="project.databases.length > 0">
          <dt>データベース</dt>
          <dd>{{ project.databases.map((d) => d.type).join(' / ') }}</dd>
        </div>
        <div class="summary-item">
          <dt>連携方式</dt>
          <dd>{{ ORCHESTRATION_LABELS[orchestrationMode] }}</dd>
        </div>
      </dl>
    </NeonCard>

    <!-- 有効エージェント一覧 -->
    <NeonCard title="生成するエージェント" accent="purple">
      <ul class="agent-list">
        <li v-for="agent in enabledAgents" :key="agent.role" class="agent-list__item">
          <span class="agent-list__name">{{ agent.name }}</span>
          <span
            v-if="personalStore.getPersonality(agent.role as AgentRole).speakingStyle"
            class="agent-list__badge"
          >
            キャラ設定あり
          </span>
        </li>
      </ul>
    </NeonCard>

    <!-- 有効オプション -->
    <NeonCard title="有効なオプション" accent="cyan">
      <ul class="option-list">
        <li v-if="options.enableWorkLog">✅ 作業ログ自動記録</li>
        <li v-if="options.enableTodoTracking">✅ TODO/FIXME管理</li>
        <li v-if="options.enableMandatoryReview">✅ 差分レビュー必須化</li>
        <li v-if="options.enableSecurityCheck">✅ セキュリティチェック</li>
        <li
          v-if="!options.enableWorkLog && !options.enableTodoTracking && !options.enableMandatoryReview && !options.enableSecurityCheck"
          class="option-list--none"
        >
          なし
        </li>
      </ul>
    </NeonCard>

    <!-- 生成ファイル一覧 -->
    <NeonCard title="生成されるファイル" accent="green">
      <ul class="file-list">
        <li v-for="file in outputFiles" :key="file.path" class="file-list__item">
          <code class="file-list__path">{{ file.path }}</code>
          <span class="file-list__desc">{{ file.desc }}</span>
        </li>
      </ul>
    </NeonCard>

    <!-- 生成ボタン -->
    <div class="generate-area">
      <button
        class="btn-generate"
        :disabled="!isValid || isGenerating"
        @click="emit('generate')"
      >
        <span class="btn-generate__icon">🚀</span>
        <span>{{ isGenerating ? '生成中...' : 'エージェント設定ファイルを生成する' }}</span>
      </button>
      <p v-if="!isValid && validationErrors.length === 0" class="generate-hint">
        プロジェクト名・概要・成果物・言語を入力してください
      </p>
    </div>
  </div>
</template>

<style scoped>
.step-header { margin-bottom: 20px; }
.step-title { font-size: 20px; font-weight: 700; letter-spacing: 0.05em; margin-bottom: 6px; }
.step-desc { font-size: 13px; color: var(--text-secondary); }

/* バリデーションエラー */
.validation-errors {
  background: rgba(255, 45, 120, 0.08);
  border: 1px solid rgba(255, 45, 120, 0.35);
  border-radius: var(--radius-md);
  padding: 12px 16px;
  margin-bottom: 16px;
}
.validation-errors__title { font-size: 13px; font-weight: 600; color: var(--neon-pink); margin-bottom: 6px; }
.validation-errors ul { list-style: disc; padding-left: 18px; font-size: 12px; color: rgba(255, 45, 120, 0.8); }

/* サマリ */
.summary-list { display: flex; flex-direction: column; gap: 8px; }
.summary-item { display: flex; gap: 12px; font-size: 13px; }
.summary-item dt { color: var(--text-muted); width: 90px; flex-shrink: 0; }
.summary-item dd { color: var(--text-primary); }

/* エージェントリスト */
.agent-list { list-style: none; display: flex; flex-wrap: wrap; gap: 6px; }
.agent-list__item {
  display: flex; align-items: center; gap: 6px;
  padding: 4px 10px;
  background: rgba(191, 95, 255, 0.08);
  border: 1px solid rgba(191, 95, 255, 0.25);
  border-radius: 20px;
  font-size: 12px; color: var(--neon-purple);
}
.agent-list__badge {
  font-size: 10px;
  background: rgba(191, 95, 255, 0.15);
  padding: 1px 5px;
  border-radius: 10px;
}

/* オプション */
.option-list { list-style: none; display: flex; flex-direction: column; gap: 4px; font-size: 13px; color: var(--neon-green); }
.option-list--none { color: var(--text-muted); }

/* ファイルリスト */
.file-list { list-style: none; display: flex; flex-direction: column; gap: 6px; }
.file-list__item { display: flex; align-items: center; gap: 10px; font-size: 12px; }
.file-list__path {
  font-family: 'Consolas', monospace;
  color: var(--neon-green);
  background: rgba(57, 255, 20, 0.07);
  padding: 2px 6px;
  border-radius: 3px;
  min-width: 0;
}
.file-list__desc { color: var(--text-muted); flex: 1; }

/* 生成ボタン */
.generate-area { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 8px; }
.btn-generate {
  display: flex; align-items: center; gap: 10px;
  padding: 14px 36px;
  background: linear-gradient(135deg, rgba(0, 245, 255, 0.12), rgba(191, 95, 255, 0.12));
  border: 1px solid rgba(0, 245, 255, 0.5);
  border-radius: var(--radius-lg);
  color: var(--neon-cyan);
  font-size: 15px;
  font-family: inherit;
  font-weight: 600;
  cursor: pointer;
  letter-spacing: 0.05em;
  transition: all var(--transition-normal);
  animation: pulseGlow 3s ease-in-out infinite;
}
.btn-generate:hover:not(:disabled) {
  background: linear-gradient(135deg, rgba(0, 245, 255, 0.22), rgba(191, 95, 255, 0.22));
  box-shadow: var(--glow-cyan);
}
.btn-generate:disabled { opacity: 0.4; cursor: not-allowed; animation: none; }
.btn-generate__icon { font-size: 20px; }
.generate-hint { font-size: 12px; color: var(--text-muted); }
</style>
