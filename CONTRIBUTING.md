# コントリビューションガイド

## はじめに

本ドキュメントは、AI Agent Config Generator の開発に参加するための手順・規約をまとめたものです。

---

## 開発環境の準備

### 必須ツール

| ツール | バージョン | 入手先 |
|--------|-----------|--------|
| Windows 10/11 | — | — |
| PowerShell | 5.1 以上 | Windows 標準搭載 |
| Docker Desktop | 4.x 以上 | https://www.docker.com/products/docker-desktop/ |
| Git | 2.x 以上 | https://git-scm.com/ |
| VSCode | 1.85.0 以上 | https://code.visualstudio.com/ |

> Rust・Node.js のローカルインストールは不要です。すべての処理は Docker コンテナ内で実行されます。

### セットアップ手順

```powershell
# 1. リポジトリをクローン
git clone <URL>
cd <リポジトリ名>

# 2. Docker コンテナを起動（初回は 5〜10 分かかります）
.\make.ps1 up

# 3. npm パッケージをインストール
.\make.ps1 install

# 4. フルビルドで動作確認
.\make.ps1 build
```

---

## 開発ワークフロー

### ブランチ戦略

```
main          ← 安定版。直接コミット禁止
  └─ feature/xxx   ← 機能追加
  └─ fix/xxx       ← バグ修正
  └─ docs/xxx      ← ドキュメント変更
```

### 基本的な流れ

```powershell
# 1. feature ブランチを作成
git checkout -b feature/add-security-agent

# 2. 変更を加える

# 3. 変更した部分だけビルド
.\make.ps1 build-webview   # Vue を変更した場合
.\make.ps1 build-wasm      # Rust を変更した場合
.\make.ps1 build-ext       # extension.ts を変更した場合

# 4. テスト実行
.\make.ps1 test

# 5. コミット
git add .
git commit -m "feat: セキュリティエンジニアエージェントを追加"

# 6. プルリクエストを作成
```

### コミットメッセージの形式

