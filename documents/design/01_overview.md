# 設計書 — システム概要

## 目的

本拡張機能は、Claude Code のマルチエージェント開発環境を VSCode 上から簡単にセットアップするためのツールです。プロジェクト情報・技術スタック・エージェント構成を 5 ステップのウィザードで入力し、Claude Code が読み込む `.claude/agents/*.md` などの設定ファイルを自動生成します。

---

## システム全体像

```
┌──────────────────────────────────────────────────────────────┐
│  VSCode UI                                                   │
│  コマンド: "AI Agent Config: 設定ファイルを生成"             │
└──────────────────────┬───────────────────────────────────────┘
                       │
       ┌───────────────▼──────────────────────┐
       │  extension.ts  (Node.js / Extension)  │
       │  ・WebviewPanel 管理                  │
       │  ・ファイル I/O (VSCode FS API)       │
       │  ・テンプレートバインド               │
       │  ・メッセージングハブ                 │
       └───────┬──────────────────┬────────────┘
               │ postMessage      │ onDidReceiveMessage
               ▼                  ▲
┌──────────────────────────────────────────────────────────────┐
│  Webview  (Vue 3 SPA / Vite ビルド)                         │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  App.vue  — ステップナビゲーション                    │   │
│  │  Step1: プロジェクト基本情報                          │   │
│  │  Step2: 技術スタック                                  │   │
│  │  Step3: エージェント構成・オプション                  │   │
│  │  Step4: 個人キャラクター設定                          │   │
│  │  Step5: プレビュー・生成                              │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌──────────────────┐  ┌────────────────────────────────┐   │
│  │  Pinia Stores    │  │  Wasm モジュール (Rust)        │   │
│  │  projectConfig   │  │  ・validate_config()           │   │
│  │  personalConfig  │  │  ・generate_markdown_files()   │   │
│  └──────────────────┘  └────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────┘
               │ 生成ファイル
               ▼
┌──────────────────────────────────────────────────────────────┐
│  ワークスペース (プロジェクトフォルダ)                       │
│  .vscode/ai-agent-config.json    ← チーム共有設定            │
│  .vscode/ai-agent-personal.json  ← 個人設定 (.gitignore 対象)│
│  .claude/agents/pm.md            ← エージェント定義 MD       │
│  .claude/agents/architect.md                                 │
│  .claude/agents/...（有効なエージェント分）                  │
└──────────────────────────────────────────────────────────────┘
```

---

## 技術スタック

| レイヤー | 技術 | バージョン |
|---------|------|-----------|
| VSCode 拡張機能本体 | TypeScript + VSCode Extension API | TypeScript 5.x, VSCode ^1.85.0 |
| UI (Webview) | Vue 3 + Composition API + Pinia | Vue 3.x, Pinia 2.x |
| ビルドツール | Vite 5 | 5.x |
| 重処理エンジン | Rust → WebAssembly (wasm-pack) | Rust 1.85, wasm-bindgen 0.2 |
| 開発環境 | Docker Compose | Node 20, Rust 1.85 |

---

## 設計方針

### 1. ファイル生成は AI 不使用・テンプレートバインド方式

外部 AI API への依存をなくし、オフライン・スタンドアロンで動作する。 `{{変数名}}` 形式のプレースホルダーをプロジェクト情報で置換するシンプルな方式を採用。

### 2. 設定の二層構造

| ファイル | 用途 | Git 管理 |
|---------|------|---------|
| `.vscode/ai-agent-config.json` | プロジェクト共有設定（技術スタック・エージェント構成） | ✅ 対象 |
| `.vscode/ai-agent-personal.json` | 個人設定（キャラクター・口調） | ❌ .gitignore 自動追記 |

### 3. Wasm による処理分離

バリデーションとテンプレート生成ロジックを Rust/Wasm に集約することで、Extension 側と Webview 側の両方から同一ロジックを利用できる構造にしている。Wasm が未ロードの場合は TypeScript フォールバックで動作継続する。

### 4. シングルトン Webview パネル

複数パネルの同時表示を防止し、設定の競合・UI の混乱を回避する。既存パネルが開いている場合は前面表示のみ行う。

---

## 生成されるファイル一覧

| ファイル | 説明 | 常に生成 |
|---------|------|---------|
| `.vscode/ai-agent-config.json` | 全体設定 JSON | ✅ |
| `.vscode/ai-agent-personal.json` | 個人設定 JSON | ✅ |
| `.claude/agents/pm.md` | PM エージェント定義 | 有効時のみ |
| `.claude/agents/architect.md` | アーキテクト定義 | 有効時のみ |
| `.claude/agents/dba.md` | DBA 定義 | 有効時のみ |
| `.claude/agents/frontend.md` | フロントエンド定義 | 有効時のみ |
| `.claude/agents/backend.md` | バックエンド定義 | 有効時のみ |
| `.claude/agents/batch.md` | バッチ定義 | 有効時のみ |
| `.claude/agents/reviewer.md` | レビュアー定義 | 有効時のみ |
| `.claude/agents/test.md` | テストエンジニア定義 | 有効時のみ |
