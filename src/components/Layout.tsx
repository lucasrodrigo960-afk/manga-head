import { useState, type ReactNode } from 'react'
import { NavLink, Link } from 'react-router-dom'
import {
  Home,
  Search,
  Plus,
  ListChecks,
  User,
  Sun,
  Moon,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { MangaHeadLogo } from './MangaHeadLogo'
import { MangaPickerModal } from './MangaPickerModal'

export function Layout({ children }: { children: ReactNode }) {
  const { state, toggleTheme, openQuickLog } = useApp()
  const [quickPickerOpen, setQuickPickerOpen] = useState(false)

  const initials = state.profile.displayName
    .split(/\s+/)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition ${
      isActive
        ? 'bg-[var(--accent)] text-[#FAF6EE]'
        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
    }`

  const mobileTabClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium transition ${
      isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
    }`

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Header Editorial */}
      <header
        className="sticky top-0 z-40 border-b border-[var(--border-subtle)] backdrop-blur-md"
        style={{ backgroundColor: 'var(--header-bg)' }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="shrink-0 focus:outline-none">
            <MangaHeadLogo
              size={30}
              showWordmark
              wordmarkClassName="text-[19px] sm:text-[21px]"
            />
          </Link>

          {/* Navegação Desktop */}
          <nav className="hidden md:flex items-center gap-1" aria-label="Principal">
            <NavLink to="/" end className={navLinkClass}>
              <Home className="h-4 w-4" />
              <span>Início</span>
            </NavLink>
            <NavLink to="/buscar" className={navLinkClass}>
              <Search className="h-4 w-4" />
              <span>Buscar</span>
            </NavLink>
            <NavLink to="/listas" className={navLinkClass}>
              <ListChecks className="h-4 w-4" />
              <span>Listas</span>
            </NavLink>
            <NavLink to="/perfil" className={navLinkClass}>
              <User className="h-4 w-4" />
              <span>Perfil</span>
            </NavLink>
          </nav>

          {/* Ações à direita */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuickPickerOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[var(--text-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--bg-page)] transition hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Registrar</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                state.theme === 'light'
                  ? 'Ativar tema escuro (Nanquim Preto)'
                  : 'Ativar tema claro (Papel de Revista)'
              }
              title={
                state.theme === 'light'
                  ? 'Mudar para Nanquim Preto'
                  : 'Mudar para Papel de Revista'
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              {state.theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>

            <Link
              to="/perfil"
              aria-label="Abrir perfil"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] text-xs font-semibold font-mono-meta text-[var(--text-primary)] transition hover:border-[var(--accent)]"
            >
              {state.profile.avatarUrl ? (
                <img
                  src={state.profile.avatarUrl}
                  alt={state.profile.displayName}
                  className="h-full w-full object-cover"
                />
              ) : (
                initials || 'MH'
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Conteúdo */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 sm:px-6 md:pb-12">
        {children}
      </main>

      {/* Rodapé discreto */}
      <footer className="hidden md:block border-t border-[var(--border-subtle)] py-6">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 text-xs text-[var(--text-muted)]">
          <div className="flex items-center gap-2">
            <MangaHeadLogo size={20} />
            <span className="font-mono-meta">
              MANGA HEAD · ARQUIVO EDITORIAL POR VOLUME
            </span>
          </div>
          <span>
            Catálogo via Jikan API v4 · Não hospedamos páginas nem capítulos de mangás.
          </span>
        </div>
      </footer>

      {/* Barra Inferior Mobile (inspirada no mockup) */}
      <nav
        className="pb-safe-nav fixed inset-x-0 bottom-0 z-40 flex items-center border-t border-[var(--border-subtle)] backdrop-blur-md md:hidden"
        style={{ backgroundColor: 'var(--header-bg)' }}
        aria-label="Navegação móvel"
      >
        <NavLink to="/" end className={mobileTabClass}>
          <Home className="h-5 w-5" />
          <span>Início</span>
        </NavLink>
        <NavLink to="/buscar" className={mobileTabClass}>
          <Search className="h-5 w-5" />
          <span>Buscar</span>
        </NavLink>
        <button
          type="button"
          onClick={() => setQuickPickerOpen(true)}
          className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium text-[var(--text-muted)]"
          aria-label="Registrar leitura de volume"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-[#FAF6EE] shadow-sm">
            <Plus className="h-5 w-5" />
          </span>
          <span className="text-[10px]">Registrar</span>
        </button>
        <NavLink to="/listas" className={mobileTabClass}>
          <ListChecks className="h-5 w-5" />
          <span>Listas</span>
        </NavLink>
        <NavLink to="/perfil" className={mobileTabClass}>
          <User className="h-5 w-5" />
          <span>Perfil</span>
        </NavLink>
      </nav>

      {/* Modal rápido de seleção de obra/volume para o botão "+ Registrar" */}
      {quickPickerOpen && (
        <MangaPickerModal
          title="Registrar um volume"
          subtitle="Busque uma obra ou escolha da sua estante para abrir a barra rápida."
          showVolumeInput
          onClose={() => setQuickPickerOpen(false)}
          onPick={(series, volumeNumber) => {
            setQuickPickerOpen(false)
            openQuickLog(series.malId, volumeNumber ?? 1, series)
          }}
        />
      )}
    </div>
  )
}
