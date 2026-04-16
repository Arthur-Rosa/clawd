import React, { useCallback, useEffect } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  Handle,
  Position,
  ConnectionMode,
  type Node,
  type Edge,
  type Connection,
  BackgroundVariant,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { useAgentStore, useFlowStore, type AgentInfo } from '../../store/agentStore';
import styles from './AgentFlowPanel.module.css';

// ── Layout ────────────────────────────────────────────────────────────────────

const ROOT_X_GAP   = 280;
const ROOT_Y       = 60;
const CHILD_X_GAP  = 250;
const CHILD_Y_GAP  = 170;

function computeLayout(agents: AgentInfo[]): Map<string, { x: number; y: number }> {
  const pos = new Map<string, { x: number; y: number }>();
  const roots = agents.filter((a) => a.parentId === null);

  roots.forEach((root, ri) => {
    const rx = ri * ROOT_X_GAP;
    pos.set(root.id, { x: rx, y: ROOT_Y });

    const children = root.subAgentIds
      .map((sid) => agents.find((a) => a.id === sid))
      .filter(Boolean) as AgentInfo[];

    const count = children.length;
    children.forEach((child, ci) => {
      pos.set(child.id, {
        x: rx + (ci - (count - 1) / 2) * CHILD_X_GAP,
        y: ROOT_Y + CHILD_Y_GAP,
      });
    });
  });

  // Orphaned agents
  let orphanIdx = 0;
  agents.forEach((a) => {
    if (!pos.has(a.id)) {
      pos.set(a.id, { x: orphanIdx++ * ROOT_X_GAP, y: ROOT_Y + CHILD_Y_GAP * 2 });
    }
  });

  return pos;
}

// ── Claude logo SVG ───────────────────────────────────────────────────────────

function ClaudeIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Anthropic asterisk mark — 3 crossing lines */}
      <line x1="12" y1="2"  x2="12" y2="22" stroke="white" strokeWidth="2.8" strokeLinecap="round" />
      <line x1="2"  y1="7"  x2="22" y2="17" stroke="white" strokeWidth="2.8" strokeLinecap="round" />
      <line x1="2"  y1="17" x2="22" y2="7"  stroke="white" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

// ── Status colors ─────────────────────────────────────────────────────────────

const STATUS_COLOR: Record<string, string> = {
  running: '#00ff88',
  crashed: '#ff5555',
  done:    '#888888',
  idle:    '#444444',
  waiting: '#febc2e',
};

// ── Custom node ───────────────────────────────────────────────────────────────

const HANDLE_STYLE: React.CSSProperties = {
  width: 10,
  height: 10,
  borderRadius: '50%',
  background: 'rgba(255,255,255,0.18)',
  border: '1.5px solid rgba(255,255,255,0.35)',
  cursor: 'crosshair',
  transition: 'background 0.15s, border-color 0.15s',
  zIndex: 10,
};

function AgentNode({ data, selected }: NodeProps) {
  const agent = data as unknown as AgentInfo;
  const color = STATUS_COLOR[agent.status] ?? '#888';
  const isRoot = agent.parentId === null;
  const iconBg = isRoot ? '#E07B39' : '#7c3aed';

  return (
    <div className={`${styles.node} ${selected ? styles.nodeSelected : ''} ${isRoot ? styles.nodeRoot : styles.nodeChild}`}>
      {/* 4 handles — top/bottom/left/right for easy linking in any direction */}
      <Handle type="target" position={Position.Top}    style={HANDLE_STYLE} id="t" />
      <Handle type="target" position={Position.Left}   style={HANDLE_STYLE} id="l" />
      <Handle type="source" position={Position.Bottom} style={HANDLE_STYLE} id="b" />
      <Handle type="source" position={Position.Right}  style={HANDLE_STYLE} id="r" />

      <div className={styles.nodeHeader}>
        <span className={styles.nodeIcon} style={{ background: iconBg }}>
          <ClaudeIcon size={12} />
        </span>
        <span className={styles.nodeName}>{agent.name}</span>
      </div>

      {agent.taskName && (
        <div className={styles.nodeTask}>{agent.taskName}</div>
      )}

      <div className={styles.nodeStatus}>
        <span
          className={`${styles.statusDot} ${agent.status === 'running' ? styles.statusPulse : ''}`}
          style={{ background: color, boxShadow: agent.status === 'running' ? `0 0 5px ${color}` : 'none' }}
        />
        <span className={styles.statusLabel} style={{ color }}>{agent.status}</span>
      </div>

      {agent.subAgentStatus && (
        <div className={styles.nodeSubStatus}>↳ {agent.subAgentStatus}</div>
      )}

      {(agent.toolUses !== undefined || agent.tokens !== undefined) && (
        <div className={styles.nodeBadges}>
          {agent.toolUses !== undefined && (
            <span className={styles.badge}>{agent.toolUses} tool{agent.toolUses !== 1 ? 's' : ''}</span>
          )}
          {agent.tokens && (
            <span className={styles.badge}>{agent.tokens}</span>
          )}
        </div>
      )}
    </div>
  );
}

