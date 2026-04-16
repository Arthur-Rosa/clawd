import { create } from 'zustand';

export interface McpServerInfo {
  name: string;
  transport: 'stdio' | 'sse' | 'http' | string;
  command?: string;
  args: string[];
  url?: string;
  env_keys: string[];
  scope: string; // "global" | project path
}

interface McpStore {
  servers: McpServerInfo[];
  selectedName: string | null;
  setServers: (servers: McpServerInfo[]) => void;
  setSelectedName: (name: string | null) => void;
}

export const useMcpStore = create<McpStore>((set) => ({
  servers: [],
  selectedName: null,
  setServers: (servers) => set({ servers }),
  setSelectedName: (name) => set({ selectedName: name }),
}));
