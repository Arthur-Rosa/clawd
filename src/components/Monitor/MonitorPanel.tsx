import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useAgentStore } from '../../store/agentStore';
import styles from './MonitorPanel.module.css';

interface SystemStats {
  cpu_percent: number;
  ram_used_mb: number;
  ram_total_mb: number;
  ram_percent: number;
}

interface ProcessStat {
  terminal_id: string;
  pid: number;
  cpu_percent: number;
  ram_mb: number;
}

function barColor(pct: number): string {
  if (pct < 50) return '#00ff88';
  if (pct < 80) return '#febc2e';
  return '#ff5555';
}

function MetricBar({ label, value, pct, unit = '' }: {
  label: string;
  value: string;
  pct: number;
  unit?: string;
}) {
  const color = barColor(pct);
  return (
    <div className={styles.metric}>
      <div className={styles.metricHeader}>
        <span className={styles.metricLabel}>{label}</span>
        <span className={styles.metricValue}>{value}{unit}</span>
      </div>
      <div className={styles.barTrack}>
        <div
          className={styles.barFill}
          style={{ width: `${Math.min(pct, 100)}%`, background: color }}
        />
      </div>
    </div>
  );
}

export function MonitorPanel() {
  const [sysStats, setSysStats] = useState<SystemStats | null>(null);
  const [procStats, setProcStats] = useState<ProcessStat[]>([]);
  const agents = useAgentStore((s) => s.agents);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const [sys, procs] = await Promise.all([
          invoke<SystemStats>('get_system_stats'),
          invoke<ProcessStat[]>('get_agent_stats'),
        ]);
        if (!cancelled) {
          setSysStats(sys);
          setProcStats(procs);
        }
      } catch (e) {
        console.error('[Monitor] poll error', e);
      }
    }

    poll();
    const timer = setInterval(poll, 2000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  // Map terminal_id → agent name
  const termToName = new Map(agents.map((a) => [a.terminalId, a.name]));

  const rootAgents = agents.filter((a) => a.parentId === null);

  return (
    <div className={styles.panel}>
      <div className={styles.topBar}>
        <span className={styles.topBarTitle}>System Monitor</span>
        <span className={styles.topBarHint}>updated every 2s</span>
      </div>

      <div className={styles.content}>
        {/* ── System ── */}
        <div className={styles.section}>
          <div className={styles.sectionTitle}>Machine</div>
          {sysStats ? (
            <div className={styles.metricRow}>
              <MetricBar
                label="CPU"
                value={sysStats.cpu_percent.toFixed(1)}
                pct={sysStats.cpu_percent}
                unit="%"
              />
              <MetricBar
                label="RAM"
                value={`${sysStats.ram_used_mb.toLocaleString()} / ${sysStats.ram_total_mb.toLocaleString()} MB`}
                pct={sysStats.ram_percent}
              />
            </div>
          ) : (
            <div className={styles.empty}>
              <span className={styles.emptyText}>Loading…</span>
            </div>
          )}
        </div>

        {/* ── Agents ── */}
        <div className={styles.section}>
          <div className={styles.sectionTitle}>Agents ({rootAgents.length})</div>
          {rootAgents.length === 0 ? (
            <div className={styles.empty}>
              <span className={styles.emptyIcon}>⬡</span>
              <span className={styles.emptyText}>No agents running</span>
            </div>
          ) : (
            <div className={styles.agentGrid}>
              {rootAgents.map((agent) => {
                const proc = procStats.find((p) => p.terminal_id === agent.terminalId);
                const cpuPct = proc?.cpu_percent ?? 0;
                const ramMb = proc?.ram_mb ?? 0;
                const statusColor =
                  agent.status === 'running' ? '#00ff88' :
                  agent.status === 'crashed' ? '#ff5555' : '#444';

                return (
                  <div key={agent.id} className={styles.agentCard}>
                    <div className={styles.agentCardHeader}>
                      <span
                        className={styles.agentDot}
                        style={{ background: statusColor, boxShadow: agent.status === 'running' ? `0 0 5px ${statusColor}` : 'none' }}
                      />
                      <span className={styles.agentName}>{agent.name}</span>
                      {proc && (
                        <span className={styles.agentPid}>PID {proc.pid}</span>
                      )}
                    </div>
                    <div className={styles.agentMetrics}>
                      <MetricBar
                        label="CPU"
                        value={cpuPct.toFixed(1)}
                        pct={cpuPct}
                        unit="%"
                      />
                      <MetricBar
                        label="RAM"
                        value={`${ramMb} MB`}
                        pct={ramMb > 0 && sysStats ? (ramMb / sysStats.ram_total_mb) * 100 : 0}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── Terminals ── */}
        {procStats.filter((p) => !termToName.has(p.terminal_id) || !agents.find(a => a.terminalId === p.terminal_id && a.parentId === null)).length > 0 && (
          <div className={styles.section}>
            <div className={styles.sectionTitle}>Other Terminals</div>
            <div className={styles.agentGrid}>
              {procStats
                .filter((p) => !agents.find(a => a.terminalId === p.terminal_id && a.parentId === null))
                .map((proc) => {
                  const cpuPct = proc.cpu_percent;
                  const ramMb = proc.ram_mb;
                  return (
                    <div key={proc.terminal_id} className={styles.agentCard}>
                      <div className={styles.agentCardHeader}>
                        <span className={styles.agentDot} style={{ background: '#555' }} />
                        <span className={styles.agentName}>
                          {termToName.get(proc.terminal_id) ?? `terminal`}
                        </span>
                        <span className={styles.agentPid}>PID {proc.pid}</span>
                      </div>
                      <div className={styles.agentMetrics}>
                        <MetricBar
                          label="CPU"
                          value={cpuPct.toFixed(1)}
                          pct={cpuPct}
                          unit="%"
                        />
                        <MetricBar
                          label="RAM"
                          value={`${ramMb} MB`}
                          pct={ramMb > 0 && sysStats ? (ramMb / sysStats.ram_total_mb) * 100 : 0}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
