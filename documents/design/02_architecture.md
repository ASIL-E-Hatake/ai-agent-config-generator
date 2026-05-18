# 設計書 — アーキテクチャ詳細

## ディレクトリ構成

```
/
├── CLAUDE.md                          # Claude Code 向けプロジェクト概要
├── docker-compose.yml                 # 開発環境コンテナ定義
├── docker/
│   ├── node/Dockerfile                # Node 20 コンテナ
│   └── rust/Dockerfile                # Rust 1.85 + wasm-pack コンテナ
├── make.ps1                           # PowerShell ビルドスクリプト
├── extension/                         # VSCode 拡張機能本体
│   ├── package.json                   # 拡張機能メタデータ・コマンド定義
│   ├── tsconfig.json                  # TypeScript 設定
│   ├── src/
│   │   ├── extension.ts               # エントリポイント・メインロジック
│   │   ├── types.ts                   # 共有型定義
│   │   └── templates/                 # エージェント MD テンプレート
│   │       ├── pm.md
│   │       ├── architect.md
│   │       ├── dba.md
│   │       ├── frontend.md
│   │       ├── backend.md
│   │       ├── batch.md
│   │       ├── reviewer.md
│   │       └── test.md
│   └── webview/                       # Vue.js Webview アプリ
│       ├── index.html                 # Vite エントリ HTML
│       ├── package.json
│       ├── vite.config.ts
│       └── src/
│           ├── main.ts                # Vue アプリ初期化
│           ├── App.vue                # ルートコンポーネント
│           ├── components/
│           │   ├── layout/
│           │   │   ├── AppHeader.vue
│           │   │   ├── AppFooter.vue
│           │   │   └── NeonCard.vue
│           │   ├── common/
│           │   │   ├── NeonInput.vue
│           │   │   ├── NeonToggle.vue
│           │   │   └── NeonCheckbox.vue
│           │   └── steps/
│           │       ├── Step1Project.vue
│           │       ├── Step2Tech.vue
│           │       ├── Step3Agents.vue
│           │       ├── Step4Personal.vue
│           │       └── Step5Preview.vue
│           ├── stores/
│           │   ├── projectConfig.ts   # Pinia: プロジェクト設定
│           │   └── personalConfig.ts  # Pinia: 個人設定
│           └── wasm/
│               ├── index.ts           # Wasm ラッパー
│               └── pkg/               # wasm-pack ビルド成果物
└── wasm/                              # Rust/Wasm ソース
    ├── Cargo.toml
    └── src/
        ├── lib.rs                     # Wasm エクスポート関数
        └── templates/                 # Wasm 組み込みテンプレート
```

---

## コンポーネント詳細

### extension.ts

拡張機能のエントリポイント。VSCode Extension API を通じて以下を管理する。

#### 主要関数

| 関数 | 責務 |
|------|------|
| `activate()` | コマンド登録、Webview パネルのシングルトン管理 |
| `handleReady()` | Webview ロード完了時に既存 JSON 設定を読み込んで送信 |
| `handleSave(config, personal)` | JSON ファイル書き込み + `.gitignore` 更新 |
| `handleGenerate(config, personal)` | 設定保存 → テンプレートバインド → MD ファイル生成 |
| `generateAgentMarkdownFiles(config, personal)` | 有効エージェント分のループ処理 |
| `bindTemplate(template, vars)` | `{{KEY}}` → 値 に置換（Node.js 側実装） |
| `ensureGitignoreEntry(entry)` | `.gitignore` に重複なしで追記 |
| `getWebviewContent(panel, extensionUri)` | Vite ビルド成果物の HTML を生成・CSP 設定 |

#### Content Security Policy

```
default-src 'none';
img-src vscode-resource: https: data:;
script-src 'nonce-{ランダム}';
style-src vscode-resource: 'unsafe-inline';
font-src vscode-resource:;
```

nonce をランダム生成しスクリプトタグに付与することで、外部スクリプトの実行を防止する。

