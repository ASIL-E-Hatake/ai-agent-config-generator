/**
 * VSCode拡張機能のエントリポイント
 *
 * 責務:
 * - コマンド登録
 * - WebviewPanel の生成・管理
 * - Webview ↔ Extension 間メッセージングハンドラ
 * - 設定ファイルの読み書き（.vscode/ai-agent-config.json 等）
 * - .gitignore への個人設定パス追記
 * - 生成MDファイルの .claude/agents/ への書き出し
 */

import * as vscode from 'vscode';
import type { AgentConfig, PersonalConfig, WebviewMessage, ExtensionMessage } from './types';

/** 設定ファイルの保存パス（ワークスペースルートからの相対パス） */
const CONFIG_RELATIVE_PATH = '.vscode/ai-agent-config.json';

/** 個人設定ファイルの保存パス（Git管理外） */
const PERSONAL_RELATIVE_PATH = '.vscode/ai-agent-personal.json';

/** 生成エージェントの出力先ディレクトリ */
const AGENTS_DIR = '.claude/agents';

/** .gitignore に追記する個人設定ファイルのエントリ */
const GITIGNORE_ENTRY = '.vscode/ai-agent-personal.json';

/** スキーマバージョン（後方互換性管理用） */
const SCHEMA_VERSION = '1.0.0';

/**
 * 拡張機能のアクティベーション
 * VSCodeが拡張機能を読み込んだ時に1回だけ呼ばれる
 */
export function activate(context: vscode.ExtensionContext): void {
  // WebviewPanel のシングルトン参照
  // 複数のパネルを開かせないために保持する
  let currentPanel: vscode.WebviewPanel | undefined;

  const disposable = vscode.commands.registerCommand('ai-agent-config.open', async () => {
    // ワークスペースが開かれているか確認
    const workspaceFolder = getWorkspaceFolder();
    if (!workspaceFolder) {
      vscode.window.showErrorMessage(
        'AI Agent Config: フォルダを開いた状態で実行してください。'
      );
      return;
    }

    // 既にパネルが開いている場合は前面に出す（重複防止）
    if (currentPanel) {
      currentPanel.reveal(vscode.ViewColumn.One);
      return;
    }

    // Webviewパネルを生成
    currentPanel = vscode.window.createWebviewPanel(
      'aiAgentConfig',
      'AI Agent Config Generator',
      vscode.ViewColumn.One,
      {
        enableScripts: true,
        // Webview内からアクセス可能なリソースを制限（セキュリティ上重要）
        localResourceRoots: [
          vscode.Uri.joinPath(context.extensionUri, 'webview', 'dist'),
        ],
        // パネルを隠しても状態を保持する（タブ切り替え時のリセット防止）
        retainContextWhenHidden: true,
      }
    );

    // パネルのHTMLを設定
    currentPanel.webview.html = getWebviewContent(currentPanel.webview, context.extensionUri);

    // パネルが閉じられたときにシングルトン参照をクリア
    currentPanel.onDidDispose(
      () => {
        currentPanel = undefined;
      },
      null,
      context.subscriptions
    );

    // Webview → Extension メッセージハンドラ
    currentPanel.webview.onDidReceiveMessage(
      async (message: WebviewMessage) => {
        if (!currentPanel) {
          return;
        }

        switch (message.type) {
          case 'ready':
            // WebviewのVueアプリが起動したら既存設定を送信する
            await handleReady(currentPanel, workspaceFolder.uri);
            break;

          case 'save':
            // 設定を保存する（生成は行わない）
            await handleSave(currentPanel, workspaceFolder.uri, message.config, message.personal);
            break;

          case 'generate':
            // 設定を保存してMDファイルを生成する
            await handleGenerate(currentPanel, workspaceFolder.uri, message.config, message.personal, context.extensionUri);
            break;
        }
      },
      null,
      context.subscriptions
    );
  });

  context.subscriptions.push(disposable);
}

/**
 * 拡張機能の非アクティベーション
 * 拡張機能が無効化・アンインストール時に呼ばれる
 */
export function deactivate(): void {
  // subscriptions は VSCode が自動的に dispose するため、ここでは特に処理不要
}

// ============================================================
// メッセージハンドラ
// ============================================================

/**
 * Webviewの準備完了時の処理
 * 既存の設定ファイルがあれば読み込んでWebviewに送信する
 */
