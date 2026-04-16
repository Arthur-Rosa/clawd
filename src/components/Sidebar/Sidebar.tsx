import { useState } from 'react';
import { Settings2, Globe, Info } from 'lucide-react';
import { useAgentStore, type AgentInfo } from '../../store/agentStore';
import { useTerminalStore } from '../../store/terminalStore';
import { useMcpStore } from '../../store/mcpStore';
import { StatusBadge } from '../shared/StatusBadge';
import { SettingsModal } from '../Settings/SettingsModal';
import styles from './Sidebar.module.css';

interface Props {
  onNewTerminal: () => void;
  onNewAgent: () => void;
  onSelectAgent: (agentId: string) => void;
  onViewMcp: () => void;
  onViewGlobalAgents: () => void;
  activeView: 'agent' | 'mcp' | 'global-agents';
}

type Section = 'agents' | 'mcp' | 'terminals' | 'commands';

function AgentTreeItem({
  agent,
  depth,
  selectedId,
  onSelect,
  allAgents,
}: {
  agent: AgentInfo;
  depth: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  allAgents: AgentInfo[];
}) {
  const [open, setOpen] = useState(true);
  const hasChildren = agent.subAgentIds.length > 0;

  return (
    <>
      <li>
        <button
          className={`${styles.item} ${selectedId === agent.id ? styles.active : ''}`}
          style={{ paddingLeft: `${14 + depth * 14}px` }}
          onClick={() => onSelect(agent.id)}
        >
          {hasChildren && (
            <span
              className={styles.treeChevron}
              onClick={(e) => {
                e.stopPropagation();
                setOpen((o) => !o);
              }}
            >
              {open ? '▾' : '▸'}
            </span>
          )}
          {!hasChildren && depth > 0 && (
            <span className={styles.treeLeaf}>└</span>
          )}
          <span className={styles.itemName}>{agent.name}</span>
          <StatusBadge status={agent.status} />
        </button>
      </li>
      {open &&
        agent.subAgentIds.map((subId) => {
          const sub = allAgents.find((a) => a.id === subId);
          if (!sub) return null;
          return (
            <AgentTreeItem
              key={sub.id}
              agent={sub}
              depth={depth + 1}
              selectedId={selectedId}
              onSelect={onSelect}
              allAgents={allAgents}
            />
          );
        })}
    </>
  );
}

