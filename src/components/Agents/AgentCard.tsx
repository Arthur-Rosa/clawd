import { StatusBadge } from '../shared/StatusBadge';
import { type AgentInfo } from '../../store/agentStore';
import styles from './AgentCard.module.css';

interface Props {
  agent: AgentInfo;
  isSelected: boolean;
  onSelect: () => void;
}

export function AgentCard({ agent, isSelected, onSelect }: Props) {
  return (
    <div
      className={`${styles.card} ${isSelected ? styles.selected : ''}`}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onSelect()}
    >
      <div className={styles.header}>
        <span className={styles.name}>{agent.name}</span>
        <StatusBadge status={agent.status} />
      </div>
      <div className={styles.meta}>
        <span className={styles.model}>{agent.model}</span>
        <span className={styles.id}>{agent.id.slice(0, 8)}</span>
      </div>
    </div>
  );
}
