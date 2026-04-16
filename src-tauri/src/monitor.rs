use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use sysinfo::{Pid, System};

pub struct MonitorState {
    sys: Mutex<System>,
}

impl MonitorState {
    pub fn new() -> Self {
        let mut sys = System::new_all();
        sys.refresh_all();
        Self {
            sys: Mutex::new(sys),
        }
    }
}

#[derive(Serialize, Deserialize)]
pub struct SystemStats {
    pub cpu_percent: f32,
    pub ram_used_mb: u64,
    pub ram_total_mb: u64,
    pub ram_percent: f32,
}

#[derive(Serialize, Deserialize)]
pub struct ProcessStat {
    pub terminal_id: String,
    pub pid: u32,
    pub cpu_percent: f32,
    pub ram_mb: u64,
}

pub fn get_system_stats_impl(state: &MonitorState) -> SystemStats {
    let mut sys = state.sys.lock().unwrap();
    sys.refresh_cpu_all();
    sys.refresh_memory();

    let cpu = sys.global_cpu_usage();
    let ram_used = sys.used_memory() / 1024 / 1024;
    let ram_total = sys.total_memory() / 1024 / 1024;
    let ram_percent = if ram_total > 0 {
        (ram_used as f32 / ram_total as f32) * 100.0
    } else {
        0.0
    };

    SystemStats {
        cpu_percent: cpu,
        ram_used_mb: ram_used,
        ram_total_mb: ram_total,
        ram_percent,
    }
}

pub fn get_agent_stats_impl(
    state: &MonitorState,
    pid_map: Vec<(String, u32)>, // (terminal_id, pid)
) -> Vec<ProcessStat> {
    let mut sys = state.sys.lock().unwrap();
    sys.refresh_processes(sysinfo::ProcessesToUpdate::All);

    pid_map
        .iter()
        .filter_map(|(terminal_id, pid)| {
            let proc = sys.process(Pid::from(*pid as usize))?;
            Some(ProcessStat {
                terminal_id: terminal_id.clone(),
                pid: *pid,
                cpu_percent: proc.cpu_usage(),
                ram_mb: proc.memory() / 1024 / 1024,
            })
        })
        .collect()
}
