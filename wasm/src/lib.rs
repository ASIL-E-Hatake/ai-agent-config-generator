/*!
 * AI Agent Config Generator - Rust/Wasm処理エンジン
 *
 * 責務:
 * - プロジェクト設定のバリデーション
 * - エージェントMDファイルのテンプレートバインドと生成
 *
 * 設計方針:
 * - wasm-bindgen の型制約を避けるため、JS との境界では全て JSON 文字列でやり取りする
 * - パニックを使わず、Result 型でエラーを返す
 * - テンプレートは include_str! で Wasm バイナリに埋め込む（外部ファイル読み込み不可）
 */

use wasm_bindgen::prelude::*;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

// パニック時のエラーメッセージをブラウザの console に出力する（デバッグ用）
#[cfg(feature = "console_error_panic_hook")]
pub use console_error_panic_hook::set_once as set_panic_hook;

// ============================================================
// テンプレートの埋め込み
// wasm-pack ビルド時に src/templates/ のファイルをバイナリに含める
// ============================================================

const TEMPLATE_PM: &str = include_str!("templates/pm.md");
const TEMPLATE_ARCHITECT: &str = include_str!("templates/architect.md");
const TEMPLATE_DBA: &str = include_str!("templates/dba.md");
const TEMPLATE_FRONTEND: &str = include_str!("templates/frontend.md");
const TEMPLATE_BACKEND: &str = include_str!("templates/backend.md");
const TEMPLATE_BATCH: &str = include_str!("templates/batch.md");
const TEMPLATE_REVIEWER: &str = include_str!("templates/reviewer.md");
const TEMPLATE_TEST: &str = include_str!("templates/test.md");

// ============================================================
// データ型定義（JSON デシリアライズ用）
// extension/src/types.ts と同じ構造を Rust で表現する
// ============================================================

#[derive(Debug, Deserialize)]
struct AgentConfig {
    #[serde(rename = "schemaVersion")]
    schema_version: String,
    project: ProjectInfo,
    agents: Vec<AgentRoleConfig>,
    #[serde(rename = "orchestrationMode")]
    orchestration_mode: String,
    options: RecommendedOptions,
}

#[derive(Debug, Deserialize)]
struct ProjectInfo {
    name: String,
    description: String,
    artifacts: Vec<String>,
    languages: Vec<LanguageConfig>,
    databases: Vec<DatabaseConfig>,
    infrastructure: Vec<String>,
    #[serde(rename = "testFrameworks")]
    test_frameworks: Vec<String>,
    #[serde(rename = "codingStandards")]
    coding_standards: Vec<String>,
}

#[derive(Debug, Deserialize)]
struct LanguageConfig {
    id: String,
    label: String,
    version: String,
    frameworks: Vec<String>,
}

#[derive(Debug, Deserialize)]
struct DatabaseConfig {
    #[serde(rename = "type")]
    db_type: String,
    version: String,
    orm: Option<String>,
}

#[derive(Debug, Deserialize)]
struct AgentRoleConfig {
    role: String,
    enabled: bool,
    name: String,
    #[serde(rename = "additionalInstructions")]
    additional_instructions: String,
}

#[derive(Debug, Deserialize)]
struct RecommendedOptions {
    #[serde(rename = "enableWorkLog")]
    enable_work_log: bool,
    #[serde(rename = "enableTodoTracking")]
    enable_todo_tracking: bool,
    #[serde(rename = "enableMandatoryReview")]
    enable_mandatory_review: bool,
    #[serde(rename = "enableSecurityCheck")]
    enable_security_check: bool,
}

// ============================================================
// レスポンス型
// ============================================================

#[derive(Serialize)]
struct ValidateResult {
    valid: bool,
    errors: Vec<String>,
}

#[derive(Serialize)]
struct GenerateResult {
    ok: bool,
    files: Option<Vec<GeneratedFile>>,
    error: Option<String>,
}

#[derive(Serialize)]
struct GeneratedFile {
    path: String,
    content: String,
}

// ============================================================
// Wasm エクスポート関数
// ============================================================

