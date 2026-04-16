use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use portable_pty::{native_pty_system, CommandBuilder, PtySize};
use std::collections::HashMap;
use std::io::{Read, Write};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tokio::sync::Mutex;
use uuid::Uuid;

pub type TerminalId = String;

struct TerminalSession {
    writer: Arc<Mutex<Box<dyn Write + Send>>>,
    // Held to keep the child alive; dropped on kill
    _child: Box<dyn portable_pty::Child + Send + Sync>,
    pub pid: Option<u32>,
}

pub struct TerminalManager {
    sessions: Mutex<HashMap<TerminalId, TerminalSession>>,
}

impl TerminalManager {
    pub fn new() -> Self {
        Self {
            sessions: Mutex::new(HashMap::new()),
        }
    }

    pub async fn get_pids(&self) -> HashMap<TerminalId, u32> {
        let sessions = self.sessions.lock().await;
        sessions
            .iter()
            .filter_map(|(id, s)| s.pid.map(|p| (id.clone(), p)))
            .collect()
    }
}

pub async fn create_terminal(
    manager: &TerminalManager,
    app: AppHandle,
    command: Option<String>,
) -> Result<TerminalId, String> {
    let id = Uuid::new_v4().to_string();
    let id_clone = id.clone();
    let app_clone = app.clone();

    let (writer, child) =
        tokio::task::spawn_blocking(move || -> Result<_, String> {
            let pty_system = native_pty_system();

            let pair = pty_system
                .openpty(PtySize {
                    rows: 24,
                    cols: 80,
                    pixel_width: 0,
                    pixel_height: 0,
                })
                .map_err(|e| e.to_string())?;

            let user_shell =
                std::env::var("SHELL").unwrap_or_else(|_| "/bin/zsh".to_string());

            let mut cmd = match command {
                Some(ref prog) => {
                    // Run via login shell so ~/.zprofile / ~/.bash_profile are sourced,
                    // giving us the full user PATH (homebrew, npm globals, etc.)
                    let mut c = CommandBuilder::new(&user_shell);
                    c.args(["-l", "-c", prog.as_str()]);
                    c
                }
                None => CommandBuilder::new(&user_shell),
            };

            // Inherit environment so $PATH, $HOME, etc. are available
            for (k, v) in std::env::vars() {
                cmd.env(k, v);
            }
            // Ensure homebrew and common tool paths are always present
            let extra_paths = [
                "/opt/homebrew/bin",
                "/usr/local/bin",
                "/opt/homebrew/sbin",
            ];
            if let Ok(current_path) = std::env::var("PATH") {
                let mut parts: Vec<&str> = current_path.split(':').collect();
                for p in extra_paths.iter().rev() {
                    if !parts.contains(p) {
                        parts.insert(0, p);
                    }
                }
                cmd.env("PATH", parts.join(":"));
            }
            cmd.env("TERM", "xterm-256color");

            let child = pair
                .slave
                .spawn_command(cmd)
                .map_err(|e| e.to_string())?;

            let mut reader = pair
                .master
                .try_clone_reader()
                .map_err(|e| e.to_string())?;

            let writer = pair.master.take_writer().map_err(|e| e.to_string())?;

            // Reader loop on a dedicated OS thread to avoid blocking tokio executor
            std::thread::spawn(move || {
                let mut buf = [0u8; 4096];
                loop {
                    match reader.read(&mut buf) {
                        Ok(0) => {
                            let _ = app_clone.emit(
                                "terminal:closed",
                                serde_json::json!({ "id": id_clone }),
                            );
                            break;
                        }
                        Ok(n) => {
                            let data = BASE64.encode(&buf[..n]);
                            let _ = app_clone.emit(
                                "terminal:data",
                                serde_json::json!({ "id": id_clone, "data": data }),
                            );
                        }
                        Err(_) => break,
                    }
                }
            });

            Ok((writer, child))
        })
        .await
        .map_err(|e| e.to_string())??;

    let pid = child.process_id();
    let session = TerminalSession {
        writer: Arc::new(Mutex::new(writer)),
        _child: child,
        pid,
    };

    manager.sessions.lock().await.insert(id.clone(), session);
    Ok(id)
}

pub async fn write_terminal(
    manager: &TerminalManager,
    id: &TerminalId,
    data: &str,
) -> Result<(), String> {
    let sessions = manager.sessions.lock().await;
    let session = sessions
        .get(id)
        .ok_or_else(|| format!("terminal {id} not found"))?;
    let mut writer = session.writer.lock().await;
    writer
        .write_all(data.as_bytes())
        .map_err(|e| e.to_string())
}

pub async fn kill_terminal(
    manager: &TerminalManager,
    id: &TerminalId,
) -> Result<(), String> {
    let mut sessions = manager.sessions.lock().await;
    sessions
        .remove(id)
        .ok_or_else(|| format!("terminal {id} not found"))?;
    // Dropping TerminalSession drops _child, killing the process
    Ok(())
}