---

### types.ts

Extension と Webview 間で共有する型定義ファイル。

#### データモデル

```
AgentConfig                 ← 設定ファイル全体のスキーマ
  ├── schemaVersion: string
  ├── project: ProjectInfo
  │   ├── name: string
  │   ├── description: string
  │   ├── artifacts: ArtifactType[]
  │   ├── languages: LanguageConfig[]
  │   │   ├── id, label, version: string
  │   │   └── frameworks: string[]
  │   ├── databases: DatabaseConfig[]
  │   │   ├── type, version: string
  │   │   └── orm?: string
  │   ├── infrastructure: string[]
  │   ├── testFrameworks: string[]
  │   └── codingStandards: string[]
  ├── agents: AgentRoleConfig[]
  │   ├── role: AgentRole
  │   ├── enabled: boolean
  │   ├── name: string
  │   └── additionalInstructions?: string
  ├── orchestrationMode: 'centralized' | 'mesh' | 'hybrid'
  └── options: RecommendedOptions
      ├── enableWorkLog: boolean
      ├── enableTodoTracking: boolean
      ├── enableMandatoryReview: boolean
      └── enableSecurityCheck: boolean

PersonalConfig              ← 個人設定ファイルのスキーマ
  └── personalities: AgentPersonality[]
      ├── role: AgentRole
      ├── speakingStyle?: string
      ├── personality?: string
      └── privateInstructions?: string
```

#### メッセージプロトコル

```typescript
// Webview → Extension
type WebviewMessage =
  | { type: 'ready' }
  | { type: 'save'; config: AgentConfig; personal: PersonalConfig }
  | { type: 'generate'; config: AgentConfig; personal: PersonalConfig }

// Extension → Webview
type ExtensionMessage =
  | { type: 'init'; config: AgentConfig | null; personal: PersonalConfig | null }
  | { type: 'saveResult'; success: boolean; configPath?: string; personalPath?: string }
  | { type: 'generateResult'; success: boolean; generatedFiles?: string[]; error?: string }
  | { type: 'error'; message: string }
```

---

### Vue コンポーネント構成

```
App.vue
├── AppHeader.vue       ステップタブナビゲーション (1-5)
├── [Step コンポーネント] currentStep に応じてスイッチ
│   ├── Step1Project.vue  プロジェクト名・概要・成果物
│   ├── Step2Tech.vue     言語・DB・インフラ・テストFW・規約
│   ├── Step3Agents.vue   エージェント選択・連携方式・オプション
│   ├── Step4Personal.vue キャラクター設定（口調・人柄・非公開指示）
│   └── Step5Preview.vue  確認サマリ・生成ボタン
└── AppFooter.vue       前へ/次へ/保存/生成 ボタン + ステータス表示
```

#### 共通コンポーネント

| コンポーネント | 役割 |
|--------------|------|
| `NeonCard.vue` | タイトルとアクセントカラーを持つカードコンテナ |
| `NeonInput.vue` | ネオンスタイルのテキスト入力 |
| `NeonToggle.vue` | ON/OFF スライドトグル |
| `NeonCheckbox.vue` | チェックボックス |

---

### Pinia ストア

#### projectConfigStore

| 種別 | 名称 | 説明 |
|------|------|------|
| State | `project` | `ProjectInfo` — プロジェクト基本情報 |
| State | `agents` | `AgentRoleConfig[]` — 8 ロールの設定 |
| State | `orchestrationMode` | `'centralized' \| 'mesh' \| 'hybrid'` |
| State | `options` | `RecommendedOptions` — 4 オプション |
| State | `validationErrors` | `string[]` — Wasm バリデーション結果 |
| Getter | `config` | `AgentConfig` 形式で全設定を返す |
| Getter | `enabledAgents` | `enabled === true` のエージェントのみ |
| Getter | `isValid` | 必須項目がすべて満たされているか |
| Action | `initFromConfig()` | 保存済み設定からストアを初期化 |
| Action | `toggleAgent()` | ロールの有効/無効を切り替え |

