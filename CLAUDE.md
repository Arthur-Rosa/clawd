# CLAUDE.md — clawd

> Open source MCP control plane — visualize agents, memory and terminals in one place.
> Built with Tauri (Rust + WebView) + React + TypeScript.

---

## 🦀 Project Overview

**clawd** is a desktop application (macOS first) that acts as a visual control plane for AI agents using the Model Context Protocol (MCP). Think of it as DevTools for your agents — you can see what they're doing, what they remember, which MCPs are connected, and manage multiple terminals in one place.

### Core pillars
1. **Agent Manager** — spawn, monitor and kill agents (Claude Code subprocesses)
2. **MCP Control Panel** — see connected MCP servers, tools called, latency, errors
3. **Memory Visualizer** — graph view of agent memory (Obsidian-style)
4. **Terminal Manager** — multiple PTY terminals in one interface
5. **Command Palette** — saved commands with keyboard shortcuts

---

## 🗂️ Project Structure

```
clawd/
├── src-tauri/               # Rust backend (Tauri)
│   ├── src/
│   │   ├── main.rs          # Tauri entry point
│   │   ├── agents.rs        # Agent spawn/kill/monitor
│   │   ├── mcp.rs           # MCP server communication (stdio/SSE)
│   │   ├── terminals.rs     # PTY management
│   │   └── memory.rs        # Memory store (SQLite)
│   ├── Cargo.toml
│   └── tauri.conf.json
│
├── src/                     # React + TypeScript frontend
│   ├── main.tsx
│   ├── App.tsx
│   ├── components/
│   │   ├── Sidebar/
│   │   │   ├── ProjectTree.tsx      # Left sidebar — projects, agents, terminals
│   │   │   └── CommandList.tsx      # Saved commands
│   │   ├── Agents/
│   │   │   ├── AgentPanel.tsx       # Main agent view
│   │   │   ├── AgentCard.tsx        # Individual agent status card
│   │   │   └── SubAgentList.tsx     # Sub-agents spawned by orchestrator
│   │   ├── MCP/
│   │   │   ├── McpPanel.tsx         # MCP servers overview
│   │   │   ├── McpServerCard.tsx    # Individual server status
│   │   │   └── ToolCallLog.tsx      # Real-time tool call log
│   │   ├── Memory/
│   │   │   ├── MemoryGraph.tsx      # Obsidian-style force graph
│   │   │   └── MemoryNode.tsx       # Individual memory node
│   │   ├── Terminals/
│   │   │   ├── TerminalPanel.tsx    # xterm.js terminal container
│   │   │   └── TerminalTab.tsx      # Terminal tab component
│   │   └── shared/
│   │       ├── StatusBadge.tsx      # Running/Crashed/Done badges
│   │       └── ResizableLayout.tsx  # Draggable panel layout
│   ├── store/
│   │   ├── agentStore.ts    # Zustand — agents state
│   │   ├── mcpStore.ts      # Zustand — MCP servers state
│   │   ├── memoryStore.ts   # Zustand — memory nodes state
│   │   └── terminalStore.ts # Zustand — terminals state
│   ├── hooks/
│   │   ├── useAgents.ts     # Agent lifecycle hooks
│   │   ├── useMcp.ts        # MCP communication hooks
│   │   └── useTerminal.ts   # Terminal hooks
│   └── styles/
│       └── globals.css      # CSS variables + base styles
│
├── package.json
├── vite.config.ts
├── tsconfig.json
└── CLAUDE.md                # This file
```

---

## 🎨 UI Design Reference

The interface follows the HiveTerm-style layout but with extra panels:

```
┌─────────────────────────────────────────────────────────────┐
│  clawd                                          [traffic lights]│
├──────────────┬──────────────────────────────────────────────┤
│  SIDEBAR     │  MAIN PANEL                                  │
│              │                                              │
│  > project   │  [Agent Header — name, model, status]        │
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
│    TERMINALS │                                              │
│    COMMANDS  │                                              │
└──────────────┴──────────────────────────────────────────────┘
```

### Design tokens (CSS variables)
```css
:root {
  --bg-primary: #0d0d0d;
  --bg-secondary: #141414;
  --bg-tertiary: #1a1a1a;
  --border: #2a2a2a;
  --text-primary: #e8e8e8;
  --text-secondary: #888888;
  --text-muted: #555555;
  --accent-green: #00ff88;
  --accent-orange: #ff6b35;
  --accent-red: #ff4444;
  --accent-blue: #4488ff;
  --font-mono: 'JetBrains Mono', 'Fira Code', monospace;
  --font-ui: 'Inter', sans-serif;
  --radius-sm: 4px;
  --radius-md: 8px;
  --sidebar-width: 260px;
}
```

### Visual style rules
- Dark theme only — `#0d0d0d` base
- Monospace font everywhere (JetBrains Mono)
- Minimal borders — `1px solid var(--border)`
- Status badges: green=running, red=crashed, gray=idle, orange=waiting
- No rounded corners exaggerados — max `8px`
- Sidebar items com hover sutil `background: rgba(255,255,255,0.04)`
- Agent output com syntax highlighting estilo terminal

---

## ⚙️ Tech Stack

