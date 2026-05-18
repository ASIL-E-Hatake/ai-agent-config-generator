<script setup lang="ts">
/**
 * アプリケーションルートコンポーネント
 *
 * 責務:
 * - VSCode Extension との通信（postMessage / onmessage）
 * - ステップナビゲーション管理
 * - Wasm初期化
 * - グローバルな保存・生成アクション
 */
import { ref, onMounted } from 'vue';
import { useProjectConfigStore } from './stores/projectConfig';
import { usePersonalConfigStore } from './stores/personalConfig';
import { initWasm } from './wasm/index';
import AppHeader from './components/layout/AppHeader.vue';
import Step1Project from './components/steps/Step1Project.vue';
import Step2Tech from './components/steps/Step2Tech.vue';
import Step3Agents from './components/steps/Step3Agents.vue';
import Step4Personal from './components/steps/Step4Personal.vue';
import Step5Preview from './components/steps/Step5Preview.vue';
import type { ExtensionMessage } from '../../src/types';

// VSCode Webview API（拡張機能とのブリッジ）
const vscode = acquireVsCodeApi();

const projectStore = useProjectConfigStore();
const personalStore = usePersonalConfigStore();

/** 現在のステップ（1〜5） */
const currentStep = ref(1);

/** 保存・生成処理の状態 */
const isSaving = ref(false);
const isGenerating = ref(false);
const statusMessage = ref('');
const statusType = ref<'success' | 'error' | ''>('');

// ============================================================
// ライフサイクル
// ============================================================

onMounted(async () => {
  // Wasmモジュールを初期化する（失敗してもフォールバックで動作する）
  await initWasm();

  // Extension からのメッセージを受け取るリスナーを設定する
  window.addEventListener('message', handleExtensionMessage);

  // Extensionに「準備完了」を通知する（既存設定の送信を要求する）
  vscode.postMessage({ type: 'ready' });
});

// ============================================================
// Extension ↔ Webview メッセージング
// ============================================================

/**
 * Extension から受け取ったメッセージを処理する
 */
function handleExtensionMessage(event: MessageEvent<ExtensionMessage>): void {
  const message = event.data;

  switch (message.type) {
    case 'init':
      // 既存設定で各ストアを初期化する
      if (message.config) {
        projectStore.initFromConfig(message.config);
      }
      if (message.personal) {
        personalStore.initFromConfig(message.personal);
      }
      break;

    case 'saveResult':
      isSaving.value = false;
      if (message.success) {
        showStatus('設定を保存しました', 'success');
      } else {
        showStatus('保存に失敗しました', 'error');
      }
      break;

    case 'generateResult':
      isGenerating.value = false;
      if (message.success && message.generatedFiles) {
        showStatus(
          `${message.generatedFiles.length}件のエージェント設定ファイルを生成しました`,
          'success'
        );
      } else {
        showStatus(`生成に失敗しました: ${message.error ?? '不明なエラー'}`, 'error');
      }
      break;

    case 'error':
      isSaving.value = false;
      isGenerating.value = false;
      showStatus(message.message, 'error');
      break;
  }
}

// ============================================================
// アクション
// ============================================================

/**
 * Vue のリアクティブ Proxy を素の JS オブジェクトに変換する
 * VSCode の postMessage は structured clone でシリアライズするため
 * Proxy がそのまま渡ると DataCloneError になり送信が失敗する
 */
function toPlain<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

/** 設定を保存する（MDは生成しない） */
function handleSave(): void {
  isSaving.value = true;
  try {
    vscode.postMessage({
      type: 'save',
      config: toPlain(projectStore.config),
      personal: toPlain(personalStore.config),
    });
  } catch (err) {
    isSaving.value = false;
    console.error('[App] handleSave postMessage 失敗:', err);
  }
}

/** 設定を保存してMDファイルを生成する */
function handleGenerate(): void {
  isGenerating.value = true;
  try {
    vscode.postMessage({
      type: 'generate',
      config: toPlain(projectStore.config),
      personal: toPlain(personalStore.config),
    });
  } catch (err) {
    isGenerating.value = false;
    console.error('[App] handleGenerate postMessage 失敗:', err);
  }
}

/** ステータスメッセージを表示して3秒後に消す */
function showStatus(message: string, type: 'success' | 'error'): void {
  statusMessage.value = message;
  statusType.value = type;
  setTimeout(() => {
    statusMessage.value = '';
    statusType.value = '';
  }, 3000);
}
</script>

