import { useState, useMemo, useEffect, useRef, useCallback } from 'react'
import type { ObsidianNote } from '../../store/obsidianStore'
import { useTerminalStore } from '../../store/terminalStore'
import { useAgentStore } from '../../store/agentStore'

// ── Types ──────────────────────────────────────────────────────────────────────

export type AgentType = 'claude' | 'gpt' | 'gemini'
export type AgentStatus = 'running' | 'crashed' | 'waiting' | 'idle'
export type McpTransport = 'stdio' | 'http' | 'sse'
export type TerminalStatus = 'running' | 'idle'

export interface Agent {
  id: string
  name: string
  type: AgentType
  status: AgentStatus
  cpu: number
  ram: string
  subAgents?: Agent[]
  // Sub-agent stats (from Claude Code output)
  taskName?: string
  toolUses?: number
  tokens?: string
  subAgentStatus?: string
}

export interface GlobalAgent {
  id: string
  name: string
  description?: string
}

export interface MCPServer {
  id: string
  name: string
  transport: McpTransport
  status?: 'connected' | 'disconnected'
}

export interface Terminal {
  id: string
  name: string
  status: TerminalStatus
}

export interface Command {
  id: string
  name: string
  shortcut?: string
}

export interface SidebarProps {
  workspace: { name: string; cpu: number; ram: string; agentCount: string }
  agents: Agent[]
  globalAgents: GlobalAgent[]
  mcpServers: MCPServer[]
  terminals: Terminal[]
  commands: Command[]
  obsidianNotes?: ObsidianNote[]
  selectedNotePath?: string | null
  selectedAgentId?: string | null
  selectedTerminalId?: string | null
  onNewAgent?: () => void
  onNewTerminal?: () => void
  onSelectAgent?: (id: string) => void
  onSelectTerminal?: (id: string) => void
  onSelectGlobalAgent?: (name: string) => void
  onSelectNote?: (path: string) => void
  onRefreshObsidian?: () => void
  onOpenAgentMap?: () => void
  onOpenMonitor?: () => void
  onCloseAgent?: (id: string) => void
  activeView?: string
}

// ── Constants ─────────────────────────────────────────────────────────────────

const AGENT_ICON_BG: Record<AgentType | 'global', string> = {
  claude: '#ff6b35',
  gpt:    '#19c37d',
  gemini: '#4285f4',
  global: '#7c3aed',
}

const STATUS_DOT: Record<AgentStatus, string> = {
  running: '#00ff88',
  crashed: '#ff5555',
  waiting: '#febc2e',
  idle:    '#555',
}

const STATUS_BADGE: Record<AgentStatus, { bg: string; color: string; label: string }> = {
  running: { bg: 'rgba(0,255,136,0.12)', color: '#00ff88', label: 'running' },
  crashed: { bg: 'rgba(255,85,85,0.12)',  color: '#ff5555', label: 'crashed' },
  waiting: { bg: 'rgba(254,188,46,0.12)', color: '#febc2e', label: 'waiting' },
  idle:    { bg: 'rgba(100,100,100,0.15)', color: '#666',   label: 'idle'    },
}

const TRANSPORT_LABEL: Record<McpTransport, string> = {
  stdio: 'STDIO',
  sse:   'SSE',
  http:  'HTTP',
}

// ── Claude SVG icon ───────────────────────────────────────────────────────────

function ClaudeIcon({ size = 18 }: { size?: number }) {
  // Approximation of the Claude brand mark — rounded asterisk
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" fill="none" style={{ flexShrink: 0 }}>
      <circle cx="9" cy="9" r="9" fill="#DA7756" />
      {/* Simplified Claude mark — 3 rounded strokes */}
      <line x1="9" y1="3.5" x2="9" y2="14.5" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="3.8" y1="6.25" x2="14.2" y2="11.75" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="14.2" y1="6.25" x2="3.8" y2="11.75" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
}

// ── Agent icon ────────────────────────────────────────────────────────────────

function AgentIcon({ type, name }: { type: AgentType | 'global'; name: string }) {
  if (type === 'claude') return <ClaudeIcon />
  return (
    <span
      className="w-[18px] h-[18px] shrink-0 rounded-full flex items-center justify-center font-mono text-[9px] font-bold text-white"
      style={{ background: AGENT_ICON_BG[type] }}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  )
}

