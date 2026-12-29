import { CheckCircle2, Info, AlertCircle } from 'lucide-react'

export interface ToastMessage {
  id: number
  text: string
  tone?: 'success' | 'info' | 'error'
}

export function ToastContainer({ toasts }: { toasts: ToastMessage[] }) {
  if (toasts.length === 0) return null

  return (
    <div
      className="pointer-events-none fixed bottom-20 left-1/2 z-[120] flex w-full max-w-sm -translate-x-1/2 flex-col items-center gap-2 px-4 md:bottom-6"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'error'
            ? AlertCircle
            : toast.tone === 'info'
              ? Info
              : CheckCircle2

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--text-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-page)] shadow-lg"
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{toast.text}</span>
          </div>
        )
      })}
    </div>
  )
}