/// プロジェクト設定のバリデーションを行う
///
/// # 引数
/// - `config_json`: AgentConfig の JSON 文字列
///
/// # 戻り値
/// `{ valid: bool, errors: string[] }` 形式の JSON 文字列
#[wasm_bindgen]
pub fn validate_config(config_json: &str) -> String {
    // デバッグ用パニックフックを初期化（初回のみ）
    #[cfg(feature = "console_error_panic_hook")]
    console_error_panic_hook::set_once();

    let result = match serde_json::from_str::<AgentConfig>(config_json) {
        Ok(config) => run_validation(&config),
        Err(e) => ValidateResult {
            valid: false,
            errors: vec![format!("設定JSONのパースに失敗しました: {}", e)],
        },
    };

    // シリアライズ失敗は現実的にあり得ないが、失敗時はフォールバックを返す
    serde_json::to_string(&result).unwrap_or_else(|_| {
        r#"{"valid":false,"errors":["内部エラー: レスポンスのシリアライズに失敗"]}"#.to_string()
    })
}

/// 設定からエージェントMDファイルを生成する
///
/// # 引数
/// - `config_json`: AgentConfig の JSON 文字列
///
/// # 戻り値
/// `{ ok: bool, files?: { path: string, content: string }[], error?: string }` 形式の JSON 文字列
#[wasm_bindgen]
pub fn generate_markdown_files(config_json: &str) -> String {
    #[cfg(feature = "console_error_panic_hook")]
    console_error_panic_hook::set_once();

    let result = match serde_json::from_str::<AgentConfig>(config_json) {
        Ok(config) => {
            // バリデーションを先に実行する
            let validation = run_validation(&config);
            if !validation.valid {
                return serde_json::to_string(&GenerateResult {
                    ok: false,
                    files: None,
                    error: Some(validation.errors.join(", ")),
                })
                .unwrap_or_default();
            }
            generate_files(&config)
        }
        Err(e) => GenerateResult {
            ok: false,
            files: None,
            error: Some(format!("設定JSONのパースに失敗しました: {}", e)),
        },
    };

    serde_json::to_string(&result).unwrap_or_else(|_| {
        r#"{"ok":false,"error":"内部エラー: レスポンスのシリアライズに失敗"}"#.to_string()
    })
}

// ============================================================
// バリデーションロジック
// ============================================================

/// 設定値の整合性チェックを実行する
fn run_validation(config: &AgentConfig) -> ValidateResult {
    let mut errors = Vec::new();

    // 必須フィールドチェック
    if config.project.name.trim().is_empty() {
        errors.push("プロジェクト名を入力してください".to_string());
    } else if config.project.name.len() > 100 {
        errors.push("プロジェクト名は100文字以内にしてください".to_string());
    }

    if config.project.description.trim().is_empty() {
        errors.push("プロジェクト概要を入力してください".to_string());
    } else if config.project.description.len() > 2000 {
        errors.push("プロジェクト概要は2000文字以内にしてください".to_string());
    }

    if config.project.artifacts.is_empty() {
        errors.push("成果物の種類を1つ以上選択してください".to_string());
    }

    if config.project.languages.is_empty() {
        errors.push("使用言語を1つ以上追加してください".to_string());
    }

    // 有効なエージェントが最低1つ必要
    let enabled_count = config.agents.iter().filter(|a| a.enabled).count();
    if enabled_count == 0 {
        errors.push("有効なエージェントを1つ以上選択してください".to_string());
    }

    // スキーマバージョン確認
    if config.schema_version.is_empty() {
        errors.push("スキーマバージョンが設定されていません".to_string());
    }

    // 言語のバリデーション
    for lang in &config.project.languages {
        if lang.label.trim().is_empty() {
            errors.push("言語名が空のエントリがあります".to_string());
        }
    }

    // DB のバリデーション
    for db in &config.project.databases {
        if db.db_type.trim().is_empty() {
            errors.push("DB種別が空のエントリがあります".to_string());
        }
    }

    ValidateResult {
        valid: errors.is_empty(),
        errors,
    }
}

// ============================================================
// MDファイル生成ロジック
// ============================================================

/// 有効なエージェントのMDファイルを生成する
fn generate_files(config: &AgentConfig) -> GenerateResult {
    let mut files = Vec::new();

    for agent in &config.agents {
        if !agent.enabled {
            continue;
        }

        // ロールに対応するテンプレートを取得する
        let template = match get_template(&agent.role) {
            Some(t) => t,
            None => {
                // 未知のロールはスキップしてログに記録
                continue;
            }
        };

        // テンプレート変数を構築する
        let vars = build_template_vars(config, agent);

        // テンプレートにバインドして文字列を生成する
        let content = bind_template(template, &vars);

        files.push(GeneratedFile {
            path: format!(".claude/agents/{}.md", agent.role),
            content,
        });
    }

    GenerateResult {
        ok: true,
        files: Some(files),
        error: None,
    }
}

