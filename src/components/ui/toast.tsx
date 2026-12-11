import { create } from 'zustand'
import { Icon } from './Icon'

interface Toast { id: number; text: string; tone: 'info' | 'success' | 'warning' | 'danger' }
interface ToastState { items: Toast[]; push(text: string, tone?: Toast['tone']): void; dismiss(id: number): void }

let seq = 0
export const useToasts = create<ToastState>((set) => ({
  items: [],
  push: (text, tone = 'info') => {
    const id = ++seq
    set((s) => ({ items: [...s.items.slice(-3), { id, text, tone }] }))
    setTimeout(() => set((s) => ({ items: s.items.filter((t) => t.id !== id) })), 4200)
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}))

export const toast = (text: string, tone?: Toast['tone']) => useToasts.getState().push(text, tone)

export function Toaster() {
  const { items, dismiss } = useToasts()
  return (
    <div className="toaster" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className={`toast toast-${t.tone}`} role="status">
          <Icon name={t.tone === 'success' ? 'check' : t.tone === 'info' ? 'info' : 'alert'} />
          <span>{t.text}</span>
          <button type="button" className="icon-btn" onClick={() => dismiss(t.id)} aria-label="×">
            <Icon name="x" />
          </button>
        </div>
      ))}
    </div>
  )
}
