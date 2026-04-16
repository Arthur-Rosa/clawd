import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { useMcpStore, type McpServerInfo } from '../../store/mcpStore';
import styles from './McpPanel.module.css';

export function McpPanel() {
  const servers = useMcpStore((s) => s.servers);
  const selectedName = useMcpStore((s) => s.selectedName);
  const setServers = useMcpStore((s) => s.setServers);
  const setSelectedName = useMcpStore((s) => s.setSelectedName);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    invoke<McpServerInfo[]>('get_global_mcps')
      .then(setServers)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [setServers]);

  const selected = servers.find((s) => s.name === selectedName) ?? null;

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <span className={styles.title}>MCP Servers</span>
        <span className={styles.subtitle}>~/.claude.json</span>
        <button
          className={styles.refreshBtn}
          onClick={() => {
            setLoading(true);
            invoke<McpServerInfo[]>('get_global_mcps')
              .then(setServers)
              .catch(console.error)
              .finally(() => setLoading(false));
          }}
          title="Refresh"
        >
          ↺
        </button>
      </div>

      <div className={styles.body}>
        {/* Server list */}
        <div className={styles.list}>
          {loading && <div className={styles.hint}>Loading…</div>}
          {!loading && servers.length === 0 && (
            <div className={styles.hint}>
              No MCP servers found in ~/.claude.json
            </div>
          )}
          {servers.map((srv) => (
            <button
              key={srv.name}
              className={`${styles.serverRow} ${selectedName === srv.name ? styles.active : ''}`}
              onClick={() => setSelectedName(srv.name)}
            >
              <span className={styles.transportBadge} data-transport={srv.transport}>
                {srv.transport}
              </span>
              <span className={styles.serverName}>{srv.name}</span>
              {srv.scope === 'global' && (
                <span className={styles.globalBadge} title="Global (user-level)">G</span>
              )}
            </button>
          ))}
        </div>

        {/* Detail panel */}
        <div className={styles.detail}>
          {selected ? (
            <ServerDetail server={selected} />
          ) : (
            <div className={styles.hint}>
              {servers.length > 0
                ? 'Select a server to see details'
                : ''}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ServerDetail({ server }: { server: McpServerInfo }) {
  return (
    <div className={styles.detailContent}>
      <div className={styles.detailName}>{server.name}</div>

      <table className={styles.detailTable}>
        <tbody>
          <tr>
            <td className={styles.detailKey}>transport</td>
            <td>
              <span className={styles.transportBadge} data-transport={server.transport}>
                {server.transport}
              </span>
            </td>
          </tr>

          {server.command && (
            <tr>
              <td className={styles.detailKey}>command</td>
              <td className={styles.detailVal}>
                <code>{[server.command, ...server.args].join(' ')}</code>
              </td>
            </tr>
          )}

          {server.url && (
            <tr>
              <td className={styles.detailKey}>url</td>
              <td className={styles.detailVal}>
                <code>{server.url}</code>
              </td>
            </tr>
          )}

          <tr>
            <td className={styles.detailKey}>scope</td>
            <td className={styles.detailVal}>
              <code>{server.scope === 'global' ? '~/.claude.json (global)' : server.scope}</code>
            </td>
          </tr>

          {server.env_keys.length > 0 && (
            <tr>
              <td className={styles.detailKey}>env</td>
              <td className={styles.detailVal}>
                {server.env_keys.map((k) => (
                  <span key={k} className={styles.envKey}>{k}</span>
                ))}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
