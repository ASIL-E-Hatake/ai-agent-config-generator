<script setup lang="ts">
/**
 * ネオンスタイルのチェックボックスコンポーネント
 */
defineProps<{
  modelValue: boolean;
  label: string;
  description?: string;
  accent?: 'cyan' | 'purple' | 'green';
}>();

defineEmits<{
  'update:modelValue': [value: boolean];
}>();
</script>

<template>
  <label class="neon-checkbox" :class="`neon-checkbox--${accent ?? 'cyan'}`">
    <input
      type="checkbox"
      class="neon-checkbox__input sr-only"
      :checked="modelValue"
      @change="$emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
    />
    <span class="neon-checkbox__box" aria-hidden="true">
      <svg v-if="modelValue" viewBox="0 0 12 10" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M1 5L4.5 8.5L11 1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </span>
    <span class="neon-checkbox__content">
      <span class="neon-checkbox__label">{{ label }}</span>
      <span v-if="description" class="neon-checkbox__desc">{{ description }}</span>
    </span>
  </label>
</template>

<style scoped>
.neon-checkbox {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  cursor: pointer;
  padding: 8px;
  border-radius: var(--radius-md);
  transition: background var(--transition-fast);
}
.neon-checkbox:hover {
  background: rgba(0, 245, 255, 0.04);
}

.neon-checkbox__box {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  border-radius: 3px;
  border: 1px solid rgba(0, 245, 255, 0.35);
  background: var(--bg-input);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 2px;
  transition: all var(--transition-fast);
  color: var(--neon-cyan);
}

.neon-checkbox__input:checked + .neon-checkbox__box {
  background: rgba(0, 245, 255, 0.15);
  border-color: var(--neon-cyan);
  box-shadow: var(--glow-cyan);
}

.neon-checkbox--purple .neon-checkbox__box {
  border-color: rgba(191, 95, 255, 0.35);
  color: var(--neon-purple);
}
.neon-checkbox--purple .neon-checkbox__input:checked + .neon-checkbox__box {
  background: rgba(191, 95, 255, 0.15);
  border-color: var(--neon-purple);
  box-shadow: var(--glow-purple);
}

.neon-checkbox__box svg {
  width: 10px;
  height: 10px;
}

.neon-checkbox__content {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.neon-checkbox__label {
  font-size: 13px;
  color: var(--text-primary);
}

.neon-checkbox__desc {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.4;
}
</style>
