import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Empty, Field, Icon, Modal, PageHeader } from '@/components/ui'
import { useFormat } from '@/i18n/format'
import { now, uid } from '@/lib/core'
import { wordCount } from '@/lib/text'
import { progress, useProgress } from '@/store/progress'
import { useRequiredUser } from '@/store/session'

const PROMPTS = [
  { title: 'Technology and learning', prompt: 'Some people believe technology makes it easier to learn languages, while others think it is a distraction. Discuss both views and give your opinion.', minWords: 250 },
  { title: 'Working from home', prompt: 'More people now work from home. Do the advantages of this outweigh the disadvantages?', minWords: 250 },
  { title: 'A letter to a friend', prompt: 'Write a letter to a friend inviting them to visit your city. Say when to come, what you will do together and what they should bring.', minWords: 150 },
]

export default function Writing() {
  const { t } = useTranslation()
  const f = useFormat()
  const navigate = useNavigate()
  const user = useRequiredUser()
  const entries = useProgress((d) => d.writing)
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [prompt, setPrompt] = useState('')

  function create(p: { title: string; prompt: string; minWords?: number }) {
    const id = uid()
    progress.update((d) =>
      d.writing.unshift({ id, track: user.track, examId: `workshop-${id}`, title: p.title, prompt: p.prompt, minWords: p.minWords, original: '', revision: '', source: 'workshop', createdAt: now(), updatedAt: now() }),
    )
    setOpen(false)
    navigate(`/writing/${id}`)
  }

  return (
    <div>
      <PageHeader eyebrow={t('writing.eyebrow')} title={t('writing.title')} lead={t('writing.lead')} actions={<Button icon="plus" onClick={() => setOpen(true)}>{t('writing.new')}</Button>} />
      {entries.length ? (
        <div className="entry-list">
          {entries.map((e) => {
            const status = !e.original.trim() ? 'draft' : e.ai ? 'assessed' : e.review && e.reviewedText === e.revision ? 'reviewed' : 'revise'
            return (
              <Link key={e.id} to={`/writing/${e.id}`} className="entry-card">
                <div className="row-between">
                  <Badge tone={status === 'assessed' ? 'success' : status === 'revise' ? 'warning' : 'neutral'}>{t(`writing.status.${status}`)}</Badge>
                  <span className="muted small">{f.shortDate(e.updatedAt)}</span>
                </div>
                <h3 lang="en">{e.title}</h3>
                <p className="muted small" lang="en">{e.prompt.slice(0, 140)}{e.prompt.length > 140 ? '…' : ''}</p>
                <span className="small">{t('common.words', { count: wordCount(e.revision || e.original) })} · {t(`writing.source.${e.source}`)}</span>
              </Link>
            )
          })}
        </div>
      ) : (
        <Empty icon="pencil" title={t('writing.empty')} action={<Button icon="plus" onClick={() => setOpen(true)}>{t('writing.new')}</Button>}>{t('writing.emptyHint')}</Empty>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={t('writing.new')} size="lg">
        <p className="muted">{t('writing.pickPrompt')}</p>
        <div className="stack">
          {PROMPTS.map((p) => (
            <button key={p.title} type="button" className="prompt-pick" onClick={() => create(p)}>
              <b lang="en">{p.title}</b>
              <small lang="en">{p.prompt}</small>
              <Icon name="next" />
            </button>
          ))}
        </div>
        <h3 className="section-gap">{t('writing.ownPrompt')}</h3>
        <div className="stack">
          <Field label={t('writing.promptTitle')}><input lang="en" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} /></Field>
          <Field label={t('writing.promptText')}><textarea lang="en" rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={600} /></Field>
          <Button disabled={!title.trim() || !prompt.trim()} onClick={() => create({ title: title.trim(), prompt: prompt.trim() })}>{t('writing.create')}</Button>
        </div>
      </Modal>
    </div>
  )
}
