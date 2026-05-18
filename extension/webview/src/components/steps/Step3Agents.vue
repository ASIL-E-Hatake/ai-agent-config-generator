<script setup lang="ts">
/**
 * ステップ3: エージェント設定
 * 有効にするロール、連携方式、推奨オプションを設定する
 */
import { storeToRefs } from 'pinia';
import { useProjectConfigStore } from '@/stores/projectConfig';
import NeonCard from '@/components/layout/NeonCard.vue';
import NeonCheckbox from '@/components/common/NeonCheckbox.vue';
import NeonTextarea from '@/components/common/NeonTextarea.vue';
import type { AgentRole } from '../../../../src/types';

const store = useProjectConfigStore();
const { agents, orchestrationMode, options } = storeToRefs(store);

/** ロールの説明 */
const ROLE_DESCRIPTIONS: Record<AgentRole, { desc: string; icon: string }> = {
  pm: { icon: '👔', desc: '全体統括・タスク振り分け・進捗管理' },
  architect: { icon: '🏗️', desc: '設計・アーキテクチャ決定・ADR作成' },
  dba: { icon: '🗄️', desc: 'DB設計・クエリ最適化・マイグレーション管理' },
  frontend: { icon: '🎨', desc: 'UI実装・コンポーネント設計・パフォーマンス' },
  backend: { icon: '⚙️', desc: 'API実装・ビジネスロジック・セキュリティ' },
  batch: { icon: '⏱️', desc: 'バッチ処理・スケジューリング・エラーハンドリング' },
  reviewer: { icon: '🔍', desc: 'コードレビュー・差分確認・品質担保' },
  test: { icon: '🧪', desc: 'テスト設計・自動テスト実装・品質保証' },
};

const ORCHESTRATION_OPTIONS = [
  {
    value: 'centralized' as const,
    label: '統括型',
    desc: 'PM が全体を管理してタスクを振り分ける',
  },
  {
    value: 'mesh' as const,
    label: 'メッシュ型',
    desc: '各エージェントが直接通信・自律的に動く',
  },
  {
    value: 'hybrid' as const,
    label: 'ハイブリッド型（推奨）',
    desc: 'PM が統括しつつ隣接エージェント間の直接通信も許可',
  },
];
</script>

<template>
  <div class="step fade-in">
    <div class="step-header">
      <h2 class="step-title glow-cyan">03 — エージェント設定</h2>
      <p class="step-desc">有効にするエージェントと連携方式を設定してください。</p>
    </div>

    <!-- エージェント選択 -->
    <NeonCard title="エージェントロール（有効にするものを選択）" accent="cyan">
      <div class="agent-grid">
        <div
          v-for="agent in agents"
          :key="agent.role"
          class="agent-card"
          :class="{ 'agent-card--active': agent.enabled }"
        >
          <div class="agent-card__header">
            <span class="agent-card__icon">{{ ROLE_DESCRIPTIONS[agent.role].icon }}</span>
            <label class="agent-card__toggle">
              <input
                type="checkbox"
                class="sr-only"
                :checked="agent.enabled"
                @change="store.toggleAgent(agent.role, ($event.target as HTMLInputElement).checked)"
              />
              <span class="toggle-switch" :class="{ 'toggle-switch--on': agent.enabled }" />
            </label>
          </div>
          <h3 class="agent-card__name">{{ agent.name }}</h3>
          <p class="agent-card__desc">{{ ROLE_DESCRIPTIONS[agent.role].desc }}</p>

          <!-- 追加指示（有効なエージェントのみ表示） -->
          <div v-if="agent.enabled" class="agent-card__extra">
            <NeonTextarea
              v-model="agent.additionalInstructions"
              :rows="2"
              placeholder="このエージェントへの追加指示（任意）"
            />
          </div>
        </div>
      </div>
    </NeonCard>

    <!-- 連携方式 -->
    <NeonCard title="エージェント連携方式" accent="purple">
      <div class="radio-group">
        <label
          v-for="opt in ORCHESTRATION_OPTIONS"
          :key="opt.value"
          class="radio-option"
          :class="{ 'radio-option--active': orchestrationMode === opt.value }"
        >
          <input
            type="radio"
            class="sr-only"
            :value="opt.value"
            :checked="orchestrationMode === opt.value"
            @change="orchestrationMode = opt.value"
          />
          <span class="radio-dot" />
          <span class="radio-content">
            <span class="radio-label">{{ opt.label }}</span>
            <span class="radio-desc">{{ opt.desc }}</span>
          </span>
        </label>
      </div>
    </NeonCard>

    <!-- 推奨オプション -->
    <NeonCard title="推奨オプション" accent="cyan">
      <div class="options-list">
        <NeonCheckbox
          v-model="options.enableWorkLog"
          label="作業ログ自動記録"
          description="各エージェントが判断理由・作業内容を docs/work-log/ に記録する"
        />
        <NeonCheckbox
          v-model="options.enableTodoTracking"
          label="TODO/FIXME管理"
          description="コード内の未解決TODO/FIXMEがある場合、完了報告を禁止する"
        />
        <NeonCheckbox
          v-model="options.enableMandatoryReview"
          label="差分レビュー必須化"
          description="コード変更時はレビュアーエージェントの承認を必須とする"
        />
        <NeonCheckbox
          v-model="options.enableSecurityCheck"
          label="セキュリティチェック"
          description="OWASP Top10 を参照したセキュリティレビュー項目をレビュアーに追加する"
          accent="purple"
        />
      </div>
    </NeonCard>
  </div>