### Frontend
| Lib | Purpose |
|-----|---------|
| React 18 | UI framework |
| TypeScript | Type safety |
| Vite | Build tool |
| Zustand | State management |
| xterm.js | Terminal emulator |
| react-force-graph | Memory graph (Obsidian-style) |
| @tauri-apps/api | Tauri bridge |

### Backend (Rust)
| Crate | Purpose |
|-------|---------|
| tauri | Desktop framework |
| tokio | Async runtime |
| portable-pty | PTY terminal management |
| serde / serde_json | Serialization |
| sqlx + SQLite | Local memory persistence |
| reqwest | HTTP client (SSE MCPs) |

---

## 🔧 Tauri Commands (Rust → Frontend)

```rust
// Agents
#[tauri::command] spawn_agent(name: String, model: String) -> AgentId
#[tauri::command] kill_agent(id: AgentId) -> Result<()>
#[tauri::command] list_agents() -> Vec<AgentInfo>

// MCP
#[tauri::command] connect_mcp(name: String, transport: McpTransport) -> Result<()>
#[tauri::command] list_mcp_servers() -> Vec<McpServerInfo>
#[tauri::command] list_mcp_tools(server_id: String) -> Vec<ToolInfo>

// Terminals
#[tauri::command] create_terminal() -> TerminalId
#[tauri::command] write_terminal(id: TerminalId, data: String)
#[tauri::command] kill_terminal(id: TerminalId)

// Memory
#[tauri::command] get_memory_nodes() -> Vec<MemoryNode>
#[tauri::command] add_memory_node(content: String, tags: Vec<String>)
#[tauri::command] delete_memory_node(id: NodeId)
```

### Tauri Events (Rust → Frontend, real-time)
```
agent:output       — nova linha de output do agente
agent:status       — mudança de status (running/crashed/done)
mcp:tool_called    — uma tool foi chamada num MCP server
mcp:tool_result    — resultado de uma tool call
terminal:data      — dados do PTY pra renderizar no xterm.js
memory:updated     — grafo de memória foi atualizado
```

---

## 🚀 Getting Started

```bash
# Prerequisites
# - Rust (rustup)
# - Node.js 20+
# - Xcode Command Line Tools (macOS)

# Install dependencies
npm install

# Run in development
npm run tauri dev

# Build for production
npm run tauri build
```

---

## 📋 Development Priorities

### Phase 1 — MVP (foco inicial)
- [ ] Layout base: sidebar + main panel + bottom terminal
- [ ] Sidebar com seções: Agents, MCP, Terminals, Commands
- [ ] Terminal funcional com xterm.js + PTY via Rust
- [ ] Spawn de processo simples (ex: `claude` CLI) e captura de output
- [ ] Status badges (Running / Crashed / Done)

### Phase 2 — MCP Integration
- [ ] Conectar MCP servers via stdio
- [ ] Listar tools disponíveis por server
- [ ] Log em tempo real de tool calls com latência
- [ ] Painel de detalhes do MCP server

### Phase 3 — Memory Visualizer
- [ ] Grafo de nós com react-force-graph
- [ ] Persistência local com SQLite
- [ ] Adicionar/remover nós de memória
- [ ] Busca e filtro no grafo
- [ ] Tags e categorias nos nós

### Phase 4 — Agent Orchestration
- [ ] Spawn de sub-agentes a partir de um agente orquestrador
- [ ] Comunicação entre agentes via MCP Hive
- [ ] Visualização da hierarquia de agentes na sidebar
- [ ] Restart automático de agentes crashados

---

## 🧠 Key Implementation Notes

### PTY Terminal (Rust)
Use `portable-pty` crate. Cada terminal é um processo separado. Output é capturado via thread e emitido pro frontend via Tauri events em chunks.

### MCP Communication
MCPs locais usam `stdio` transport — spawn do processo MCP e comunicação via stdin/stdout com JSON-RPC. MCPs remotos usam SSE via `reqwest`. Implementar o protocolo MCP manualmente ou usar `rmcp` crate.

### Memory Graph
Nodes são armazenados no SQLite local. O grafo é renderizado com `react-force-graph` no frontend. Cada nó tem: `id`, `content`, `tags`, `created_at`, `connections[]`.

### Agent Spawn
Agentes são processos `claude` CLI spawned via `std::process::Command` com pipes em stdin/stdout. O output é parseado linha por linha e emitido pro frontend.

---

## 🎯 Coding Guidelines

- **Rust**: async-first com tokio. Erros sempre propagados com `?`. Sem `unwrap()` em produção.
- **TypeScript**: strict mode. Sem `any`. Tipos explícitos pra todos os eventos Tauri.
- **React**: functional components only. Hooks customizados pra lógica de negócio.
- **Estado**: Zustand stores separadas por domínio (agents, mcp, memory, terminals).
- **Estilo**: CSS modules ou styled-components. Sem Tailwind (não compila no Tauri sem config extra).
- **Commits**: conventional commits — `feat:`, `fix:`, `chore:`, `docs:`

---

## 📝 Notes

- macOS é o target primário. Linux secundário. Windows não é prioridade agora.
- O projeto é 100% open source — MIT license.
- Toda feature nova deve ter um issue no GitHub antes de ser implementada.
- README deve ser atualizado a cada Phase concluída.