import { useEffect, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import { useAgentStore } from '../../store/agentStore';
import { AgentCard } from './AgentCard';
import styles from './AgentPanel.module.css';

interface AgentOutputEvent {
  id: string;
  line: string;
  stderr?: boolean;
}

interface AgentStatusEvent {
  id: string;
  status: 'running' | 'crashed' | 'done';
}

export function AgentPanel() {
  const agents = useAgentStore((s) => s.agents);
  const selectedId = useAgentStore((s) => s.selectedId);
  const setSelectedId = useAgentStore((s) => s.setSelectedId);
  const setStatus = useAgentStore((s) => s.setStatus);

  const [outputLines, setOutputLines] = useState<
    Map<string, { line: string; stderr: boolean }[]>
  >(new Map());

  const outputRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unlisteners: (() => void)[] = [];

    listen<AgentOutputEvent>('agent:output', (event) => {
      const { id, line, stderr = false } = event.payload;
      setOutputLines((prev) => {
        const next = new Map(prev);
        const existing = next.get(id) ?? [];
        next.set(id, [...existing, { line, stderr }]);
        return next;
      });
    }).then((fn) => unlisteners.push(fn));

    listen<AgentStatusEvent>('agent:status', (event) => {
      const { id, status } = event.payload;
      setStatus(id, status);
    }).then((fn) => unlisteners.push(fn));

    return () => unlisteners.forEach((fn) => fn());
  }, [setStatus]);

  // Auto-scroll output
  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [outputLines, selectedId]);

  const selectedOutput = selectedId ? (outputLines.get(selectedId) ?? []) : [];

  return (
    <div className={styles.panel}>
      {agents.length === 0 ? (
        <div className={styles.empty}>
          <span>No agents running</span>
          <span className={styles.hint}>
            Use spawn_agent() or the API to start an agent
          </span>
        </div>
      ) : (
        <>
          <div className={styles.list}>
            {agents.map((agent) => (
              <AgentCard
                key={agent.id}
                agent={agent}
                isSelected={selectedId === agent.id}
                onSelect={() => setSelectedId(agent.id)}
              />
            ))}
          </div>
          <div className={styles.output} ref={outputRef}>
            {selectedId ? (
              selectedOutput.length === 0 ? (
                <span className={styles.outputEmpty}>No output yet…</span>
              ) : (
                selectedOutput.map(({ line, stderr }, i) => (
                  <div
                    key={i}
                    className={`${styles.line} ${stderr ? styles.stderr : ''}`}
                  >
                    {line}
                  </div>
                ))
              )
            ) : (
              <span className={styles.outputEmpty}>Select an agent to view output</span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
