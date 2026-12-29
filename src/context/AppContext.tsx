import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react'
import { INITIAL_STATE } from '../data/seed'
import { getVolumeLogKey, todayISO } from '../lib/format'
import { isSupabaseConfigured } from '../lib/supabase'
import type {
  AppState,
  CurrentReadSpotlight,
  ListItemRef,
  MangaSeries,
  ShelfStatus,
  StoryCardRequest,
  ThemeMode,
  TopFourSlot,
  UserProfile,
  VibeList,
  VolumeLog,
} from '../types'
import { ToastContainer, type ToastMessage } from '../components/Toast'

const STORAGE_KEY = 'manga_head_state_v1'

interface QuickLogModalTarget {
  malId: number
  volumeNumber: number
}

interface AppContextValue {
  state: AppState
  isSupabaseReady: boolean
  toggleTheme: () => void
  setTheme: (theme: ThemeMode) => void
  cacheSeries: (series: MangaSeries | MangaSeries[]) => void
  getSeries: (malId: number) => MangaSeries | undefined
  getVolumeLog: (malId: number, volumeNumber: number) => VolumeLog | undefined
  getEffectiveCover: (malId: number, volumeNumber?: number | null) => string
  upsertVolumeLog: (
    malId: number,
    volumeNumber: number,
    patch: Partial<Omit<VolumeLog, 'id' | 'malId' | 'volumeNumber'>>,
  ) => VolumeLog
  deleteVolumeLog: (malId: number, volumeNumber: number) => void
  setShelfStatus: (malId: number, status: ShelfStatus) => void
  setOverallRating: (malId: number, rating: number | null) => void
  setCustomTotalVolumes: (malId: number, total: number | null) => void
  getTotalVolumes: (malId: number) => number
  updateProfile: (patch: Partial<UserProfile>) => void
  setTopFourSlot: (index: number, slot: TopFourSlot | null) => void
  setCurrentRead: (spotlight: CurrentReadSpotlight | null) => void
  createList: (payload: {
    title: string
    description: string
    vibeTags: string[]
    items?: ListItemRef[]
  }) => VibeList
  updateList: (listId: string, patch: Partial<Omit<VibeList, 'id' | 'createdAt'>>) => void
  deleteList: (listId: string) => void
  addItemToList: (listId: string, item: ListItemRef) => void
  removeItemFromList: (listId: string, index: number) => void
  resetDemoData: () => void
  exportBackupJson: () => string
  importBackupJson: (jsonText: string) => boolean
  // Modais globais
  quickLogTarget: QuickLogModalTarget | null
  openQuickLog: (malId: number, volumeNumber?: number, seriesHint?: MangaSeries) => void
  closeQuickLog: () => void
  storyRequest: StoryCardRequest | null
  openStoryCard: (request: StoryCardRequest) => void
  closeStoryCard: () => void
  showToast: (text: string, tone?: ToastMessage['tone']) => void
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return INITIAL_STATE
    const parsed = JSON.parse(raw) as Partial<AppState>
    if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
      return INITIAL_STATE
    }
    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      profile: {
        ...INITIAL_STATE.profile,
        ...parsed.profile,
        topFour:
          Array.isArray(parsed.profile.topFour) && parsed.profile.topFour.length === 4
            ? parsed.profile.topFour
            : INITIAL_STATE.profile.topFour,
      },
      seriesCache: { ...INITIAL_STATE.seriesCache, ...(parsed.seriesCache ?? {}) },
      shelfEntries: parsed.shelfEntries ?? INITIAL_STATE.shelfEntries,
      volumeLogs: parsed.volumeLogs ?? INITIAL_STATE.volumeLogs,
      lists: Array.isArray(parsed.lists) ? parsed.lists : INITIAL_STATE.lists,
    }
  } catch {
    return INITIAL_STATE
  }
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(loadInitialState)
  const [quickLogTarget, setQuickLogTarget] = useState<QuickLogModalTarget | null>(null)
  const [storyRequest, setStoryRequest] = useState<StoryCardRequest | null>(null)
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  // Persistência em localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // ignora erro de cota se o usuário subir muitas imagens grandes
    }
  }, [state])

  // Aplicação do tema claro/escuro na raiz HTML + meta theme-color
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', state.theme === 'dark')
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', state.theme === 'dark' ? '#141416' : '#F4EFE6')
    }
  }, [state.theme])

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 2800)
  }, [])

  const setTheme = useCallback((theme: ThemeMode) => {
    setState((prev) => ({ ...prev, theme }))
  }, [])

  const toggleTheme = useCallback(() => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }))
  }, [])

  const cacheSeries = useCallback((series: MangaSeries | MangaSeries[]) => {
    const list = Array.isArray(series) ? series : [series]
    if (list.length === 0) return
    setState((prev) => {
      const next = { ...prev.seriesCache }
      for (const item of list) {
        const existing = next[item.malId]
        next[item.malId] = existing
          ? {
              ...existing,
              ...item,
              synopsis:
                existing.synopsisLang === 'pt' && item.synopsisLang !== 'pt'
                  ? existing.synopsis
                  : item.synopsis || existing.synopsis,
              synopsisLang:
                existing.synopsisLang === 'pt' ? 'pt' : item.synopsisLang,
            }
          : item
      }
      return { ...prev, seriesCache: next }
    })
  }, [])

  const getSeries = useCallback(
    (malId: number) => state.seriesCache[malId],
    [state.seriesCache],
  )

  const getVolumeLog = useCallback(
    (malId: number, volumeNumber: number) =>
      state.volumeLogs[getVolumeLogKey(malId, volumeNumber)],
    [state.volumeLogs],
  )

  const getEffectiveCover = useCallback(
    (malId: number, volumeNumber?: number | null) => {
      if (volumeNumber) {
        const log = state.volumeLogs[getVolumeLogKey(malId, volumeNumber)]
        if (log?.customCoverUrl) return log.customCoverUrl
      }
      return state.seriesCache[malId]?.coverUrl ?? ''
    },
    [state.volumeLogs, state.seriesCache],
  )

  const upsertVolumeLog = useCallback(
    (
      malId: number,
      volumeNumber: number,
      patch: Partial<Omit<VolumeLog, 'id' | 'malId' | 'volumeNumber'>>,
    ): VolumeLog => {
      const key = getVolumeLogKey(malId, volumeNumber)
      const now = new Date().toISOString()
      let result!: VolumeLog
      setState((prev) => {
        const existing = prev.volumeLogs[key]
        const nextIsRead = patch.isRead !== undefined ? patch.isRead : (existing?.isRead ?? false)
        const nextReadDate =
          patch.readDate !== undefined
            ? patch.readDate
            : nextIsRead
              ? existing?.readDate ?? todayISO()
              : null

        result = {
          id: key,
          malId,
          volumeNumber,
          isRead: nextIsRead,
          isFavorite:
            patch.isFavorite !== undefined ? patch.isFavorite : (existing?.isFavorite ?? false),
          rating: patch.rating !== undefined ? patch.rating : (existing?.rating ?? null),
          impression:
            patch.impression !== undefined
              ? patch.impression.slice(0, 280)
              : (existing?.impression ?? ''),
          containsSpoiler:
            patch.containsSpoiler !== undefined
              ? patch.containsSpoiler
              : (existing?.containsSpoiler ?? false),
          readDate: nextReadDate,
          customCoverUrl:
            patch.customCoverUrl !== undefined
              ? patch.customCoverUrl
              : (existing?.customCoverUrl ?? null),
          updatedAt: now,
        }

        const nextShelf = { ...prev.shelfEntries }
        if (!nextShelf[malId] && nextIsRead) {
          nextShelf[malId] = {
            malId,
            status: 'lendo',
            overallRating: null,
            customTotalVolumes: null,
            updatedAt: now,
          }
        }

        return {
          ...prev,
          volumeLogs: { ...prev.volumeLogs, [key]: result },
          shelfEntries: nextShelf,
        }
      })
      return result
    },
    [],
  )

  const deleteVolumeLog = useCallback((malId: number, volumeNumber: number) => {
    const key = getVolumeLogKey(malId, volumeNumber)
    setState((prev) => {
      const next = { ...prev.volumeLogs }
      delete next[key]
      return { ...prev, volumeLogs: next }
    })
  }, [])

  const setShelfStatus = useCallback((malId: number, status: ShelfStatus) => {
    setState((prev) => {
      const existing = prev.shelfEntries[malId]
      return {
        ...prev,
        shelfEntries: {
          ...prev.shelfEntries,
          [malId]: {
            malId,
            status,
            overallRating: existing?.overallRating ?? null,
            customTotalVolumes: existing?.customTotalVolumes ?? null,
            updatedAt: new Date().toISOString(),
          },
        },
      }
    })
  }, [])

  const setOverallRating = useCallback((malId: number, rating: number | null) => {
    setState((prev) => {
      const existing = prev.shelfEntries[malId]
      return {
        ...prev,
        shelfEntries: {
          ...prev.shelfEntries,
          [malId]: {
            malId,
            status: existing?.status ?? 'lendo',
            overallRating: rating,
            customTotalVolumes: existing?.customTotalVolumes ?? null,
            updatedAt: new Date().toISOString(),
          },
        },
      }
    })
  }, [])

  const setCustomTotalVolumes = useCallback((malId: number, total: number | null) => {
    setState((prev) => {
      const existing = prev.shelfEntries[malId]
      return {
        ...prev,
        shelfEntries: {
          ...prev.shelfEntries,
          [malId]: {
            malId,
            status: existing?.status ?? 'quero_ler',
            overallRating: existing?.overallRating ?? null,
            customTotalVolumes: total,
            updatedAt: new Date().toISOString(),
          },
        },
      }
    })
  }, [])

  const getTotalVolumes = useCallback(
    (malId: number) => {
      const shelfTotal = state.shelfEntries[malId]?.customTotalVolumes
      const apiTotal = state.seriesCache[malId]?.totalVolumes
      const highestLogged = Object.values(state.volumeLogs)
        .filter((l) => l.malId === malId)
        .reduce((max, l) => Math.max(max, l.volumeNumber), 0)
      return Math.max(shelfTotal ?? 0, apiTotal ?? 0, highestLogged, 1)
    },
    [state.shelfEntries, state.seriesCache, state.volumeLogs],
  )

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }))
  }, [])

  const setTopFourSlot = useCallback((index: number, slot: TopFourSlot | null) => {
    setState((prev) => {
      const next = [...prev.profile.topFour]
      while (next.length < 4) next.push(null)
      next[index] = slot
      return { ...prev, profile: { ...prev.profile, topFour: next } }
    })
  }, [])

  const setCurrentRead = useCallback((spotlight: CurrentReadSpotlight | null) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, currentRead: spotlight },
    }))
  }, [])

  const createList = useCallback(
    (payload: {
      title: string
      description: string
      vibeTags: string[]
      items?: ListItemRef[]
    }): VibeList => {
      const now = new Date().toISOString()
      const newList: VibeList = {
        id: `list-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: payload.title.trim(),
        description: payload.description.trim(),
        vibeTags: payload.vibeTags,
        items: payload.items ?? [],
        createdAt: now,
        updatedAt: now,
      }
      setState((prev) => ({
        ...prev,
        lists: [newList, ...prev.lists],
      }))
      return newList
    },
    [],
  )

  const updateList = useCallback(
    (listId: string, patch: Partial<Omit<VibeList, 'id' | 'createdAt'>>) => {
      setState((prev) => ({
        ...prev,
        lists: prev.lists.map((l) =>
          l.id === listId ? { ...l, ...patch, updatedAt: new Date().toISOString() } : l,
        ),
      }))
    },
    [],
  )

  const deleteList = useCallback((listId: string) => {
    setState((prev) => ({
      ...prev,
      lists: prev.lists.filter((l) => l.id !== listId),
    }))
  }, [])

  const addItemToList = useCallback((listId: string, item: ListItemRef) => {
    setState((prev) => ({
      ...prev,
      lists: prev.lists.map((l) => {
        if (l.id !== listId) return l
        const duplicate = l.items.some(
          (existing) =>
            existing.malId === item.malId &&
            (existing.volumeNumber ?? null) === (item.volumeNumber ?? null),
        )
        if (duplicate) return l
        return {
          ...l,
          items: [item, ...l.items],
          updatedAt: new Date().toISOString(),
        }
      }),
    }))
  }, [])

  const removeItemFromList = useCallback((listId: string, index: number) => {
    setState((prev) => ({
      ...prev,
      lists: prev.lists.map((l) =>
        l.id === listId
          ? {
              ...l,
              items: l.items.filter((_, idx) => idx !== index),
              updatedAt: new Date().toISOString(),
            }
          : l,
      ),
    }))
  }, [])

  const resetDemoData = useCallback(() => {
    setState(INITIAL_STATE)
    localStorage.removeItem(STORAGE_KEY)
    showToast('Dados de exemplo restaurados.', 'info')
  }, [showToast])

  const exportBackupJson = useCallback(() => JSON.stringify(state, null, 2), [state])

  const importBackupJson = useCallback((jsonText: string): boolean => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<AppState>
      if (!parsed.profile || !parsed.volumeLogs || !parsed.seriesCache) return false
      setState({
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        profile: parsed.profile,
        seriesCache: parsed.seriesCache,
        shelfEntries: parsed.shelfEntries ?? {},
        volumeLogs: parsed.volumeLogs,
        lists: parsed.lists ?? [],
      })
      return true
    } catch {
      return false
    }
  }, [])

  const openQuickLog = useCallback(
    (malId: number, volumeNumber = 1, seriesHint?: MangaSeries) => {
      if (seriesHint) {
        cacheSeries(seriesHint)
      }
      setQuickLogTarget({ malId, volumeNumber })
    },
    [cacheSeries],
  )

  const closeQuickLog = useCallback(() => setQuickLogTarget(null), [])

  const openStoryCard = useCallback((request: StoryCardRequest) => {
    setStoryRequest(request)
  }, [])

  const closeStoryCard = useCallback(() => setStoryRequest(null), [])

  return (
    <AppContext.Provider
      value={{
        state,
        isSupabaseReady: isSupabaseConfigured,
        toggleTheme,
        setTheme,
        cacheSeries,
        getSeries,
        getVolumeLog,
        getEffectiveCover,
        upsertVolumeLog,
        deleteVolumeLog,
        setShelfStatus,
        setOverallRating,
        setCustomTotalVolumes,
        getTotalVolumes,
        updateProfile,
        setTopFourSlot,
        setCurrentRead,
        createList,
        updateList,
        deleteList,
        addItemToList,
        removeItemFromList,
        resetDemoData,
        exportBackupJson,
        importBackupJson,
        quickLogTarget,
        openQuickLog,
        closeQuickLog,
        storyRequest,
        openStoryCard,
        closeStoryCard,
        showToast,
      }}
    >
      {children}
      <ToastContainer toasts={toasts} />
    </AppContext.Provider>
  )
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) {
    throw new Error('useApp deve ser usado dentro de <AppProvider>')
  }
  return ctx
}
