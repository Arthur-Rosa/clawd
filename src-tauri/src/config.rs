use serde::{Deserialize, Serialize};
use std::collections::HashMap;

// ── Public types returned to the frontend ─────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct McpServerInfo {
    pub name: String,
    pub transport: String, // "stdio" | "http" | "sse"
    pub command: Option<String>,
    pub args: Vec<String>,
    pub url: Option<String>,
    pub env_keys: Vec<String>,
    /// "global" if configured at user level (~/.claude.json projects[home]),
    /// otherwise the project path where it was found.
    pub scope: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GlobalAgent {
    pub name: String,
    pub description: String,
    pub model: Option<String>,
    pub tools: Vec<String>,
    pub content: String,
    pub file_name: String,
}

// ── Raw deserialization of ~/.claude.json ─────────────────────────────────────

#[derive(Debug, Deserialize, Default)]
struct ClaudeConfig {
    #[serde(default)]
    projects: HashMap<String, ProjectConfig>,
}

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct ProjectConfig {
    #[serde(default)]
    mcp_servers: HashMap<String, McpServerRaw>,
}

#[derive(Debug, Deserialize)]
struct McpServerRaw {
    command: Option<String>,
    args: Option<Vec<String>>,
    env: Option<HashMap<String, String>>,
    #[serde(rename = "type")]
    transport_type: Option<String>,
    url: Option<String>,
}

// ── Helpers ───────────────────────────────────────────────────────────────────

fn home_dir() -> Option<std::path::PathBuf> {
    std::env::var("HOME").ok().map(std::path::PathBuf::from)
}

fn raw_to_info(name: String, raw: McpServerRaw, scope: String) -> McpServerInfo {
    let transport = raw
        .transport_type
        .clone()
        .unwrap_or_else(|| {
            if raw.url.is_some() {
                "http".to_string()
            } else {
                "stdio".to_string()
            }
        });

    McpServerInfo {
        name,
        transport,
        command: raw.command,
        args: raw.args.unwrap_or_default(),
        url: raw.url,
        env_keys: raw
            .env
            .map(|e| e.keys().cloned().collect())
            .unwrap_or_default(),
        scope,
    }
}

// ── Tauri commands ────────────────────────────────────────────────────────────

/// Read all MCP servers from ~/.claude.json (across all projects).
/// MCPs in the home-directory project are labelled scope="global".
pub fn get_global_mcps() -> Vec<McpServerInfo> {
    let Some(home) = home_dir() else {
        return vec![];
    };
    let config_path = home.join(".claude.json");

    let Ok(content) = std::fs::read_to_string(&config_path) else {
        return vec![];
    };

    let config: ClaudeConfig = serde_json::from_str(&content).unwrap_or_default();

    let home_str = home.to_string_lossy().to_string();

    // Collect all MCPs; deduplicate by name (prefer global scope).
    let mut seen: HashMap<String, McpServerInfo> = HashMap::new();

    for (project_path, project) in &config.projects {
        let scope = if project_path == &home_str {
            "global".to_string()
        } else {
            project_path.clone()
        };

        for (name, raw) in project.mcp_servers.iter() {
            // Clone the raw values we need
            let info = raw_to_info(
                name.clone(),
                McpServerRaw {
                    command: raw.command.clone(),
                    args: raw.args.clone(),
                    env: raw.env.clone(),
                    transport_type: raw.transport_type.clone(),
                    url: raw.url.clone(),
                },
                scope.clone(),
            );

            // Global scope wins over project scope for the same name
            let entry = seen.entry(name.clone()).or_insert_with(|| info.clone());
            if scope == "global" && entry.scope != "global" {
                *entry = info;
            }
        }
    }

    let mut servers: Vec<McpServerInfo> = seen.into_values().collect();
    // Global first, then alphabetical
    servers.sort_by(|a, b| {
        let ga = a.scope == "global";
        let gb = b.scope == "global";
        gb.cmp(&ga).then(a.name.cmp(&b.name))
    });
    servers
}

/// Read global agent definitions from ~/.claude/agents/*.md
pub fn get_global_agents() -> Vec<GlobalAgent> {
    let Some(home) = home_dir() else {
        return vec![];
    };
    let agents_dir = home.join(".claude").join("agents");

    let Ok(entries) = std::fs::read_dir(&agents_dir) else {
        return vec![];
    };

    let mut agents: Vec<GlobalAgent> = entries
        .flatten()
        .filter_map(|entry| {
            let path = entry.path();
            if path.extension().and_then(|e| e.to_str()) != Some("md") {
                return None;
            }
            let file_name = path.file_name()?.to_str()?.to_string();
            let content = std::fs::read_to_string(&path).ok()?;
            Some(parse_agent_markdown(&content, file_name))
        })
        .collect();

    agents.sort_by(|a, b| a.name.cmp(&b.name));
    agents
}

// ── Frontmatter parser ────────────────────────────────────────────────────────

fn parse_agent_markdown(content: &str, file_name: String) -> GlobalAgent {
    let mut name = file_name.trim_end_matches(".md").to_string();
    let mut description = String::new();
    let mut model: Option<String> = None;
    let mut tools: Vec<String> = Vec::new();
    let body_content;

    if content.starts_with("---") {
        let rest = &content[3..];
        if let Some(end) = rest.find("\n---") {
            let frontmatter = &rest[..end];
            body_content = rest[end + 4..].trim().to_string();

            for line in frontmatter.lines() {
                let line = line.trim();
                if let Some(val) = line.strip_prefix("name:") {
                    name = val.trim().trim_matches('"').to_string();
                } else if let Some(val) = line.strip_prefix("description:") {
                    description = val.trim().trim_matches('"').to_string();
                } else if let Some(val) = line.strip_prefix("model:") {
                    let m = val.trim().trim_matches('"').to_string();
                    if !m.is_empty() {
                        model = Some(m);
                    }
                } else if let Some(val) = line.strip_prefix("tools:") {
                    let val = val.trim();
                    if val.starts_with('[') {
                        tools = val
                            .trim_matches(|c| c == '[' || c == ']')
                            .split(',')
                            .map(|s| s.trim().trim_matches('"').to_string())
                            .filter(|s| !s.is_empty())
                            .collect();
                    }
                }
            }
        } else {
            body_content = content.to_string();
        }
    } else {
        body_content = content.to_string();
    }

    GlobalAgent {
        name,
        description,
        model,
        tools,
        content: body_content,
        file_name,
    }
}
