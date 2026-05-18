<script setup lang="ts">
/**
 * ネオン枠のカードコンポーネント
 * ページ内のコンテンツをグループ化するための再利用可能コンポーネント
 */
defineProps<{
  title?: string;
  /** アクセントカラー: 'cyan' | 'purple' | 'green' */
  accent?: 'cyan' | 'purple' | 'green';
}>();
</script>

<template>
  <div class="neon-card" :class="`neon-card--${accent ?? 'cyan'}`">
    <div v-if="title" class="neon-card__header">
      <h2 class="neon-card__title">{{ title }}</h2>
    </div>
    <div class="neon-card__body">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.neon-card {
  background: var(--bg-card);
  border-radius: var(--radius-lg);
  margin-bottom: 16px;
  overflow: hidden;
  transition: box-shadow var(--transition-normal);
}

.neon-card--cyan {
  border: var(--border-neon-cyan);
}
.neon-card--cyan:focus-within {
  box-shadow: var(--glow-cyan);
}

.neon-card--purple {
  border: var(--border-neon-purple);
}
.neon-card--purple:focus-within {
  box-shadow: var(--glow-purple);
}

.neon-card--green {
  border: 1px solid rgba(57, 255, 20, 0.3);
}
.neon-card--green:focus-within {
  box-shadow: var(--glow-green);
}

.neon-card__header {
  padding: 12px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
  background: rgba(0, 0, 0, 0.2);
}

.neon-card__title {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-secondary);
}

.neon-card--cyan .neon-card__title {
  color: var(--neon-cyan);
}
.neon-card--purple .neon-card__title {
  color: var(--neon-purple);
}
.neon-card--green .neon-card__title {
  color: var(--neon-green);
}

.neon-card__body {
  padding: 16px;
}
</style>
