<script setup lang="ts">
/**
 * ステップ2: 技術スタック選択
 * 言語・フレームワーク・DB・インフラ・テストFWを設定する
 */
import { ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useProjectConfigStore } from '@/stores/projectConfig';
import NeonCard from '@/components/layout/NeonCard.vue';
import NeonInput from '@/components/common/NeonInput.vue';
import type { LanguageConfig, DatabaseConfig } from '../../../../src/types';

const store = useProjectConfigStore();
const { project } = storeToRefs(store);

// ============================================================
// 言語追加フォーム
// ============================================================
const newLang = ref<LanguageConfig>({ id: '', label: '', version: '', frameworks: [] });
const newLangFrameworks = ref('');

/** よく使われる言語のプリセット */
const LANG_PRESETS = [
  { id: 'typescript', label: 'TypeScript', version: '5.3' },
  { id: 'javascript', label: 'JavaScript', version: 'ES2024' },
  { id: 'java', label: 'Java', version: '21' },
  { id: 'python', label: 'Python', version: '3.12' },
  { id: 'go', label: 'Go', version: '1.22' },
  { id: 'rust', label: 'Rust', version: '1.78' },
  { id: 'csharp', label: 'C#', version: '12' },
  { id: 'php', label: 'PHP', version: '8.3' },
  { id: 'ruby', label: 'Ruby', version: '3.3' },
  { id: 'kotlin', label: 'Kotlin', version: '2.0' },
  { id: 'swift', label: 'Swift', version: '5.9' },
];

function applyLangPreset(preset: typeof LANG_PRESETS[0]): void {
  newLang.value = { ...preset, frameworks: [] };
  newLangFrameworks.value = '';
}

function addLanguage(): void {
  if (!newLang.value.label.trim()) return;
  const lang: LanguageConfig = {
    ...newLang.value,
    id: newLang.value.id || newLang.value.label.toLowerCase(),
    frameworks: newLangFrameworks.value
      .split(',')
      .map((f) => f.trim())
      .filter(Boolean),
  };
  project.value.languages.push(lang);
  newLang.value = { id: '', label: '', version: '', frameworks: [] };
  newLangFrameworks.value = '';
}

function removeLanguage(index: number): void {
  project.value.languages.splice(index, 1);
}

// ============================================================
// DB追加
// ============================================================
const newDb = ref<DatabaseConfig>({ type: '', version: '', orm: '' });

const DB_PRESETS = [
  { type: 'PostgreSQL', version: '16' },
  { type: 'MySQL', version: '8.0' },
  { type: 'MongoDB', version: '7' },
  { type: 'Redis', version: '7' },
  { type: 'SQLite', version: '3' },
  { type: 'Oracle', version: '21c' },
  { type: 'SQL Server', version: '2022' },
  { type: 'DynamoDB', version: 'latest' },
];

function addDatabase(): void {
  if (!newDb.value.type.trim()) return;
  project.value.databases.push({ ...newDb.value });
  newDb.value = { type: '', version: '', orm: '' };
}

function removeDatabase(index: number): void {
  project.value.databases.splice(index, 1);
}

// ============================================================
// インフラ・テストFW（タグ入力）
// ============================================================
const newInfra = ref('');
const newTest = ref('');
const newStandard = ref('');

function addTag(list: string[], value: string): string {
  if (value.trim() && !list.includes(value.trim())) {
    list.push(value.trim());
  }
  return '';
}

const INFRA_PRESETS = ['Docker', 'Kubernetes', 'AWS', 'GCP', 'Azure', 'Terraform', 'GitHub Actions', 'CircleCI'];
const TEST_PRESETS = ['Vitest', 'Jest', 'Playwright', 'Cypress', 'JUnit', 'PyTest', 'RSpec', 'Go Test'];
const STANDARD_PRESETS = ['ESLint (Airbnb)', 'ESLint (Standard)', 'Google Style Guide', 'PEP8', 'checkstyle'];
</script>