async function handleReady(
  panel: vscode.WebviewPanel,
  workspaceUri: vscode.Uri
): Promise<void> {
  const config = await readJsonFile<AgentConfig>(workspaceUri, CONFIG_RELATIVE_PATH);
  const personal = await readJsonFile<PersonalConfig>(workspaceUri, PERSONAL_RELATIVE_PATH);

  const message: ExtensionMessage = {
    type: 'init',
    config,
    personal,
  };
  panel.webview.postMessage(message);
}

/**
 * 設定保存処理
 * config.json と personal.json を書き込み、.gitignore を更新する
 */
async function handleSave(
  panel: vscode.WebviewPanel,
  workspaceUri: vscode.Uri,
  config: AgentConfig,
  personal: PersonalConfig
): Promise<void> {
  try {
    // スキーマバージョンを設定
    config.schemaVersion = SCHEMA_VERSION;
    personal.schemaVersion = SCHEMA_VERSION;

    // .vscode ディレクトリを作成（なければ）
    await ensureDirectory(workspaceUri, '.vscode');

    // 設定ファイルを書き込む
    await writeJsonFile(workspaceUri, CONFIG_RELATIVE_PATH, config);
    await writeJsonFile(workspaceUri, PERSONAL_RELATIVE_PATH, personal);

    // 個人設定ファイルを .gitignore に追記する
    await ensureGitignoreEntry(workspaceUri, GITIGNORE_ENTRY);

    const message: ExtensionMessage = {
      type: 'saveResult',
      success: true,
      configPath: CONFIG_RELATIVE_PATH,
      personalPath: PERSONAL_RELATIVE_PATH,
    };
    panel.webview.postMessage(message);
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    vscode.window.showErrorMessage(`設定の保存に失敗しました: ${errorMessage}`);

    const message: ExtensionMessage = {
      type: 'error',
      message: `保存エラー: ${errorMessage}`,
    };
    panel.webview.postMessage(message);
  }
}

/**
 * MDファイル生成処理
 * 設定を保存した後、.claude/agents/ にエージェント定義MDを書き出す
 */
async function handleGenerate(
  panel: vscode.WebviewPanel,
  workspaceUri: vscode.Uri,
  config: AgentConfig,
  personal: PersonalConfig,
  extensionUri: vscode.Uri
): Promise<void> {
  try {
    // まず設定を保存する
    await handleSave(panel, workspaceUri, config, personal);

    // .claude/agents/ ディレクトリを作成（なければ）
    await ensureDirectory(workspaceUri, AGENTS_DIR);

    // テンプレートバインドして各エージェントのMDを生成する
    // NOTE: 実際のテンプレートバインドはRust/Wasmが担うが、
    //       Wasmをextension.tsから呼ぶのは複雑なため、
    //       Node.jsネイティブのテンプレートエンジンを使う
    //       （Wasmはwebview側でインタラクティブなプレビュー生成に使用）
    const generatedFiles = await generateAgentMarkdownFiles(workspaceUri, config, personal, extensionUri);

    const message: ExtensionMessage = {
      type: 'generateResult',
      success: true,
      generatedFiles,
    };
    panel.webview.postMessage(message);

    vscode.window.showInformationMessage(
      `エージェント設定ファイルを生成しました（${generatedFiles.length}ファイル）`
    );
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    vscode.window.showErrorMessage(`ファイル生成に失敗しました: ${errorMessage}`);

    const message: ExtensionMessage = {
      type: 'generateResult',
      success: false,
      error: errorMessage,
    };
    panel.webview.postMessage(message);
  }
}

// ============================================================
// ファイルI/Oユーティリティ
// ============================================================

/**
 * ワークスペース内のJSONファイルを読み込む
 * ファイルが存在しない場合はnullを返す（エラーにしない）
 */
async function readJsonFile<T>(
  workspaceUri: vscode.Uri,
  relativePath: string
): Promise<T | null> {
  try {
    const fileUri = vscode.Uri.joinPath(workspaceUri, relativePath);
    const bytes = await vscode.workspace.fs.readFile(fileUri);
    return JSON.parse(Buffer.from(bytes).toString('utf-8')) as T;
  } catch {
    // ファイルが存在しない場合（ENOENT）は正常系としてnullを返す
    return null;
  }
}

/**
 * ワークスペース内にJSONファイルを書き込む
 * インデント付きの整形されたJSONで出力する
 */
async function writeJsonFile(
  workspaceUri: vscode.Uri,
  relativePath: string,
  data: unknown
): Promise<void> {
  const fileUri = vscode.Uri.joinPath(workspaceUri, relativePath);
  const content = JSON.stringify(data, null, 2);
  await vscode.workspace.fs.writeFile(fileUri, Buffer.from(content, 'utf-8'));
}

