# ユーザーマニュアル — 生成ファイルの説明

## 生成されるファイル一覧

拡張機能を実行すると、最大 10 個のファイルがワークスペースに生成されます。

```
{ワークスペース}/
├── .vscode/
│   ├── ai-agent-config.json        ← プロジェクト設定（Git 管理対象）
│   └── ai-agent-personal.json      ← 個人設定（.gitignore 対象）
└── .claude/
    └── agents/
        ├── pm.md
        ├── architect.md
        ├── dba.md
        ├── frontend.md
        ├── backend.md
        ├── batch.md
        ├── reviewer.md
        └── test.md                 ← 有効にしたエージェント分のみ生成
```

---

## .vscode/ai-agent-config.json

プロジェクト全体の設定を保存する JSON ファイルです。Git でチームメンバーと共有します。

### サンプル

```json
{
  "schemaVersion": "1.0.0",
  "project": {
    "name": "ECサイトリニューアル",
    "description": "既存の PHP 製 EC サイトを TypeScript + React に移行するプロジェクト",
    "artifacts": ["web-api", "web-ui"],
    "languages": [
      {
        "id": "typescript",
        "label": "TypeScript",
        "version": "5.3",
        "frameworks": ["React 18", "Next.js 14"]
      }
    ],
    "databases": [
      {
        "type": "PostgreSQL",
        "version": "16",
        "orm": "Prisma"
      }
    ],
    "infrastructure": ["Docker", "AWS"],
    "testFrameworks": ["Vitest", "Playwright"],
    "codingStandards": ["ESLint (Airbnb)"]
  },
  "agents": [
    { "role": "pm", "enabled": true, "name": "PMエージェント" },
    { "role": "architect", "enabled": true, "name": "アーキテクトエージェント" },
    { "role": "frontend", "enabled": true, "name": "フロントエンドエージェント",
      "additionalInstructions": "Next.js の App Router を優先的に使用すること" }
  ],
  "orchestrationMode": "hybrid",
  "options": {
    "enableWorkLog": true,
    "enableTodoTracking": true,
    "enableMandatoryReview": true,
    "enableSecurityCheck": false
  }
}
```

---

## .vscode/ai-agent-personal.json

個人のキャラクター設定を保存する JSON ファイルです。`.gitignore` に自動追記されるため、チームメンバーには共有されません。

### サンプル

```json
{
  "personalities": [
    {
      "role": "pm",
      "speakingStyle": "丁寧語で話す（〜です・ます調）",
      "personality": "几帳面で慎重・ミスを嫌う",
      "privateInstructions": "タスクが完了したら必ず私の名前（田中）で完了報告をすること"
    },
    {
      "role": "frontend",
      "speakingStyle": "フレンドリーに話す（〜だよ・〜ね調）",
      "personality": "積極的でアイデアを多く提案する"
    }
  ]
}
```

---

## .claude/agents/{role}.md

Claude Code が読み込むエージェント定義ファイルです。フロントマター（`---`〜`---`）と本文で構成されます。

### ファイル構成

```markdown
---
name: PMエージェント
description: プロジェクト全体のタスク管理と進捗管理を担当するエージェント
---

# PMエージェント — プロジェクトマネージャー

## プロジェクト概要
**プロジェクト名**: ECサイトリニューアル
既存の PHP 製 EC サイトを TypeScript + React に移行するプロジェクト
**成果物**: Web API、Web 画面

## 使用技術
- TypeScript 5.3 (React 18, Next.js 14)
**データベース**: PostgreSQL 16 / Prisma
**インフラ**: Docker、AWS
**テスト**: Vitest、Playwright
**規約**: ESLint (Airbnb)
**連携方式**: ハイブリッド型（PM 統括 + 隣接エージェント間の直接通信）

## あなたの役割
[プロジェクト固有の内容が挿入されます]

## 行動規範（必ず守ること）
- 作業開始時と終了時に作業ログを記録すること
- TODO/FIXME はその場で解決するか、追跡リストに登録すること
- 変更を加える前に必ず差分をレビューすること

## 追加指示
[ユーザーが入力した追加指示]

---
*口調: 丁寧語で話す（〜です・ます調）*
*人柄: 几帳面で慎重・ミスを嫌う*
タスクが完了したら必ず私の名前（田中）で完了報告をすること
```

---

## Claude Code での使い方

生成したファイルを Claude Code が読み込むと、指定したエージェントが有効になります。

### エージェントを呼び出す

Claude Code のチャットで以下のように指定します。

```
# PM エージェントに依頼する場合
@pm 今週のタスク一覧を確認して進捗を教えてください

# アーキテクトに相談する場合
@architect 新機能の API 設計についてレビューをお願いします

# 複数エージェントを連携させる場合
@pm フロントエンドとバックエンドの実装を並行して進めてください
```

### サブエージェントとして実行

`/agents` コマンドで利用可能なエージェント一覧を確認できます。

---

## .gitignore への自動追記

設定保存・生成時に、プロジェクトの `.gitignore` に以下が自動追記されます（すでに記載済みの場合は追記しません）。

```
.vscode/ai-agent-personal.json
```

これにより、個人設定（キャラクター・非公開指示）が誤って Git にコミットされることを防ぎます。

---

## ファイルの再生成

設定を変更して再度「生成」を実行すると、既存のファイルが上書きされます。

> ⚠️ `.claude/agents/*.md` に手動で加えた変更は、再生成時に上書きされます。恒久的な変更は拡張機能の「追加指示」フィールドに入力してください。
