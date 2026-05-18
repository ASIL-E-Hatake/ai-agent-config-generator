<script setup lang="ts">
/**
 * ネオンスタイルのテキスト入力コンポーネント
 */
defineProps<{
  modelValue: string;
  label?: string;
  placeholder?: string;
  required?: boolean;
  hint?: string;
  error?: string;
}>();

defineEmits<{
  'update:modelValue': [value: string];
}>();
</script>

<template>
  <div class="field">
    <label v-if="label" class="field__label">
      {{ label }}
      <span v-if="required" class="field__required" aria-hidden="true">*</span>
    </label>
    <input
      type="text"
      class="neon-input"
      :class="{ 'neon-input--error': error }"
      :value="modelValue"
      :placeholder="placeholder"
      :required="required"
      @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
    <p v-if="hint && !error" class="field__hint">{{ hint }}</p>
    <p v-if="error" class="field__error" role="alert">{{ error }}</p>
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

.neon-input {
  background: var(--bg-input);
  border: var(--border-neon-dim);
  border-radius: var(--radius-md);
  color: var(--text-primary);
  font-family: inherit;
  font-size: 14px;
  padding: 8px 12px;
  width: 100%;
  outline: none;
  transition: all var(--transition-fast);
}
.neon-input::placeholder {
  color: var(--text-muted);
}
.neon-input:focus {
  border-color: var(--neon-cyan);
  background: var(--bg-input-focus);
  box-shadow: var(--glow-cyan);
}
.neon-input--error {
  border-color: rgba(255, 45, 120, 0.5);
}
.neon-input--error:focus {
  box-shadow: var(--glow-pink);
}

.field__hint {
  font-size: 11px;
  color: var(--text-muted);
}

.field__error {
  font-size: 11px;
  color: var(--neon-pink);
}
</style>