<template>
  <div class="step fade-in">
    <div class="step-header">
      <h2 class="step-title glow-cyan">02 — 技術スタック</h2>
      <p class="step-desc">使用する言語・DB・インフラを設定してください。</p>
    </div>

    <!-- 言語設定 -->
    <NeonCard title="使用言語・フレームワーク" accent="cyan">
      <!-- プリセット -->
      <div class="preset-buttons">
        <button
          v-for="p in LANG_PRESETS"
          :key="p.id"
          class="preset-btn"
          @click="applyLangPreset(p)"
        >
          {{ p.label }}
        </button>
      </div>

      <!-- 入力フォーム -->
      <div class="add-form">
        <div class="add-form__row">
          <NeonInput v-model="newLang.label" label="言語名" placeholder="TypeScript" />
          <NeonInput v-model="newLang.version" label="バージョン" placeholder="5.3" />
        </div>
        <NeonInput
          v-model="newLangFrameworks"
          label="フレームワーク（カンマ区切り）"
          placeholder="React 18, Next.js 14, TailwindCSS"
        />
        <button class="btn-add" :disabled="!newLang.label.trim()" @click="addLanguage">
          + 追加
        </button>
      </div>

      <!-- 追加済みリスト -->
      <ul v-if="project.languages.length > 0" class="tag-list">
        <li v-for="(lang, i) in project.languages" :key="i" class="tag-item">
          <span class="tag-item__main">{{ lang.label }} {{ lang.version }}</span>
          <span v-if="lang.frameworks.length" class="tag-item__sub">
            {{ lang.frameworks.join(', ') }}
          </span>
          <button class="tag-item__remove" aria-label="削除" @click="removeLanguage(i)">×</button>
        </li>
      </ul>
    </NeonCard>

    <!-- データベース -->
    <NeonCard title="データベース" accent="purple">
      <div class="preset-buttons">
        <button
          v-for="p in DB_PRESETS"
          :key="p.type"
          class="preset-btn"
          @click="newDb = { type: p.type, version: p.version, orm: '' }"
        >
          {{ p.type }}
        </button>
      </div>
      <div class="add-form">
        <div class="add-form__row">
          <NeonInput v-model="newDb.type" label="DB種別" placeholder="PostgreSQL" />
          <NeonInput v-model="newDb.version" label="バージョン" placeholder="16" />
          <NeonInput v-model="(newDb as DatabaseConfig).orm!" label="ORM（任意）" placeholder="Prisma" />
        </div>
        <button class="btn-add" :disabled="!newDb.type.trim()" @click="addDatabase">
          + 追加
        </button>
      </div>
      <ul v-if="project.databases.length > 0" class="tag-list">
        <li v-for="(db, i) in project.databases" :key="i" class="tag-item">
          <span class="tag-item__main">{{ db.type }} {{ db.version }}</span>
          <span v-if="db.orm" class="tag-item__sub">{{ db.orm }}</span>
          <button class="tag-item__remove" @click="removeDatabase(i)">×</button>
        </li>
      </ul>
    </NeonCard>

    <!-- インフラ -->
    <NeonCard title="インフラ・クラウド" accent="cyan">
      <div class="preset-buttons">
        <button
          v-for="p in INFRA_PRESETS"
          :key="p"
          class="preset-btn"
          @click="newInfra = addTag(project.infrastructure, p)"
        >
          {{ p }}
        </button>
      </div>
      <div class="add-form add-form--inline">
        <NeonInput v-model="newInfra" label="インフラ名" placeholder="例: AWS Lambda" />
        <button class="btn-add" @click="newInfra = addTag(project.infrastructure, newInfra)">
          + 追加
        </button>
      </div>
      <div v-if="project.infrastructure.length > 0" class="inline-tags">
        <span
          v-for="(tag, i) in project.infrastructure"
          :key="i"
          class="inline-tag"
        >
          {{ tag }}
          <button @click="project.infrastructure.splice(i, 1)">×</button>
        </span>
      </div>
    </NeonCard>

    <!-- テストフレームワーク -->
    <NeonCard title="テストフレームワーク" accent="purple">
      <div class="preset-buttons">
        <button
          v-for="p in TEST_PRESETS"
          :key="p"
          class="preset-btn"
          @click="newTest = addTag(project.testFrameworks, p)"
        >
          {{ p }}
        </button>
      </div>
      <div class="add-form add-form--inline">
        <NeonInput v-model="newTest" label="FW名" placeholder="例: Vitest" />
        <button class="btn-add" @click="newTest = addTag(project.testFrameworks, newTest)">
          + 追加
        </button>
      </div>
      <div v-if="project.testFrameworks.length > 0" class="inline-tags">
        <span v-for="(tag, i) in project.testFrameworks" :key="i" class="inline-tag inline-tag--purple">
          {{ tag }}
          <button @click="project.testFrameworks.splice(i, 1)">×</button>
        </span>
      </div>
    </NeonCard>

    <!-- コーディング規約 -->
    <NeonCard title="コーディング規約" accent="cyan">
      <div class="preset-buttons">
        <button
          v-for="p in STANDARD_PRESETS"
          :key="p"
          class="preset-btn"
          @click="newStandard = addTag(project.codingStandards, p)"
        >
          {{ p }}
        </button>
      </div>
      <div class="add-form add-form--inline">
        <NeonInput v-model="newStandard" label="規約名" placeholder="例: ESLint (Airbnb)" />
        <button class="btn-add" @click="newStandard = addTag(project.codingStandards, newStandard)">
          + 追加
        </button>
      </div>
      <div v-if="project.codingStandards.length > 0" class="inline-tags">
        <span v-for="(tag, i) in project.codingStandards" :key="i" class="inline-tag">
          {{ tag }}
          <button @click="project.codingStandards.splice(i, 1)">×</button>
        </span>
      </div>
    </NeonCard>
  </div>
