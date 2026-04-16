import { invoke } from '@tauri-apps/api/core';
import { useTerminalStore, type TerminalSession } from '../../store/terminalStore';
import styles from './TerminalTab.module.css';

interface Props {
  session: TerminalSession;
}

export function TerminalTab({ session }: Props) {
  const activeId = useTerminalStore((s) => s.activeId);
  const setActiveId = useTerminalStore((s) => s.setActiveId);
  const removeSession = useTerminalStore((s) => s.removeSession);

  const isActive = activeId === session.id;

  const handleClose = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await invoke('kill_terminal', { id: session.id }).catch(console.error);
    removeSession(session.id);
    if (isActive) setActiveId(null);
  };

  return (
    <button
      className={`${styles.tab} ${isActive ? styles.active : ''}`}
      onClick={() => setActiveId(session.id)}
    >
      <span className={styles.label}>{session.label}</span>
      <span className={styles.close} onClick={handleClose} role="button" aria-label="Close terminal">
        ×
      </span>
    </button>
  );
}