/// ロール名からテンプレート文字列を取得する
fn get_template(role: &str) -> Option<&'static str> {
    match role {
        "pm" => Some(TEMPLATE_PM),
        "architect" => Some(TEMPLATE_ARCHITECT),
        "dba" => Some(TEMPLATE_DBA),
        "frontend" => Some(TEMPLATE_FRONTEND),
        "backend" => Some(TEMPLATE_BACKEND),
        "batch" => Some(TEMPLATE_BATCH),
        "reviewer" => Some(TEMPLATE_REVIEWER),
        "test" => Some(TEMPLATE_TEST),
        _ => None,
    }
}

/// テンプレートバインド用の変数マップを構築する
fn build_template_vars(config: &AgentConfig, agent: &AgentRoleConfig) -> HashMap<String, String> {
    let mut vars = HashMap::new();
    let project = &config.project;

    // 言語一覧の整形
    let languages_list = project.languages
        .iter()
        .map(|l| {
            if l.frameworks.is_empty() {
                format!("- {} {}", l.label, l.version)
            } else {
                format!("- {} {} ({})", l.label, l.version, l.frameworks.join(", "))
            }
        })
        .collect::<Vec<_>>()
        .join("\n");

    // DB一覧の整形
    let db_list = if project.databases.is_empty() {
        "- なし".to_string()
    } else {
        project.databases
            .iter()
            .map(|d| match &d.orm {
                Some(orm) if !orm.is_empty() => format!("- {} {} / {}", d.db_type, d.version, orm),
                _ => format!("- {} {}", d.db_type, d.version),
            })
            .collect::<Vec<_>>()
            .join("\n")
    };

    // 成果物の日本語化
    let artifact_labels: HashMap<&str, &str> = [
        ("web-api", "Web API"),
        ("web-ui", "Web画面"),
        ("batch", "バッチ処理"),
        ("mobile-app", "モバイルアプリ"),
        ("cli", "CLIツール"),
        ("library", "ライブラリ"),
    ]
    .into_iter()
    .collect();

    let artifacts_list = project.artifacts
        .iter()
        .map(|a| artifact_labels.get(a.as_str()).copied().unwrap_or(a.as_str()))
        .collect::<Vec<_>>()
        .join("、");

    // オプションルールの生成
    let mut option_rules = Vec::new();
    if config.options.enable_work_log {
        option_rules.push("- 作業内容・判断理由を `docs/work-log/YYYY-MM-DD.md` に記録すること");
    }
    if config.options.enable_todo_tracking {
        option_rules.push("- コード内のTODO/FIXMEを完了報告前にリストアップし、未解決のまま完了としないこと");
    }
    if config.options.enable_mandatory_review {
        option_rules.push("- コード変更時は必ずレビュアーエージェントの承認を得ること");
    }
    if config.options.enable_security_check {
        option_rules.push("- OWASP Top10 を参照したセキュリティ観点でのレビューを行うこと");
    }
    let option_rules_str = if option_rules.is_empty() {
        "- 特になし".to_string()
    } else {
        option_rules.join("\n")
    };

    // 連携方式の日本語化
    let orchestration_label = match config.orchestration_mode.as_str() {
        "centralized" => "統括型（PMが全体を管理）",
        "mesh" => "メッシュ型（各エージェントが自律的に直接通信）",
        "hybrid" => "ハイブリッド型（PM統括 + 隣接エージェント間の直接通信）",
        other => other,
    };

    // 変数マップに登録
    vars.insert("PROJECT_NAME".to_string(), project.name.clone());
    vars.insert("PROJECT_DESCRIPTION".to_string(), project.description.clone());
    vars.insert("ARTIFACTS".to_string(), artifacts_list);
    vars.insert("LANGUAGES".to_string(), languages_list);
    vars.insert("DATABASES".to_string(), db_list);
    vars.insert("INFRASTRUCTURE".to_string(),
        if project.infrastructure.is_empty() { "なし".to_string() }
        else { project.infrastructure.join("、") }
    );
    vars.insert("TEST_FRAMEWORKS".to_string(),
        if project.test_frameworks.is_empty() { "なし".to_string() }
        else { project.test_frameworks.join("、") }
    );
    vars.insert("CODING_STANDARDS".to_string(),
        if project.coding_standards.is_empty() { "特定なし".to_string() }
        else { project.coding_standards.join("、") }
    );
    vars.insert("AGENT_NAME".to_string(), agent.name.clone());
    vars.insert("AGENT_ROLE".to_string(), agent.role.clone());
    vars.insert("ADDITIONAL_INSTRUCTIONS".to_string(),
        if agent.additional_instructions.trim().is_empty() { "特記事項なし".to_string() }
        else { agent.additional_instructions.clone() }
    );
    vars.insert("OPTION_RULES".to_string(), option_rules_str);
    vars.insert("ORCHESTRATION_MODE".to_string(), orchestration_label.to_string());

    vars
}