/**
 * ディレクトリを作成する（既に存在する場合は何もしない）
 */
async function ensureDirectory(
  workspaceUri: vscode.Uri,
  relativePath: string
): Promise<void> {
  const dirUri = vscode.Uri.joinPath(workspaceUri, relativePath);
  try {
    await vscode.workspace.fs.createDirectory(dirUri);
  } catch {
    // 既に存在する場合のエラーは無視する
  }
}

/**
 * .gitignore に指定エントリを追記する
 * 既に同じエントリが存在する場合は追記しない（重複防止）
 */
async function ensureGitignoreEntry(
  workspaceUri: vscode.Uri,
  entry: string
): Promise<void> {
  const gitignoreUri = vscode.Uri.joinPath(workspaceUri, '.gitignore');
  let content = '';

  try {
    const bytes = await vscode.workspace.fs.readFile(gitignoreUri);
    content = Buffer.from(bytes).toString('utf-8');
  } catch {
    // .gitignore が存在しない場合は新規作成
  }

  // 既にエントリが存在するか確認
  const lines = content.split('\n').map((l) => l.trim());
  if (lines.includes(entry)) {
    return;
  }

  // AI Agent Config セクションにまとめて追記する
  const section = '\n# AI Agent Config Generator (personal settings)\n' + entry + '\n';
  const updatedContent = content.endsWith('\n') ? content + section : content + '\n' + section;
  await vscode.workspace.fs.writeFile(gitignoreUri, Buffer.from(updatedContent, 'utf-8'));
}

// ============================================================
// エージェントMD生成
// ============================================================

/**
 * 有効なエージェントロールのMDファイルを生成する
 * テンプレートは extension/src/templates/ に格納されている
 */
async function generateAgentMarkdownFiles(
  workspaceUri: vscode.Uri,
  config: AgentConfig,
  personal: PersonalConfig,
  extensionUri: vscode.Uri
): Promise<string[]> {
  const generatedFiles: string[] = [];
  const personalMap = new Map(personal.personalities.map((p) => [p.role, p]));

  for (const agent of config.agents) {
    if (!agent.enabled) {
      continue;
    }

    // テンプレートファイルを読み込む
    const templateUri = vscode.Uri.joinPath(
      extensionUri,
      'src',
      'templates',
      `${agent.role}.md`
    );
    const templateBytes = await vscode.workspace.fs.readFile(templateUri);
    const template = Buffer.from(templateBytes).toString('utf-8');

    // テンプレートに値をバインドする
    const agentPersonality = personalMap.get(agent.role);
    const rendered = bindTemplate(template, config, agent, agentPersonality ?? null);

    // ファイルを書き出す
    const outputPath = `${AGENTS_DIR}/${agent.role}.md`;
    const outputUri = vscode.Uri.joinPath(workspaceUri, outputPath);
    await vscode.workspace.fs.writeFile(outputUri, Buffer.from(rendered, 'utf-8'));

    generatedFiles.push(outputPath);
  }

  return generatedFiles;
}

/**
 * テンプレート文字列に設定値をバインドする
 * {{変数名}} 形式のプレースホルダーを置換する
 */
