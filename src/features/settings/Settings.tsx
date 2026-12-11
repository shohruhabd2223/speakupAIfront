import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api, ApiError } from '@/api'
import type { Consent, ConsentType, NotificationSettings, Role } from '@/api/types'
import { resetDb } from '@/api/mock/db'
import { Badge, Banner, Button, Card, Field, Modal, PageHeader, Switch } from '@/components/ui'
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher'
import { toast } from '@/components/ui/toast'
import { useFormat } from '@/i18n/format'
import { inQuietHours } from '@/lib/safety'
import { useServerConfig } from '@/store/config'
import { usePrefs } from '@/store/prefs'
import { useProgressStore } from '@/store/progress'
import { useRequiredUser, useSession } from '@/store/session'

export default function Settings() {
  const { t } = useTranslation()
  const f = useFormat()
  const navigate = useNavigate()
  const user = useRequiredUser()
  // Demo tools follow the server's ALLOW_ROLE_SWITCH, so they also work in the built app served by Django.
  const demoTools = useServerConfig((st) => api.mode === 'mock' || !!st.config?.roleSwitch)
  const setUser = useSession((s) => s.setUser)
  const setSession = useSession((s) => s.setSession)
  const prefs = usePrefs()
  const [name, setName] = useState(user.name)
  const [consents, setConsents] = useState<Consent[]>([])
  const [notif, setNotif] = useState<NotificationSettings | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const teen = user.ageBand === 'teen'

  useEffect(() => {
    api.consents.list().then(setConsents).catch(() => {})
    api.notifications.get().then(setNotif).catch(() => {})
  }, [])

  async function saveName() {
    setUser(await api.profile.update({ name: name.trim() }))
    toast(t('common.saved'), 'success')
  }

  async function toggleConsent(type: ConsentType, granted: boolean) {
    setConsents(await api.consents.set(type, granted))
  }

  async function updateNotif(patch: Partial<NotificationSettings>) {
    setNotif(await api.notifications.update(patch))
  }

  async function logout() {
    await api.auth.logout().catch(() => {})
    setSession(null)
    navigate('/welcome', { replace: true })
  }

  async function deleteAccount() {
    const { deleteAt } = await api.profile.remove()
    useProgressStore.getState().clear(user.id)
    setSession(null)
    toast(t('settings.deleted', { date: f.date(deleteAt) }), 'success')
    navigate('/welcome', { replace: true })
  }

  function exportData() {
    const blob = new Blob([JSON.stringify({ user, progress: useProgressStore.getState().data[user.id] }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'speakup-data.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function switchTrust(level: 'T1' | 'T2') {
    try {
      setUser(await api.profile.setTrust(level))
      toast(t('settings.trustChanged', { level }), 'success')
    } catch (e) {
      toast(e instanceof ApiError ? t(`errors.${e.code}` as never, { defaultValue: t('common.error') }) : t('common.error'), 'danger')
    }
  }

  async function switchRole(role: Role) {
    try {
      setUser(await api.profile.setRole(role))
      toast(t('settings.roleChanged', { role: t(`roles.${role}`) }), 'success')
    } catch (e) {
      toast(e instanceof ApiError ? t(`errors.${e.code}` as never, { defaultValue: t('common.error') }) : t('common.error'), 'danger')
    }
  }

  const quietNow = notif ? inQuietHours(new Date(), notif.quietStart, notif.quietEnd) : false

  return (
    <div className="narrow wide">
      <PageHeader eyebrow={t('settings.eyebrow')} title={t('settings.title')} />

      <Card>
        <h2>{t('settings.profile')}</h2>
        <div className="form-grid">
          <Field label={t('onboarding.about.name')}>
            <div className="inline-form">
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
              <Button size="sm" onClick={saveName} disabled={!name.trim() || name === user.name}>{t('common.save')}</Button>
            </div>
          </Field>
          <div className="kv-block">
            <p><span className="muted">{t('settings.account')}:</span> {user.phone ?? user.email}</p>
            <p><span className="muted">{t('settings.ageMode')}:</span> {teen ? t('settings.teen') : t('settings.adult')} · <span className="muted">{t('settings.trust')}:</span> {user.trustLevel}</p>
            <p><span className="muted">{t('settings.track')}:</span> {user.track} · {user.cefr ?? '—'}</p>
          </div>
        </div>
      </Card>

      <Card>
        <h2>{t('lang.label')}</h2>
        <p className="muted">{t('settings.langHint')}</p>
        <LanguageSwitcher inline />
      </Card>

      <Card>
        <h2>{t('settings.accessibility')}</h2>
        <div className="switch-list">
          <Switch checked={prefs.largeText} onChange={(v) => prefs.set({ largeText: v })} label={t('settings.largeText')} description={t('settings.largeTextHint')} />
          <Switch checked={prefs.slowSpeech} onChange={(v) => prefs.set({ slowSpeech: v })} label={t('settings.slowSpeech')} description={t('settings.slowSpeechHint')} />
          <Switch checked={prefs.reduceMotion} onChange={(v) => prefs.set({ reduceMotion: v })} label={t('settings.reduceMotion')} description={t('settings.reduceMotionHint')} />
        </div>
      </Card>

      <Card>
        <h2>{t('settings.privacy')}</h2>
        <div className="switch-list">
          {consents.filter((c) => !(teen && c.type === 'evidence_buffer')).map((c) => (
            <Switch key={c.type} checked={c.granted} onChange={(v) => toggleConsent(c.type, v)} label={t(`consents.${c.type}.title`)} description={t(`consents.${c.type}.text`)} />
          ))}
        </div>
      </Card>

      {notif ? (
        <Card>
          <h2>{t('settings.notifications')}</h2>
          <div className="switch-list">
            <Switch checked={notif.push} onChange={(v) => updateNotif({ push: v })} label={t('settings.push')} />
            <Switch checked={notif.email} onChange={(v) => updateNotif({ email: v })} label={t('settings.email')} />
            <Switch checked={notif.telegram} onChange={(v) => updateNotif({ telegram: v })} label={t('settings.telegram')} description={t('settings.telegramHint')} />
          </div>
          <div className="form-grid">
            <Field label={t('settings.reminder')}><input type="time" value={notif.reminderTime} onChange={(e) => updateNotif({ reminderTime: e.target.value })} /></Field>
            <Field label={t('settings.quiet')} hint={teen ? t('settings.quietTeen') : undefined}>
              <div className="inline-form">
                <input type="time" value={notif.quietStart} disabled={teen} onChange={(e) => updateNotif({ quietStart: e.target.value })} aria-label={t('settings.quietFrom')} />
                <span>—</span>
                <input type="time" value={notif.quietEnd} disabled={teen} onChange={(e) => updateNotif({ quietEnd: e.target.value })} aria-label={t('settings.quietTo')} />
              </div>
            </Field>
          </div>
          {quietNow ? <Badge tone="info">{t('settings.quietNow')}</Badge> : null}
        </Card>
      ) : null}

      {demoTools ? (
        <Card>
          <h2>{t('settings.demoTitle')}</h2>
          <p className="muted">{t('settings.demoRoleHint')}</p>
          <div className="chips">
            {(['learner', 'moderator', 'methodist', 'admin'] as Role[]).map((r) => (
              <Button key={r} size="sm" variant={user.role === r ? 'primary' : 'secondary'} onClick={() => switchRole(r)}>{t(`roles.${r}`)}</Button>
            ))}
          </div>
          <p className="muted">{t('settings.demoTrustHint')}</p>
          <div className="chips">
            {(['T1', 'T2'] as const).map((lvl) => (
              <Button key={lvl} size="sm" variant={user.trustLevel === lvl ? 'primary' : 'secondary'} onClick={() => switchTrust(lvl)}>{lvl}</Button>
            ))}
          </div>
          {api.mode === 'mock' ? <Button variant="ghost" size="sm" onClick={() => { resetDb(); toast(t('settings.demoReset'), 'success') }}>{t('settings.demoResetBtn')}</Button> : null}
        </Card>
      ) : null}

      <Card>
        <h2>{t('settings.data')}</h2>
        <div className="actions">
          <Button variant="secondary" icon="download" onClick={exportData}>{t('settings.export')}</Button>
          <Button variant="secondary" icon="logout" onClick={logout}>{t('settings.logout')}</Button>
          <Button variant="danger" icon="trash" onClick={() => setConfirmDelete(true)}>{t('settings.delete')}</Button>
        </div>
      </Card>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title={t('settings.deleteTitle')} size="sm" footer={<><Button variant="ghost" onClick={() => setConfirmDelete(false)}>{t('common.cancel')}</Button><Button variant="danger" onClick={deleteAccount}>{t('settings.deleteConfirm')}</Button></>}>
        <Banner tone="warning">{t('settings.deleteText')}</Banner>
      </Modal>
    </div>
  )
}
