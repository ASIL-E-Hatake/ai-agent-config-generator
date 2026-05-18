/**
 * 拡張機能全体で共有する型定義
 * Webview ↔ Extension 間のメッセージングプロトコルもここで定義する
 */

// ============================================================
// プロジェクト設定（チーム共有・Git管理対象）
// ============================================================

/** プロジェクトで使用する技術カテゴリ */
export type TechCategory =
  | 'web-frontend'
  | 'web-backend'
  | 'mobile'
  | 'batch'
  | 'database'
  | 'infrastructure'
  | 'ai-ml';

/** 成果物の種類 */
export type ArtifactType = 'web-api' | 'web-ui' | 'batch' | 'mobile-app' | 'cli' | 'library';

/** プログラミング言語 */
export interface LanguageConfig {
  /** 言語識別子（例: "typescript", "java", "python"） */
  id: string;
  /** 表示名 */
  label: string;
  /** バージョン（例: "5.3", "21", "3.12"） */
  version: string;
  /** フレームワーク・ライブラリ（例: ["react", "next.js"]） */
  frameworks: string[];
}

/** データベース設定 */
export interface DatabaseConfig {
  /** DB種別（例: "postgresql", "mysql", "mongodb"） */
  type: string;
  /** バージョン */
  version: string;
  /** ORM/クエリビルダー（例: "prisma", "typeorm"） */
  orm?: string;
}

/** プロジェクト基本情報 */
export interface ProjectInfo {
  /** プロジェクト名 */
  name: string;
  /** プロジェクト概要（300文字以内推奨） */
  description: string;
  /** 成果物の種類（複数可） */
  artifacts: ArtifactType[];
  /** 使用言語と設定 */
  languages: LanguageConfig[];
  /** データベース設定（DBを使う場合） */
  databases: DatabaseConfig[];
  /** インフラ・クラウド（例: ["aws", "docker", "kubernetes"]） */
  infrastructure: string[];
  /** テストフレームワーク（例: ["vitest", "jest", "playwright"]） */
  testFrameworks: string[];
  /** コーディング規約（例: "eslint-airbnb", "google-style"） */
  codingStandards: string[];
}

/** エージェント役割の定義 */
export interface AgentRoleConfig {
  /** エージェント役割ID */
  role: AgentRole;
  /** このロールを生成するか */
  enabled: boolean;
  /** エージェント名（表示名） */
  name: string;
  /** 追加の特記事項（カスタム指示など） */
  additionalInstructions: string;
}

/** 利用可能なエージェント役割 */
export type AgentRole =
  | 'pm'
  | 'architect'
  | 'dba'
  | 'frontend'
  | 'backend'
  | 'batch'
  | 'reviewer'
  | 'test';

/** 推奨オプションの設定 */
export interface RecommendedOptions {
  /** 作業ログ自動記録を有効にする */
  enableWorkLog: boolean;
  /** TODO/FIXME管理を有効にする */
  enableTodoTracking: boolean;
  /** 差分レビュー必須化を有効にする */
  enableMandatoryReview: boolean;
  /** セキュリティチェックを有効にする（将来拡張用） */
  enableSecurityCheck: boolean;
}

/** プロジェクト設定（チーム共有） */
export interface AgentConfig {
  /** スキーマバージョン（設定ファイル互換性管理用） */
  schemaVersion: string;
  /** プロジェクト情報 */
  project: ProjectInfo;
  /** 有効にするエージェントロール */
  agents: AgentRoleConfig[];
  /** エージェント連携方式 */
  orchestrationMode: 'centralized' | 'mesh' | 'hybrid';
  /** 推奨オプション */
  options: RecommendedOptions;
}

// ============================================================
// 個人設定（Git管理外・.gitignore対象）
// ============================================================

/** エージェントのキャラクター設定 */
export interface AgentPersonality {
  /** 対象エージェント役割 */
  role: AgentRole;
  /** 口調・話し方（例: "丁寧語で話す", "フレンドリーに接する"） */
  speakingStyle: string;
  /** 人柄・キャラクター（例: "几帳面で慎重", "積極的にアイデアを出す"） */
  personality: string;
  /** 追加の個人向け指示 */
  privateInstructions: string;
}

/** 個人設定（キャラクター等、Git管理外） */
export interface PersonalConfig {
  /** スキーマバージョン */
  schemaVersion: string;
  /** 各エージェントのキャラクター設定 */
  personalities: AgentPersonality[];
}

// ============================================================
// Webview ↔ Extension メッセージングプロトコル
// ============================================================

/** Extension → Webview へのメッセージ */
export type ExtensionMessage =
  | {
      type: 'init';
      /** 既存の設定（新規の場合はnull） */
      config: AgentConfig | null;
      /** 既存の個人設定（新規の場合はnull） */
      personal: PersonalConfig | null;
    }
  | {
      type: 'saveResult';
      success: boolean;
      /** 保存先のパス（成功時） */
      configPath?: string;
      personalPath?: string;
    }
  | {
      type: 'generateResult';
      success: boolean;
      /** 生成されたファイルのパス一覧（成功時） */
      generatedFiles?: string[];
      error?: string;
    }
  | {
      type: 'error';
      message: string;
    };

/** Webview → Extension へのメッセージ */
export type WebviewMessage =
  | {
      type: 'ready';
    }
  | {
      type: 'save';
      config: AgentConfig;
      personal: PersonalConfig;
    }
  | {
      type: 'generate';
      config: AgentConfig;
      personal: PersonalConfig;
    };