[Conventional Commits](https://www.conventionalcommits.org/) に準拠してください。

```
<type>: <概要>

[本文（任意）]
```

| type | 使用場面 |
|------|---------|
| `feat` | 新機能の追加 |
| `fix` | バグ修正 |
| `docs` | ドキュメントのみの変更 |
| `style` | コードの動作に影響しない変更（フォーマット等） |
| `refactor` | リファクタリング |
| `test` | テストの追加・修正 |
| `chore` | ビルドスクリプト・設定ファイルの変更 |

例:
```
feat: バッチエンジニアエージェントのテンプレートを改善
fix: Step3 でエージェントを全無効にした際のバリデーションエラーを修正
docs: make.ps1 のコマンドリファレンスを更新
```

---

## 各レイヤーの変更ガイド

### Vue コンポーネントを変更する場合

変更対象: `extension/webview/src/`

```powershell
# ホットリロード開発サーバーで UI を確認しながら開発
.\make.ps1 dev
# → http://localhost:5173 でブラウザ確認

# ビルド
.\make.ps1 build-webview
```

注意事項:
- `dev` モードでは VSCode の postMessage 通信は動作しない（UI の見た目確認のみ）
- 実際の動作確認は VSCode のデバッグモード（`F5`）で行う
- コンポーネントのスタイルは CSS 変数（`var(--neon-cyan)` 等）を使いグローバル色設定に合わせること

### Rust/Wasm を変更する場合

変更対象: `wasm/src/lib.rs`

```powershell
# Wasm をビルド（Webview の pkg ディレクトリに出力される）
.\make.ps1 build-wasm

# Rust ユニットテストを実行
.\make.ps1 shell-rust
# コンテナ内で:
cargo test
```

注意事項:
- `wasm-bindgen` の型は JavaScript から呼び出せる型のみ使用可能（`String`, `bool` 等）
- 複雑なデータは JSON 文字列でやり取りする
- `extension/src/templates/` と `wasm/src/templates/` のテンプレートは**常に同期**する
- 正規表現クレート（`regex`）は Wasm バイナリサイズが増大するため使用しない

### Extension ロジックを変更する場合

変更対象: `extension/src/extension.ts`

```powershell
# TypeScript をコンパイル
.\make.ps1 build-ext
```

注意事項:
- ファイル I/O は必ず `vscode.workspace.fs` API を使う（`fs` モジュール直接使用禁止）
- `postMessage` / `onDidReceiveMessage` のデータは `types.ts` の型を必ず使う
- CSP（Content Security Policy）を緩めるような変更は行わない

### テンプレートファイルを変更する場合

変更対象: `extension/src/templates/*.md` および `wasm/src/templates/*.md`

> ⚠️ **2 つの場所のテンプレートは常に同じ内容にしてください。** Extension 側（実際のファイル生成）と Wasm 側（プレビュー）で別々のテンプレートが使われているため、片方だけ変更すると動作が一致しなくなります。

変更後は以下でビルドして確認:
```powershell
# Wasm に埋め込むため、テンプレート変更後は Wasm の再ビルドが必要
.\make.ps1 build-wasm
.\make.ps1 build-webview
```

---

## 新しいエージェントロールを追加する手順

以下の順に変更を加えてください。

### 1. 型定義の追加 (`extension/src/types.ts`)

```typescript
// AgentRole 型にロール ID を追加
type AgentRole = 'pm' | 'architect' | ... | 'security';
```

### 2. テンプレートファイルの作成

```
extension/src/templates/security.md   ← 新規作成
wasm/src/templates/security.md        ← 同じ内容で新規作成
```

テンプレートの構造は既存ファイル（`pm.md` 等）を参考にしてください。

### 3. Wasm へのテンプレート組み込み (`wasm/src/lib.rs`)

```rust
const TEMPLATE_SECURITY: &str = include_str!("templates/security.md");

fn get_template(role: &str) -> &'static str {
    match role {
        // ...
        "security" => TEMPLATE_SECURITY,
        _ => "",
    }
}
```

### 4. Step3 コンポーネントへのカード追加 (`extension/webview/src/components/steps/Step3Agents.vue`)

既存エージェントカードのパターンに従って追加してください。

### 5. ストアのデフォルト値に追加 (`extension/webview/src/stores/projectConfig.ts`)

```typescript
{ role: 'security', enabled: false, name: 'セキュリティエンジニア' }
```

### 6. ラベルマップの追加 (`extension/webview/src/stores/personalConfig.ts`)

```typescript
AGENT_ROLE_LABELS: {
  // ...
  security: 'セキュリティエンジニア',
}
```

---

## テスト

### Rust ユニットテストの実行

```powershell
.\make.ps1 shell-rust
# コンテナ内:
cargo test
cargo test -- --nocapture   # println! の出力も表示
```

Rust テストは `wasm/src/lib.rs` の末尾の `#[cfg(test)]` ブロックに追加してください。

```rust
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_your_function() {
        // ...
    }
}
```

### Extension のビルドチェック

```powershell
.\make.ps1 build
```

ビルドエラーがなければ基本的な型チェックは通っています。

---

## コードスタイル

### TypeScript / Vue

- セミコロン: あり
- インデント: スペース 2 つ
- コメント: 日本語 OK（このプロジェクトは日本語コメントを基本とする）
- `any` 型の使用は原則禁止。型が不明な場合は `unknown` を使う

### Rust

- `cargo fmt` でフォーマットを統一する
- `cargo clippy` の警告はすべて解消する

---

## よくある失敗と対処

### `.\make.ps1 up` が失敗する

→ Docker Desktop が起動しているか確認してください。

```powershell
docker info
```

### `.\make.ps1 install` 後にビルドが失敗する

→ Node.js のバージョン非互換の可能性があります。`node_modules` を削除して再インストールしてください。

```powershell
.\make.ps1 shell-node
# コンテナ内:
rm -rf /workspace/extension/node_modules
rm -rf /workspace/extension/webview/node_modules
exit

.\make.ps1 install
```

### Rust のビルドが E0499（二重借用）エラーになる

→ `for x in iter.by_ref()` パターンを `while let Some(x) = iter.next()` に変更してください（Rust 1.85 の NLL 変更に対応した記法）。

### PowerShell で文字化けが発生する

→ `make.ps1` の文字コードが UTF-8 BOM 付きになっていることを確認してください。PowerShell 5.1 は BOM なし UTF-8 を CP932 として読み込むため文字化けします。

---

## 質問・相談

Issue またはプロジェクト担当者までご連絡ください。
