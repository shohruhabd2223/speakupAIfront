import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon, Spinner } from '@/components/ui'
import { cx } from '@/lib/core'
import { streak, useProgress } from '@/store/progress'
import { startProgressSync } from '@/store/sync'
import { api } from '@/api'
import { useRequiredUser, useSession } from '@/store/session'
import { Brand } from './Brand'
import { LanguageSwitcher } from './LanguageSwitcher'

interface NavItem { to: string; key: string; icon: string; end?: boolean }

function useNav() {
  const user = useRequiredUser()
  const teen = user.ageBand === 'teen'
  const groups: { key: string; items: NavItem[] }[] = [
    { key: 'learn', items: [
      { to: '/', key: 'home', icon: 'home', end: true },
      { to: '/plan', key: 'plan', icon: 'plan' },
      { to: '/lessons', key: 'lessons', icon: 'book' },
      { to: '/vocabulary', key: 'vocabulary', icon: 'cards' },
    ] },
    { key: 'practice', items: [
      { to: '/tutor', key: 'tutor', icon: 'sparkle' },
      { to: '/pronunciation', key: 'pronunciation', icon: 'wave' },
      { to: '/bank', key: 'bank', icon: 'layers' },
      { to: '/writing', key: 'writing', icon: 'pencil' },
    ] },
    ...(teen ? [] : [{ key: 'speak', items: [{ to: '/live', key: 'live', icon: 'people' }] }]),
    { key: 'exams', items: [
      { to: '/exams', key: 'exams', icon: 'exam' },
      { to: '/guides', key: 'guides', icon: 'globe' },
    ] },
    { key: 'you', items: [
      { to: '/progress', key: 'progress', icon: 'chart' },
      { to: '/mistakes', key: 'mistakes', icon: 'notebook' },
      { to: '/safety', key: 'safety', icon: 'shield' },
    ] },
  ]
  const staff: NavItem[] = []
  if (['moderator', 'admin'].includes(user.role)) staff.push({ to: '/staff/moderation', key: 'moderation', icon: 'gavel' })
  if (['methodist', 'admin'].includes(user.role)) staff.push({ to: '/staff/content', key: 'content', icon: 'database' }, { to: '/staff/quality', key: 'quality', icon: 'gauge' })
  if (['moderator', 'admin'].includes(user.role)) staff.push({ to: '/staff/audit', key: 'audit', icon: 'eye' })
  if (staff.length) groups.push({ key: 'staff', items: staff })
  return { groups, teen }
}

function Sidebar({ open, onClose }: { open: boolean; onClose(): void }) {
  const { t } = useTranslation()
  const user = useRequiredUser()
  const { groups } = useNav()
  return (
    <>
      <div className={cx('scrim', open && 'is-open')} onClick={onClose} aria-hidden="true" />
      <aside className={cx('sidebar', open && 'is-open')} aria-label={t('nav.label')}>
        <div className="sidebar-top">
          <Brand />
          <button type="button" className="icon-btn sidebar-close" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="x" />
          </button>
        </div>
        <nav className="sidebar-nav">
          {groups.map((g) => (
            <div key={g.key} className="nav-group">
              <p className="nav-group-label">{t(`nav.groups.${g.key}` as never)}</p>
              {g.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cx('nav-link', isActive && 'is-active')} onClick={onClose}>
                  <Icon name={item.icon} />
                  <span>{t(`nav.items.${item.key}` as never)}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        {!user.premium ? (
          <Link to="/premium" className="sidebar-premium" onClick={onClose}>
            <Icon name="crown" />
            <span>
              <b>{t('nav.premiumTitle')}</b>
              <small>{t('nav.premiumHint')}</small>
            </span>
          </Link>
        ) : null}
        <Link to="/settings" className="sidebar-user" onClick={onClose}>
          <span className="avatar">{(user.name || '?').slice(0, 1).toUpperCase()}</span>
          <span>
            <b>{user.name}</b>
            <small>{user.premium ? t('nav.premiumMember') : t(`roles.${user.role}`)} · {user.trustLevel}</small>
          </span>
          <Icon name="settings" />
        </Link>
      </aside>
    </>
  )
}

function TabBar({ onMore }: { onMore(): void }) {
  const { t } = useTranslation()
  const { teen } = useNav()
  const items: NavItem[] = [
    { to: '/', key: 'home', icon: 'home', end: true },
    { to: '/lessons', key: 'lessons', icon: 'book' },
    { to: '/tutor', key: 'tutor', icon: 'sparkle' },
    teen ? { to: '/exams', key: 'exams', icon: 'exam' } : { to: '/live', key: 'live', icon: 'people' },
  ]
  return (
    <nav className="tabbar" aria-label={t('nav.label')}>
      {items.map((i) => (
        <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cx('tabbar-item', isActive && 'is-active')}>
          <Icon name={i.icon} />
          <span>{t(`nav.short.${i.key}` as never)}</span>
        </NavLink>
      ))}
      <button type="button" className="tabbar-item" onClick={onMore}>
        <Icon name="menu" />
        <span>{t('nav.short.more')}</span>
      </button>
    </nav>
  )
}

export function AppShell() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const days = useProgress((d) => d.days)
  const xp = useProgress((d) => d.xp)
  const current = streak(days)

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
  }, [location.pathname])

  // Trust level, role and premium can change on the server (moderation, age check, payment): refresh once per visit.
  useEffect(() => {
    api.profile.get().then((fresh) => useSession.getState().setUser(fresh)).catch(() => {})
    // Study progress (XP, streak, vocabulary, mistakes, writing, mock attempts) is kept on the server too.
    return startProgressSync()
  }, [])

  return (
    <div className="app">
      <a href="#main" className="skip-link">{t('common.skip')}</a>
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <div className="app-main">
        <header className="topbar">
          <button type="button" className="icon-btn topbar-menu" onClick={() => setOpen(true)} aria-label={t('nav.open')}>
            <Icon name="menu" />
          </button>
          <div className="topbar-brand"><Brand compact /></div>
          <div className="topbar-spacer" />
          <span className="chip chip-fire" title={t('home.streakTitle')}>
            <Icon name="fire" /> {current}
          </span>
          <span className="chip chip-xp" title={t('home.xpTitle')}>
            <Icon name="star" /> {xp} XP
          </span>
          <LanguageSwitcher />
        </header>
        <main id="main" className="content" tabIndex={-1}>
          <Suspense fallback={<Spinner label={t('common.loading')} />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      <TabBar onMore={() => setOpen(true)} />
    </div>
  )
}