</template>

<style scoped>
.step-header { margin-bottom: 20px; }
.step-title { font-size: 20px; font-weight: 700; letter-spacing: 0.05em; margin-bottom: 6px; }
.step-desc { font-size: 13px; color: var(--text-secondary); }

/* プリセットボタン */
.preset-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.preset-btn {
  padding: 3px 10px;
  background: rgba(0, 245, 255, 0.06);
  border: var(--border-neon-dim);
  border-radius: 20px;
  color: var(--text-secondary);
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
  transition: all var(--transition-fast);
}
.preset-btn:hover {
  background: rgba(0, 245, 255, 0.12);
  color: var(--neon-cyan);
  border-color: rgba(0, 245, 255, 0.4);
}

/* 追加フォーム */
.add-form { display: flex; flex-direction: column; gap: 8px; }
.add-form__row { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 8px; }
.add-form--inline { flex-direction: row; align-items: flex-end; }
.add-form--inline :deep(.field) { flex: 1; }

.btn-add {
  padding: 7px 14px;
  background: rgba(0, 245, 255, 0.1);
  border: var(--border-neon-cyan);
  border-radius: var(--radius-md);
  color: var(--neon-cyan);
  font-size: 13px;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: all var(--transition-fast);
  height: 36px;
  align-self: flex-end;
}
.btn-add:hover:not(:disabled) { background: rgba(0, 245, 255, 0.2); }
.btn-add:disabled { opacity: 0.4; cursor: not-allowed; }

/* タグリスト（言語・DB） */
.tag-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
}
.tag-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  background: rgba(0, 245, 255, 0.05);
  border: var(--border-neon-dim);
  border-radius: var(--radius-sm);
}
.tag-item__main { font-size: 13px; font-weight: 600; color: var(--neon-cyan); }
.tag-item__sub { font-size: 12px; color: var(--text-muted); flex: 1; }
.tag-item__remove {
  background: none; border: none; color: var(--text-muted);
  cursor: pointer; font-size: 16px; padding: 0 2px;
  margin-left: auto;
}
.tag-item__remove:hover { color: var(--neon-pink); }

/* インラインタグ */
.inline-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.inline-tag {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 3px 8px; border-radius: 20px;
  background: rgba(0, 245, 255, 0.08); border: var(--border-neon-dim);
  color: var(--neon-cyan); font-size: 12px;
}
.inline-tag--purple {
  background: rgba(191, 95, 255, 0.08); border-color: rgba(191, 95, 255, 0.3);
  color: var(--neon-purple);
}
.inline-tag button {
  background: none; border: none; cursor: pointer;
  color: inherit; opacity: 0.6; font-size: 14px; padding: 0;
}
.inline-tag button:hover { opacity: 1; }
</style>
