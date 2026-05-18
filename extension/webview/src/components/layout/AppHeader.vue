<script setup lang="ts">
/**
 * アプリヘッダー・ステップナビゲーション
 */
defineProps<{
  currentStep: number;
  totalSteps: number;
}>();

const emit = defineEmits<{
  'update:step': [step: number];
}>();

const STEP_LABELS = [
  { step: 1, label: 'プロジェクト情報', icon: '📋' },
  { step: 2, label: '技術スタック', icon: '⚙️' },
  { step: 3, label: 'エージェント設定', icon: '🤖' },
  { step: 4, label: '個人設定', icon: '👤' },
  { step: 5, label: 'プレビュー・生成', icon: '🚀' },
];
</script>

<template>
  <header class="app-header">
    <div class="header-title">
      <span class="title-icon glow-cyan">⚡</span>
      <h1 class="title-text">AI Agent Config Generator</h1>
    </div>
    <nav class="step-nav" aria-label="ステップナビゲーション">
      <button
        v-for="item in STEP_LABELS"
        :key="item.step"
        class="step-btn"
        :class="{
          'step-btn--active': currentStep === item.step,
          'step-btn--done': currentStep > item.step,
        }"
        :aria-current="currentStep === item.step ? 'step' : undefined"
        @click="emit('update:step', item.step)"
      >
        <span class="step-num">{{ item.step }}</span>
        <span class="step-label">{{ item.label }}</span>
      </button>
    </nav>
    <!-- プログレスバー -->
    <div class="progress-bar" role="progressbar" :aria-valuenow="currentStep" :aria-valuemax="totalSteps">
      <div class="progress-fill" :style="{ width: `${(currentStep / totalSteps) * 100}%` }" />
    </div>
  </header>
</template>

<style scoped>
.app-header {
  background: rgba(13, 21, 38, 0.98);
  border-bottom: var(--border-neon-dim);
  padding: 12px 24px 0;
  position: sticky;
  top: 0;
  z-index: 100;
}

.header-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.title-icon {
  font-size: 20px;
}

.title-text {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--text-primary);
}

/* ステップナビ */
.step-nav {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}
.step-nav::-webkit-scrollbar { display: none; }

.step-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  color: var(--text-muted);
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: all var(--transition-fast);
  border-radius: var(--radius-sm) var(--radius-sm) 0 0;
}

.step-btn:hover {
  color: var(--text-secondary);
  background: rgba(0, 245, 255, 0.05);
}

.step-btn--active {
  color: var(--neon-cyan);
  border-bottom-color: var(--neon-cyan);
  text-shadow: var(--glow-cyan);
}

.step-btn--done {
  color: rgba(0, 245, 255, 0.6);
}

.step-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  font-size: 11px;
  font-weight: 700;
  border: 1px solid currentColor;
}

/* プログレスバー */
.progress-bar {
  height: 2px;
  background: rgba(0, 245, 255, 0.1);
  margin-top: 1px;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--neon-cyan), var(--neon-purple));
  transition: width var(--transition-normal);
  box-shadow: 0 0 6px rgba(0, 245, 255, 0.5);
}
</style>
