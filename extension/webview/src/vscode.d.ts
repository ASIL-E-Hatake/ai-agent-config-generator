/**
 * VSCode Webview API の型定義
 * VSCode拡張機能のWebview内でのみ利用可能なグローバルAPIを宣言する
 */

interface VsCodeApi {
  /** Extensionへメッセージを送信する */
  postMessage(message: unknown): void;
  /** Webviewの状態を保存する（ページリロード後も復元される） */
  setState(state: unknown): void;
  /** 保存された状態を取得する */
  getState(): unknown;
}

declare function acquireVsCodeApi(): VsCodeApi;

declare global {
  interface Window {
    /** wasm-packでビルドされたWasmファイルのURI（extension.tsから注入） */
    __WASM_URI__: string;
  }
}
