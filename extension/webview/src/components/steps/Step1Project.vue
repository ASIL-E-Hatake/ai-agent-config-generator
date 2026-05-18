<script setup lang="ts">
/**
 * ステップ1: プロジェクト基本情報の入力
 */
import { storeToRefs } from 'pinia';
import { useProjectConfigStore } from '@/stores/projectConfig';
import NeonCard from '@/components/layout/NeonCard.vue';
import NeonInput from '@/components/common/NeonInput.vue';
import NeonTextarea from '@/components/common/NeonTextarea.vue';
import NeonCheckbox from '@/components/common/NeonCheckbox.vue';
import type { ArtifactType } from '../../../../src/types';

const store = useProjectConfigStore();
const { project } = storeToRefs(store);

const ARTIFACT_OPTIONS: Array<{ id: ArtifactType; label: string; desc: string }> = [
  { id: 'web-api', label: 'Web API', desc: 'REST / GraphQL / gRPC など' },
  { id: 'web-ui', label: 'Web画面', desc: 'SPA / SSR / MPA など' },
  { id: 'batch', label: 'バッチ処理', desc: 'スケジューリング・バルク処理' },
  { id: 'mobile-app', label: 'モバイルアプリ', desc: 'iOS / Android / React Native' },
  { id: 'cli', label: 'CLIツール', desc: 'コマンドラインツール' },
  { id: 'library', label: 'ライブラリ', desc: 'NPMパッケージ・SDKなど' },
];

function toggleArtifact(id: ArtifactType, checked: boolean): void {
  if (checked) {
    if (!project.value.artifacts.includes(id)) {
      project.value.artifacts.push(id);
    }
  } else {
    project.value.artifacts = project.value.artifacts.filter((a) => a !== id);
  }
}
</script>

<template>
  <div class="step fade-in">
    <div class="step-header">
      <h2 class="step-title glow-cyan">01 — プロジェクト情報</h2>
      <p class="step-desc">プロジェクトの基本情報と作成する成果物を入力してください。</p>
    </div>

    <NeonCard title="基本情報" accent="cyan">
      <div class="form-grid">
        <NeonInput
          v-model="project.name"
          label="プロジェクト名"
          placeholder="例: ECサイトリニューアル"
          required
        />
        <NeonTextarea
          v-model="project.description"
          label="プロジェクト概要"
          placeholder="どんなシステムを作るか、目的や背景を入力してください（300文字以内推奨）"
          :rows="5"
          required
          hint="エージェントが全体像を把握するための情報になります"
        />
      </div>
    </NeonCard>

    <NeonCard title="成果物の種類（複数選択可）" accent="purple">
      <div class="checkbox-grid">
        <NeonCheckbox
          v-for="opt in ARTIFACT_OPTIONS"
          :key="opt.id"
          :model-value="project.artifacts.includes(opt.id)"
          :label="opt.label"
          :description="opt.desc"
          accent="purple"
          @update:model-value="(v) => toggleArtifact(opt.id, v)"
        />
      </div>
    </NeonCard>
  </div>
</template>

<style scoped>
.step-header {
  margin-bottom: 20px;
}
.step-title {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.05em;
  margin-bottom: 6px;
}
.step-desc {
  font-size: 13px;
  color: var(--text-secondary);
}
.form-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.checkbox-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
}
@media (max-width: 500px) {
  .checkbox-grid { grid-template-columns: 1fr; }
}
</style>
