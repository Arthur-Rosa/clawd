mod agents;
mod config;
mod monitor;
mod obsidian;
mod terminals;

use std::sync::Arc;
use tauri::Manager;

// ── Terminal commands ──────────────────────────────────────────────────────

#[tauri::command]
async fn create_terminal(
    state: tauri::State<'_, terminals::TerminalManager>,
    app: tauri::AppHandle,
    command: Option<String>,
) -> Result<String, String> {
    terminals::create_terminal(&state, app, command).await
}

#[tauri::command]
async fn write_terminal(
    state: tauri::State<'_, terminals::TerminalManager>,
    id: String,
    data: String,
) -> Result<(), String> {
    terminals::write_terminal(&state, &id, &data).await
}

#[tauri::command]
async fn kill_terminal(
    state: tauri::State<'_, terminals::TerminalManager>,
    id: String,
) -> Result<(), String> {
    terminals::kill_terminal(&state, &id).await
}

// ── Agent commands ─────────────────────────────────────────────────────────

#[tauri::command]
async fn spawn_agent(
    state: tauri::State<'_, Arc<agents::AgentManager>>,
    app: tauri::AppHandle,
    name: String,
    model: String,
) -> Result<String, String> {
    agents::spawn_agent(state.inner().clone(), app, name, model).await
}

#[tauri::command]
async fn kill_agent(
    state: tauri::State<'_, Arc<agents::AgentManager>>,
    id: String,
) -> Result<(), String> {
    agents::kill_agent(&state, &id).await
}

#[tauri::command]
async fn list_agents(
    state: tauri::State<'_, Arc<agents::AgentManager>>,
) -> Result<Vec<agents::AgentInfo>, String> {
    Ok(agents::list_agents(&state).await)
}

// ── Config commands ────────────────────────────────────────────────────────

#[tauri::command]
fn get_global_mcps() -> Vec<config::McpServerInfo> {
    config::get_global_mcps()
}

#[tauri::command]
fn get_global_agents() -> Vec<config::GlobalAgent> {
    config::get_global_agents()
}

// ── Obsidian commands ──────────────────────────────────────────────────────

#[tauri::command]
fn get_obsidian_notes() -> Vec<obsidian::ObsidianNote> {
    obsidian::get_obsidian_notes_impl()
}

#[tauri::command]
fn read_obsidian_note(path: String) -> Option<obsidian::ObsidianNoteDetail> {
    obsidian::read_obsidian_note_impl(path)
}

// ── Workspace ─────────────────────────────────────────────────────────────

/// Returns the workspace path to display.
/// Priority: CLAWD_WORKSPACE env var → $TMPDIR/clawd-workspace handoff file → cwd
#[tauri::command]
fn get_workspace_path() -> String {
    // 1. Env var (set when launched via `clawd` CLI)
    if let Ok(p) = std::env::var("CLAWD_WORKSPACE") {
        if !p.is_empty() {
            return p;
        }
    }

    // 2. Handoff file written by the CLI script
    let handoff = std::env::var("TMPDIR")
        .unwrap_or_else(|_| "/tmp".to_string());
    let handoff_path = std::path::Path::new(&handoff).join("clawd-workspace");
    if let Ok(content) = std::fs::read_to_string(&handoff_path) {
        let p = content.trim().to_string();
        if !p.is_empty() {
            return p;
        }
    }

    // 3. Actual cwd
    std::env::current_dir()
        .map(|p| p.to_string_lossy().to_string())
        .unwrap_or_else(|_| "~".to_string())
}

// ── Monitor commands ───────────────────────────────────────────────────────

#[tauri::command]
fn get_system_stats(
    state: tauri::State<'_, monitor::MonitorState>,
) -> monitor::SystemStats {
    monitor::get_system_stats_impl(&state)
}

#[tauri::command]
async fn get_agent_stats(
    term_state: tauri::State<'_, terminals::TerminalManager>,
    mon_state: tauri::State<'_, monitor::MonitorState>,
) -> Result<Vec<monitor::ProcessStat>, String> {
    let pids = term_state.get_pids().await;
    let pid_map: Vec<(String, u32)> = pids.into_iter().collect();
    Ok(monitor::get_agent_stats_impl(&mon_state, pid_map))
}

// ── Native terminal ────────────────────────────────────────────────────────

#[tauri::command]
fn open_native_terminal(command: Option<String>) -> Result<(), String> {
    let cmd = command.unwrap_or_else(|| "claude".to_string());
    let script = format!(
        r#"tell application "Terminal"
    activate
    do script "{}"
end tell"#,
        cmd.replace('"', "\\\"")
    );
    std::process::Command::new("osascript")
        .arg("-e")
        .arg(&script)
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

// ── App setup ──────────────────────────────────────────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .manage(terminals::TerminalManager::new())
        .manage(Arc::new(agents::AgentManager::new()))
        .manage(monitor::MonitorState::new())
        .invoke_handler(tauri::generate_handler![
            create_terminal,
            write_terminal,
            kill_terminal,
            spawn_agent,
            kill_agent,
            list_agents,
            get_global_mcps,
            get_global_agents,
            get_obsidian_notes,
            read_obsidian_note,
            get_workspace_path,
            open_native_terminal,
            get_system_stats,
            get_agent_stats,
        ])
        .setup(|app| {
            #[cfg(debug_assertions)]
            {
                let window = app.get_webview_window("main").unwrap();
                window.open_devtools();
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
