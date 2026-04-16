/**
 * Dev preview — render SidebarV2 with mock data.
 * Swap App.tsx's <Sidebar> for this during design iteration.
 */
import { SidebarV2 } from './SidebarV2'

const MOCK_WORKSPACE = {
  name: 'rosa-dev',
  cpu: 42,
  ram: '3.1 GB',
  agentCount: '3 agents',
}

const MOCK_AGENTS = [
  {
    id: '1',
    name: 'orchestrator',
    type: 'claude' as const,
    status: 'running' as const,
    cpu: 18,
    ram: '512 MB',
    subAgents: [
      { id: '1a', name: 'researcher', type: 'claude' as const, status: 'running' as const, cpu: 6, ram: '128 MB' },
      { id: '1b', name: 'coder',      type: 'claude' as const, status: 'waiting' as const, cpu: 0, ram: '64 MB'  },
    ],
  },
  { id: '2', name: 'gpt-tools', type: 'gpt' as const,    status: 'idle'    as const, cpu: 0,  ram: '256 MB' },
  { id: '3', name: 'gemini-qa', type: 'gemini' as const, status: 'crashed' as const, cpu: 0,  ram: '—'      },
]

const MOCK_GLOBAL_AGENTS = [
  { id: 'g1', name: 'obsidian-sync',    description: 'Sync notes to Obsidian vault' },
  { id: 'g2', name: 'html-designer',    description: 'Generate branded HTML reports' },
  { id: 'g3', name: 'aws-architect',    description: 'Draw.io AWS diagrams' },
]

const MOCK_MCP = [
  { id: 'm1', name: 'obsidian',    transport: 'stdio' as const },
  { id: 'm2', name: 'kubernetes',  transport: 'http'  as const },
  { id: 'm3', name: 'filesystem',  transport: 'stdio' as const },
]

const MOCK_TERMINALS = [
  { id: 't1', name: 'Terminal 4823', status: 'running' as const },
  { id: 't2', name: 'Terminal 9201', status: 'idle'    as const },
]

const MOCK_COMMANDS = [
  { id: 'c1', name: 'Deploy staging',  shortcut: '⌘⇧D' },
  { id: 'c2', name: 'Run tests',       shortcut: '⌘T'   },
  { id: 'c3', name: 'Open obsidian',   shortcut: '⌘O'   },
]

export default function SidebarPreview() {
  return (
    <div className="flex h-screen bg-[#111]">
      <SidebarV2
        workspace={MOCK_WORKSPACE}
        agents={MOCK_AGENTS}
        globalAgents={MOCK_GLOBAL_AGENTS}
        mcpServers={MOCK_MCP}
        terminals={MOCK_TERMINALS}
        commands={MOCK_COMMANDS}
        onNewAgent={() => alert('New agent')}
        onNewTerminal={() => alert('New terminal')}
      />
      <div className="flex-1 flex items-center justify-center">
        <span style={{ fontFamily: 'monospace', color: '#444', fontSize: 13 }}>
          main panel
        </span>
      </div>
    </div>
  )
}
