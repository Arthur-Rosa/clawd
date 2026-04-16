use std::collections::HashMap;
use std::process::Stdio;
use std::sync::Arc;
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::Mutex;
use uuid::Uuid;

pub type AgentId = String;

#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum AgentStatus {
    Running,
    Crashed,
    Done,
    Idle,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct AgentInfo {
    pub id: AgentId,
    pub name: String,
    pub model: String,
    pub status: AgentStatus,
}

struct AgentProcess {
    info: AgentInfo,
    // Held to keep the process alive; dropped on kill
    _handle: tokio::task::JoinHandle<()>,
    kill_tx: tokio::sync::oneshot::Sender<()>,
}

pub struct AgentManager {
    agents: Mutex<HashMap<AgentId, AgentProcess>>,
}

impl AgentManager {
    pub fn new() -> Self {
        Self {
            agents: Mutex::new(HashMap::new()),
        }
    }
}

pub async fn spawn_agent(
    manager: Arc<AgentManager>,
    app: AppHandle,
    name: String,
    model: String,
) -> Result<AgentId, String> {
    let id = Uuid::new_v4().to_string();

    let info = AgentInfo {
        id: id.clone(),
        name: name.clone(),
        model: model.clone(),
        status: AgentStatus::Running,
    };

    let (kill_tx, mut kill_rx) = tokio::sync::oneshot::channel::<()>();

    let id_clone = id.clone();
    let app_clone = app.clone();
    let manager_clone = manager.clone();

    let handle = tokio::spawn(async move {
        let mut child = match Command::new("claude")
            .arg("--model")
            .arg(&model)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
        {
            Ok(c) => c,
            Err(e) => {
                let _ = app_clone.emit(
                    "agent:status",
                    serde_json::json!({
                        "id": id_clone,
                        "status": "crashed",
                        "error": e.to_string()
                    }),
                );
                if let Some(agent) = manager_clone.agents.lock().await.get_mut(&id_clone) {
                    agent.info.status = AgentStatus::Crashed;
                }
                return;
            }
        };

        let stdout = child.stdout.take().expect("stdout piped");
        let stderr = child.stderr.take().expect("stderr piped");

        let app_out = app_clone.clone();
        let id_out = id_clone.clone();
        tokio::spawn(async move {
            let mut reader = BufReader::new(stdout).lines();
            while let Ok(Some(line)) = reader.next_line().await {
                let _ = app_out.emit(
                    "agent:output",
                    serde_json::json!({ "id": id_out, "line": line }),
                );
            }
        });

        let app_err = app_clone.clone();
        let id_err = id_clone.clone();
        tokio::spawn(async move {
            let mut reader = BufReader::new(stderr).lines();
            while let Ok(Some(line)) = reader.next_line().await {
                let _ = app_err.emit(
                    "agent:output",
                    serde_json::json!({ "id": id_err, "line": line, "stderr": true }),
                );
            }
        });

        tokio::select! {
            _ = &mut kill_rx => {
                let _ = child.kill().await;
            }
            status = child.wait() => {
                let final_status = match status {
                    Ok(s) if s.success() => "done",
                    _ => "crashed",
                };
                let _ = app_clone.emit(
                    "agent:status",
                    serde_json::json!({ "id": id_clone, "status": final_status }),
                );
                if let Some(agent) = manager_clone.agents.lock().await.get_mut(&id_clone) {
                    agent.info.status = if final_status == "done" {
                        AgentStatus::Done
                    } else {
                        AgentStatus::Crashed
                    };
                }
            }
        }
    });

    let process = AgentProcess {
        info,
        _handle: handle,
        kill_tx,
    };

    manager.agents.lock().await.insert(id.clone(), process);
    Ok(id)
}

pub async fn kill_agent(manager: &AgentManager, id: &AgentId) -> Result<(), String> {
    let mut agents = manager.agents.lock().await;
    let agent = agents
        .remove(id)
        .ok_or_else(|| format!("agent {id} not found"))?;
    // Sending on kill_tx signals the spawn task to kill the process
    let _ = agent.kill_tx.send(());
    Ok(())
}

pub async fn list_agents(manager: &AgentManager) -> Vec<AgentInfo> {
    manager
        .agents
        .lock()
        .await
        .values()
        .map(|a| a.info.clone())
        .collect()
}
