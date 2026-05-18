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
import type { AgentConfig, ExtensionMessage, PersonalConfig, WebviewMessage } from './types';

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
  // ============================================================
  // Output Channel（VSCode の「出力」タブに表示）
  // ============================================================
  const out = vscode.window.createOutputChannel('AI Agent Config');
  // activate() に到達したことを通知バーで即座に確認する（デバッグ用）
  out.appendLine(`[${ts()}] activate() 開始 — extensionUri: ${context.extensionUri.fsPath}`);
  out.show(true); // 出力タブを開く（フォーカスは奪わない）

  /** タイムスタンプ付きログ出力ヘルパー */
  function log(msg: string): void {
    out.appendLine(`[${ts()}] ${msg}`);
  }

  // WebviewPanel のシングルトン参照
  // 複数のパネルを開かせないために保持する
  let currentPanel: vscode.WebviewPanel | undefined;

  const disposable = vscode.commands.registerCommand('ai-agent-config.open', async () => {
    log('コマンド ai-agent-config.open が呼ばれました');

    // ワークスペースが開かれているか確認
    const workspaceFolder = getWorkspaceFolder();
    if (!workspaceFolder) {
      log('ERROR: ワークスペースフォルダが見つかりません');
      vscode.window.showErrorMessage(
        'AI Agent Config: フォルダを開いた状態で実行してください。'
      );
      return;
    }
    log(`ワークスペース: ${workspaceFolder.uri.fsPath}`);

    // 既にパネルが開いている場合は前面に出す（重複防止）
    if (currentPanel) {
      log('既存パネルを前面に表示します');
      currentPanel.reveal(vscode.ViewColumn.One);
      return;
    }

    // Webviewパネルを生成
    log('WebviewPanel を作成します');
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
    log('WebviewPanel 作成完了');

    // パネルのHTMLを設定
    try {
      const html = getWebviewContent(currentPanel.webview, context.extensionUri);
      currentPanel.webview.html = html;
      log('webview.html 設定完了');
    } catch (err) {
      log(`ERROR: getWebviewContent 失敗 — ${err instanceof Error ? err.stack : String(err)}`);
      currentPanel.dispose();
      currentPanel = undefined;
      return;
    }

    // パネルが閉じられたときにシングルトン参照をクリア
    currentPanel.onDidDispose(
      () => {
        log('WebviewPanel が閉じられました');
        currentPanel = undefined;
      },
      null,
      context.subscriptions
    );

    // Webview → Extension メッセージハンドラ
    log('onDidReceiveMessage リスナーを登録します');
    currentPanel.webview.onDidReceiveMessage(
      async (message: WebviewMessage) => {
        log(`Webview からメッセージ受信: type="${message.type}" — ペイロード: ${safeStringify(message)}`);

        if (!currentPanel) {
          log('WARNING: currentPanel が undefined のためメッセージを無視します');
          return;
        }

        try {
          switch (message.type) {
            case 'ready':
              log('ready ハンドラを実行します');
              await handleReady(currentPanel, workspaceFolder.uri, log);
              break;

            case 'save':
              log('save ハンドラを実行します');
              await handleSave(currentPanel, workspaceFolder.uri, message.config, message.personal, false, log);
              break;

            case 'generate':
              log('generate ハンドラを実行します');
              await handleGenerate(currentPanel, workspaceFolder.uri, message.config, message.personal, context.extensionUri, log);
              break;

            default:
              log(`WARNING: 未知のメッセージタイプ: ${(message as {type: string}).type}`);
          }
        } catch (err) {
          log(`ERROR: メッセージハンドラで予期しないエラー — ${err instanceof Error ? err.stack : String(err)}`);
          currentPanel?.webview.postMessage({ type: 'error', message: String(err) } satisfies ExtensionMessage);
        }
      },
      null,
      context.subscriptions
    );
    log('onDidReceiveMessage リスナー登録完了 — Webview の ready 待機中...');
  });

  context.subscriptions.push(disposable);
  context.subscriptions.push(out);
  log('activate() 完了');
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
  workspaceUri: vscode.Uri,
  log: (msg: string) => void
): Promise<void> {
  log(`  既存設定を読み込み中: ${CONFIG_RELATIVE_PATH}`);
  const config = await readJsonFile<AgentConfig>(workspaceUri, CONFIG_RELATIVE_PATH);
  log(`  config 読み込み結果: ${config ? '既存設定あり' : 'なし（新規）'}`);

  log(`  既存設定を読み込み中: ${PERSONAL_RELATIVE_PATH}`);
  const personal = await readJsonFile<PersonalConfig>(workspaceUri, PERSONAL_RELATIVE_PATH);
  log(`  personal 読み込み結果: ${personal ? '既存設定あり' : 'なし（新規）'}`);

  const message: ExtensionMessage = { type: 'init', config, personal };
  const sent = panel.webview.postMessage(message);
  log(`  init メッセージを Webview に送信: ${JSON.stringify(sent)}`);
}

