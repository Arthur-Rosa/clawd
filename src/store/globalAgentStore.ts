import { create } from 'zustand';

export interface GlobalAgent {
  name: string;
  description: string;
  model?: string;
  tools: string[];
  content: string;
  file_name: string;
}

interface GlobalAgentStore {
  agents: GlobalAgent[];
  selectedName: string | null;
  setAgents: (agents: GlobalAgent[]) => void;
  setSelectedName: (name: string | null) => void;
}

export const useGlobalAgentStore = create<GlobalAgentStore>((set) => ({
  agents: [],
  selectedName: null,
  setAgents: (agents) => set({ agents }),
  setSelectedName: (name) => set({ selectedName: name }),
}));
