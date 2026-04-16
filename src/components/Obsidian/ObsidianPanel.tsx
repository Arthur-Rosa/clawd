import { useCallback } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { useObsidianStore, type ObsidianNoteDetail } from '../../store/obsidianStore'
import styles from './ObsidianPanel.module.css'

export function ObsidianPanel() {
  const detail = useObsidianStore((s) => s.detail)
  const detailLoading = useObsidianStore((s) => s.detailLoading)
  const selectedPath = useObsidianStore((s) => s.selectedPath)

  if (!selectedPath) {
    return (
      <div className={styles.empty}>
        <span className={styles.emptyIcon}>⬡</span>
        <span>Select a note from the sidebar</span>
      </div>
    )
  }

  if (detailLoading) {
    return (
      <div className={styles.empty}>
        <span className={styles.hint}>Loading…</span>
      </div>
    )
  }

  if (!detail) return null

  return <NoteView detail={detail} />
}

function NoteView({ detail }: { detail: ObsidianNoteDetail }) {
  const setSelectedPath = useObsidianStore((s) => s.setSelectedPath)
  const setDetail = useObsidianStore((s) => s.setDetail)
  const setDetailLoading = useObsidianStore((s) => s.setDetailLoading)
  const notes = useObsidianStore((s) => s.notes)

  const openNote = useCallback(
    async (linkName: string) => {
      // Find a note whose name matches the link
      const target = notes.find(
        (n) => n.name.toLowerCase() === linkName.toLowerCase()
      )
      if (!target) return

      setSelectedPath(target.path)
      setDetailLoading(true)
      try {
        const d = await invoke<ObsidianNoteDetail>('read_obsidian_note', {
          path: target.path,
        })
        setDetail(d ?? null)
      } finally {
        setDetailLoading(false)
      }
    },
    [notes, setSelectedPath, setDetail, setDetailLoading]
  )

  const folderLabel = detail.folder
    .replace(/^Claude\//, '')
    .replace(/\//g, ' / ')

  return (
    <div className={styles.panel}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.breadcrumb}>{folderLabel}</div>
        <h1 className={styles.title}>{detail.name}</h1>
        {(detail.tags.length > 0 || detail.note_type) && (
          <div className={styles.metaRow}>
            {detail.note_type && (
              <span className={styles.typeBadge}>{detail.note_type}</span>
            )}
            {detail.tags.map((tag) => (
              <span key={tag} className={styles.tag}>
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className={styles.body}>
        {/* Note content */}
        <div className={styles.contentArea}>
          <ContentRenderer content={detail.content} onLinkClick={openNote} />
        </div>

        {/* Correlations sidebar */}
        {(detail.links.length > 0 || detail.backlinks.length > 0) && (
          <aside className={styles.correlations}>
            <div className={styles.corrTitle}>Correlações</div>

            {detail.links.length > 0 && (
              <div className={styles.corrSection}>
                <div className={styles.corrLabel}>
                  Links para ({detail.links.length})
                </div>
                <div className={styles.corrList}>
                  {detail.links.map((link) => {
                    const exists = notes.some(
                      (n) => n.name.toLowerCase() === link.toLowerCase()
                    )
                    return (
                      <button
                        key={link}
                        className={`${styles.corrItem} ${exists ? styles.corrExists : styles.corrMissing}`}
                        onClick={() => exists && openNote(link)}
                        disabled={!exists}
                      >
                        <span className={styles.corrDot} />
                        {link}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {detail.backlinks.length > 0 && (
              <div className={styles.corrSection}>
                <div className={styles.corrLabel}>
                  Referenciado em ({detail.backlinks.length})
                </div>
                <div className={styles.corrList}>
                  {detail.backlinks.map((bl) => (
                    <button
                      key={bl}
                      className={`${styles.corrItem} ${styles.corrExists}`}
                      onClick={() => openNote(bl)}
                    >
                      <span className={`${styles.corrDot} ${styles.corrDotBack}`} />
                      {bl}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}

// Render content with [[wikilinks]] highlighted
function ContentRenderer({
  content,
  onLinkClick,
}: {
  content: string
  onLinkClick: (link: string) => void
}) {
  const parts = content.split(/(\[\[.*?\]\])/g)

  return (
    <pre className={styles.content}>
      {parts.map((part, i) => {
        const match = part.match(/^\[\[(.*?)\]\]$/)
        if (match) {
          const link = match[1].split('|')[0]
          return (
            <button
              key={i}
              className={styles.wikilink}
              onClick={() => onLinkClick(link)}
            >
              {link}
            </button>
          )
        }
        return <span key={i}>{part}</span>
      })}
    </pre>
  )
}
