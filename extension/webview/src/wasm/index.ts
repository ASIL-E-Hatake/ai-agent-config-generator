/**
 * Rust/Wasmモジュールのラッパー
 * Wasmの初期化を行い、型安全なAPIを提供する
 *
 * 設計方針:
 * - Wasmとのやり取りは全てこのファイルを経由させる
 * - JSON文字列でやり取りするWasm APIをTypeScriptの型で包む
 * - Wasmが未初期化の場合はフォールバック（純粋TS実装）を使う
 */

// パス解説: src/wasm/ → src/ → webview/ → extension/ → src/types
import type { AgentConfig } from '../../../src/types';

// vscode.d.ts の triple-slash reference はモジュールスコープでは効かないため
// このファイル内で Window を直接拡張する
declare global {
  interface Window {
    __WASM_URI__: string;
  }
}

// ============================================================
// Wasm モジュールの型定義
// ============================================================

interface WasmModule {
  validate_config: (configJson: string) => string;
  generate_markdown_files: (configJson: string) => string;
  render_template: (templateName: string, varsJson: string) => string;
}

interface ValidateResult {
  valid: boolean;
  errors: string[];
}

interface GenerateResult {
  ok: boolean;
  files?: Array<{ path: string; content: string }>;
  error?: string;
}

// ============================================================
// Wasm初期化
// ============================================================

let wasmModule: WasmModule | null = null;

/**
 * Wasmモジュールを初期化する
 * VSCode Webviewから提供されるURIを使用してWasmファイルを読み込む
 */
export async function initWasm(): Promise<void> {
  try {
    // extension.ts から window.__WASM_URI__ で注入されたURIを使う
    const wasmUri = window.__WASM_URI__;
    if (!wasmUri) {
      console.warn('[Wasm] __WASM_URI__ が設定されていません。フォールバックモードで動作します。');
      return;
    }

    // wasm-packが生成したJSグルーコードを動的インポートする
    // NOTE: Viteのbuild設定でWasmを assets に含める必要がある
    const wasmGlue = await import(/* @vite-ignore */ `${wasmUri.replace('_bg.wasm', '.js')}`);
    await wasmGlue.default(wasmUri);
    wasmModule = wasmGlue as WasmModule;
    console.info('[Wasm] 初期化完了');
  } catch (err) {
    // Wasmの読み込みに失敗した場合はフォールバックで動作する
    console.warn('[Wasm] 初期化失敗。TypeScriptフォールバックで動作します:', err);
  }
}

// ============================================================
// 公開API
// ============================================================

/**
 * プロジェクト設定のバリデーションを行う
 * Wasmが利用可能であればWasmで処理し、そうでなければTSで検証する
 */
export function validateConfig(config: AgentConfig): ValidateResult {
  if (wasmModule) {
    try {
      const resultJson = wasmModule.validate_config(JSON.stringify(config));
      return JSON.parse(resultJson) as ValidateResult;
    } catch (err) {
      console.error('[Wasm] validate_config エラー:', err);
    }
  }
  // フォールバック: TypeScriptによる基本バリデーション
  return fallbackValidate(config);
}

/**
 * 設定からエージェントMDファイルを生成する
 * プレビュー表示に使用する（実際の書き込みはextension.ts側で行う）
 */
export function generateMarkdownFiles(config: AgentConfig): GenerateResult {
  if (wasmModule) {
    try {
      const resultJson = wasmModule.generate_markdown_files(JSON.stringify(config));
      return JSON.parse(resultJson) as GenerateResult;
    } catch (err) {
      console.error('[Wasm] generate_markdown_files エラー:', err);
      return { ok: false, error: String(err) };
    }
  }
  // フォールバック: プレビュー生成不可の場合はエラーとして返す
  return { ok: false, error: 'Wasmモジュールが読み込まれていません' };
}

// ============================================================
// フォールバック実装
// ============================================================

/**
 * Wasmが利用できない場合のTypeScriptフォールバックバリデーション
 */
function fallbackValidate(config: AgentConfig): ValidateResult {
  const errors: string[] = [];

  if (!config.project.name.trim()) {
    errors.push('プロジェクト名を入力してください');
  }
  if (!config.project.description.trim()) {
    errors.push('プロジェクト概要を入力してください');
  }
  if (config.project.artifacts.length === 0) {
    errors.push('成果物の種類を1つ以上選択してください');
  }
  if (config.project.languages.length === 0) {
    errors.push('使用言語を1つ以上追加してください');
  }
  if (!config.agents.some((a) => a.enabled)) {
    errors.push('有効なエージェントを1つ以上選択してください');
  }

  return { valid: errors.length === 0, errors };
}
