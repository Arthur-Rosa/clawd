import { useCallback, useState } from 'react';
import { useTerminal } from '../../hooks/useTerminal';
import { useSubAgentDetector } from '../../hooks/useSubAgentDetector';
import { useAgentStore } from '../../store/agentStore';
import styles from './AgentTerminalView.module.css';
import '@xterm/xterm/css/xterm.css';

interface Props {
  agentId: string;
}

const STATUS_COLOR: Record<string, string> = {
  running: '#00ff88',
  crashed: '#ff5555',
  done:    '#888888',
  idle:    '#444444',
  waiting: '#febc2e',
};

export function AgentTerminalView({ agentId }: Props) {
  const agent = useAgentStore((s) => s.agents.find((a) => a.id === agentId));

  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const containerRef = useCallback((el: HTMLDivElement | null) => setContainer(el), []);

  useTerminal(agent?.terminalId ?? null, container);
  useSubAgentDetector(agentId, agent?.terminalId ?? null);

  if (!agent) return null;

  const color = STATUS_COLOR[agent.status] ?? '#555';

  return (
    <div className={styles.view}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.name}>{agent.name}</span>
          <span className={styles.model}>{agent.model}</span>
        </div>
        <div className={styles.headerRight}>
          <span
            className={styles.statusDot}
            data-running={agent.status === 'running' ? 'true' : undefined}
            style={{ background: color, boxShadow: agent.status === 'running' ? `0 0 5px ${color}` : 'none' }}
          />
          <span className={styles.statusLabel}>{agent.status}</span>
        </div>
      </div>
      <div ref={containerRef} className={styles.terminal} />
    </div>
  );
}
