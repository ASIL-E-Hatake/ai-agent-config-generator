# AI Agent Config Generator

Claude Code のマルチエージェント開発環境を VSCode 上からかんたんにセットアップできる拡張機能です。

プロジェクトの情報を 5 ステップのウィザードで入力するだけで、Claude Code が読み込む `.claude/agents/*.md` などの設定ファイルをテンプレートバインド方式（AI 不使用）で自動生成します。

---

## 目次

- [機能概要](#機能概要)
- [動作環境・前提条件](#動作環境前提条件)
- [開発環境のセットアップ](#開発環境のセットアップ)
- [make.ps1 コマンドリファレンス](#makeps1-コマンドリファレンス)
- [ビルドと配布](#ビルドと配布)
- [プロジェクト構成](#プロジェクト構成)
- [Claude Code で機能を拡張する](#claude-code-で機能を拡張する)
- [アーキテクチャ概要](#アーキテクチャ概要)
- [ドキュメント](#ドキュメント)
- [コントリビューション](#コントリビューション)

---

## 機能概要

- **ウィザード形式 UI** — 5 ステップでプロジェクト情報を入力
- **8 種類のエージェントロール** — PM / アーキテクト / DBA / フロントエンド / バックエンド / バッチ / レビュアー / テストエンジニア
- **チーム設定・個人設定の分離** — 共有設定は Git 管理、キャラクター設定は `.gitignore` 自動追記
- **オフライン動作** — 外部 AI API 不使用・テンプレートバインド方式
- **Rust/WebAssembly による高速バリデーション**

---

## 動作環境・前提条件

### 必須

| ツール | バージョン | 確認コマンド |
|--------|-----------|-------------|
| Windows 10/11 | — | — |
| PowerShell | 5.1 以上 | `$PSVersionTable.PSVersion` |
| Docker Desktop | 4.x 以上 | `docker --version` |
| Git | 2.x 以上 | `git --version` |
| VSCode | 1.85.0 以上 | `code --version` |

> **Rust・Node.js のローカルインストールは不要です。** ビルドはすべて Docker コンテナ内で実行されます。

### Docker Desktop の設定確認

Docker Desktop を起動してから以下で動作確認してください。

```powershell
docker info
docker compose version
```

両方のコマンドがエラーなく返ってくれば準備完了です。

---

## 開発環境のセットアップ

### 1. リポジトリをクローン

```powershell
git clone <このリポジトリの URL>
cd <リポジトリ名>
```

### 2. Docker コンテナを起動

```powershell
.\make.ps1 up
```

初回は Docker イメージのビルドが走るため 5〜10 分ほどかかります。

以下のコンテナが起動します:
- `node` — Node 20 + npm（Webview ビルド・Extension コンパイル用）
- `rust` — Rust 1.85 + wasm-pack（Wasm ビルド用）

### 3. npm パッケージをインストール

```powershell
.\make.ps1 install
```

`extension/` と `extension/webview/` の両方の `node_modules` がインストールされます。

### 4. フルビルドを実行

```powershell
.\make.ps1 build
```

Wasm → Webview → Extension の順にビルドされます。成功すると以下が生成されます:

- `extension/webview/src/wasm/pkg/` — Wasm バイナリ・JS グルーコード
- `extension/webview/dist/` — Vite ビルド成果物
- `extension/out/` — TypeScript コンパイル後の JS

### 5. 動作確認

VSCode でこのリポジトリを開き、`F5` を押すと拡張機能デバッグモードが起動します（`extension/` フォルダに `.vscode/launch.json` があれば自動認識されます）。

---

## make.ps1 コマンドリファレンス

すべてのコマンドはリポジトリルートで実行してください。

```powershell
.\make.ps1 <コマンド>
```

### Docker 操作

| コマンド | 説明 |
|---------|------|
| `.\make.ps1 up` | Docker コンテナをバックグラウンドで起動 |
| `.\make.ps1 down` | コンテナを停止・削除 |
| `.\make.ps1 ps` | コンテナの起動状態を確認 |
| `.\make.ps1 logs` | コンテナのログをリアルタイム表示（`Ctrl+C` で終了） |

### セットアップ

| コマンド | 説明 |
|---------|------|
| `.\make.ps1 install` | npm パッケージのインストール（初回・package.json 変更後） |

### ビルド

| コマンド | 説明 | 実行時間（目安） |
|---------|------|---------------|
| `.\make.ps1 build` | Wasm + Webview + Extension を一括ビルド | 初回: 3〜5 分 / 2 回目以降: 30 秒 |
| `.\make.ps1 build-wasm` | Rust/Wasm のみビルド | 初回: 2〜3 分 / 2 回目以降: 数秒 |
| `.\make.ps1 build-webview` | Vue/Vite のみビルド | 5〜10 秒 |
| `.\make.ps1 build-ext` | TypeScript のみコンパイル | 5〜10 秒 |

> **ヒント:** Wasm を変更した場合は `build-wasm` → `build-webview`、Vue を変更した場合は `build-webview`、Extension ロジックのみ変更した場合は `build-ext` だけ実行すると高速です。

### 開発サーバー

| コマンド | 説明 |
|---------|------|
| `.\make.ps1 dev` | Webview のホットリロード開発サーバーを起動（`http://localhost:5173`） |

> `dev` モードでは VSCode Webview の postMessage 通信は動作しません。UI の見た目確認のみに使用してください。

### テスト

| コマンド | 説明 |
|---------|------|
| `.\make.ps1 test` | Rust ユニットテスト + Extension テストを実行 |

### パッケージング・配布

| コマンド | 説明 |
|---------|------|
| `.\make.ps1 package` | フルビルド後 `.vsix` ファイルを生成 |

### コンテナシェル

| コマンド | 説明 |
|---------|------|
| `.\make.ps1 shell-node` | Node コンテナの bash に入る（`npm` 等を直接実行したい場合） |
| `.\make.ps1 shell-rust` | Rust コンテナの bash に入る（`cargo` 等を直接実行したい場合） |

---

## ビルドと配布

### .vsix ファイルの生成

```powershell
.\make.ps1 package
```

`extension/ai-agent-config-generator-{バージョン}.vsix` が生成されます。

### インストール方法（受け取った側）

```powershell
# コマンドラインから
code --install-extension ai-agent-config-generator-0.1.0.vsix

# または VSCode の拡張機能パネル → 「...」→ 「VSIX からインストール...」
```

### バージョンを上げる場合

`extension/package.json` の `"version"` フィールドを編集してから `.\make.ps1 package` を実行してください。

---

## プロジェクト構成

```
/
├── README.md                          # このファイル
├── CONTRIBUTING.md                    # コントリビューションガイド
├── CLAUDE.md                          # Claude Code 向けプロジェクト概要
├── make.ps1                           # PowerShell ビルドスクリプト
├── docker-compose.yml                 # 開発環境コンテナ定義
├── docker/
│   ├── node/Dockerfile                # Node 20 イメージ定義
│   └── rust/Dockerfile                # Rust 1.85 + wasm-pack イメージ定義
├── extension/                         # VSCode 拡張機能本体
│   ├── README.md                      # 拡張機能の説明（VSCode パネル表示用）
│   ├── package.json                   # 拡張機能メタデータ・コマンド定義
│   ├── src/
│   │   ├── extension.ts               # メインロジック（Webview 管理・ファイル I/O）
│   │   ├── types.ts                   # Extension/Webview 共有型定義
│   │   └── templates/                 # エージェント MD テンプレート（8 種）
│   └── webview/                       # Vue 3 SPA（Vite ビルド）
│       ├── src/
│       │   ├── App.vue                # ルートコンポーネント
│       │   ├── stores/                # Pinia ストア
│       │   ├── components/steps/      # Step1〜Step5 コンポーネント
│       │   └── wasm/                  # Wasm ラッパー
│       └── vite.config.ts
├── wasm/                              # Rust/Wasm ソース
│   ├── Cargo.toml
│   └── src/lib.rs                     # バリデーション・テンプレートバインドロジック
└── documents/
    ├── design/                        # 設計書
    └── manual/                        # ユーザーマニュアル
```

---

## Claude Code で機能を拡張する

このリポジトリは Claude Code でのマルチエージェント開発に対応しています。`.claude/agents/` に各担当エージェントの定義が入っており、タスクに応じて最適なエージェントを呼び出せます。

### 利用可能なエージェント

| エージェント | 呼び出し名 | 担当領域 |
|------------|-----------|---------|
| PM | `@pm` | タスク整理・進捗管理・全体調整 |
| アーキテクト | `@architect` | 設計判断・技術選定 |
| フロントエンド開発 | `@frontend-dev` | Vue コンポーネント・Webview UI |
| Rust/Wasm 開発 | `@rust-dev` | Rust ロジック・Wasm ビルド |
| VSCode 拡張機能開発 | `@vscode-ext-dev` | extension.ts・VSCode API |
| レビュアー | `@reviewer` | コードレビュー・品質確認 |

### 具体的な指示例

以下のような指示を Claude Code のチャットに入力することで、各エージェントに作業を依頼できます。

---

#### 新しいエージェントロールを追加する

```
@architect
新しいエージェントロール「セキュリティエンジニア（security）」を追加したい。
types.ts の AgentRole 型への追加、テンプレートファイルの作成、
Step3Agents.vue へのカード追加まで設計してほしい。
```

```
@frontend-dev
Step3Agents.vue にセキュリティエンジニアのエージェントカードを追加してほしい。
他のカードと同じスタイル・構造に揃えること。
アーキテクトの設計（会話ログ参照）に従って実装してほしい。
```

---

#### テンプレートに新しい変数を追加する

```
@rust-dev
wasm/src/lib.rs の build_template_vars 関数に新しい変数 {{TEAM_SIZE}} を追加してほしい。
config.project.teamSize（number 型）をフォーマットして返すこと。
テストも追加してほしい。
```

```
@vscode-ext-dev
extension.ts の bindTemplate で使われる変数マップに TEAM_SIZE を追加してほしい。
wasm 側と同じ出力形式にすること（documents/design/02_architecture.md 参照）。
```

---

#### 新しいオプションを追加する

```
@architect
推奨オプションに「ドキュメント自動生成」を追加したい。
types.ts の RecommendedOptions・各テンプレートへの挿入内容・
Step3 の UI を含めた変更範囲を洗い出して設計してほしい。
```

---

#### バリデーションルールを追加する

```
@rust-dev
wasm/src/lib.rs の validate_config 関数に以下のルールを追加してほしい。
- プロジェクト名に使えない文字（< > : " / \ | ? *）が含まれる場合はエラー
- 言語のバージョン文字列が空の場合は警告（エラーではない）
既存のテストを壊さないよう、テストも追加してほしい。
```

---

#### UI コンポーネントを変更する

```
@frontend-dev
Step2Tech.vue の言語プリセットに「Dart 3.3 (Flutter 3.19)」を追加してほしい。
LANG_PRESETS 配列に追加するだけでよい。
```

---

#### テンプレートファイルを修正する

```
@vscode-ext-dev
extension/src/templates/reviewer.md を修正してほしい。
「行動規範」セクションに以下のルールを追加してほしい：
- レビューコメントには必ず「提案」「要修正」「確認」のいずれかのラベルをつけること
wasm/src/templates/reviewer.md も同様に修正してほしい（2 ファイル同期）。
```

---

#### リファクタリング・品質改善

```
@reviewer
extension/src/extension.ts 全体をレビューしてほしい。
特に以下の観点で確認してほしい：
1. エラーハンドリングの漏れ
2. VSCode FS API の非推奨な使い方
3. メッセージングプロトコルの型安全性
指摘事項をリストアップしてほしい（修正は別途依頼する）。
```

---

#### 複数エージェントを連携させる（大きな機能追加）

```
@pm
新機能「設定エクスポート（JSON/YAML 形式でダウンロード）」を追加したい。
実装範囲の整理・タスク分割・各エージェントへの依頼を行ってほしい。
```

> PM エージェントが全体を整理したうえで @architect・@frontend-dev・@vscode-ext-dev に指示を出す流れになります。

---

### Claude Code でこのプロジェクトを開始する手順

1. VSCode でリポジトリを開く
2. Claude Code を起動（`Ctrl+Shift+P` → `Claude: Open`）
3. まず CLAUDE.md を読み込ませる:
   ```
   CLAUDE.md を読んで、このプロジェクトの概要を把握してほしい
   ```
4. 作業したいタスクを伝える（上記の指示例を参考に）

---

## アーキテクチャ概要

```
┌──────────────────────────────────────────────────────────────┐
│  VSCode Extension (extension.ts / Node.js)                  │
│  ・WebviewPanel 管理  ・ファイル I/O  ・テンプレートバインド │
└───────────────────┬──────────────────────────────────────────┘
                    │ postMessage / onDidReceiveMessage
┌───────────────────▼──────────────────────────────────────────┐
│  Webview (Vue 3 + Pinia / Vite ビルド)                      │
│  ・5 ステップウィザード UI                                   │
│  ・Wasm バリデーション                                       │
└───────────────────┬──────────────────────────────────────────┘
                    │ ファイル生成
┌───────────────────▼──────────────────────────────────────────┐
│  ワークスペース                                              │
│  .vscode/ai-agent-config.json   ← チーム共有                │
│  .vscode/ai-agent-personal.json ← 個人設定（.gitignore）    │
│  .claude/agents/*.md            ← Claude Code エージェント  │
└──────────────────────────────────────────────────────────────┘
```

詳細は [`documents/design/`](documents/design/) を参照してください。

---

## ドキュメント

| ドキュメント | 内容 |
|------------|------|
| [documents/design/01_overview.md](documents/design/01_overview.md) | システム概要・設計方針 |
| [documents/design/02_architecture.md](documents/design/02_architecture.md) | コンポーネント詳細・型定義 |
| [documents/design/03_dataflow.md](documents/design/03_dataflow.md) | 処理フロー |
| [documents/design/04_agent_roles.md](documents/design/04_agent_roles.md) | エージェントロール定義 |
| [documents/manual/01_getting_started.md](documents/manual/01_getting_started.md) | インストール・起動方法 |
| [documents/manual/02_step_by_step.md](documents/manual/02_step_by_step.md) | 操作マニュアル |
| [documents/manual/03_generated_files.md](documents/manual/03_generated_files.md) | 生成ファイルの説明 |
| [documents/manual/04_faq.md](documents/manual/04_faq.md) | よくある質問 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 開発への参加方法 |

---

## コントリビューション

[CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。
