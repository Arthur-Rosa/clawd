import { create } from 'zustand';

export type TerminalStatus = 'running' | 'crashed' | 'done' | 'idle';

export interface TerminalSession {
  id: string;
  label: string;
  status: TerminalStatus;
  createdAt: number;
}

interface TerminalStore {
  sessions: TerminalSession[];
  activeId: string | null;
  addSession: (session: TerminalSession) => void;
  removeSession: (id: string) => void;
  setStatus: (id: string, status: TerminalStatus) => void;
  setActiveId: (id: string | null) => void;
  renameSession: (id: string, label: string) => void;
}

export const useTerminalStore = create<TerminalStore>((set) => ({
  sessions: [],
  activeId: null,
  addSession: (session) =>
    set((s) => ({ sessions: [...s.sessions, session] })),
  removeSession: (id) =>
    set((s) => ({ sessions: s.sessions.filter((t) => t.id !== id) })),
  setStatus: (id, status) =>
    set((s) => ({
      sessions: s.sessions.map((t) => (t.id === id ? { ...t, status } : t)),
    })),
  setActiveId: (id) => set({ activeId: id }),
  renameSession: (id, label) =>
    set((s) => ({
      sessions: s.sessions.map((t) => (t.id === id ? { ...t, label } : t)),
    })),
}));
