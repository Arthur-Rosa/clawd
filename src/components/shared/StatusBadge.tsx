import styles from './StatusBadge.module.css';

type Status = 'running' | 'crashed' | 'done' | 'idle';

interface Props {
  status: Status;
}

const LABELS: Record<Status, string> = {
  running: 'Running',
  crashed: 'Crashed',
  done: 'Done',
  idle: 'Idle',
};

export function StatusBadge({ status }: Props) {
  return (
    <span className={`${styles.badge} ${styles[status]}`}>
      <span className={styles.dot} />
      {LABELS[status]}
    </span>
  );
}
