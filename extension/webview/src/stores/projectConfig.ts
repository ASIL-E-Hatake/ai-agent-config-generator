/**
 * プロジェクト設定ストア（チーム共有設定）
 * Piniaを使ってAgentConfigの状態を管理する
 */
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { AgentConfig, AgentRoleConfig, AgentRole, ProjectInfo, RecommendedOptions } from '../../../src/types';

/** デフォルトのエージェントロール設定 */
const DEFAULT_AGENTS: AgentRoleConfig[] = [
  { role: 'pm', enabled: true, name: 'PMエージェント', additionalInstructions: '' },
  { role: 'architect', enabled: true, name: 'アーキテクト', additionalInstructions: '' },
  { role: 'dba', enabled: false, name: 'DBAエージェント', additionalInstructions: '' },
  { role: 'frontend', enabled: false, name: 'フロントエンドエンジニア', additionalInstructions: '' },
  { role: 'backend', enabled: false, name: 'バックエンドエンジニア', additionalInstructions: '' },
  { role: 'batch', enabled: false, name: 'バッチエンジニア', additionalInstructions: '' },
  { role: 'reviewer', enabled: true, name: 'レビュアー', additionalInstructions: '' },
  { role: 'test', enabled: true, name: 'テストエンジニア', additionalInstructions: '' },
];

/** デフォルトのプロジェクト情報 */
const DEFAULT_PROJECT: ProjectInfo = {
  name: '',
  description: '',
  artifacts: [],
  languages: [],
  databases: [],
  infrastructure: [],
  testFrameworks: [],
  codingStandards: [],
};

/** デフォルトの推奨オプション（ユーザー選択を反映） */
const DEFAULT_OPTIONS: RecommendedOptions = {
  enableWorkLog: true,
  enableTodoTracking: true,
  enableMandatoryReview: true,
  enableSecurityCheck: false,
};

export const useProjectConfigStore = defineStore('projectConfig', () => {
  // ============================================================
  // State
  // ============================================================

  const project = ref<ProjectInfo>({ ...DEFAULT_PROJECT });
  const agents = ref<AgentRoleConfig[]>(DEFAULT_AGENTS.map((a) => ({ ...a })));
  const orchestrationMode = ref<AgentConfig['orchestrationMode']>('hybrid');
  const options = ref<RecommendedOptions>({ ...DEFAULT_OPTIONS });

  /** バリデーションエラー（Wasmからの結果を格納） */
  const validationErrors = ref<string[]>([]);

  // ============================================================
  // Getters
  // ============================================================

  /** 現在の設定を AgentConfig 形式で取得する */
  const config = computed<AgentConfig>(() => ({
    schemaVersion: '1.0.0',
    project: project.value,
    agents: agents.value,
    orchestrationMode: orchestrationMode.value,
    options: options.value,
  }));

  /** 有効なエージェントの一覧 */
  const enabledAgents = computed(() => agents.value.filter((a) => a.enabled));

  /** 設定が有効かどうか（最低限のバリデーション） */
  const isValid = computed(
    () =>
      project.value.name.trim().length > 0 &&
      project.value.description.trim().length > 0 &&
      project.value.artifacts.length > 0 &&
      project.value.languages.length > 0 &&
      enabledAgents.value.length > 0 &&
      validationErrors.value.length === 0
  );

  // ============================================================
  // Actions
  // ============================================================

  /** 既存設定で初期化する（設定ファイル読み込み時に使用） */
  function initFromConfig(savedConfig: AgentConfig): void {
    project.value = { ...savedConfig.project };
    // 保存済みの設定にないロールはデフォルト値で補完する
    const savedRoles = new Map(savedConfig.agents.map((a) => [a.role, a]));
    agents.value = DEFAULT_AGENTS.map((defaultAgent) => ({
      ...defaultAgent,
      ...(savedRoles.get(defaultAgent.role) ?? {}),
    }));
    orchestrationMode.value = savedConfig.orchestrationMode;
    options.value = { ...DEFAULT_OPTIONS, ...savedConfig.options };
  }

  /** エージェントの有効/無効を切り替える */
  function toggleAgent(role: AgentRole, enabled: boolean): void {
    const agent = agents.value.find((a) => a.role === role);
    if (agent) {
      agent.enabled = enabled;
    }
  }

  /** バリデーションエラーを更新する（Wasmからの結果を受け取る） */
  function setValidationErrors(errors: string[]): void {
    validationErrors.value = errors;
  }

  /** 設定をリセットする */
  function reset(): void {
    project.value = { ...DEFAULT_PROJECT };
    agents.value = DEFAULT_AGENTS.map((a) => ({ ...a }));
    orchestrationMode.value = 'hybrid';
    options.value = { ...DEFAULT_OPTIONS };
    validationErrors.value = [];
  }

  return {
    project,
    agents,
    orchestrationMode,
    options,
    validationErrors,
    config,
    enabledAgents,
    isValid,
    initFromConfig,
    toggleAgent,
    setValidationErrors,
    reset,
  };
});