export function Sidebar({
  onNewTerminal,
  onNewAgent,
  onSelectAgent,
  onViewMcp,
  onViewGlobalAgents,
  activeView,
}: Props) {
  const [openSections, setOpenSections] = useState<Set<Section>>(
    new Set(['agents', 'mcp', 'terminals'])
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showVersionTooltip, setShowVersionTooltip] = useState(false);

  const agents = useAgentStore((s) => s.agents);
  const selectedAgentId = useAgentStore((s) => s.selectedId);
  const setActiveTerminal = useTerminalStore((s) => s.setActiveId);
  const terminals = useTerminalStore((s) => s.sessions);
  const activeTerminalId = useTerminalStore((s) => s.activeId);
  const mcpServers = useMcpStore((s) => s.servers);

  const handleSelectAgent = (agent: AgentInfo) => {
    onSelectAgent(agent.id);
    setActiveTerminal(agent.terminalId);
  };

  const rootAgents = agents.filter((a) => a.parentId === null);

  const toggle = (section: Section) => {
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(section)) next.delete(section);
      else next.add(section);
      return next;
    });
  };

  return (
    <aside className={styles.sidebar}>
      <div className={styles.header}>
        <span className={styles.logo}>clawd</span>
      </div>

      <nav className={styles.nav}>
        {/* ── Agents ────────────────────────────────────────── */}
        <div className={styles.section}>
          <div className={styles.sectionHeaderRow}>
            <button
              className={styles.sectionHeader}
              onClick={() => toggle('agents')}
            >
              <span className={styles.chevron}>
                {openSections.has('agents') ? '▾' : '▸'}
              </span>
              AGENTS
              <span className={styles.count}>{rootAgents.length}</span>
            </button>
            <button
              className={styles.addBtn}
              onClick={onNewAgent}
              title="New Claude agent"
            >
              +
            </button>
          </div>

          {openSections.has('agents') && (
            <ul className={styles.items}>
              {/* New agent button — full row, impossible to miss */}
              <li>
                <button className={styles.newAgentBtn} onClick={onNewAgent}>
                  + New Claude agent
                </button>
              </li>

              {/* Global agents link */}
              <li>
                <button
                  className={`${styles.item} ${styles.globalLink} ${activeView === 'global-agents' ? styles.active : ''}`}
                  onClick={onViewGlobalAgents}
                >
                  <span className={styles.globalIcon}>⬡</span>
                  <span className={styles.itemName}>Global Agents</span>
                  <span className={styles.linkArrow}>›</span>
                </button>
              </li>

              {rootAgents.length > 0 && (
                <li className={styles.dividerItem} />
              )}

              {rootAgents.length === 0 && (
                <li className={styles.empty}>No agents running</li>
              )}
              {rootAgents.map((agent) => (
                <AgentTreeItem
                  key={agent.id}
                  agent={agent}
                  depth={0}
                  selectedId={activeView === 'agent' ? selectedAgentId : null}
                  onSelect={() => handleSelectAgent(agent)}
                  allAgents={agents}
                />
              ))}
            </ul>
          )}
        </div>

        {/* ── MCP ───────────────────────────────────────────── */}
        <div className={styles.section}>
          <div className={styles.sectionHeaderRow}>
            <button
              className={`${styles.sectionHeader} ${activeView === 'mcp' ? styles.sectionActive : ''}`}
              onClick={() => {
                toggle('mcp');
                onViewMcp();
              }}
            >
              <span className={styles.chevron}>
                {openSections.has('mcp') ? '▾' : '▸'}
              </span>
              MCP
              <span className={styles.count}>{mcpServers.length}</span>
            </button>
          </div>
          {openSections.has('mcp') && (
            <ul className={styles.items}>
              {mcpServers.length === 0 && (
                <li className={styles.empty}>
                  <button
                    className={styles.loadHint}
                    onClick={onViewMcp}
                  >
                    View global MCPs →
                  </button>
                </li>
              )}
              {mcpServers.map((srv) => (
                <li key={srv.name}>
                  <button
                    className={styles.item}
                    onClick={onViewMcp}
                  >
                    <span
                      className={styles.transportDot}
                      data-transport={srv.transport}
                      title={srv.transport}
                    />
                    <span className={styles.itemName}>{srv.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* ── Terminals ─────────────────────────────────────── */}
        <div className={styles.section}>
          <div className={styles.sectionHeaderRow}>
            <button
              className={styles.sectionHeader}
              onClick={() => toggle('terminals')}
            >
              <span className={styles.chevron}>
                {openSections.has('terminals') ? '▾' : '▸'}
              </span>
              TERMINALS
              <span className={styles.count}>{terminals.length}</span>
            </button>
            <button
              className={styles.addBtn}
              onClick={onNewTerminal}
              title="New terminal"
            >
              +
            </button>
          </div>
          {openSections.has('terminals') && (
            <ul className={styles.items}>
              {terminals.length === 0 && (
                <li className={styles.empty}>No terminals open</li>
              )}
              {terminals.map((t) => (
                <li key={t.id}>
                  <button
                    className={`${styles.item} ${activeTerminalId === t.id ? styles.active : ''}`}
                    onClick={() => setActiveTerminal(t.id)}
                  >
                    <span className={styles.itemName}>{t.label}</span>
                    <StatusBadge status={t.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* ── Commands ──────────────────────────────────────── */}
        <div className={styles.section}>
          <div className={styles.sectionHeaderRow}>
            <button
              className={styles.sectionHeader}
              onClick={() => toggle('commands')}
            >
              <span className={styles.chevron}>
                {openSections.has('commands') ? '▾' : '▸'}
              </span>
              COMMANDS
            </button>
          </div>
          {openSections.has('commands') && (
            <ul className={styles.items}>
              <li className={styles.empty}>No saved commands</li>
            </ul>
          )}
        </div>
      </nav>

      {/* Footer */}
      <div
        className="flex items-center justify-around py-2 px-4 flex-shrink-0"
        style={{ background: 'var(--bg-secondary)', borderTop: '1px solid var(--border)' }}
      >
        <button
          onClick={() => setSettingsOpen(true)}
          style={{ color: 'var(--text-muted)', padding: '6px', borderRadius: 'var(--radius-sm)', transition: 'color 0.15s' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--accent)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
          title="Settings"
        >
          <Settings2 size={15} />
        </button>

        <button
          onClick={() => window.open('https://github.com/Arthur-Rosa/clawd', '_blank')}
          style={{ color: 'var(--text-muted)', padding: '6px', borderRadius: 'var(--radius-sm)', transition: 'color 0.15s' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--accent)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
          title="GitHub"
        >
          <Globe size={15} />
        </button>

        <div className="relative">
          <button
            onMouseEnter={(e) => { (e.currentTarget.style.color = 'var(--accent)'); setShowVersionTooltip(true); }}
            onMouseLeave={(e) => { (e.currentTarget.style.color = 'var(--text-muted)'); setShowVersionTooltip(false); }}
            style={{ color: 'var(--text-muted)', padding: '6px', borderRadius: 'var(--radius-sm)', transition: 'color 0.15s' }}
            title="Version"
          >
            <Info size={15} />
          </button>
          {showVersionTooltip && (
            <div
              className="absolute bottom-8 left-1/2 -translate-x-1/2 px-2 py-1 text-[11px] font-mono whitespace-nowrap pointer-events-none"
              style={{ background: 'var(--bg-hover)', border: '1px solid var(--border-strong)', color: 'var(--text-secondary)', borderRadius: 'var(--radius-sm)' }}
            >
              clawd v0.1.0
            </div>
          )}
        </div>
      </div>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </aside>
  );
}
