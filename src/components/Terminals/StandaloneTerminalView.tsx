import { useCallback, useState } from 'react';
import { useTerminal } from '../../hooks/useTerminal';
import styles from './StandaloneTerminalView.module.css';
import '@xterm/xterm/css/xterm.css';

interface Props {
  terminalId: string;
  label: string;
}

export function StandaloneTerminalView({ terminalId, label }: Props) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const containerRef = useCallback((el: HTMLDivElement | null) => setContainer(el), []);

  useTerminal(terminalId, container);

  return (
    <div className={styles.view}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.icon}>⬢</span>
          <span className={styles.name}>{label}</span>
        </div>
        <span className={styles.badge}>terminal</span>
      </div>
      <div ref={containerRef} className={styles.terminal} />
    </div>
  );
}