// ── Section ───────────────────────────────────────────────────────────────────

interface SectionProps {
  label: string
  labelColor?: string
  count?: number
  open: boolean
  onToggle: () => void
  onAdd?: () => void
  badge?: React.ReactNode
  children?: React.ReactNode
}

function Section({ label, labelColor, count, open, onToggle, onAdd, badge, children }: SectionProps) {
  const [hovered, setHovered] = useState(false)

  return (
    <div>
      <div
        className="flex items-center h-[22px] px-4 cursor-pointer select-none"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={onToggle}
      >
        <span
          className="text-[#555] text-[9px] w-4 shrink-0 transition-transform duration-100 font-mono"
          style={{ display: 'inline-block', transform: open ? 'rotate(0deg)' : 'rotate(-90deg)' }}
        >
          ▾
        </span>

        <span
          className="font-mono text-[11px] uppercase tracking-wider flex-1 truncate"
          style={{ color: labelColor ?? '#555' }}
        >
          {label}
        </span>

        {badge}

        {count !== undefined && !hovered && (
          <span className="font-mono text-[10px] text-[#444] ml-1 shrink-0">{count}</span>
        )}

        {onAdd && hovered && (
          <button
            className="font-mono text-[#888] hover:text-[#00ff88] text-[14px] leading-none w-4 h-4 flex items-center justify-center shrink-0 transition-colors"
            onClick={(e) => { e.stopPropagation(); onAdd() }}
            title={`New ${label.toLowerCase()}`}
          >
            +
          </button>
        )}
      </div>

      {open && children}
    </div>
  )
}

// ── Row (base) ────────────────────────────────────────────────────────────────

function Row({
  children,
  indent = 0,
  active = false,
  onClick,
  onContextMenu,
  onMouseEnter,
  onMouseLeave,
}: {
  children: React.ReactNode
  indent?: number
  active?: boolean
  onClick?: () => void
  onContextMenu?: (e: React.MouseEvent) => void
  onMouseEnter?: () => void
  onMouseLeave?: () => void
}) {
  return (
    <div
      className={`flex items-center gap-2 h-[22px] pr-4 cursor-pointer relative font-mono
        ${active ? 'bg-[#2d2d30]' : 'hover:bg-[#2a2d2e]'}`}
      style={{ paddingLeft: `${28 + indent}px` }}
      onClick={onClick}
      onContextMenu={onContextMenu}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {active && (
        <span className="absolute left-0 top-0 bottom-0 w-[2px] bg-[#00ff88]" />
      )}
      {children}
    </div>
  )
}

// ── Agent item ────────────────────────────────────────────────────────────────

function SubAgentRow({
  agent,
  isLast,
  isActive,
  indent,
  onSelect,
}: {
  agent: Agent
  isLast: boolean
  isActive: boolean
  indent: number
  onSelect?: (id: string) => void
}) {
  const connector = isLast ? '└─' : '├─'
  const label = agent.taskName ?? agent.name
  const stats = [
    agent.toolUses != null && `${agent.toolUses} tool use${agent.toolUses !== 1 ? 's' : ''}`,
    agent.tokens && `${agent.tokens} tokens`,
  ].filter(Boolean).join(' · ')

  return (
    <div
      className={`cursor-pointer ${isActive ? 'bg-[#2d2d30]' : 'hover:bg-[#2a2d2e]'} relative`}
      style={{ paddingLeft: `${28 + indent}px`, paddingRight: '16px', paddingTop: '2px', paddingBottom: '2px' }}
      onClick={() => onSelect?.(agent.id)}
    >
      {isActive && <span className="absolute left-0 top-0 bottom-0 w-[2px] bg-[#00ff88]" />}
      <div className="flex items-center gap-1.5">
        <span className="font-mono text-[10px] text-[#444] shrink-0">{connector}</span>
        <span className={`font-mono text-[11px] truncate flex-1 ${isActive ? 'text-[#e8e8e8]' : 'text-[#bbb]'}`}>
          {label}
        </span>
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: STATUS_DOT[agent.status] }} />
      </div>
      {stats && (
        <div className="font-mono text-[10px] text-[#444] pl-[18px]">{stats}</div>
      )}
      {agent.subAgentStatus && (
        <div className="font-mono text-[10px] text-[#555] pl-[18px]">⎿  {agent.subAgentStatus}</div>
      )}
    </div>
  )
}