const NODE_TYPES = { agentNode: AgentNode };

// ── Panel ─────────────────────────────────────────────────────────────────────

interface Props {
  onSelectAgent: (id: string) => void;
}

export function AgentFlowPanel({ onSelectAgent }: Props) {
  const agents = useAgentStore((s) => s.agents);
  const { manualEdges, nodePositions, setManualEdges, setNodePositions } = useFlowStore();

  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  // Sync nodes when agents change — restore persisted positions, fall back to layout
  useEffect(() => {
    const savedPos = new Map(nodePositions.map((p) => [p.id, { x: p.x, y: p.y }]));
    const layout = computeLayout(agents);
    setNodes((prev) => {
      const livePos = new Map(prev.map((n) => [n.id, n.position]));
      return agents.map((agent) => ({
        id: agent.id,
        type: 'agentNode',
        position: livePos.get(agent.id) ?? savedPos.get(agent.id) ?? layout.get(agent.id) ?? { x: 0, y: 0 },
        data: agent as unknown as Record<string, unknown>,
      }));
    });
  }, [agents]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync edges: auto (parent→child) + persisted manual edges
  useEffect(() => {
    const auto: Edge[] = agents.flatMap((agent) =>
      agent.subAgentIds.map((childId) => ({
        id: `${agent.id}->${childId}`,
        source: agent.id,
        target: childId,
        animated: true,
        style: { stroke: 'rgba(0,255,136,0.45)', strokeWidth: 1.5 },
        type: 'smoothstep',
        data: { manual: false },
      }))
    );
    const manual: Edge[] = manualEdges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? undefined,
      targetHandle: e.targetHandle ?? undefined,
      animated: true,
      style: { stroke: 'rgba(68,136,255,0.6)', strokeWidth: 1.5 },
      type: 'smoothstep',
      data: { manual: true },
    }));
    setEdges([...auto, ...manual]);
  }, [agents, manualEdges]); // eslint-disable-line react-hooks/exhaustive-deps

  // Persist node positions when nodes stop being dragged
  const onNodesChangeWithSave = useCallback(
    (changes: Parameters<typeof onNodesChange>[0]) => {
      onNodesChange(changes);
      // Save positions after drag ends
      const hasDragEnd = changes.some((c) => c.type === 'position' && !('dragging' in c && c.dragging));
      if (hasDragEnd) {
        setNodes((current) => {
          setNodePositions(current.map((n) => ({ id: n.id, x: n.position.x, y: n.position.y })));
          return current;
        });
      }
    },
    [onNodesChange, setNodes, setNodePositions]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      const newEdge: import('../../store/agentStore').ManualEdge = {
        id: `manual-${Date.now()}`,
        source: connection.source ?? '',
        target: connection.target ?? '',
        sourceHandle: connection.sourceHandle,
        targetHandle: connection.targetHandle,
      };
      setManualEdges([...manualEdges, newEdge]);
    },
    [manualEdges, setManualEdges]
  );

  // Persist manual edge deletions
  const onEdgesChangeWithSave = useCallback(
    (changes: Parameters<typeof onEdgesChange>[0]) => {
      onEdgesChange(changes);
      const removedIds = new Set(
        changes.filter((c) => c.type === 'remove').map((c) => c.id)
      );
      if (removedIds.size > 0) {
        setManualEdges(manualEdges.filter((e) => !removedIds.has(e.id)));
      }
    },
    [onEdgesChange, manualEdges, setManualEdges]
  );

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => onSelectAgent(node.id),
    [onSelectAgent]
  );

  if (agents.length === 0) {
    return (
      <div className={styles.empty}>
        <span className={styles.emptyIcon}>⬡</span>
        <span className={styles.emptyText}>No agents running</span>
        <span className={styles.emptyHint}>Click <strong>+</strong> next to AGENTS to start a Claude session</span>
      </div>
    );
  }

  return (
    <div className={styles.panel}>
      <div className={styles.topBar}>
        <span className={styles.topBarTitle}>Agent Map</span>
        <span className={styles.topBarHint}>arraste os pontos nas bordas dos nodes para conectar</span>
      </div>
      <div className={styles.canvas}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChangeWithSave}
          onEdgesChange={onEdgesChangeWithSave}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          nodeTypes={NODE_TYPES}
          fitView
          fitViewOptions={{ padding: 0.35 }}
          minZoom={0.15}
          maxZoom={2.5}
          colorMode="dark"
          connectionMode={ConnectionMode.Loose}
          proOptions={{ hideAttribution: true }}
        >
          <Background
            variant={BackgroundVariant.Dots}
            gap={22}
            size={1}
            color="rgba(255,255,255,0.05)"
          />
          <Controls
            position="bottom-right"
            style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6 }}
          />
          <MiniMap
            position="bottom-left"
            style={{ background: '#141414', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 6 }}
            nodeColor={(n) => STATUS_COLOR[(n.data as unknown as AgentInfo)?.status] ?? '#555'}
            maskColor="rgba(17,17,17,0.75)"
          />
        </ReactFlow>
      </div>
    </div>
  );
}
