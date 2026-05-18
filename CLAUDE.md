# VSCode AIエージェント設定ファイル生成拡張機能

## プロジェクト概要
VSCode上でプロジェクト情報を入力し、Claude Code向けのマルチエージェント設定ファイル（Markdown）を自動生成する拡張機能。

## 技術スタック
- **拡張機能本体**: TypeScript + VSCode Extension API
- **UI (Webview)**: Vue 3 + Vite + TypeScript
- **重処理**: Rust → WebAssembly (wasm-pack)
  - バリデーションロジック
  - MDファイルテンプレートバインドと出力
- **開発環境**: Docker (Node 20 + Rust 1.78)

## ディレクトリ構成
```
/
├── CLAUDE.md                        # このファイル
├── .claude/
│   └── agents/                      # 本プロジェクト開発用サブエージェント定義
├── docker-compose.yml
├── docker/
│   ├── node/Dockerfile
│   └── rust/Dockerfile
├── extension/                       # VSCode拡張機能
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   └── extension.ts
│   └── webview/                     # Vue.js Webview
│       ├── package.json
│       ├── vite.config.ts
│       └── src/
│           ├── main.ts
│           ├── App.vue
│           ├── components/
│           ├── stores/
│           └── wasm/
└── wasm/                            # Rust/Wasm モジュール
    ├── Cargo.toml
    └── src/lib.rs
```

## エージェント連携方式
ハイブリッド方式：PM/統括エージェントが全体管理 + 隣接エージェント間の直接通信を許可

## 開発コマンド
```bash
# 開発環境起動
docker compose up -d

# Node開発コンテナで実行
docker compose exec node bash

# Rust/Wasm ビルド
docker compose exec rust bash
wasm-pack build --target web

# 拡張機能ビルド
npm run build

# テスト
npm run test
```

## 重要な設計方針
1. MDファイル生成はAI不使用・テンプレートバインド方式
2. 個人設定（キャラクター）は .gitignore 自動追記で Git 管理外
3. 生成設定は `.vscode/ai-agent-config.json` に保存
4. 個人設定は `.vscode/ai-agent-personal.json` に保存（.gitignore対象）

## このプロジェクトのサブエージェント
`.claude/agents/` 配下に各担当エージェント定義あり。
作業開始前に必ず該当エージェント定義を参照すること。
