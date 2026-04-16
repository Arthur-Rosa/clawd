import { create } from 'zustand'

export interface ObsidianNote {
  name: string
  path: string
  folder: string
  tags: string[]
  note_type?: string
  links: string[]
  modified: number
}

export interface ObsidianNoteDetail {
  name: string
  path: string
  folder: string
  content: string
  links: string[]
  backlinks: string[]
  tags: string[]
  note_type?: string
}

interface ObsidianStore {
  notes: ObsidianNote[]
  selectedPath: string | null
  detail: ObsidianNoteDetail | null
  loading: boolean
  detailLoading: boolean
  setNotes: (notes: ObsidianNote[]) => void
  setSelectedPath: (path: string | null) => void
  setDetail: (detail: ObsidianNoteDetail | null) => void
  setLoading: (v: boolean) => void
  setDetailLoading: (v: boolean) => void
}

export const useObsidianStore = create<ObsidianStore>((set) => ({
  notes: [],
  selectedPath: null,
  detail: null,
  loading: false,
  detailLoading: false,
  setNotes: (notes) => set({ notes }),
  setSelectedPath: (path) => set({ selectedPath: path }),
  setDetail: (detail) => set({ detail }),
  setLoading: (loading) => set({ loading }),
  setDetailLoading: (detailLoading) => set({ detailLoading }),
}))
