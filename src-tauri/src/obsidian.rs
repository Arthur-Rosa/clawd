use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

// ── Public types ───────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ObsidianNote {
    pub name: String,            // filename without .md
    pub path: String,            // relative to vault root
    pub folder: String,          // parent folder relative to vault root
    pub tags: Vec<String>,
    pub note_type: Option<String>,
    pub links: Vec<String>,      // outgoing [[wikilinks]]
    pub modified: u64,           // unix ms
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ObsidianNoteDetail {
    pub name: String,
    pub path: String,
    pub folder: String,
    pub content: String,
    pub links: Vec<String>,
    pub backlinks: Vec<String>,  // computed from all notes
    pub tags: Vec<String>,
    pub note_type: Option<String>,
}

// ── Vault path detection ───────────────────────────────────────────────────────

/// Detect vault path from the obsidian MCP server args in ~/.claude.json,
/// falling back to the known default path.
pub fn vault_path() -> Option<PathBuf> {
    // Try MCP config first
    if let Some(p) = vault_from_mcp() {
        let path = PathBuf::from(&p);
        if path.exists() {
            return Some(path);
        }
    }
    // Known fallback
    let home = std::env::var("HOME").ok()?;
    let fallback = PathBuf::from(home).join("Documents/rosa-mind/rosa-mind");
    if fallback.exists() {
        return Some(fallback);
    }
    None
}

fn vault_from_mcp() -> Option<String> {
    let home = std::env::var("HOME").ok()?;
    let config_path = PathBuf::from(home).join(".claude.json");
    let content = std::fs::read_to_string(&config_path).ok()?;

    // Quick scan for obsidian-mcp args without full deserialization
    // Look for "obsidian-mcp" followed by a path arg
    let value: serde_json::Value = serde_json::from_str(&content).ok()?;
    let projects = value.get("projects")?.as_object()?;

    for (_, project) in projects {
        let servers = project.get("mcpServers")?.as_object()?;
        for (name, srv) in servers {
            if name != "obsidian" {
                continue;
            }
            if let Some(args) = srv.get("args").and_then(|a| a.as_array()) {
                for arg in args.iter().rev() {
                    if let Some(s) = arg.as_str() {
                        if s.contains('/') && !s.starts_with('-') && !s.contains("obsidian-mcp") {
                            return Some(s.to_string());
                        }
                    }
                }
            }
        }
    }
    None
}

// ── Tauri commands ─────────────────────────────────────────────────────────────

/// Return all notes in the vault with metadata and outgoing links.
pub fn get_obsidian_notes_impl() -> Vec<ObsidianNote> {
    let Some(vault) = vault_path() else {
        return vec![];
    };

    let mut notes = Vec::new();
    collect_notes(&vault, &vault, &mut notes);

    // Sort: recently modified first
    notes.sort_by(|a, b| b.modified.cmp(&a.modified));
    notes
}

/// Return full content + links + backlinks for one note.
pub fn read_obsidian_note_impl(rel_path: String) -> Option<ObsidianNoteDetail> {
    let vault = vault_path()?;
    let abs_path = vault.join(&rel_path);
    let content = std::fs::read_to_string(&abs_path).ok()?;

    let (tags, note_type, body) = parse_frontmatter(&content);
    let links = parse_wikilinks(&content);
    let name = abs_path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_string();
    let folder = rel_path_parent(&rel_path);

    // Compute backlinks by scanning all notes
    let all_notes = get_obsidian_notes_impl();
    let backlinks: Vec<String> = all_notes
        .iter()
        .filter(|n| n.path != rel_path && n.links.iter().any(|l| link_matches(l, &name)))
        .map(|n| n.name.clone())
        .collect();

    let _ = body; // content is returned raw (includes frontmatter stripped)
    let display_content = strip_frontmatter(&content);

    Some(ObsidianNoteDetail {
        name,
        path: rel_path,
        folder,
        content: display_content,
        links,
        backlinks,
        tags,
        note_type,
    })
}

