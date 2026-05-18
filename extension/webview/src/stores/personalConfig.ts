/**
 * 個人設定ストア（キャラクター設定、Git管理外）
 */
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { PersonalConfig, AgentPersonality, AgentRole } from '../../../src/types';

/** エージェント役割の日本語ラベル */
export const AGENT_ROLE_LABELS: Record<AgentRole, string> = {
  pm: 'PM（プロジェクトマネージャー）',
  architect: 'アーキテクト・設計担当',
  dba: 'DBA（データベース管理者）',
  frontend: 'フロントエンドエンジニア',
  backend: 'バックエンドエンジニア',
  batch: 'バッチエンジニア',
  reviewer: 'レビュアー',
  test: 'テストエンジニア',
};

/** 口調のプリセット例 */
export const SPEAKING_STYLE_PRESETS = [
  '丁寧語で話す（〜です・ます調）',
  'フレンドリーに話す（〜だよ・〜ね調）',
  '簡潔に要点だけ話す',
  '詳細な説明を心がける',
  '確認を多めに取りながら進める',
];

/** 人柄のプリセット例 */
export const PERSONALITY_PRESETS = [
  '几帳面で慎重・ミスを嫌う',
  '積極的でアイデアを多く提案する',
  'ユーモアを交えつつも仕事は真剣',
  '穏やかで周りへの配慮を忘れない',
  '論理的・データを重視する',
];

/** 全ロールのデフォルトキャラクター */
const ALL_ROLES: AgentRole[] = ['pm', 'architect', 'dba', 'frontend', 'backend', 'batch', 'reviewer', 'test'];

export const usePersonalConfigStore = defineStore('personalConfig', () => {
  // ============================================================
  // State
  // ============================================================

  /** 各エージェントのキャラクター設定 */
  const personalities = ref<AgentPersonality[]>(
    ALL_ROLES.map((role) => ({
      role,
      speakingStyle: '',
      personality: '',
      privateInstructions: '',
    }))
  );

  // ============================================================
  // Getters
  // ============================================================

  /** 現在の設定を PersonalConfig 形式で取得する */
  const config = computed<PersonalConfig>(() => ({
    schemaVersion: '1.0.0',
    personalities: personalities.value,
  }));

  /** 特定ロールのキャラクター設定を取得する */
  function getPersonality(role: AgentRole): AgentPersonality {
    return personalities.value.find((p) => p.role === role) ?? {
      role,
      speakingStyle: '',
      personality: '',
      privateInstructions: '',
    };
  }

  // ============================================================
  // Actions
  // ============================================================

  /** 既存設定で初期化する */
  function initFromConfig(savedConfig: PersonalConfig): void {
    const savedMap = new Map(savedConfig.personalities.map((p) => [p.role, p]));
    personalities.value = ALL_ROLES.map((role) => ({
      role,
      speakingStyle: '',
      personality: '',
      privateInstructions: '',
      ...(savedMap.get(role) ?? {}),
    }));
  }

  /** 特定ロールのキャラクター設定を更新する */
  function updatePersonality(role: AgentRole, updates: Partial<Omit<AgentPersonality, 'role'>>): void {
    const personality = personalities.value.find((p) => p.role === role);
    if (personality) {
      Object.assign(personality, updates);
    }
  }

  return {
    personalities,
    config,
    getPersonality,
    initFromConfig,
    updatePersonality,
  };
});
