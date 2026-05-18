# AI Agent Config Generator - 開発コマンド集
# すべてのコマンドはDockerコンテナ内で実行する

.PHONY: up down build build-wasm build-webview build-ext install test shell-node shell-rust

## Docker環境の起動
up:
	docker compose up -d

## Docker環境の停止
down:
	docker compose down

## 依存パッケージのインストール（Node）
install:
	docker compose exec node bash -c "cd /workspace/extension && npm install && cd webview && npm install"

## Wasm ビルド（Rustコンテナ）
build-wasm:
	docker compose exec rust bash -c "cd /workspace/wasm && wasm-pack build --target web --out-dir ../extension/webview/src/wasm/pkg"

## Webview ビルド（Vue.js → dist/）
build-webview:
	docker compose exec node bash -c "cd /workspace/extension/webview && npm run build"

## 拡張機能本体のコンパイル（TypeScript → out/）
build-ext:
	docker compose exec node bash -c "cd /workspace/extension && npm run compile"

## 全ビルド（Wasm → Webview → Extension）
build: build-wasm build-webview build-ext
	@echo "✅ ビルド完了"

## テスト実行
test:
	docker compose exec rust bash -c "cd /workspace/wasm && cargo test"
	docker compose exec node bash -c "cd /workspace/extension && npm test"

## VSIXパッケージ作成
package:
	docker compose exec node bash -c "cd /workspace/extension && vsce package"

## Nodeコンテナに接続
shell-node:
	docker compose exec node bash

## Rustコンテナに接続
shell-rust:
	docker compose exec rust bash

## Webviewのホットリロード開発
dev-webview:
	docker compose exec node bash -c "cd /workspace/extension/webview && npm run dev -- --host 0.0.0.0"