<template>
  <div class="app-root">
    <!-- ヘッダー（ステップナビ） -->
    <AppHeader
      :current-step="currentStep"
      :total-steps="5"
      @update:step="currentStep = $event"
    />

    <!-- メインコンテンツ -->
    <main class="app-main">
      <div class="step-container fade-in" :key="currentStep">
        <Step1Project v-if="currentStep === 1" />
        <Step2Tech v-else-if="currentStep === 2" />
        <Step3Agents v-else-if="currentStep === 3" />
        <Step4Personal v-else-if="currentStep === 4" />
        <Step5Preview
          v-else-if="currentStep === 5"
          :is-generating="isGenerating"
          @generate="handleGenerate"
        />
      </div>
    </main>

    <!-- フッター（ナビゲーション + アクションボタン） -->
    <footer class="app-footer">
      <!-- ステータスメッセージ -->
      <Transition name="fade">
        <div
          v-if="statusMessage"
          class="status-message"
          :class="`status-message--${statusType}`"
        >
          {{ statusMessage }}
        </div>
      </Transition>

      <div class="footer-actions">
        <!-- 前へ -->
        <button
          class="btn btn--ghost"
          :disabled="currentStep <= 1"
          @click="currentStep--"
        >
          ← 前へ
        </button>

        <!-- 保存 -->
        <button
          class="btn btn--secondary"
          :disabled="isSaving"
          @click="handleSave"
        >
          {{ isSaving ? '保存中...' : '設定を保存' }}
        </button>

        <!-- 次へ / 生成 -->
        <button
          v-if="currentStep < 5"
          class="btn btn--primary"
          @click="currentStep++"
        >
          次へ →
        </button>
        <button
          v-else
          class="btn btn--generate"
          :disabled="!projectStore.isValid || isGenerating"
          @click="handleGenerate"
        >
          {{ isGenerating ? '生成中...' : '🚀 エージェントを生成' }}
        </button>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.app-root {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--bg-primary);
  /* 背景にグリッドパターンを追加（サイバー風） */
  background-image:
    linear-gradient(rgba(0, 245, 255, 0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 245, 255, 0.03) 1px, transparent 1px);
  background-size: 40px 40px;
}

.app-main {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
}

.step-container {
  max-width: 800px;
  margin: 0 auto;
}

/* ============================================================
   フッター
   ============================================================ */
.app-footer {
  position: sticky;
  bottom: 0;
  background: rgba(10, 14, 26, 0.95);
  backdrop-filter: blur(8px);
  border-top: var(--border-neon-dim);
  padding: 12px 24px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.footer-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  align-items: center;
}

/* ============================================================
   ボタン
   ============================================================ */
.btn {
  padding: 8px 18px;
  border-radius: var(--radius-md);
  font-size: 13px;
  font-family: inherit;
  font-weight: 500;
  cursor: pointer;
  transition: all var(--transition-fast);
  border: none;
  outline: none;
}
.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn--ghost {
  background: transparent;
  color: var(--text-secondary);
  border: var(--border-neon-dim);
}
.btn--ghost:hover:not(:disabled) {
  color: var(--neon-cyan);
  border-color: rgba(0, 245, 255, 0.4);
}

.btn--secondary {
  background: rgba(191, 95, 255, 0.1);
  color: var(--neon-purple);
  border: 1px solid rgba(191, 95, 255, 0.4);
}
.btn--secondary:hover:not(:disabled) {
  background: rgba(191, 95, 255, 0.2);
  box-shadow: var(--glow-purple);
}

.btn--primary {
  background: rgba(0, 245, 255, 0.1);
  color: var(--neon-cyan);
  border: var(--border-neon-cyan);
}
.btn--primary:hover:not(:disabled) {
  background: rgba(0, 245, 255, 0.2);
  box-shadow: var(--glow-cyan);
}

.btn--generate {
  background: linear-gradient(135deg, rgba(0, 245, 255, 0.15), rgba(191, 95, 255, 0.15));
  color: var(--neon-cyan);
  border: 1px solid rgba(0, 245, 255, 0.5);
  padding: 9px 24px;
  font-size: 14px;
}
.btn--generate:hover:not(:disabled) {
  background: linear-gradient(135deg, rgba(0, 245, 255, 0.25), rgba(191, 95, 255, 0.25));
  box-shadow: var(--glow-cyan);
}

/* ============================================================
   ステータスメッセージ
   ============================================================ */
.status-message {
  text-align: center;
  font-size: 13px;
  padding: 6px 12px;
  border-radius: var(--radius-sm);
}
.status-message--success {
  color: var(--neon-green);
  background: rgba(57, 255, 20, 0.08);
  border: 1px solid rgba(57, 255, 20, 0.3);
}
.status-message--error {
  color: var(--neon-pink);
  background: rgba(255, 45, 120, 0.08);
  border: 1px solid rgba(255, 45, 120, 0.3);
}

/* トランジション */
.fade-enter-active, .fade-leave-active {
  transition: opacity var(--transition-fast);
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
</style>
