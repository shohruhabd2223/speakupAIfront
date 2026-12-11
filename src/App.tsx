import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { AppShell } from '@/components/layout/AppShell'
import { PublicShell } from '@/components/layout/PublicShell'
import { Spinner } from '@/components/ui'
import { Toaster } from '@/components/ui/toast'
import { useServerConfig } from '@/store/config'
import { useUser } from '@/store/session'
import type { Role } from '@/api/types'

const Landing = lazy(() => import('@/features/auth/Landing'))
const Auth = lazy(() => import('@/features/auth/Auth'))
const Onboarding = lazy(() => import('@/features/onboarding/Onboarding'))
const Placement = lazy(() => import('@/features/onboarding/Placement'))
const VerifyAge = lazy(() => import('@/features/onboarding/VerifyAge'))
const Home = lazy(() => import('@/features/home/Home'))
const Plan = lazy(() => import('@/features/plan/Plan'))
const Lessons = lazy(() => import('@/features/lessons/Lessons'))
const LessonView = lazy(() => import('@/features/lessons/LessonView'))
const Vocabulary = lazy(() => import('@/features/vocab/Vocabulary'))
const TutorHub = lazy(() => import('@/features/tutor/TutorHub'))
const TutorSession = lazy(() => import('@/features/tutor/TutorSession'))
const Pronunciation = lazy(() => import('@/features/pronunciation/Pronunciation'))
const Bank = lazy(() => import('@/features/bank/Bank'))
const BankGroupView = lazy(() => import('@/features/bank/BankGroupView'))
const Exams = lazy(() => import('@/features/exams/Exams'))
const BankMock = lazy(() => import('@/features/exams/BankMock'))
const BankResult = lazy(() => import('@/features/exams/BankResult'))
const OfficialMock = lazy(() => import('@/features/exams/OfficialMock'))
const Guides = lazy(() => import('@/features/guides/Guides'))
const Writing = lazy(() => import('@/features/writing/Writing'))
const WritingEntry = lazy(() => import('@/features/writing/WritingEntry'))
const Mistakes = lazy(() => import('@/features/mistakes/Mistakes'))
const Live = lazy(() => import('@/features/live/Live'))
const ProgressPage = lazy(() => import('@/features/progress/ProgressPage'))
const Safety = lazy(() => import('@/features/safety/Safety'))
const Premium = lazy(() => import('@/features/premium/Premium'))
const Settings = lazy(() => import('@/features/settings/Settings'))
const Moderation = lazy(() => import('@/features/staff/Moderation'))
const CaseView = lazy(() => import('@/features/staff/CaseView'))
const ContentReview = lazy(() => import('@/features/staff/ContentReview'))
const Quality = lazy(() => import('@/features/staff/Quality'))
const Audit = lazy(() => import('@/features/staff/Audit'))
const NotFound = lazy(() => import('@/features/home/NotFound'))

function Loading() {
  const { t } = useTranslation()
  return <Spinner label={t('common.loading')} />
}

function RequireAuth({ children }: { children: ReactNode }) {
  const user = useUser()
  const location = useLocation()
  if (!user) return <Navigate to="/welcome" replace state={{ from: location.pathname }} />
  if (!user.onboarded) return <Navigate to="/onboarding" replace />
  return <>{children}</>
}

function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const user = useUser()
  if (!user || !roles.includes(user.role)) return <Navigate to="/" replace />
  return <>{children}</>
}

function PublicOnly({ children }: { children: ReactNode }) {
  const user = useUser()
  if (user?.onboarded) return <Navigate to="/" replace />
  if (user && !user.onboarded) return <Navigate to="/onboarding" replace />
  return <>{children}</>
}

export default function App() {
  useEffect(() => {
    void useServerConfig.getState().load()
  }, [])
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route element={<PublicShell />}>
            <Route path="/welcome" element={<PublicOnly><Landing /></PublicOnly>} />
            <Route path="/auth" element={<PublicOnly><Auth /></PublicOnly>} />
            <Route path="/onboarding" element={<Onboarding />} />
          </Route>
          <Route element={<RequireAuth><AppShell /></RequireAuth>}>
            <Route index element={<Home />} />
            <Route path="placement" element={<Placement />} />
            <Route path="verify-age" element={<VerifyAge />} />
            <Route path="plan" element={<Plan />} />
            <Route path="lessons" element={<Lessons />} />
            <Route path="lessons/:track/:id" element={<LessonView />} />
            <Route path="vocabulary" element={<Vocabulary />} />
            <Route path="tutor" element={<TutorHub />} />
            <Route path="tutor/:scenario" element={<TutorSession />} />
            <Route path="pronunciation" element={<Pronunciation />} />
            <Route path="bank" element={<Bank />} />
            <Route path="bank/:track" element={<Bank />} />
            <Route path="bank/:track/group/:id" element={<BankGroupView />} />
            <Route path="exams" element={<Exams />} />
            <Route path="exams/:track" element={<Exams />} />
            <Route path="exams/:track/mock/:ed/:slot" element={<BankMock />} />
            <Route path="exams/:track/result/:id" element={<BankResult />} />
            <Route path="exams/official/:edition" element={<OfficialMock />} />
            <Route path="exams/official/:edition/:attemptId" element={<OfficialMock />} />
            <Route path="guides" element={<Guides />} />
            <Route path="guides/:edition" element={<Guides />} />
            <Route path="writing" element={<Writing />} />
            <Route path="writing/:id" element={<WritingEntry />} />
            <Route path="mistakes" element={<Mistakes />} />
            <Route path="live" element={<Live />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="safety" element={<Safety />} />
            <Route path="premium" element={<Premium />} />
            <Route path="settings" element={<Settings />} />
            <Route path="staff/moderation" element={<RequireRole roles={['moderator', 'admin']}><Moderation /></RequireRole>} />
            <Route path="staff/moderation/:id" element={<RequireRole roles={['moderator', 'admin']}><CaseView /></RequireRole>} />
            <Route path="staff/content" element={<RequireRole roles={['methodist', 'admin']}><ContentReview /></RequireRole>} />
            <Route path="staff/quality" element={<RequireRole roles={['admin', 'methodist']}><Quality /></RequireRole>} />
            <Route path="staff/audit" element={<RequireRole roles={['admin', 'moderator']}><Audit /></RequireRole>} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
      <Toaster />
    </BrowserRouter>
  )
}
