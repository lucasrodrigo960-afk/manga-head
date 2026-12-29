import { useState, useMemo } from 'react'
import { Plus, Trash2, X, Tag, FolderPlus } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { formatVolumeBadge, pluralize } from '../lib/format'
import { VIBE_TAG_SUGGESTIONS } from '../types'
import { SmartCover } from '../components/SmartCover'
import { MangaPickerModal } from '../components/MangaPickerModal'

export function ListsPage() {
  const {
    state,
    getSeries,
    getEffectiveCover,
    createList,
    deleteList,
    addItemToList,
    removeItemFromList,
    openQuickLog,
    showToast,
  } = useApp()

  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newTags, setNewTags] = useState<string[]>([])
  const [addingToListId, setAddingToListId] = useState<string | null>(null)

  const filteredLists = useMemo(() => {
    if (!activeTag) return state.lists
    return state.lists.filter((l) => l.vibeTags.includes(activeTag))
  }, [state.lists, activeTag])

  const allUsedTags = useMemo(() => {
    const s = new Set<string>()
    state.lists.forEach((l) => l.vibeTags.forEach((t) => s.add(t)))
    return Array.from(s)
  }, [state.lists])

  const handleToggleTag = (tag: string) => {
    setNewTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    )
  }

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim()) return
    createList({
      title: newTitle,
      description: newDesc,
      vibeTags: newTags,
    })
    showToast(`Lista “${newTitle.trim()}” criada!`)
    setNewTitle('')
    setNewDesc('')
    setNewTags([])
    setShowCreateModal(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="font-mono-meta text-[11px] font-semibold uppercase tracking-widest text-[var(--accent)]">
            Curadoria afetiva
          </p>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Listas por “Vibe”
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Organize volumes pelo clima da leitura, não apenas por gênero.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#4A6FA5] px-4 py-2.5 text-xs font-semibold text-[#FAF6EE] transition hover:bg-[#3B5B8A]"
        >
          <Plus className="h-4 w-4" />
          <span>Nova lista</span>
        </button>
      </div>

      {/* Filtro por tags editoriais */}
      {allUsedTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTag(null)}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
              activeTag === null
                ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-page)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            Todas ({state.lists.length})
          </button>
          {allUsedTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setActiveTag(activeTag === tag ? null : tag)}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                activeTag === tag
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[#FAF6EE]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)]'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {/* Listas */}
      {filteredLists.length === 0 ? (
        <div className="editorial-panel rounded-2xl p-10 text-center space-y-3">
          <FolderPlus className="mx-auto h-7 w-7 text-[var(--accent)] opacity-80" />
          <p className="font-display text-base font-semibold">
            Nenhuma lista nesta vibe ainda
          </p>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#4A6FA5] px-4 py-2 text-xs font-semibold text-[#FAF6EE]"
          >
            Criar primeira lista
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredLists.map((list) => (
            <article
              key={list.id}
              className="editorial-panel flex flex-col justify-between gap-4 rounded-2xl p-4 sm:p-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--text-primary)]">
                      {list.title}
                    </h2>
                    {list.description && (
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {list.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      deleteList(list.id)
                      showToast('Lista removida.', 'info')
                    }}
                    title="Excluir lista"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] transition hover:bg-[var(--bg-subtle)] hover:text-[var(--heart)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {list.vibeTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {list.vibeTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--accent)]"
                      >
                        <Tag className="h-2.5 w-2.5" />
                        <span>{tag}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Prateleira visual das capas da lista */}
                {list.items.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--border-strong)] py-6 text-center text-xs text-[var(--text-muted)]">
                    Ainda sem volumes. Clique em “Adicionar item” abaixo.
                  </p>
                ) : (
                  <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
                    {list.items.map((item, idx) => {
                      const s = getSeries(item.malId)
                      if (!s) return null
                      return (
                        <div
                          key={`${item.malId}-${item.volumeNumber ?? 0}-${idx}`}
                          className="group relative w-24 shrink-0"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              openQuickLog(item.malId, item.volumeNumber ?? 1)
                            }
                            className="block w-full text-left"
                          >
                            <SmartCover
                              src={getEffectiveCover(item.malId, item.volumeNumber)}
                              title={s.title}
                              volumeNumber={item.volumeNumber}
                              showVolumeBadge={Boolean(item.volumeNumber)}
                              className="cover-frame w-full"
                            />
                            <p className="mt-1 truncate text-[10px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--accent)]">
                              {s.title}
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              removeItemFromList(list.id, idx)
                              showToast('Item removido da lista.', 'info')
                            }}
                            title="Remover da lista"
                            className="absolute -right-1 -top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#141416] text-[#F4EFE6] opacity-0 shadow-sm transition group-hover:opacity-100"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3">
                <span className="font-mono-meta text-[11px] text-[var(--text-muted)]">
                  {pluralize(list.items.length, 'volume', 'volumes')}
                </span>
                <button
                  type="button"
                  onClick={() => setAddingToListId(list.id)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  <Plus className="h-3 w-3" />
                  <span>Adicionar item</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Modal de criação de lista por Vibe */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#141416]/65 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setShowCreateModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateList}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-2xl border border-[var(--border-strong)] bg-[var(--bg-page)] p-5 shadow-2xl sm:rounded-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                Nova lista por vibe
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Título da lista
                </span>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Ex.: Mangás para levar numa viagem longa"
                  className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Descrição (opcional)
                </span>
                <textarea
                  rows={2}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Uma nota curta sobre o clima desta seleção..."
                  className="w-full resize-none rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </label>

              <div className="space-y-2">
                <span className="font-mono-meta text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Sugestões editoriais de vibe
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {VIBE_TAG_SUGGESTIONS.map((tag) => {
                    const selected = newTags.includes(tag)
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleToggleTag(tag)}
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[#FAF6EE]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)]'
                        }`}
                      >
                        {tag}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-secondary)]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#4A6FA5] px-5 py-2 text-xs font-semibold text-[#FAF6EE] hover:bg-[#3B5B8A]"
              >
                Criar lista
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Seletor para adicionar obra/volume na lista */}
      {addingToListId && (
        <MangaPickerModal
          title="Adicionar volume à lista"
          subtitle="Busque na Jikan API ou escolha do seu acervo local."
          showVolumeInput
          onClose={() => setAddingToListId(null)}
          onPick={(series, volumeNumber) => {
            addItemToList(addingToListId, {
              malId: series.malId,
              volumeNumber: volumeNumber ?? 1,
            })
            showToast(
              `${series.title} (${formatVolumeBadge(volumeNumber ?? 1)}) adicionado!`,
            )
            setAddingToListId(null)
          }}
        />
      )}
    </div>
  )
}