// ── File walking ───────────────────────────────────────────────────────────────

fn collect_notes(vault: &Path, dir: &Path, out: &mut Vec<ObsidianNote>) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };

    for entry in entries.flatten() {
        let path = entry.path();
        let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");

        // Skip hidden dirs, graphify output dir
        if name.starts_with('.') || name == "graphify-out" {
            continue;
        }

        if path.is_dir() {
            collect_notes(vault, &path, out);
        } else if path.extension().and_then(|e| e.to_str()) == Some("md") {
            if let Some(note) = build_note(vault, &path) {
                out.push(note);
            }
        }
    }
}

fn build_note(vault: &Path, abs_path: &Path) -> Option<ObsidianNote> {
    let rel = abs_path.strip_prefix(vault).ok()?;
    let rel_str = rel.to_string_lossy().to_string();
    let folder = rel_path_parent(&rel_str);

    let content = std::fs::read_to_string(abs_path).ok()?;
    let (tags, note_type, _) = parse_frontmatter(&content);
    let links = parse_wikilinks(&content);

    let modified = abs_path
        .metadata()
        .ok()
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);

    let name = abs_path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_string();

    Some(ObsidianNote {
        name,
        path: rel_str,
        folder,
        tags,
        note_type,
        links,
        modified,
    })
}

fn rel_path_parent(rel: &str) -> String {
    let p = Path::new(rel);
    p.parent()
        .and_then(|p| p.to_str())
        .unwrap_or("")
        .to_string()
}

// ── Parsers ────────────────────────────────────────────────────────────────────

fn parse_frontmatter(content: &str) -> (Vec<String>, Option<String>, String) {
    if !content.starts_with("---") {
        return (vec![], None, content.to_string());
    }
    let rest = &content[3..];
    let Some(end) = rest.find("\n---") else {
        return (vec![], None, content.to_string());
    };
    let fm = &rest[..end];
    let body = rest[end + 4..].to_string();

    let mut tags = Vec::new();
    let mut note_type = None;

    for line in fm.lines() {
        let line = line.trim();
        if let Some(val) = line.strip_prefix("tags:") {
            let val = val.trim();
            if val.starts_with('[') {
                tags = val
                    .trim_matches(|c| c == '[' || c == ']')
                    .split(',')
                    .map(|s| s.trim().trim_matches('"').to_string())
                    .filter(|s| !s.is_empty())
                    .collect();
            }
        } else if let Some(val) = line.strip_prefix("type:") {
            note_type = Some(val.trim().trim_matches('"').to_string());
        }
    }

    (tags, note_type, body)
}

fn strip_frontmatter(content: &str) -> String {
    if !content.starts_with("---") {
        return content.to_string();
    }
    let rest = &content[3..];
    if let Some(end) = rest.find("\n---") {
        rest[end + 4..].trim_start().to_string()
    } else {
        content.to_string()
    }
}

fn parse_wikilinks(content: &str) -> Vec<String> {
    let mut links = Vec::new();
    let bytes = content.as_bytes();
    let len = bytes.len();
    let mut i = 0;

    while i + 1 < len {
        if bytes[i] == b'[' && bytes[i + 1] == b'[' {
            i += 2;
            let start = i;
            while i < len && !(bytes[i] == b']' && i + 1 < len && bytes[i + 1] == b']') {
                i += 1;
            }
            let raw = &content[start..i];
            // Handle [[note|alias]] — take part before |
            let link = raw.split('|').next().unwrap_or(raw).trim();
            if !link.is_empty() {
                links.push(link.to_string());
            }
            i += 2; // skip ]]
        } else {
            i += 1;
        }
    }

    // Deduplicate
    links.sort();
    links.dedup();
    links
}

/// Check if a wikilink string matches a note name (case-insensitive, handles path separators).
fn link_matches(link: &str, note_name: &str) -> bool {
    let link_name = link.split('/').last().unwrap_or(link);
    link_name.eq_ignore_ascii_case(note_name)
}
