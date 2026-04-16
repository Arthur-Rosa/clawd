# clawd

> Open source MCP control plane — visualize agents, memory and terminals in one place.

Built with **Tauri 2** (Rust + WebView) + **React 18** + **TypeScript**.

[![Release](https://img.shields.io/github/v/release/arthurrosa/clawd?style=flat-square)](https://github.com/arthurrosa/clawd/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)

---

## What is clawd?

clawd is a desktop application (macOS first) that acts as a visual control plane for AI agents using the [Model Context Protocol (MCP)](https://modelcontextprotocol.io). Think of it as DevTools for your agents — see what they're doing, what they remember, which MCPs are connected, and manage multiple terminals in one window.

| Pillar | Description |
|--------|-------------|
| **Agent Manager** | Spawn, monitor and kill agents (Claude Code subprocesses) |
| **MCP Control Panel** | Global MCP servers from `~/.claude.json`, transport and env |
| **Obsidian Vault** | Browse notes and navigate `[[wikilinks]]` correlations |
| **Terminal Manager** | Multiple PTY terminals in one interface |
| **Command Palette** | Saved commands with keyboard shortcuts |

---

## Installation

### Download a pre-built release (recommended)

Go to [**Releases**](https://github.com/arthurrosa/clawd/releases) and grab the file for your platform:

| Platform | File |
|----------|------|
| macOS Apple Silicon (M1/M2/M3) | `clawd_x.x.x_aarch64.dmg` |
| macOS Intel | `clawd_x.x.x_x64.dmg` |
| Windows 10/11 | `clawd_x.x.x_x64-setup.exe` |
| Linux (Debian/Ubuntu) | `clawd_x.x.x_amd64.deb` |
| Linux (universal) | `clawd_x.x.x_amd64.AppImage` |

**macOS:** open the `.dmg`, drag clawd to Applications, then:
```bash
# First run — remove quarantine flag
xattr -cr /Applications/clawd.app
open /Applications/clawd.app
```

**Windows:** run the `*-setup.exe` installer and follow the prompts.

**Linux (deb):**
```bash
sudo dpkg -i clawd_*.deb
```

**Linux (AppImage):**
```bash
chmod +x clawd_*.AppImage
./clawd_*.AppImage
```

---

### `clawd` CLI command

After installing, add a shell alias so you can open clawd from any directory:

```bash
# Add to ~/.zshrc or ~/.bashrc
echo 'function clawd() {
  local dir=$(cd "${1:-.}" && pwd)
  CLAWD_WORKSPACE="$dir" open -a clawd   # macOS
  # CLAWD_WORKSPACE="$dir" clawd          # Linux / Windows PATH
}' >> ~/.zshrc && source ~/.zshrc
```

Then:
```bash
cd ~/my-project
clawd        # opens clawd with ~/my-project as workspace
clawd .      # same
clawd ../other-project
```

---

## Build from source

### Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Rust | stable | `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs \| sh` |
| Node.js | 20+ | [nodejs.org](https://nodejs.org) or `brew install node` |
| Xcode CLT | latest | `xcode-select --install` *(macOS only)* |

**Linux extra deps:**
```bash
sudo apt-get install -y \
  libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev \
  patchelf libssl-dev libgtk-3-dev
```

### Run in development

```bash
git clone https://github.com/arthurrosa/clawd.git
cd clawd
npm install
npm run tauri dev
```

The app opens automatically. Changes to `src/` hot-reload instantly; Rust changes trigger a recompile.

### Build for production

```bash
npm run tauri build
```

Output artifacts land in `src-tauri/target/release/bundle/`:

```
macos/   → clawd.app  +  clawd_x.x.x_aarch64.dmg
windows/ → clawd_x.x.x_x64-setup.exe
linux/   → clawd_x.x.x_amd64.deb  +  clawd_x.x.x_amd64.AppImage
```

---

## Layout

```
┌─────────────────────────────────────────────────────────────┐
│  clawd                                       [● ● ●]         │
├──────────────┬──────────────────────────────────────────────┤
│  SIDEBAR     │  MAIN PANEL                                  │
│              │                                              │
│  ▶ workspace │  [Agent Header — name, model, status]        │
│    AGENTS    │                                              │
│    ├ agent1  │  [Agent output / terminal / memory graph]    │
│    │ ├ sub1  │                                              │
│    │ └ sub2  │                                              │
│    └ agent2  │                                              │
│              │                                              │
│    MCP       ├──────────────────────────────────────────────┤
│    ├ server1 │  BOTTOM PANEL                                │
│    └ server2 │  [Active terminal PTY]                       │
│              │                                              │
│    OBSIDIAN  │                                              │
│    TERMINALS │                                              │
│    COMMANDS  │                                              │
└──────────────┴──────────────────────────────────────────────┘
```

---

## Tech Stack

### Frontend
| Library | Purpose |
|---------|---------|
| React 18 + TypeScript | UI framework |
| Vite | Build tool |
| Tailwind CSS v4 | Styling |
| Zustand | State management |
| xterm.js | Terminal emulator |
| @tauri-apps/api | Tauri IPC bridge |

### Backend (Rust)
| Crate | Purpose |
|-------|---------|
| Tauri 2 | Desktop framework |
| tokio | Async runtime |
| portable-pty | PTY terminal management |
| serde / serde_json | Serialization |
| uuid | Unique IDs |

---

## Releasing a new version

The [release workflow](.github/workflows/release.yml) builds for all platforms automatically on a version tag:

```bash
git tag v0.2.0
git push origin v0.2.0
```

This creates a **draft** release on GitHub with `.dmg`, `.exe`, `.deb` and `.AppImage` attached. Review and publish from the [Releases page](https://github.com/arthurrosa/clawd/releases).

> **Code signing:** to distribute signed macOS builds, add the following secrets to the repo:
> `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`,
> `APPLE_ID`, `APPLE_ID_PASSWORD`, `APPLE_TEAM_ID`.

---

## Roadmap

### Phase 1 — MVP
- [x] Layout base: sidebar + main panel + bottom terminal
- [x] Sidebar: Agents, MCP, Terminals, Commands, Obsidian
- [x] Functional terminal with xterm.js + PTY via Rust
- [x] `clawd` CLI to open from any directory
- [ ] Status badges live-updated from agent process

### Phase 2 — MCP Integration
- [x] Read global MCP servers from `~/.claude.json`
- [ ] Connect and call MCP tools in-app
- [ ] Real-time tool call log with latency

### Phase 3 — Memory / Obsidian
- [x] Browse vault notes grouped by folder
- [x] `[[wikilink]]` navigation and backlinks
- [ ] Force graph view of note correlations
- [ ] Full markdown rendering

### Phase 4 — Agent Orchestration
- [ ] Spawn sub-agents from an orchestrator
- [ ] Agent hierarchy visualization
- [ ] Auto-restart of crashed agents

---

## Contributing

Issues and PRs are welcome. Please open an issue before implementing a new feature.

---

## License

MIT © Arthur Rosa
