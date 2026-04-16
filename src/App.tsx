import { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { SidebarV2, type Agent as SidebarAgent } from './components/Sidebar/SidebarV2';
import { AgentTerminalView } from './components/Agents/AgentTerminalView';
import { GlobalAgentsPanel } from './components/Agents/GlobalAgentsPanel';
import { McpPanel } from './components/MCP/McpPanel';
import { ObsidianPanel } from './components/Obsidian/ObsidianPanel';
import { StandaloneTerminalView } from './components/Terminals/StandaloneTerminalView';
import { AgentFlowPanel } from './components/Agents/AgentFlowPanel';
import { MonitorPanel } from './components/Monitor/MonitorPanel';
import { useTerminalStore } from './store/terminalStore';
import { useAgentStore, type AgentInfo } from './store/agentStore';
import { useMcpStore, type McpServerInfo } from './store/mcpStore';
import { useObsidianStore, type ObsidianNote, type ObsidianNoteDetail } from './store/obsidianStore';
import { useGlobalAgentStore, type GlobalAgent } from './store/globalAgentStore';
import styles from './App.module.css';

function buildAgentTree(id: string, all: AgentInfo[]): SidebarAgent {
  const a = all.find(x => x.id === id)!;
  return {
    id: a.id,
    name: a.name,
    type: 'claude' as const,
    status: a.status as 'running' | 'crashed' | 'waiting' | 'idle',
    cpu: 0,
    ram: '—',
    taskName: a.taskName,
    toolUses: a.toolUses,
    tokens: a.tokens,
    subAgentStatus: a.subAgentStatus,
    subAgents: a.subAgentIds.map(sid => buildAgentTree(sid, all)),
  };
}

let agentCounter = 0;
type ActiveView = 'agent' | 'mcp' | 'global-agents' | 'obsidian' | 'terminal' | 'flow' | 'monitor';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('agent');
  const [workspacePath, setWorkspacePath] = useState('clawd');

  const addTerminalSession    = useTerminalStore((s) => s.addSession);
  const removeTerminalSession = useTerminalStore((s) => s.removeSession);
  const setActiveTerminal     = useTerminalStore((s) => s.setActiveId);
  const activeTerminalId      = useTerminalStore((s) => s.activeId);
  const terminals             = useTerminalStore((s) => s.sessions);

  const addAgent         = useAgentStore((s) => s.addAgent);
  const removeAgent      = useAgentStore((s) => s.removeAgent);
  const selectedAgentId  = useAgentStore((s) => s.selectedId);
  const setSelectedAgent = useAgentStore((s) => s.setSelectedId);
  const agents           = useAgentStore((s) => s.agents);

  const mcpServers    = useMcpStore((s) => s.servers);
  const setMcpServers = useMcpStore((s) => s.setServers);

  const globalAgents    = useGlobalAgentStore((s) => s.agents);
  const setGlobalAgents = useGlobalAgentStore((s) => s.setAgents);
  const setSelectedGlobalAgent = useGlobalAgentStore((s) => s.setSelectedName);

  const obsidianNotes      = useObsidianStore((s) => s.notes);
  const setObsidianNotes   = useObsidianStore((s) => s.setNotes);
  const selectedNotePath   = useObsidianStore((s) => s.selectedPath);
  const setSelectedNotePath = useObsidianStore((s) => s.setSelectedPath);
  const setObsidianDetail  = useObsidianStore((s) => s.setDetail);
  const setDetailLoading   = useObsidianStore((s) => s.setDetailLoading);

  useEffect(() => {
    invoke<McpServerInfo[]>('get_global_mcps').then(setMcpServers).catch(console.error);
    invoke<GlobalAgent[]>('get_global_agents').then(setGlobalAgents).catch(console.error);
    invoke<ObsidianNote[]>('get_obsidian_notes').then(setObsidianNotes).catch(console.error);
    invoke<string>('get_workspace_path').then((p) => {
      const parts = p.replace(/\/$/, '').split('/');
      setWorkspacePath(parts.slice(-2).join('/'));
    }).catch(console.error);
  }, []);

  const loadObsidianNotes = useCallback(() => {
    invoke<ObsidianNote[]>('get_obsidian_notes').then(setObsidianNotes).catch(console.error);
  }, [setObsidianNotes]);

  const handleSelectNote = useCallback(async (path: string) => {
    setSelectedNotePath(path);
    setActiveView('obsidian');
    setDetailLoading(true);
    try {
      const detail = await invoke<ObsidianNoteDetail>('read_obsidian_note', { path });
      setObsidianDetail(detail ?? null);
    } catch (e) { console.error(e); }
    finally { setDetailLoading(false); }
  }, [setSelectedNotePath, setObsidianDetail, setDetailLoading]);

  const handleNewTerminal = useCallback(async () => {
    try {
      const id = await invoke<string>('create_terminal', { command: null });
      const label = `Terminal ${Date.now().toString().slice(-4)}`;
      addTerminalSession({ id, label, status: 'running', createdAt: Date.now() });
      setActiveTerminal(id);
      setSelectedAgent(null);
      setActiveView('terminal');
    } catch (err) { console.error(err); }
  }, [addTerminalSession, setActiveTerminal, setSelectedAgent]);

  const handleNewAgent = useCallback(async () => {
    try {
      agentCounter += 1;
      const terminalId = await invoke<string>('create_terminal', { command: 'claude' });
      const agentId = `agent-${Date.now()}`;
      const label = `claude ${agentCounter}`;
      addTerminalSession({ id: terminalId, label, status: 'running', createdAt: Date.now() });
      setActiveTerminal(terminalId);
      addAgent({ id: agentId, name: label, model: 'claude', status: 'running', terminalId, parentId: null, subAgentIds: [] });
      setSelectedAgent(agentId);
      setActiveView('agent');
    } catch (err) { console.error(err); }
  }, [addAgent, addTerminalSession, setActiveTerminal, setSelectedAgent]);

  const handleCloseAgent = useCallback(async (id: string) => {
    const agent = agents.find((a) => a.id === id);
    if (!agent) return;
    try {
      await invoke('kill_terminal', { id: agent.terminalId });
    } catch (err) { console.error(err); }
    removeTerminalSession(agent.terminalId);
    // Remove agent and all its sub-agents
    const allIds = [id, ...agents.filter(a => a.parentId === id).map(a => a.id)];
    allIds.forEach(aid => removeAgent(aid));
    if (selectedAgentId === id) {
      setSelectedAgent(null);
      setActiveView('agent');
    }
  }, [agents, removeAgent, removeTerminalSession, selectedAgentId, setSelectedAgent]);

  const handleSelectAgent = useCallback((id: string) => {
    setSelectedAgent(id);
    setActiveView('agent');
  }, [setSelectedAgent]);

  const handleSelectTerminal = useCallback((id: string) => {
    setActiveTerminal(id);
    setSelectedAgent(null);
    setActiveView('terminal');
  }, [setActiveTerminal, setSelectedAgent]);

  const handleSelectGlobalAgent = useCallback((name: string) => {
    setSelectedGlobalAgent(name);
    setActiveView('global-agents');
  }, [setSelectedGlobalAgent]);

  const handleLaunchGlobalAgent = useCallback(async (agent: GlobalAgent) => {
    try {
      agentCounter += 1;
      const terminalId = await invoke<string>('create_terminal', { command: 'claude' });
      addTerminalSession({ id: terminalId, label: agent.name, status: 'running', createdAt: Date.now() });
      setActiveTerminal(terminalId);
      const agentId = `agent-${Date.now()}`;
      addAgent({ id: agentId, name: agent.name, model: agent.model ?? 'claude', status: 'running', terminalId, parentId: null, subAgentIds: [] });
      setSelectedAgent(agentId);
      setActiveView('agent');
    } catch (err) { console.error(err); }
  }, [addAgent, addTerminalSession, setActiveTerminal, setSelectedAgent]);

  const renderMainPanel = () => {
    if (activeView === 'mcp')           return <McpPanel />;
    if (activeView === 'global-agents') return <GlobalAgentsPanel onLaunchAgent={handleLaunchGlobalAgent} />;
    if (activeView === 'obsidian')      return <ObsidianPanel />;
    if (activeView === 'flow')          return <AgentFlowPanel onSelectAgent={handleSelectAgent} />;
    if (activeView === 'monitor')       return <MonitorPanel />;

    if (activeView === 'terminal' && activeTerminalId) {
      const session = terminals.find(t => t.id === activeTerminalId);
      if (session) return <StandaloneTerminalView terminalId={activeTerminalId} label={session.label} />;
    }

    if (activeView === 'agent' && selectedAgentId) {
      return <AgentTerminalView agentId={selectedAgentId} />;
    }

    return (
      <div className={styles.emptyState}>
        <span className={styles.emptyIcon}>⬡</span>
        <span>No agent selected</span>
        <span className={styles.emptyHint}>Click <strong>+</strong> next to AGENTS to start a Claude session</span>
      </div>
    );
  };

  // Only show standalone terminals (not linked to any agent) in the Terminals section
  const agentTerminalIds = new Set(agents.map(a => a.terminalId));
  // Build hierarchical tree — only root agents (parentId === null)
  const sidebarAgents = agents
    .filter(a => a.parentId === null)
    .map(a => buildAgentTree(a.id, agents));
  const sidebarGlobalAgents = globalAgents.map(a => ({ id: a.name, name: a.name, description: a.description }));
  const sidebarTerminals = terminals
    .filter(t => !agentTerminalIds.has(t.id))
    .map(t => ({ id: t.id, name: t.label, status: (t.status === 'running' ? 'running' : 'idle') as 'running'|'idle' }));
  const sidebarMcps = mcpServers.map(s => ({ id: s.name, name: s.name, transport: s.transport as 'stdio'|'http'|'sse' }));

  // Determine selected terminal for sidebar highlight (only standalone)
  const sidebarSelectedTerminalId = activeView === 'terminal' ? activeTerminalId : null;

  return (
    <div className={styles.app}>
      <SidebarV2
        workspace={{ name: workspacePath, cpu: 0, ram: '—', agentCount: `${agents.length} agents` }}
        agents={sidebarAgents}
        globalAgents={sidebarGlobalAgents}
        mcpServers={sidebarMcps}
        terminals={sidebarTerminals}
        commands={[]}
        obsidianNotes={obsidianNotes}
        selectedNotePath={selectedNotePath}
        selectedAgentId={selectedAgentId}
        selectedTerminalId={sidebarSelectedTerminalId}
        onNewAgent={handleNewAgent}
        onNewTerminal={handleNewTerminal}
        onSelectAgent={handleSelectAgent}
        onSelectTerminal={handleSelectTerminal}
        onSelectGlobalAgent={handleSelectGlobalAgent}
        onSelectNote={handleSelectNote}
        onRefreshObsidian={loadObsidianNotes}
        onOpenAgentMap={() => setActiveView('flow')}
        onOpenMonitor={() => setActiveView('monitor')}
        onCloseAgent={handleCloseAgent}
        activeView={activeView}
      />
      <div className={styles.main}>
        <div className={styles.mainPanel}>{renderMainPanel()}</div>
      </div>
    </div>
  );
}
