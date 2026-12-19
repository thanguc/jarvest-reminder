import { useCallback, useEffect, useRef, useState } from 'react'
import { TimesheetDay, TimesheetStatus, TimesheetWeek } from '../../shared/types'
import NotificationShell from './NotificationShell'
import ExternalLinkIcon from './ExternalLinkIcon'
import { ChevronLeftIcon, ChevronRightIcon, LoaderIcon, SendIcon, SquareIcon } from './Icons'
import { Banner, Button, LoadingRow, Message } from './ui'

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const BAR_TRACK_HEIGHT = 44
const MAX_PROJECT_ROWS = 3
const SWATCHES = ['#1558BC', '#F27A20', '#16A34A', '#7C3AED']

type Phase = 'review' | 'submitting' | 'submitted' | 'approvals-off'

function parseDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function shiftWeek(date: string, weeks: number): string {
  const d = parseDate(date)
  d.setDate(d.getDate() + weeks * 7)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function formatRange(start: string, end: string): string {
  const s = parseDate(start)
  const e = parseDate(end)
  if (s.getFullYear() !== e.getFullYear()) {
    return `${s.getDate()} ${MONTHS[s.getMonth()]} ${s.getFullYear()} – ${e.getDate()} ${MONTHS[e.getMonth()]} ${e.getFullYear()}`
  }
  if (s.getMonth() !== e.getMonth()) {
    return `${s.getDate()} ${MONTHS[s.getMonth()]} – ${e.getDate()} ${MONTHS[e.getMonth()]} ${e.getFullYear()}`
  }
  return `${s.getDate()} – ${e.getDate()} ${MONTHS[e.getMonth()]} ${e.getFullYear()}`
}

function weeksAgoLabel(start: string, isCurrentWeek: boolean): string {
  if (isCurrentWeek) return 'This week'
  const weeks = Math.round((Date.now() - parseDate(start).getTime()) / (7 * 24 * 3600 * 1000))
  return weeks <= 1 ? 'Last week' : `${weeks} weeks ago`
}

function formatHours(hours: number): string {
  const total = Math.round(hours * 60)
  const h = Math.floor(total / 60)
  const m = total % 60
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

/** Compact form for the narrow day columns: "7h 45" instead of "7h 45m". */
function formatDayHours(hours: number): string {
  return formatHours(hours).replace(/m$/, '')
}

function isUnderTarget(day: TimesheetDay, target: number): boolean {
  return target > 0 && day.isWorkDay && !day.isFuture && day.hours < target - 0.005
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

function StatusPill({ status }: { status: TimesheetStatus }): JSX.Element | null {
  const styles: Record<Exclude<TimesheetStatus, 'unknown'>, { label: string; pill: string; dot: string }> = {
    'not-submitted': { label: 'Not submitted', pill: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
    submitted: { label: 'Awaiting approval', pill: 'bg-amber-100 text-amber-700', dot: 'bg-[#F27A20]' },
    approved: { label: 'Approved', pill: 'bg-green-100 text-green-700', dot: 'bg-green-600' }
  }
  if (status === 'unknown') return null
  const s = styles[status]
  return (
    <span className={`inline-flex items-center gap-[5px] rounded-full px-2 py-[3px] text-[11px] font-semibold ${s.pill}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  )
}

function DayBars({ days, target }: { days: TimesheetDay[]; target: number }): JSX.Element {
  const scale = Math.max(target, ...days.map((d) => d.hours), 1) * 1.06
  return (
    <div className="flex gap-1.5 px-2.5 pt-2.5 pb-2 rounded-lg border border-slate-200 bg-slate-50">
      {days.map((day) => {
        const under = isUnderTarget(day, target)
        const empty = day.hours === 0
        const color = under ? 'bg-[#F27A20]' : empty ? 'bg-slate-200' : 'bg-[#1558BC]'
        const text = under ? 'text-[#F27A20]' : empty ? 'text-slate-400' : 'text-slate-700'
        const height = empty ? 3 : Math.max(4, Math.round((day.hours / scale) * BAR_TRACK_HEIGHT))
        return (
          <div key={day.date} className="flex-1 min-w-0 flex flex-col items-center gap-1">
            <span className={`text-[11px] font-semibold tabular-nums whitespace-nowrap ${text}`}>
              {empty && !under ? '–' : formatDayHours(day.hours)}
            </span>
            <div className="w-full flex items-end justify-center" style={{ height: BAR_TRACK_HEIGHT }}>
              <div className={`w-6 rounded-t ${color}`} style={{ height }} />
            </div>
            <span className="text-[11px] text-slate-500">{DAY_NAMES[day.weekday]}</span>
          </div>
        )
      })}
    </div>
  )
}

export default function SubmitTimesheetNotification(): JSX.Element {
  const [week, setWeek] = useState<TimesheetWeek | null>(null)
  const [loading, setLoading] = useState(true)
  const [phase, setPhase] = useState<Phase>('review')
  const [error, setError] = useState<string | null>(null)
  const [submittedAt, setSubmittedAt] = useState<string | null>(null)
  const [harvestBaseUrl, setHarvestBaseUrl] = useState('https://app.harvestapp.com')

  const refreshOnFocusRef = useRef(false)

  /** `silent` keeps the current week on screen while reloading (no loading row). */
  const load = useCallback(async (weekStart?: string, silent = false): Promise<void> => {
    if (!silent) setLoading(true)
    setError(null)
    try {
      const data = await window.jarvest.getTimesheetWeek(weekStart)
      setWeek(data)
      setPhase(data.approvalsEnabled === false ? 'approvals-off' : 'review')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load your timesheet')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    window.jarvest.getConfig().then((cfg) => {
      if (cfg.harvest.baseUrl) setHarvestBaseUrl(cfg.harvest.baseUrl)
    })
  }, [load])

  const handleSubmit = async (): Promise<void> => {
    if (!week) return
    setPhase('submitting')
    setError(null)
    const result = await window.jarvest.submitTimesheet(week.periodStart, week.periodEnd, week.runningEntry?.id)
    if (result.ok) {
      const now = new Date()
      setSubmittedAt(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`)
      setWeek({ ...week, status: 'submitted', runningEntry: null })
      setPhase('submitted')
    } else if (result.code === 'approvals-disabled') {
      setPhase('approvals-off')
    } else {
      setError(result.message)
      setPhase('review')
    }
  }

  const openWeekInHarvest = (dismissAfter = true): void => {
    const [y, m, d] = (week?.periodStart ?? '').split('-')
    const path = week ? `/time/week/${y}/${m}/${d}` : '/time'
    window.jarvest.openExternal(`${harvestBaseUrl}${path}`)
    if (dismissAfter) window.jarvest.dismiss()
    else refreshOnFocusRef.current = true
  }

  // After fixing entries in Harvest the user comes back here: reload so the review isn't stale.
  useEffect(() => {
    const onFocus = (): void => {
      if (!refreshOnFocusRef.current || !week || phase !== 'review' || loading) return
      refreshOnFocusRef.current = false
      load(week.periodStart, true)
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [week, phase, loading, load])

  const dismiss = (): void => {
    window.jarvest.dismiss()
  }

  const busy = loading || phase === 'submitting'
  const target = week?.dailyTargetHours ?? 0
  const underDays = week ? week.days.filter((d) => isUnderTarget(d, target)) : []
  const alreadyDone = week?.status === 'submitted' || week?.status === 'approved'
  const isEmpty = !!week && week.totalHours === 0
  const hiddenProjects = week ? week.projects.slice(MAX_PROJECT_ROWS) : []

  let actions: JSX.Element
  if (phase === 'submitted' || phase === 'approvals-off') {
    actions = (
      <>
        <Button onClick={dismiss}>Close</Button>
        <Button variant="primary" onClick={() => openWeekInHarvest()}>
          {phase === 'submitted' ? 'View in Harvest' : 'Open Harvest'}
          <ExternalLinkIcon />
        </Button>
      </>
    )
  } else if (week?.runningEntry && !alreadyDone) {
    actions = (
      <>
        <Button onClick={dismiss} disabled={phase === 'submitting'}>Cancel</Button>
        <Button variant="danger" onClick={handleSubmit} disabled={busy}>
          {phase === 'submitting' ? <LoaderIcon className="w-3.5 h-3.5" /> : <SquareIcon className="w-3.5 h-3.5" />}
          {phase === 'submitting' ? 'Submitting…' : 'Stop timer & submit'}
        </Button>
      </>
    )
  } else {
    const label = phase === 'submitting' ? 'Submitting…'
      : week?.status === 'approved' ? 'Approved'
      : week?.status === 'submitted' ? 'Submitted'
      : 'Submit for approval'
    actions = (
      <>
        <Button onClick={dismiss} disabled={phase === 'submitting'}>{alreadyDone ? 'Close' : 'Cancel'}</Button>
        <Button variant="primary" onClick={handleSubmit} disabled={busy || !week || alreadyDone || isEmpty}>
          {phase === 'submitting' ? <LoaderIcon className="w-3.5 h-3.5" /> : <SendIcon className="w-3.5 h-3.5" />}
          {label}
        </Button>
      </>
    )
  }

  return (
    <NotificationShell title="Submit timesheet" actions={actions}>
      {week && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => load(shiftWeek(week.periodStart, -1))}
            disabled={busy || phase === 'submitted'}
            className="w-7 h-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition-colors"
            aria-label="Previous week"
          >
            <ChevronLeftIcon className="w-4 h-4" />
          </button>
          <div className="flex-1 min-w-0 flex flex-col items-center leading-tight">
            <p className="text-sm font-semibold text-slate-900">{formatRange(week.periodStart, week.periodEnd)}</p>
            <p className="text-[11px] text-slate-500">
              {weeksAgoLabel(week.periodStart, week.isCurrentWeek)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => load(shiftWeek(week.periodStart, 1))}
            disabled={busy || week.isCurrentWeek || phase === 'submitted'}
            className="w-7 h-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition-colors"
            aria-label="Next week"
          >
            <ChevronRightIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? (
        <LoadingRow>Loading your week…</LoadingRow>
      ) : week ? (
        <>
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-slate-500">Total tracked</p>
              <p className="text-[28px] font-bold leading-tight tracking-tight text-slate-900 tabular-nums">
                {formatHours(week.totalHours)}
              </p>
            </div>
            <StatusPill status={week.status} />
          </div>

          <DayBars days={week.days} target={target} />

          {week.projects.length > 0 ? (
            <div className="flex flex-col">
              {week.projects.slice(0, MAX_PROJECT_ROWS).map((p, i) => {
                const detail = [p.clientName, p.tasks.length === 1 ? p.tasks[0] : `${p.tasks.length} tasks`]
                  .filter(Boolean)
                  .join(' · ')
                const last = i === Math.min(week.projects.length, MAX_PROJECT_ROWS) - 1 && hiddenProjects.length === 0
                return (
                  <div key={p.id} className={`flex items-center gap-2.5 py-2 px-0.5 ${last ? '' : 'border-b border-slate-200'}`}>
                    <span className="w-1 h-7 rounded-sm shrink-0" style={{ backgroundColor: SWATCHES[i % SWATCHES.length] }} />
                    <div className="flex-1 min-w-0 leading-tight">
                      <p className="text-[13px] font-semibold text-slate-900 truncate" title={p.name}>{p.name}</p>
                      <p className="mt-px text-[11px] text-slate-500 truncate" title={detail}>{detail}</p>
                    </div>
                    <p className="text-[13px] font-semibold text-slate-900 tabular-nums">{formatHours(p.hours)}</p>
                  </div>
                )
              })}
              {hiddenProjects.length > 0 && (
                <div className="flex items-center gap-2.5 py-2 px-0.5">
                  <span className="w-1 h-4 rounded-sm shrink-0 bg-slate-200" />
                  <p className="flex-1 text-xs text-slate-500">
                    +{hiddenProjects.length} more {hiddenProjects.length === 1 ? 'project' : 'projects'}
                  </p>
                  <p className="text-xs font-semibold text-slate-500 tabular-nums">
                    {formatHours(hiddenProjects.reduce((s, p) => s + p.hours, 0))}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <Message>No time tracked this week.</Message>
          )}

          {phase === 'approvals-off' ? (
            <Banner tone="error">
              Timesheet approvals aren&apos;t enabled for your Harvest account. Ask a Harvest admin to turn on Approvals.
            </Banner>
          ) : phase === 'submitted' ? (
            <Banner tone="success">
              Sent to your approvers at {submittedAt}. You can follow its status on Harvest&apos;s Approvals page.
            </Banner>
          ) : week.status === 'approved' ? (
            <Banner tone="success">This week is already approved.</Banner>
          ) : week.status === 'submitted' ? (
            <Banner tone="info">This week is already submitted and waiting for approval.</Banner>
          ) : week.runningEntry ? (
            <Banner tone="error">
              A timer is running on {week.runningEntry.label} ({formatHours(week.runningEntry.hours)}). Harvest only
              accepts a submission once it&apos;s stopped.
            </Banner>
          ) : isEmpty ? null : underDays.length > 0 ? (
            <Banner tone="warning">
              <p>
                {joinNames(underDays.map((d) => DAY_NAMES[d.weekday]))} {underDays.length === 1 ? 'is' : 'are'} under
                your {formatHours(target)} work day.
              </p>
              <button
                type="button"
                onClick={() => openWeekInHarvest(false)}
                className="mt-0.5 inline-flex items-center gap-1 font-semibold text-orange-700 underline hover:text-orange-600 transition-colors"
              >
                Fix {underDays.length === 1 ? 'this day' : 'these days'} in Harvest before submitting
                <ExternalLinkIcon className="w-3 h-3" />
              </button>
            </Banner>
          ) : (
            <Banner tone="info">Submitting notifies your approvers; entries lock once approved.</Banner>
          )}
        </>
      ) : null}

      {error && <Banner tone="error">{error}</Banner>}
    </NotificationShell>
  )
}