/**
 * 設定保存処理
 * config.json と personal.json を書き込み、.gitignore を更新する
 * @param silent true の場合は saveResult を Webview に送信しない（handleGenerate から呼ぶ際に使用）
 */
async function handleSave(
  panel: vscode.WebviewPanel,
  workspaceUri: vscode.Uri,
  config: AgentConfig,
  personal: PersonalConfig,
  silent = false,
  log: (msg: string) => void = () => undefined
): Promise<void> {
  try {
    log(`  schemaVersion を設定: ${SCHEMA_VERSION}`);
    config.schemaVersion = SCHEMA_VERSION;
    personal.schemaVersion = SCHEMA_VERSION;

    log(`  ディレクトリ確保: .vscode`);
    await ensureDirectory(workspaceUri, '.vscode');

    log(`  書き込み: ${CONFIG_RELATIVE_PATH}`);
    await writeJsonFile(workspaceUri, CONFIG_RELATIVE_PATH, config);
    log(`  書き込み完了: ${CONFIG_RELATIVE_PATH}`);

    log(`  書き込み: ${PERSONAL_RELATIVE_PATH}`);
    await writeJsonFile(workspaceUri, PERSONAL_RELATIVE_PATH, personal);
    log(`  書き込み完了: ${PERSONAL_RELATIVE_PATH}`);

    log(`  .gitignore 更新`);
    await ensureGitignoreEntry(workspaceUri, GITIGNORE_ENTRY);
    log(`  .gitignore 更新完了`);

    if (!silent) {
      const message: ExtensionMessage = {
        type: 'saveResult',
        success: true,
        configPath: CONFIG_RELATIVE_PATH,
        personalPath: PERSONAL_RELATIVE_PATH,
      };
      panel.webview.postMessage(message);
      log(`  saveResult を Webview に送信しました`);
    } else {
      log(`  silent モードのため saveResult は送信しません`);
    }
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    log(`  ERROR: handleSave 失敗 — ${err instanceof Error ? err.stack : String(err)}`);
    vscode.window.showErrorMessage(`設定の保存に失敗しました: ${errorMessage}`);

    const message: ExtensionMessage = {
      type: 'error',
      message: `保存エラー: ${errorMessage}`,
    };
    panel.webview.postMessage(message);
    // silent モードでも保存失敗はエラーとして再スローし呼び出し元でハンドリングさせる
    if (silent) {
      throw err;
    }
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
  extensionUri: vscode.Uri,
  log: (msg: string) => void = () => undefined
): Promise<void> {
  try {
    log(`  有効エージェント数: ${config.agents.filter((a) => a.enabled).length}`);
    log(`  有効エージェント: ${config.agents.filter((a) => a.enabled).map((a) => a.role).join(', ')}`);

    // まず設定を保存する（saveResult は送らない — generateResult で一括通知する）
    log(`  handleSave(silent=true) を呼び出します`);
    await handleSave(panel, workspaceUri, config, personal, true, log);
    log(`  handleSave 完了`);

    // .claude/agents/ ディレクトリを作成（なければ）
    log(`  ディレクトリ確保: ${AGENTS_DIR}`);
    await ensureDirectory(workspaceUri, AGENTS_DIR);

    log(`  generateAgentMarkdownFiles を開始します`);
    const generatedFiles = await generateAgentMarkdownFiles(workspaceUri, config, personal, extensionUri, log);
    log(`  generateAgentMarkdownFiles 完了: ${generatedFiles.join(', ')}`);

    const message: ExtensionMessage = {
      type: 'generateResult',
      success: true,
      generatedFiles,
    };
    panel.webview.postMessage(message);
    log(`  generateResult(success=true) を Webview に送信しました`);

    vscode.window.showInformationMessage(
      `エージェント設定ファイルを生成しました（${generatedFiles.length}ファイル）`
    );
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    log(`  ERROR: handleGenerate 失敗 — ${err instanceof Error ? err.stack : String(err)}`);
    vscode.window.showErrorMessage(`ファイル生成に失敗しました: ${errorMessage}`);

    const message: ExtensionMessage = {
      type: 'generateResult',
      success: false,
      error: errorMessage,
    };
    panel.webview.postMessage(message);
    log(`  generateResult(success=false) を Webview に送信しました`);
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
  extensionUri: vscode.Uri,
  log: (msg: string) => void = () => undefined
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
    log(`    テンプレート読み込み: ${templateUri.fsPath}`);
    const templateBytes = await vscode.workspace.fs.readFile(templateUri);
    const template = Buffer.from(templateBytes).toString('utf-8');
    log(`    テンプレート読み込み完了 (${template.length} 文字)`);

    // テンプレートに値をバインドする
    const agentPersonality = personalMap.get(agent.role);
    const rendered = bindTemplate(template, config, agent, agentPersonality ?? null);
    log(`    バインド完了 (${rendered.length} 文字)`);

    // ファイルを書き出す
    const outputPath = `${AGENTS_DIR}/${agent.role}.md`;
    const outputUri = vscode.Uri.joinPath(workspaceUri, outputPath);
    log(`    書き出し: ${outputUri.fsPath}`);
    await vscode.workspace.fs.writeFile(outputUri, Buffer.from(rendered, 'utf-8'));
    log(`    書き出し完了: ${outputPath}`);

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
    script-src 'nonce-${nonce}' 'wasm-unsafe-eval' ${webview.cspSource};
    style-src 'unsafe-inline' ${webview.cspSource};
    img-src data: ${webview.cspSource};
    font-src ${webview.cspSource};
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
 * Node.js の crypto.randomBytes を使用（全バージョン対応）
 * getRandomValues は Node.js 19+ でしか require('crypto') から使えないため使わない
 */
function generateNonce(): string {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const crypto = require('crypto') as typeof import('crypto');
  return crypto.randomBytes(16).toString('base64');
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

// ============================================================
// ログユーティリティ
// ============================================================

/** HH:MM:SS.mmm 形式のタイムスタンプを返す */
function ts(): string {
  return new Date().toTimeString().slice(0, 12);
}

/**
 * オブジェクトを安全に JSON 文字列化する（循環参照・巨大ペイロードを丸める）
 * メッセージのペイロードログ出力用
 */
function safeStringify(obj: unknown, maxLen = 300): string {
  try {
    const str = JSON.stringify(obj, (_key, val) => {
      // 配列・オブジェクトの要素数が多い場合は要約する
      if (Array.isArray(val) && val.length > 5) {
        return `[Array(${val.length})]`;
      }
      return val;
    });
    return str.length > maxLen ? str.slice(0, maxLen) + '...(省略)' : str;
  } catch {
    return String(obj);
  }
}