デフォルト有効エージェント: `pm`, `architect`, `reviewer`, `test`

#### personalConfigStore

| 種別 | 名称 | 説明 |
|------|------|------|
| State | `personalities` | `AgentPersonality[]` — 全ロールのキャラ設定 |
| Getter | `config` | `PersonalConfig` 形式で返す |
| Action | `getPersonality(role)` | 指定ロールの設定を取得 |
| Action | `updatePersonality(role, updates)` | 指定ロールの属性を更新 |
| Action | `initFromConfig()` | 保存済み設定から初期化 |

---

### Wasm モジュール (lib.rs)

#### エクスポート関数

```rust
// バリデーション
#[wasm_bindgen]
pub fn validate_config(config_json: &str) -> String
// 戻り値: { "valid": bool, "errors": [string] }

// Markdown ファイル生成（プレビュー用）
#[wasm_bindgen]
pub fn generate_markdown_files(config_json: &str) -> String
// 戻り値: { "ok": bool, "files": [{ "path": string, "content": string }] }
```

#### テンプレートバインド実装

正規表現を使わず手動パースで `{{VAR}}` を置換する（Wasm バイナリサイズ最小化のため）。

```rust
fn bind_template(template: &str, vars: &HashMap<String, String>) -> String {
    // {{ を検出 → 変数名を読取 → }} を確認 → マップから値取得 → 置換
    // 未定義変数は空文字列に置換
}
```

#### バリデーションルール

| チェック項目 | 条件 |
|------------|------|
| プロジェクト名 | 空文字 または 100 文字超 |
| プロジェクト概要 | 空文字 または 2000 文字超 |
| 成果物 | 0 件 |
| 使用言語 | 0 件 |
| 有効エージェント | 0 件 |
| スキーマバージョン | 空文字 |
| 言語エントリ | label が空文字 |
| DB エントリ | type が空文字 |

---

### テンプレートシステム

#### テンプレート変数一覧

| 変数 | 内容 |
|------|------|
| `{{PROJECT_NAME}}` | プロジェクト名 |
| `{{PROJECT_DESCRIPTION}}` | プロジェクト概要 |
| `{{ARTIFACTS}}` | 成果物（日本語化済みカンマ区切り） |
| `{{LANGUAGES}}` | 言語リスト（`- 言語名 バージョン (FW1, FW2)` 形式） |
| `{{DATABASES}}` | DB リスト（`- DB名 バージョン / ORM` 形式） |
| `{{INFRASTRUCTURE}}` | インフラ（カンマ区切り） |
| `{{TEST_FRAMEWORKS}}` | テスト FW（カンマ区切り） |
| `{{CODING_STANDARDS}}` | 規約（カンマ区切り） |
| `{{AGENT_NAME}}` | エージェント表示名 |
| `{{AGENT_ROLE}}` | ロール ID（pm / architect 等） |
| `{{ORCHESTRATION_MODE}}` | 連携方式（日本語化済み） |
| `{{OPTION_RULES}}` | 有効オプションのルール文 |
| `{{ADDITIONAL_INSTRUCTIONS}}` | ユーザー追加指示 |
| `{{SPEAKING_STYLE}}` | 口調（個人設定） |
| `{{PERSONALITY}}` | 人柄（個人設定） |
| `{{PRIVATE_INSTRUCTIONS}}` | 非公開指示（個人設定） |

#### テンプレートの二重管理

テンプレートは `extension/src/templates/` と `wasm/src/templates/` の両方に存在する。

| 場所 | 使用タイミング |
|------|--------------|
| `extension/src/templates/` | 実際のファイル生成（Node.js 側、`fs.readFileSync` 相当） |
| `wasm/src/templates/` | Webview でのプレビュー表示（`include_str!` でバイナリ埋め込み） |
