<script setup lang="ts">
/**
 * ネオンスタイルのテキストエリアコンポーネント
 */
defineProps<{
  modelValue: string;
  label?: string;
  placeholder?: string;
  rows?: number;
  required?: boolean;
  hint?: string;
}>();

defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>

<template>
  <div class="field">
    <label v-if="label" class="field__label">
      {{ label }}
      <span v-if="required" class="field__required">*</span>
    </label>
    <textarea
      class="neon-textarea"
      :value="modelValue"
      :placeholder="placeholder"
      :rows="rows ?? 4"
      :required="required"
      @input="$emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
    />
    <p v-if="hint" class="field__hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field__label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.field__required {
  color: var(--neon-pink);
  margin-left: 3px;
}

.neon-textarea {
  background: var(--bg-input);
  border: var(--border-neon-dim);
  border-radius: var(--radius-md);
  color: var(--text-primary);
  font-family: inherit;
  font-size: 14px;
  padding: 8px 12px;
  width: 100%;
  outline: none;
  resize: vertical;
  transition: all var(--transition-fast);
  min-height: 80px;
  line-height: 1.6;
}
.neon-textarea::placeholder {
  color: var(--text-muted);
}
.neon-textarea:focus {
  border-color: var(--neon-cyan);
  background: var(--bg-input-focus);
  box-shadow: var(--glow-cyan);
}

.field__hint {
  font-size: 11px;
  color: var(--text-muted);
}
</style>
