# 設計書 — データフロー

## シーン 1: 拡張機能起動・初期化

```
ユーザー
  │ コマンドパレット or 右クリックメニューから
  │ "AI Agent Config: 設定ファイルを生成" を実行
  ▼
activate() [extension.ts]
  │ 既存パネルがある場合は reveal() して終了（シングルトン）
  │ 新規の場合は WebviewPanel を createWebviewPanel() で生成
  ▼
getWebviewContent() [extension.ts]
  │ Vite ビルド成果物 (dist/index.html) を読み込み
  │ nonce 付き CSP ヘッダーを注入
  │ __WASM_URI__ をグローバル変数として注入
  ▼
Webview HTML ロード
  │ main.ts: createApp(App).use(pinia).mount('#app')
  │ App.vue: initWasm() → Wasm モジュールをロード
  │ App.vue: postMessage({ type: 'ready' })
  ▼
handleReady() [extension.ts]
  │ .vscode/ai-agent-config.json を読み込み（なければ null）
  │ .vscode/ai-agent-personal.json を読み込み（なければ null）
  ▼
postMessage({ type: 'init', config, personal }) [extension.ts]
  ▼
App.vue: init メッセージ受信
  │ config != null → projectStore.initFromConfig(config)
  │ personal != null → personalStore.initFromConfig(personal)
  │ config == null → デフォルト値のまま
  ▼
Step1 を表示（ウィザード開始）
```

---

## シーン 2: 設定の保存

```
ユーザー
  │ Step1〜3 で情報を入力
  │ フッターの [設定を保存] ボタンをクリック
  ▼
App.vue: handleSave()
  │ validateConfig(store.config) → validationErrors に格納
  │ postMessage({ type: 'save', config, personal })
  ▼
handleSave(config, personal) [extension.ts]
  │ ensureDirectory('.vscode')
  │ writeJsonFile('.vscode/ai-agent-config.json', config)
  │ writeJsonFile('.vscode/ai-agent-personal.json', personal)
  │ ensureGitignoreEntry('.vscode/ai-agent-personal.json')
  │   └─ .gitignore 末尾に追記（重複チェック付き）
  ▼
postMessage({ type: 'saveResult', success: true, configPath, personalPath })
  ▼
App.vue: ステータストースト表示（3 秒後に消える）
  "✅ 設定を保存しました"
```

---

## シーン 3: エージェント設定ファイルの生成

```
ユーザー
  │ Step5 で [🚀 エージェント設定ファイルを生成する] をクリック
  ▼
App.vue: handleGenerate()
  │ isGenerating = true
  │ postMessage({ type: 'generate', config, personal })
  ▼
handleGenerate(config, personal) [extension.ts]
  │ handleSave() でまず設定 JSON を保存
  │ ensureDirectory('.claude/agents')
  │ generateAgentMarkdownFiles(config, personal)
  │
  │  ┌─ config.agents をループ (enabled === true のみ) ─────────┐
  │  │  テンプレートファイル読み込み                           │
  │  │  extension/src/templates/{role}.md                      │
  │  │                                                         │
  │  │  変数マップ構築                                         │
  │  │  {                                                      │
  │  │    PROJECT_NAME:     config.project.name                │
  │  │    PROJECT_DESC:     config.project.description         │
  │  │    LANGUAGES:        言語リスト整形済み文字列            │
  │  │    DATABASES:        DB リスト整形済み文字列             │
  │  │    OPTION_RULES:     有効オプションのルール文            │
  │  │    SPEAKING_STYLE:   personal の speakingStyle          │
  │  │    PERSONALITY:      personal の personality            │
  │  │    PRIVATE_INSTR:    personal の privateInstructions    │
  │  │    ...                                                  │
  │  │  }                                                      │
  │  │                                                         │
  │  │  bindTemplate(template, vars)                           │
  │  │  {{VAR}} → 値 に置換                                    │
  │  │                                                         │
  │  │  writeFile('.claude/agents/{role}.md', content)         │
  │  └─────────────────────────────────────────────────────────┘
  │
  ▼
postMessage({ type: 'generateResult', success: true, generatedFiles: [...] })
  ▼
App.vue:
  │ isGenerating = false
  │ ステータストースト: "✅ {N} 個のエージェントファイルを生成しました"
  │ Step5 の生成ファイルリストを更新表示
```

---

## シーン 4: Wasm バリデーション

```
ユーザーがフォームを入力するたびに（Step5 表示時）
  ▼
Step5Preview.vue マウント時 or config 変更時
  ▼
validateConfig(store.config) [wasm/index.ts]
  │ wasmModule != null の場合:
  │   wasmModule.validate_config(JSON.stringify(config))
  │   → { valid: bool, errors: string[] } を JSON パース
  │
  │ wasmModule == null の場合（フォールバック）:
  │   fallbackValidate(config) [TypeScript 実装]
  │   基本チェックのみ実行
  ▼
store.setValidationErrors(errors)
  ▼
Step5: validationErrors が表示される
       isValid が false の場合、生成ボタンが無効化
```

---

## ストアデータフロー

```
ユーザー入力 (Step1〜4)
  │
  ▼ v-model バインディング
projectConfigStore.project    personalConfigStore.personalities
projectConfigStore.agents
projectConfigStore.options
  │
  ▼ computed (getter)
projectConfigStore.config      personalConfigStore.config
  = AgentConfig 型                = PersonalConfig 型
  │
  ├─→ Step5: プレビュー表示
  ├─→ validateConfig() に渡す
  └─→ postMessage('save' / 'generate') に渡す
```

---

## エラーハンドリング

| エラー発生箇所 | ハンドリング |
|--------------|------------|
| Wasm 初期化失敗 | コンソール警告 + TypeScript フォールバックで継続 |
| ファイル読み込み失敗 | `null` を返し新規設定として扱う |
| ファイル書き込み失敗 | `generateResult { success: false, error }` を Webview に通知 |
| テンプレート変数未定義 | 空文字列に置換して継続（エラーにしない） |
| ワークスペース未オープン | エラーメッセージ表示でコマンドを中断 |
