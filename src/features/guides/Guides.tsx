import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Lang } from '@/api/types'
import { Badge, Banner, Button, Card, Icon, PageHeader, Tabs } from '@/components/ui'
import { toast } from '@/components/ui/toast'
import { EXTRA_SOURCES, GUIDES, type Guide } from '@/data/guides'
import type { Edition } from '@/lib/bank'
import { cx, now, uid } from '@/lib/core'
import { addMistake, logActivity, progress } from '@/store/progress'
import { useRequiredUser } from '@/store/session'
import { EDITION_NAMES } from '../exams/Exams'

function GuideQuiz({ guide, lang }: { guide: Guide; lang: Lang }) {
  const { t } = useTranslation()
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const track = guide.id.startsWith('cefr') ? 'CEFR' : 'IELTS'
  if (!guide.questions) return null

  function choose(qi: number, ci: number) {
    if (answers[qi] != null) return
    setAnswers({ ...answers, [qi]: ci })
    const q = guide.questions![qi]
    if (ci !== q.correct) {
      addMistake({ track, skill: guide.skill.toLowerCase(), source: 'guide', questionId: `${guide.id}-${qi}`, question: q.question, choices: q.choices, selected: q.choices[ci], correct: q.choices[q.correct], explanation: `guide:${guide.id}:${qi}`, topic: guide.task })
    }
    if (Object.keys(answers).length + 1 === guide.questions!.length) logActivity('guide', { meta: guide.id })
  }

  return (
    <div className="guide-quiz">
      {guide.audio ? <audio controls src={guide.audio} preload="none" className="audio" /> : null}
      {guide.text && !guide.audio ? <div className="reading-text" lang="en"><p>{guide.text}</p></div> : null}
      {guide.text && guide.audio ? (
        <details className="transcript"><summary>{t('bank.transcript')}</summary><p lang="en">{guide.text}</p></details>
      ) : null}
      {guide.questions.map((q, qi) => (
        <div key={qi} className="mini-question">
          <p className="q-text" lang="en"><b>{qi + 1}.</b> {q.question}</p>
          <div className="options compact">
            {q.choices.map((c, ci) => {
              const picked = answers[qi]
              const state = picked == null ? '' : ci === q.correct ? 'is-answer' : picked === ci ? 'is-wrong' : ''
              return (
                <button key={c} type="button" className={cx('option', picked === ci && 'is-selected', state)} onClick={() => choose(qi, ci)} disabled={picked != null} lang="en">
                  {c}
                </button>
              )
            })}
          </div>
          {answers[qi] != null ? <p className={cx('mini-feedback', answers[qi] === q.correct ? 'ok' : 'bad')}>{q.explanation[lang]}</p> : null}
        </div>
      ))}
    </div>
  )
}

export default function Guides() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const navigate = useNavigate()
  const user = useRequiredUser()
  const params = useParams()
  const edition = (['academic', 'general', 'multi'].includes(params.edition ?? '') ? params.edition : user.track === 'CEFR' ? 'multi' : 'academic') as Edition
  const guides = GUIDES[edition]
  const [open, setOpen] = useState(guides[0].id)
  const guide = guides.find((g) => g.id === open) ?? guides[0]
  const track = edition === 'multi' ? 'CEFR' : 'IELTS'

  function practisePrompt(name: string, prompt: string, target: string) {
    const id = uid()
    progress.update((d) => {
      d.writing.unshift({ id, track, examId: `${guide.id}-${name}`, title: `${guide.task} · ${name}`, prompt: `${prompt}`, original: '', revision: '', source: 'guide', createdAt: now(), updatedAt: now() })
    })
    toast(t('guides.addedToWriting', { target }), 'success')
    navigate(`/writing/${id}`)
  }

  return (
    <div>
      <PageHeader eyebrow={t('guides.eyebrow')} title={t('guides.title')} lead={t('guides.lead')} />
      <Tabs items={(['academic', 'general', 'multi'] as Edition[]).map((e) => ({ to: `/guides/${e}`, label: EDITION_NAMES[e] }))} />
      <div className="guide-layout">
        <nav className="guide-nav" aria-label={t('guides.skills')}>
          {guides.map((g) => (
            <button key={g.id} type="button" className={cx('guide-tab', g.id === guide.id && 'is-active')} onClick={() => setOpen(g.id)}>
              <Icon name={{ Listening: 'headphones', Reading: 'book', Writing: 'pencil', Speaking: 'mic' }[g.skill]} />
              <span><b>{t(`skills.${g.skill.toLowerCase()}` as never)}</b><small>{g.title[lang]}</small></span>
            </button>
          ))}
        </nav>
        <Card className="guide">
          <Badge tone="brand">{t(`skills.${guide.skill.toLowerCase()}` as never)}</Badge>
          <h2>{guide.title[lang]}</h2>
          <p className="facts"><Icon name="info" /> {guide.facts[lang]}</p>
          <p className="lead">{guide.summary[lang]}</p>
          <h3>{t('guides.practice')}: <span lang="en">{guide.task}</span></h3>
          <GuideQuiz key={guide.id} guide={guide} lang={lang} />
          {guide.prompts?.map((p) => (
            <div key={p.name} className="prompt-card">
              <div className="row-between">
                <b>{p.name} · <span lang="en">{p.title}</span></b>
                <Badge tone="neutral">{p.target[lang]}</Badge>
              </div>
              <p lang="en">{p.prompt}</p>
              {p.table ? (
                <div className="table-wrap"><table lang="en"><tbody>{p.table.map((row, i) => <tr key={i}>{row.map((c, j) => (i === 0 ? <th key={j}>{c}</th> : <td key={j}>{c}</td>))}</tr>)}</tbody></table></div>
              ) : null}
              {guide.skill === 'Writing' ? (
                <Button size="sm" variant="soft" icon="pencil" onClick={() => practisePrompt(p.name, p.prompt, p.target[lang])}>{t('guides.writeThis')}</Button>
              ) : (
                <Link to="/tutor/ielts-part1" className="link small">{t('guides.speakWithAi')} <Icon name="next" /></Link>
              )}
            </div>
          ))}
          <h3>{t('guides.sources')}</h3>
          <ul className="source-list">
            {[...guide.sources, ...EXTRA_SOURCES[track]].filter((s, i, all) => all.findIndex((x) => x.url === s.url) === i).map((s) => (
              <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.name[lang]} <Icon name="external" /></a></li>
            ))}
          </ul>
          <Banner tone="info">{t('guides.ownContent')}</Banner>
        </Card>
      </div>
    </div>
  )
}
