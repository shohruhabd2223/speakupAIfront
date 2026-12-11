import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Session, User } from '@/api/types'

interface SessionState {
  session: Session | null
  setSession(session: Session | null): void
  setUser(user: User): void
  setTokens(access: string, refresh?: string): void
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      session: null,
      setSession: (session) => set({ session }),
      setUser: (user) => set((s) => ({ session: s.session ? { ...s.session, user } : { user } })),
      setTokens: (access, refresh) => set((s) => (s.session ? { session: { ...s.session, access, refresh } } : s)),
    }),
    { name: 'speakup:session:v2' },
  ),
)

export const useUser = () => useSession((s) => s.session?.user ?? null)

/** Throws away hooks: for components that are only rendered for signed-in users. */
export function useRequiredUser(): User {
  const user = useUser()
  if (!user) throw new Error('useRequiredUser outside an authenticated route')
  return user
}