</template>

<style scoped>
.step-header { margin-bottom: 20px; }
.step-title { font-size: 20px; font-weight: 700; letter-spacing: 0.05em; margin-bottom: 6px; }
.step-desc { font-size: 13px; color: var(--text-secondary); }

/* エージェントカード */
.agent-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
@media (max-width: 550px) { .agent-grid { grid-template-columns: 1fr; } }

.agent-card {
  background: var(--bg-secondary);
  border: var(--border-neon-dim);
  border-radius: var(--radius-md);
  padding: 12px;
  transition: all var(--transition-fast);
  opacity: 0.6;
}
.agent-card--active {
  opacity: 1;
  border-color: rgba(0, 245, 255, 0.4);
  background: rgba(0, 245, 255, 0.04);
}

.agent-card__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}
.agent-card__icon { font-size: 20px; }
.agent-card__name { font-size: 13px; font-weight: 600; color: var(--text-primary); margin-bottom: 3px; }
.agent-card__desc { font-size: 11px; color: var(--text-muted); line-height: 1.4; }
.agent-card__extra { margin-top: 10px; }

/* トグルスイッチ */
.agent-card__toggle { cursor: pointer; }
.toggle-switch {
  display: block;
  width: 32px; height: 18px;
  background: rgba(255,255,255,0.1);
  border: 1px solid rgba(255,255,255,0.15);
  border-radius: 9px;
  position: relative;
  transition: all var(--transition-fast);
}
.toggle-switch::after {
  content: '';
  position: absolute;
  top: 2px; left: 2px;
  width: 12px; height: 12px;
  border-radius: 50%;
  background: rgba(255,255,255,0.4);
  transition: all var(--transition-fast);
}
.toggle-switch--on {
  background: rgba(0, 245, 255, 0.2);
  border-color: var(--neon-cyan);
  box-shadow: var(--glow-cyan);
}
.toggle-switch--on::after {
  left: 16px;
  background: var(--neon-cyan);
}

/* ラジオオプション */
.radio-group { display: flex; flex-direction: column; gap: 8px; }
.radio-option {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid rgba(191, 95, 255, 0.15);
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: all var(--transition-fast);
}
.radio-option:hover { background: rgba(191, 95, 255, 0.05); }
.radio-option--active {
  border-color: var(--neon-purple);
  background: rgba(191, 95, 255, 0.08);
}

.radio-dot {
  flex-shrink: 0;
  width: 14px; height: 14px;
  border-radius: 50%;
  border: 1px solid rgba(191, 95, 255, 0.5);
  margin-top: 3px;
  position: relative;
  transition: all var(--transition-fast);
}
.radio-option--active .radio-dot {
  border-color: var(--neon-purple);
  box-shadow: var(--glow-purple);
}
.radio-option--active .radio-dot::after {
  content: '';
  position: absolute;
  top: 50%; left: 50%;
  transform: translate(-50%, -50%);
  width: 6px; height: 6px;
  border-radius: 50%;
  background: var(--neon-purple);
}

.radio-content { display: flex; flex-direction: column; gap: 2px; }
.radio-label { font-size: 13px; color: var(--text-primary); font-weight: 500; }
.radio-desc { font-size: 11px; color: var(--text-muted); }

/* オプション */
.options-list { display: flex; flex-direction: column; }
</style>