/// テンプレート文字列の `{{変数名}}` を変数マップの値で置換する
///
/// - 未定義の変数は空文字列に置換する
/// - 大文字_区切りの変数名のみサポート（例: PROJECT_NAME）
fn bind_template(template: &str, vars: &HashMap<String, String>) -> String {
    // 手動パース: {{...}} を検索して置換する
    // 正規表現を使わず実装してwasmバイナリサイズを抑える
    let mut result = String::with_capacity(template.len() + 512);
    let mut chars = template.chars().peekable();

    while let Some(ch) = chars.next() {
        if ch == '{' {
            if chars.peek() == Some(&'{') {
                // {{ を発見 → 変数名を読み取る
                chars.next(); // 2つ目の '{' を消費
                let mut key = String::new();
                let mut closed = false;

                // for-in は chars の可変借用をループ全体で保持するため、
                // ループ内で chars.peek() を呼ぶと二重借用になりコンパイルエラーになる。
                // while let で next() を呼ぶと借用が各ステップで解放されるため問題ない。
                while let Some(inner) = chars.next() {
                    if inner == '}' {
                        // 次の文字も '}' か確認
                        if chars.peek() == Some(&'}') {
                            chars.next(); // 2つ目の '}' を消費
                            closed = true;
                            break;
                        }
                        key.push(inner);
                    } else {
                        key.push(inner);
                    }
                }

                if closed {
                    // 変数マップから値を取得して置換（未定義は空文字）
                    let value = vars.get(key.trim()).map(String::as_str).unwrap_or("");
                    result.push_str(value);
                } else {
                    // 閉じタグが見つからなかった場合はそのまま出力
                    result.push_str("{{");
                    result.push_str(&key);
                }
            } else {
                result.push(ch);
            }
        } else {
            result.push(ch);
        }
    }

    result
}

// ============================================================
// テスト（wasm-pack test でも動作する）
// ============================================================

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_bind_template_basic() {
        let template = "Hello, {{NAME}}! Project: {{PROJECT_NAME}}";
        let mut vars = HashMap::new();
        vars.insert("NAME".to_string(), "World".to_string());
        vars.insert("PROJECT_NAME".to_string(), "MyApp".to_string());

        let result = bind_template(template, &vars);
        assert_eq!(result, "Hello, World! Project: MyApp");
    }

    #[test]
    fn test_bind_template_undefined_var() {
        let template = "{{UNDEFINED}} should be empty";
        let vars = HashMap::new();
        let result = bind_template(template, &vars);
        assert_eq!(result, " should be empty");
    }

    #[test]
    fn test_validate_empty_config() {
        let config_json = r#"{
            "schemaVersion": "1.0.0",
            "project": {
                "name": "",
                "description": "",
                "artifacts": [],
                "languages": [],
                "databases": [],
                "infrastructure": [],
                "testFrameworks": [],
                "codingStandards": []
            },
            "agents": [],
            "orchestrationMode": "hybrid",
            "options": {
                "enableWorkLog": false,
                "enableTodoTracking": false,
                "enableMandatoryReview": false,
                "enableSecurityCheck": false
            }
        }"#;

        let result_json = validate_config(config_json);
        let result: serde_json::Value = serde_json::from_str(&result_json).unwrap();
        assert_eq!(result["valid"], false);
        assert!(result["errors"].as_array().unwrap().len() > 0);
    }
}