function AgentItem({
  agent,
  depth = 0,
  isActive = false,
  onSelect,
  onClose,
}: {
  agent: Agent
  depth?: number
  isActive?: boolean
  onSelect?: (id: string) => void
  onClose?: (id: string) => void
}) {
  const [subOpen, setSubOpen] = useState(true)
  const [editing, setEditing] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [draft, setDraft] = useState(agent.name)
  const inputRef = useRef<HTMLInputElement>(null)
  const updateAgent = useAgentStore((s) => s.updateAgent)

  const subs = agent.subAgents ?? []
  const hasChildren = subs.length > 0
  const badge = STATUS_BADGE[agent.status]

  const commit = useCallback(() => {
    const trimmed = draft.trim()
    if (trimmed) updateAgent(agent.id, { name: trimmed })
    setEditing(false)
  }, [draft, agent.id, updateAgent])

  useEffect(() => {
    if (editing) {
      setDraft(agent.name)
      setTimeout(() => inputRef.current?.select(), 0)
    }
  }, [editing, agent.name])

  return (
    <div>
      <Row
        indent={depth * 14}
        active={isActive}
        onClick={() => !editing && onSelect?.(agent.id)}
        onContextMenu={(e) => { e.preventDefault(); setEditing(true) }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {hasChildren ? (
          <button
            className="font-mono text-[#555] text-[9px] w-3 shrink-0 hover:text-[#888]"
            onClick={(e) => { e.stopPropagation(); setSubOpen(o => !o) }}
          >
            {subOpen ? '▾' : '▸'}
          </button>
        ) : (
          <span className="w-3 shrink-0" />
        )}

        <AgentIcon type={agent.type} name={agent.name} />

        {editing ? (
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit()
              if (e.key === 'Escape') setEditing(false)
            }}
            className="flex-1 bg-[#3c3c3c] font-mono text-[12px] text-[#e8e8e8] px-1 outline-none border border-[#007acc] rounded-sm min-w-0"
            onClick={(e) => e.stopPropagation()}
            style={{ fontFamily: 'inherit' }}
          />
        ) : (
          <>
            <span className={`font-mono text-[12px] truncate flex-1 ${isActive ? 'text-[#e8e8e8]' : 'text-[#ccc]'}`}>
              {agent.name}
            </span>
            {hovered ? (
              <button
                className="font-mono text-[#555] hover:text-[#ff5555] text-[12px] w-4 h-4 flex items-center justify-center shrink-0 leading-none transition-colors"
                onClick={(e) => { e.stopPropagation(); onClose?.(agent.id) }}
                title="Close agent"
              >
                ×
              </button>
            ) : (
              <span
                className="font-mono text-[9px] px-1.5 py-px rounded shrink-0 leading-none"
                style={{ background: badge.bg, color: badge.color }}
              >
                {badge.label}
              </span>
            )}
          </>
        )}
      </Row>

      {hasChildren && subOpen && (
        <div>
          {subs.length > 1 && (
            <div className="font-mono text-[10px] text-[#444] italic" style={{ paddingLeft: `${28 + depth * 14}px` }}>
              Running {subs.length} agents…
            </div>
          )}
          {subs.map((sub, i) => (
            <SubAgentRow
              key={sub.id}
              agent={sub}
              isLast={i === subs.length - 1}
              isActive={isActive && false}
              indent={depth * 14}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// ── MCP item ──────────────────────────────────────────────────────────────────

function McpItem({ server }: { server: MCPServer }) {
  return (
    <Row indent={4}>
      <span className="font-mono text-[12px] text-[#ccc] truncate flex-1">{server.name}</span>
      <span className="font-mono text-[9px] text-[#555] bg-[#252525] border border-[#333] rounded px-1 leading-none py-0.5 shrink-0">
        {TRANSPORT_LABEL[server.transport]}
      </span>
    </Row>
  )
}

// ── Terminal item ─────────────────────────────────────────────────────────────

function TerminalItem({
  terminal,
  isActive = false,
  onSelect,
}: {
  terminal: Terminal
  isActive?: boolean
  onSelect?: (id: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(terminal.name)
  const renameSession = useTerminalStore((s) => s.renameSession)
  const inputRef = useRef<HTMLInputElement>(null)

  const commit = () => {
    const trimmed = draft.trim()
    if (trimmed) renameSession(terminal.id, trimmed)
    setEditing(false)
  }

  useEffect(() => {
    if (editing) {
      setDraft(terminal.name)
      setTimeout(() => inputRef.current?.select(), 0)
    }
  }, [editing, terminal.name])

  return (
    <Row
      indent={4}
      active={isActive}
      onClick={() => !editing && onSelect?.(terminal.id)}
      onContextMenu={(e) => { e.preventDefault(); setEditing(true) }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ background: terminal.status === 'running' ? '#00ff88' : '#333' }}
      />
      {editing ? (
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
            if (e.key === 'Escape') setEditing(false)
          }}
          className="flex-1 bg-[#3c3c3c] font-mono text-[12px] text-[#e8e8e8] px-1 outline-none border border-[#007acc] rounded-sm min-w-0"
          onClick={(e) => e.stopPropagation()}
          style={{ fontFamily: 'inherit' }}
        />
      ) : (
        <span className={`font-mono text-[12px] truncate flex-1 ${isActive ? 'text-[#e8e8e8]' : 'text-[#ccc]'}`}>
          {terminal.name}
        </span>
      )}
    </Row>
  )
}

// ── Global agent item ─────────────────────────────────────────────────────────

function GlobalAgentItem({
  agent,
  isActive = false,
  onSelect,
}: {
  agent: GlobalAgent
  isActive?: boolean
  onSelect?: (name: string) => void
}) {
  return (
    <Row indent={4} active={isActive} onClick={() => onSelect?.(agent.name)}>
      <AgentIcon type="global" name={agent.name} />
      <div className="flex flex-col min-w-0 flex-1">
        <span className={`font-mono text-[12px] truncate ${isActive ? 'text-[#b39dff]' : 'text-[#9f7eff]'}`}>
          {agent.name}
        </span>
        {agent.description && (
          <span className="font-mono text-[10px] text-[#555] truncate leading-none">{agent.description}</span>
        )}
      </div>
    </Row>
  )
}

// ── Command item ──────────────────────────────────────────────────────────────

function CommandItem({ cmd }: { cmd: Command }) {
  return (
    <Row indent={4}>
      <span className="font-mono text-[12px] text-[#ccc] truncate flex-1">{cmd.name}</span>
      {cmd.shortcut && (
        <kbd className="font-mono text-[9px] text-[#555] bg-[#252525] border border-[#333] rounded px-1 shrink-0">
          {cmd.shortcut}
        </kbd>
      )}
    </Row>
  )
}

// ── Empty hint ────────────────────────────────────────────────────────────────

function Empty({ text }: { text: string }) {
  return (
    <div className="font-mono text-[11px] text-[#444] italic pl-[28px] h-[22px] flex items-center">
      {text}
    </div>
  )
}

// ── Obsidian note item ────────────────────────────────────────────────────────

function ObsidianNoteItem({
  note, selected, onSelect,
}: {
  note: ObsidianNote
  selected: boolean
  onSelect: (path: string) => void
}) {
  return (
    <Row indent={16} active={selected} onClick={() => onSelect(note.path)}>
      <span className={`font-mono text-[10px] shrink-0 ${selected ? 'text-[#9f7eff]' : 'text-[#444]'}`}>⬡</span>
      <span className={`font-mono text-[12px] truncate flex-1 ${selected ? 'text-[#9f7eff]' : 'text-[#bbb]'}`}>
        {note.name}
      </span>
      {note.links.length > 0 && (
        <span className="font-mono text-[9px] text-[#333] shrink-0 tabular-nums">{note.links.length}</span>
      )}
    </Row>
  )
}

// ── Obsidian folder group ─────────────────────────────────────────────────────

function ObsidianFolderGroup({
  folder, notes, selectedPath, onSelect,
}: {
  folder: string
  notes: ObsidianNote[]
  selectedPath: string | null | undefined
  onSelect: (path: string) => void
}) {
  const [open, setOpen] = useState(true)
  const label = folder.replace(/^Claude\//, '').replace(/\//g, ' › ') || 'root'

  return (
    <div>
      <div
        className="flex items-center h-[22px] px-4 cursor-pointer hover:bg-[#2a2d2e]"
        onClick={() => setOpen(o => !o)}
      >
        <span
          className="font-mono text-[#444] text-[9px] w-4 shrink-0 transition-transform duration-100"
          style={{ display: 'inline-block', transform: open ? 'rotate(0deg)' : 'rotate(-90deg)' }}
        >
          ▾
        </span>
        <span className="font-mono text-[10px] text-[#555] truncate flex-1 uppercase tracking-wide">{label}</span>
        <span className="font-mono text-[9px] text-[#333] shrink-0">{notes.length}</span>
      </div>
      {open && notes.map(note => (
        <ObsidianNoteItem
          key={note.path}
          note={note}
          selected={selectedPath === note.path}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}

// ── Main Sidebar ──────────────────────────────────────────────────────────────

export function SidebarV2({
  workspace,
  agents,
  globalAgents,
  mcpServers,
  terminals,
  commands,
  obsidianNotes = [],
  selectedNotePath,
  selectedAgentId,
  selectedTerminalId,
  onNewAgent,
  onNewTerminal,
  onSelectAgent,
  onSelectTerminal,
  onSelectGlobalAgent,
  onSelectNote,
  onRefreshObsidian,
  onOpenAgentMap,
  onOpenMonitor,
  onCloseAgent,
  activeView,
}: SidebarProps) {
  const [open, setOpen] = useState({
    agents:       false,
    globalAgents: false,
    mcp:          false,
    terminals:    false,
    commands:     false,
    obsidian:     false,
  })

  const notesByFolder = useMemo(() => {
    const map = new Map<string, ObsidianNote[]>()
    for (const note of obsidianNotes) {
      const arr = map.get(note.folder) ?? []
      arr.push(note)
      map.set(note.folder, arr)
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b))
  }, [obsidianNotes])

  const toggle = (key: keyof typeof open) =>
    setOpen(prev => ({ ...prev, [key]: !prev[key] }))

  return (
    <aside
      className="flex flex-col h-full w-[260px] shrink-0 select-none overflow-hidden"
      style={{
        background: '#1e1e1e',
        borderRight: '1px solid #252526',
        fontFamily: "'Geist Mono', 'JetBrains Mono', monospace",
      }}
    >
      {/* Header */}
      <div
        className="flex items-center px-4 shrink-0"
        style={{ height: '35px', borderBottom: '1px solid #252526' }}
      >
        <span className="font-mono text-[11px] font-semibold tracking-widest uppercase" style={{ color: '#555' }}>
          Explorer
        </span>
        <span className="font-mono text-[11px] ml-2" style={{ color: '#00ff88' }}>
          clawd
        </span>
      </div>

      {/* Workspace badge */}
      <div className="flex items-center gap-2 px-4 py-1.5" style={{ borderBottom: '1px solid #252526' }}>
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: '#00ff88' }} />
        <span className="font-mono text-[11px] truncate flex-1" style={{ color: '#888' }}>
          {workspace.name}
        </span>
        <span className="font-mono text-[10px] shrink-0" style={{ color: '#444' }}>
          {workspace.agentCount}
        </span>
      </div>

      {/* Agent Map shortcut */}
      <div
        className="flex items-center gap-2 px-4 cursor-pointer"
        style={{
          height: '30px',
          borderBottom: '1px solid #252526',
          background: activeView === 'flow' ? 'rgba(0,255,136,0.06)' : 'transparent',
        }}
        onClick={onOpenAgentMap}
      >
        {activeView === 'flow' && (
          <span style={{ position: 'absolute', left: 0, width: 2, height: 30, background: '#00ff88' }} />
        )}
        <span className="font-mono text-[10px]" style={{ color: activeView === 'flow' ? '#00ff88' : '#555' }}>⬡</span>
        <span className="font-mono text-[11px]" style={{ color: activeView === 'flow' ? '#00ff88' : '#666' }}>
          Agent Map
        </span>
        <span className="font-mono text-[9px] ml-auto shrink-0" style={{ color: '#333' }}>flow</span>
      </div>

      {/* Monitor shortcut */}
      <div
        className="flex items-center gap-2 px-4 cursor-pointer"
        style={{
          height: '30px',
          borderBottom: '1px solid #252526',
          background: activeView === 'monitor' ? 'rgba(0,255,136,0.06)' : 'transparent',
        }}
        onClick={onOpenMonitor}
      >
        {activeView === 'monitor' && (
          <span style={{ position: 'absolute', left: 0, width: 2, height: 30, background: '#00ff88' }} />
        )}
        <span className="font-mono text-[10px]" style={{ color: activeView === 'monitor' ? '#00ff88' : '#555' }}>◈</span>
        <span className="font-mono text-[11px]" style={{ color: activeView === 'monitor' ? '#00ff88' : '#666' }}>
          Monitor
        </span>
        <span className="font-mono text-[9px] ml-auto shrink-0" style={{ color: '#333' }}>sys</span>
      </div>

      {/* Scrollable sections */}
      <nav className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>

        {/* ── AGENTS ── */}
        <Section
          label="Agents"
          count={agents.length}
          open={open.agents}
          onToggle={() => toggle('agents')}
          onAdd={onNewAgent}
        >
          {agents.length === 0
            ? <Empty text="No agents running" />
            : agents.map(a => (
                <AgentItem
                  key={a.id}
                  agent={a}
                  isActive={a.id === selectedAgentId}
                  onSelect={onSelectAgent}
                  onClose={onCloseAgent}
                />
              ))
          }
        </Section>

        {/* ── GLOBAL AGENTS ── */}
        <Section
          label="Global Agents"
          count={globalAgents.length}
          open={open.globalAgents}
          onToggle={() => toggle('globalAgents')}
        >
          {globalAgents.length === 0
            ? <Empty text="No global agents" />
            : globalAgents.map(a => (
                <GlobalAgentItem
                  key={a.id}
                  agent={a}
                  onSelect={onSelectGlobalAgent}
                />
              ))
          }
        </Section>

        {/* ── MCP ── */}
        <Section
          label="MCP Servers"
          count={mcpServers.length}
          open={open.mcp}
          onToggle={() => toggle('mcp')}
        >
          {mcpServers.length === 0
            ? <Empty text="No servers connected" />
            : mcpServers.map(s => <McpItem key={s.id} server={s} />)
          }
        </Section>

        {/* ── TERMINALS ── */}
        <Section
          label="Terminals"
          count={terminals.length}
          open={open.terminals}
          onToggle={() => toggle('terminals')}
          onAdd={onNewTerminal}
        >
          {terminals.length === 0
            ? <Empty text="No terminals open" />
            : terminals.map(t => (
                <TerminalItem
                  key={t.id}
                  terminal={t}
                  isActive={t.id === selectedTerminalId}
                  onSelect={onSelectTerminal}
                />
              ))
          }
        </Section>

        {/* ── COMMANDS ── */}
        <Section
          label="Commands"
          count={commands.length}
          open={open.commands}
          onToggle={() => toggle('commands')}
        >
          {commands.length === 0
            ? <Empty text="No saved commands" />
            : commands.map(c => <CommandItem key={c.id} cmd={c} />)
          }
        </Section>

        {/* ── OBSIDIAN ── */}
        <Section
          label="Obsidian"
          labelColor="#9f7eff"
          count={obsidianNotes.length}
          open={open.obsidian}
          onToggle={() => toggle('obsidian')}
          onAdd={onRefreshObsidian}
          badge={
            <span className="font-mono text-[9px] ml-1.5 shrink-0" style={{ color: '#555' }}>vault</span>
          }
        >
          {notesByFolder.length === 0
            ? <Empty text="Loading vault…" />
            : notesByFolder.map(([folder, notes]) => (
                <ObsidianFolderGroup
                  key={folder}
                  folder={folder}
                  notes={notes}
                  selectedPath={selectedNotePath}
                  onSelect={onSelectNote ?? (() => {})}
                />
              ))
          }
        </Section>

      </nav>
    </aside>
  )
}
