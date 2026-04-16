import { create } from 'zustand';

export type AgentStatus = 'running' | 'crashed' | 'done' | 'idle';

// ── Flow persistence ───────────────────────────────────────────────────────

export interface ManualEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}

export interface NodePosition {
  id: string;
  x: number;
  y: number;
}

interface FlowStore {
  manualEdges: ManualEdge[];
  nodePositions: NodePosition[];
  setManualEdges: (edges: ManualEdge[]) => void;
  setNodePositions: (positions: NodePosition[]) => void;
}

export const useFlowStore = create<FlowStore>((set) => ({
  manualEdges: [],
  nodePositions: [],
  setManualEdges: (edges) => set({ manualEdges: edges }),
  setNodePositions: (positions) => set({ nodePositions: positions }),
}));

export interface AgentInfo {
  id: string;
  name: string;
  model: string;
  status: AgentStatus;
  terminalId: string;
  parentId: string | null;
  subAgentIds: string[];
  // Claude Code multi-agent fields
  taskName?: string;       // parsed from ├─ / └─ lines
  toolUses?: number;
  tokens?: string;
  subAgentStatus?: string; // "Initializing…", "Running…", etc.
}

interface AgentStore {
  agents: AgentInfo[];
  selectedId: string | null;
  addAgent: (agent: AgentInfo) => void;
  removeAgent: (id: string) => void;
  setStatus: (id: string, status: AgentStatus) => void;
  setSelectedId: (id: string | null) => void;
  addSubAgent: (parentId: string, subAgent: AgentInfo) => void;
  updateAgent: (id: string, patch: Partial<AgentInfo>) => void;
}

export const useAgentStore = create<AgentStore>((set) => ({
  agents: [],
  selectedId: null,

  addAgent: (agent) => set((s) => ({ agents: [...s.agents, agent] })),

  removeAgent: (id) =>
    set((s) => ({
      agents: s.agents
        .filter((a) => a.id !== id)
        .map((a) => ({
          ...a,
          subAgentIds: a.subAgentIds.filter((sid) => sid !== id),
        })),
    })),

  setStatus: (id, status) =>
    set((s) => ({
      agents: s.agents.map((a) => (a.id === id ? { ...a, status } : a)),
    })),

  setSelectedId: (id) => set({ selectedId: id }),

  addSubAgent: (parentId, subAgent) =>
    set((s) => ({
      agents: [
        ...s.agents.map((a) =>
          a.id === parentId
            ? { ...a, subAgentIds: [...a.subAgentIds, subAgent.id] }
            : a
        ),
        subAgent,
      ],
    })),

  updateAgent: (id, patch) =>
    set((s) => ({
      agents: s.agents.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    })),
}));
