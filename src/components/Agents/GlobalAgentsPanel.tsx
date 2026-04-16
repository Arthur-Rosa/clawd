import { useCallback, useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useGlobalAgentStore, type GlobalAgent } from '../../store/globalAgentStore';
import styles from './GlobalAgentsPanel.module.css';

interface Props {
  onLaunchAgent: (agent: GlobalAgent) => void;
}

export function GlobalAgentsPanel({ onLaunchAgent }: Props) {
  const agents = useGlobalAgentStore((s) => s.agents);
  const selectedName = useGlobalAgentStore((s) => s.selectedName);
  const setAgents = useGlobalAgentStore((s) => s.setAgents);
  const setSelectedName = useGlobalAgentStore((s) => s.setSelectedName);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    invoke<GlobalAgent[]>('get_global_agents')
      .then(setAgents)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [setAgents]);

  useEffect(() => {
    load();
  }, [load]);

  const selected = agents.find((a) => a.name === selectedName) ?? null;

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <span className={styles.title}>Global Agents</span>
        <span className={styles.subtitle}>~/.claude/agents/</span>
        <button className={styles.refreshBtn} onClick={load} title="Refresh">
          ↺
        </button>
      </div>

      <div className={styles.body}>
        {/* Agent list */}
        <div className={styles.list}>
          {loading && <div className={styles.hint}>Loading…</div>}
          {!loading && agents.length === 0 && (
            <div className={styles.hint}>
              No agents found in ~/.claude/agents/
            </div>
          )}
          {agents.map((agent) => (
            <button
              key={agent.name}
              className={`${styles.agentRow} ${selectedName === agent.name ? styles.active : ''}`}
              onClick={() => setSelectedName(agent.name)}
            >
              <span className={styles.agentIcon}>⬡</span>
              <div className={styles.agentMeta}>
                <span className={styles.agentName}>{agent.name}</span>
                {agent.description && (
                  <span className={styles.agentDesc}>{agent.description}</span>
                )}
              </div>
            </button>
          ))}
        </div>

        {/* Detail panel */}
        <div className={styles.detail}>
          {selected ? (
            <AgentDetail agent={selected} onLaunch={onLaunchAgent} />
          ) : (
            <div className={styles.emptyDetail}>
              {agents.length > 0 ? (
                <>
                  <span className={styles.emptyIcon}>⬡</span>
                  <span>Select an agent to see details</span>
                </>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AgentDetail({
  agent,
  onLaunch,
}: {
  agent: GlobalAgent;
  onLaunch: (agent: GlobalAgent) => void;
}) {
  return (
    <div className={styles.detailContent}>
      <div className={styles.detailTop}>
        <div>
          <div className={styles.detailName}>{agent.name}</div>
          {agent.description && (
            <div className={styles.detailDesc}>{agent.description}</div>
          )}
        </div>
        <button className={styles.launchBtn} onClick={() => onLaunch(agent)}>
          ▶ Launch
        </button>
      </div>

      <div className={styles.metaRow}>
        {agent.model && (
          <span className={styles.metaBadge} data-type="model">
            {agent.model}
          </span>
        )}
        {agent.tools.map((t) => (
          <span key={t} className={styles.metaBadge} data-type="tool">
            {t}
          </span>
        ))}
      </div>

      {agent.content && (
        <div className={styles.contentSection}>
          <div className={styles.contentLabel}>Instructions</div>
          <pre className={styles.contentPre}>{agent.content}</pre>
        </div>
      )}

      <div className={styles.fileRow}>
        <span className={styles.fileLabel}>file</span>
        <code className={styles.fileVal}>~/.claude/agents/{agent.file_name}</code>
      </div>
    </div>
  );
}
