import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '@/api'
import type { Lang } from '@/api/types'
import { AiReviewView, Banner, Button, ButtonLink, Card, Icon, Modal } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { now } from '@/lib/core'
import { wordCount } from '@/lib/text'
import { logActivity, progress, useProgress, type WritingEntry as Entry } from '@/store/progress'
import { localReview } from './localReview'
import { errorMessage } from '@/lib/errors'

export default function WritingEntry() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { id } = useParams()
  const entry = useProgress((d) => d.writing.find((w) => w.id === id))
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!entry) return <Banner tone="warning" action={<ButtonLink to="/writing" size="sm">{t('writing.title')}</ButtonLink>}>{t('writing.notFound')}</Banner>

  const update = (fn: (e: Entry) => void) =>
    progress.update((d) => {
      const e = d.writing.find((w) => w.id === entry.id)
      if (e) {
        fn(e)
        e.updatedAt = now()
      }
    })
  const firstDraft = !entry.original.trim()
  const words = wordCount(entry.revision)

  function saveDraft() {
    if (firstDraft) {
      update((e) => {
        e.original = e.revision
      })
      logActivity('writing', { meta: entry!.examId })
      toast(t('writing.savedOriginal'), 'success')
    }
  }

  function check() {
    const review = localReview(entry!.track, entry!.original, entry!.revision)
    update((e) => {
      e.review = review
      e.reviewedText = e.revision
    })
  }

  async function assess() {
    setBusy(true)
    try {
      const review = await api.review.evaluate({
        skill: 'writing',
        scale: entry!.track === 'CEFR' ? 'cefr' : 'ielts',
        lang: i18n.language as Lang,
        tasks: [{ part: '1', prompt: entry!.prompt, text: entry!.revision, minWords: entry!.minWords }],
      })
      update((e) => (e.ai = review))
      logActivity('writing', { meta: entry!.examId })
    } catch (e) {
      toast(errorMessage(t, e), 'danger')
    } finally {
      setBusy(false)
    }
  }

  const r = entry.review
  return (
    <div className="narrow wide">
      <Link to="/writing" className="back-link"><Icon name="back" /> {t('writing.title')}</Link>
      <h1 lang="en">{entry.title}</h1>
      <Card className="prompt-box">
        <p className="eyebrow">{t('writing.task')}</p>
        <p lang="en">{entry.prompt}</p>
        {entry.minWords ? <p className="muted small">{t('bank.minWords', { n: entry.minWords })}</p> : null}
      </Card>
      <div className="writing-grid">
        {!firstDraft ? (
          <Card>
            <p className="eyebrow">{t('writing.original')}</p>
            <div className="reading-text" lang="en">{entry.original.split(/\n+/).map((p, i) => <p key={i}>{p}</p>)}</div>
          </Card>
        ) : null}
        <Card>
          <p className="eyebrow">{firstDraft ? t('writing.firstDraft') : t('writing.revision')}</p>
          <textarea
            className="editor"
            lang="en"
            rows={14}
            value={entry.revision}
            onChange={(e) => update((x) => (x.revision = e.target.value))}
            placeholder={t('writing.placeholder')}
          />
          <div className="row-between">
            <span className="word-count">{t('common.words', { count: words })}{entry.minWords ? ` / ${entry.minWords}` : ''}</span>
            <span className="muted tiny">{t('writing.autosave')}</span>
          </div>
          <div className="actions">
            {firstDraft ? (
              <Button onClick={saveDraft} disabled={!entry.revision.trim()}>{t('writing.saveOriginal')}</Button>
            ) : (
              <>
                <Button variant="secondary" icon="check" onClick={check} disabled={!entry.revision.trim()}>{t('writing.quickCheck')}</Button>
                <Button icon="sparkle" loading={busy} onClick={assess} disabled={!entry.revision.trim()}>{t('writing.assess')}</Button>
              </>
            )}
          </div>
        </Card>
      </div>
      {r && entry.reviewedText === entry.revision ? (
        <Card className="local-review">
          <h3>{t('writing.quickCheck')}</h3>
          {r.sentence ? <blockquote lang="en">{r.sentence}</blockquote> : null}
          <p>{t(`writing.local.${r.code}.feedback`, { word: r.word, count: r.count })}</p>
          <p className="ai-next"><Icon name="target" /> {t(`writing.local.${r.code}.next`, { word: r.word, count: r.count })}</p>
        </Card>
      ) : null}
      {entry.ai ? <Card><AiReviewView review={entry.ai} /></Card> : null}
      <div className="actions">
        <Button variant="ghost" icon="trash" onClick={() => setConfirmDelete(true)}>{t('common.delete')}</Button>
      </div>
      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={t('writing.deleteTitle')}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" onClick={() => { progress.update((d) => (d.writing = d.writing.filter((w) => w.id !== entry.id))); navigate('/writing') }}>{t('common.delete')}</Button>
          </>
        }
      >
        <p>{t('writing.deleteText')}</p>
      </Modal>
    </div>
  )
}
