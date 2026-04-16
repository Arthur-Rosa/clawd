import { useCallback, useState } from 'react';
import { useTerminalStore } from '../../store/terminalStore';
import { useTerminal } from '../../hooks/useTerminal';
import { TerminalTab } from './TerminalTab';
import styles from './TerminalPanel.module.css';
import '@xterm/xterm/css/xterm.css';

/**
 * Renders ONE div per terminal session, always mounted.
 * Only the active one is visible (display: block vs none).
 * This keeps xterm instances alive across tab switches.
 */
function TerminalInstance({ id, active }: { id: string; active: boolean }) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const containerRef = useCallback((el: HTMLDivElement | null) => setContainer(el), []);
  useTerminal(id, container);

  return (
    <div
      ref={containerRef}
      className={styles.terminal}
      style={{ display: active ? 'block' : 'none' }}
    />
  );
}

export function TerminalPanel() {
  const sessions = useTerminalStore((s) => s.sessions);
  const activeId = useTerminalStore((s) => s.activeId);

  return (
    <div className={styles.panel}>
      {sessions.length > 0 && (
        <div className={styles.tabs}>
          {sessions.map((t) => (
            <TerminalTab key={t.id} session={t} />
          ))}
        </div>
      )}

      {sessions.length === 0 ? (
        <div className={styles.empty}>
          <span>No terminals open</span>
          <span className={styles.hint}>Click + in the sidebar to open one</span>
        </div>
      ) : (
        sessions.map((t) => (
          <TerminalInstance key={t.id} id={t.id} active={t.id === activeId} />
        ))
      )}
    </div>
  );
}