function bindTemplate(
  template: string,
  config: AgentConfig,
  agent: { role: string; name: string; additionalInstructions: string },
  personality: { speakingStyle: string; personality: string; privateInstructions: string } | null
): string {
  const { project, options } = config;

  // 言語一覧の整形
  const languagesList = project.languages
    .map((l) => `- ${l.label} ${l.version}${l.frameworks.length ? ` (${l.frameworks.join(', ')})` : ''}`)
    .join('\n');

  // DB一覧の整形
  const dbList = project.databases.length
    ? project.databases.map((d) => `- ${d.type} ${d.version}${d.orm ? ` / ${d.orm}` : ''}`).join('\n')
    : '- なし';

  // 成果物の日本語化
  const artifactLabels: Record<string, string> = {
    'web-api': 'Web API',
    'web-ui': 'Web画面',
    batch: 'バッチ処理',
    'mobile-app': 'モバイルアプリ',
    cli: 'CLIツール',
    library: 'ライブラリ',
  };
  const artifactsList = project.artifacts.map((a) => artifactLabels[a] ?? a).join('、');

  // オプション設定のルール文字列
  const optionRules: string[] = [];
  if (options.enableWorkLog) {
    optionRules.push('- 作業内容・判断理由を `docs/work-log/YYYY-MM-DD.md` に記録すること');
  }
  if (options.enableTodoTracking) {
    optionRules.push('- コード内のTODO/FIXMEを完了報告前にリストアップし、未解決のまま完了としないこと');
  }
  if (options.enableMandatoryReview) {
    optionRules.push('- コード変更時は必ずレビュアーエージェントの承認を得ること');
  }

  const variables: Record<string, string> = {
    PROJECT_NAME: project.name,
    PROJECT_DESCRIPTION: project.description,
    ARTIFACTS: artifactsList,
    LANGUAGES: languagesList,
    DATABASES: dbList,
    INFRASTRUCTURE: project.infrastructure.join('、') || 'なし',
    TEST_FRAMEWORKS: project.testFrameworks.join('、') || 'なし',
    CODING_STANDARDS: project.codingStandards.join('、') || '特定なし',
    AGENT_NAME: agent.name,
    AGENT_ROLE: agent.role,
    ADDITIONAL_INSTRUCTIONS: agent.additionalInstructions || '特記事項なし',
    OPTION_RULES: optionRules.join('\n') || '- 特になし',
    ORCHESTRATION_MODE: config.orchestrationMode,
    // 個人設定（存在する場合のみ）
    SPEAKING_STYLE: personality?.speakingStyle ?? '',
    PERSONALITY: personality?.personality ?? '',
    PRIVATE_INSTRUCTIONS: personality?.privateInstructions ?? '',
  };

  // {{変数名}} を一括置換する
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (_, key: string) => variables[key] ?? '');
}

// ============================================================
// Webviewコンテンツ生成
// ============================================================

/**
 * WebviewパネルのHTMLコンテンツを生成する
 * Viteでビルドされた Vue アプリを読み込む
 * Content Security Policy (CSP) を適切に設定してXSSを防ぐ
 */
function getWebviewContent(
  webview: vscode.Webview,
  extensionUri: vscode.Uri
): string {
  // Viteビルド済みのアセットパスを取得
  const scriptUri = webview.asWebviewUri(
    vscode.Uri.joinPath(extensionUri, 'webview', 'dist', 'assets', 'index.js')
  );
  const styleUri = webview.asWebviewUri(
    vscode.Uri.joinPath(extensionUri, 'webview', 'dist', 'assets', 'index.css')
  );
  const wasmUri = webview.asWebviewUri(
    vscode.Uri.joinPath(extensionUri, 'webview', 'dist', 'assets', 'ai_agent_config_bg.wasm')
  );

  // CSPのnonce（スクリプトごとにランダム値を生成してインジェクション攻撃を防ぐ）
  const nonce = generateNonce();

  return /* html */ `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <!--
    Content Security Policy:
    - default-src 'none': デフォルト全拒否
    - script-src: nonceを持つスクリプトとwebview-originのスクリプトのみ許可
    - style-src: webview-originとインラインスタイルを許可（Vue SFCのscoped style用）
    - img-src: data: URIとwebview-originを許可
    - connect-src: なし（外部通信不要）
  -->
  <meta http-equiv="Content-Security-Policy" content="
    default-src 'none';
    script-src 'nonce-${nonce}' ${webview.cspSource};
    style-src 'unsafe-inline' ${webview.cspSource};
    img-src data: ${webview.cspSource};
    font-src ${webview.cspSource};
    wasm-src ${webview.cspSource};
  " />
  <title>AI Agent Config Generator</title>
  <link rel="stylesheet" href="${styleUri}" />
</head>
<body>
  <div id="app"></div>
  <!--
    WASM_URI をグローバル変数として渡す
    Vue側でWasmファイルのパスを知るために必要
  -->
  <script nonce="${nonce}">
    window.__WASM_URI__ = '${wasmUri}';
  </script>
  <script nonce="${nonce}" type="module" src="${scriptUri}"></script>
</body>
</html>`;
}

/**
 * CSP用のnonceを生成する（128bit のランダム値をbase64エンコード）
 */
function generateNonce(): string {
  const array = new Uint8Array(16);
  // Node.js の crypto モジュールを使用
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const crypto = require('crypto') as typeof import('crypto');
  crypto.getRandomValues(array);
  return Buffer.from(array).toString('base64');
}

/**
 * 現在のワークスペースフォルダを取得する
 * マルチルートワークスペースの場合は最初のフォルダを使用する
 */
function getWorkspaceFolder(): vscode.WorkspaceFolder | undefined {
  const folders = vscode.workspace.workspaceFolders;
  if (!folders || folders.length === 0) {
    return undefined;
  }
  // TODO: マルチルートワークスペースでフォルダ選択ダイアログを出す
  return folders[0];
}

