import { useCallback, useEffect, useRef, useState } from 'react'
import { TimesheetDay, TimesheetStatus, TimesheetWeek } from '../../shared/types'
import NotificationShell from './NotificationShell'
import ExternalLinkIcon from './ExternalLinkIcon'
import { ChevronLeftIcon, ChevronRightIcon, LoaderIcon, SendIcon, SquareIcon } from './Icons'
import { Banner, Button, CloseButton, CountdownStatus, Message } from './ui'

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const AUTO_SUBMIT_SECONDS = 60
const CLOSE_DELAY_SECONDS = 5

/**
 * Set when the scheduler opens the view (the tray sets neither): `mode` 'auto' may count down
 * to submitting, 'reminder' only shows the week; `week` is the last work day (YYYY-MM-DD).
 */
function getLaunchParams(): { mode: 'auto' | 'reminder' | null; week: string | null } {
  const params = new URLSearchParams(window.location.search)
  const mode = params.get('mode')
  return { mode: mode === 'auto' || mode === 'reminder' ? mode : null, week: params.get('week') }
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const BAR_TRACK_HEIGHT = 44
// Tall enough for a two-line banner, so one-line messages don't shrink the window.
// flex-wrap + content-center centres short banners while the icon stays on the first line.
const MESSAGE_SLOT_CLASS = 'min-h-[57px] flex flex-col [&>*]:flex-1 [&>*]:flex-wrap [&>*]:content-center'
// Placeholder bar heights while loading, so the skeleton reads as a chart.
const SKELETON_BARS = [36, 30, 38, 34, 26, 3, 3]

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

function isCurrentWeekStart(start: string): boolean {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const s = parseDate(start).getTime()
  return s <= today && today < parseDate(shiftWeek(start, 1)).getTime()
}

function weekEnd(start: string): string {
  const d = parseDate(start)
  d.setDate(d.getDate() + 6)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Text kept in layout but hidden behind a pulsing block, so the skeleton has the real size. */
function Sk({ children, className = '' }: { children: React.ReactNode; className?: string }): JSX.Element {
  return (
    <span className={`rounded bg-slate-200 text-transparent animate-pulse select-none ${className}`} aria-hidden="true">
      {children}
    </span>
  )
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

/** A work day that hasn't happened yet and isn't fully logged (e.g. submitting mid-week). */
function isUpcoming(day: TimesheetDay, target: number): boolean {
  return target > 0 && day.isWorkDay && day.isFuture && day.hours < target - 0.005
}

function todayString(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function DayLabel({ weekday, today }: { weekday: number; today: boolean }): JSX.Element {
  return today ? (
    <span className="px-1.5 rounded-full bg-[#1558BC]/10 text-[11px] font-bold text-[#1558BC]">{DAY_NAMES[weekday]}</span>
  ) : (
    <span className="text-[11px] text-slate-500">{DAY_NAMES[weekday]}</span>
  )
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

function DayBarsSkeleton({ firstWeekday }: { firstWeekday: number | null }): JSX.Element {
  return (
    <div className="flex gap-1.5 px-2.5 pt-2.5 pb-2 rounded-lg border border-slate-200 bg-slate-50">
      {SKELETON_BARS.map((height, i) => (
        <div key={i} className="flex-1 min-w-0 flex flex-col items-center gap-1">
          <span className="text-[11px] font-semibold"><Sk>8h 00</Sk></span>
          <div className="w-full flex items-end justify-center" style={{ height: BAR_TRACK_HEIGHT }}>
            <div className="w-6 rounded-t bg-slate-200 animate-pulse" style={{ height }} />
          </div>
          <span className="text-[11px] text-slate-500">
            {firstWeekday === null ? <Sk>Mon</Sk> : DAY_NAMES[(firstWeekday + i) % 7]}
          </span>
        </div>
      ))}
    </div>
  )
}

function DayBars({ days, target }: { days: TimesheetDay[]; target: number }): JSX.Element {
  const scale = Math.max(target, ...days.map((d) => d.hours), 1) * 1.06
  const today = todayString()
  return (
    <div className="flex gap-1.5 px-2.5 pt-2.5 pb-2 rounded-lg border border-slate-200 bg-slate-50">
      {days.map((day) => {
        const under = isUnderTarget(day, target)
        const upcoming = isUpcoming(day, target)
        const empty = day.hours === 0
        const color = upcoming
          ? 'border border-dashed border-[#F27A20] bg-[#F27A20]/[0.08]'
          : under ? 'bg-[#F27A20]' : empty ? 'bg-slate-200' : 'bg-[#1558BC]'
        const text = under || upcoming ? 'text-[#F27A20]' : empty ? 'text-slate-400' : 'text-slate-700'
        // Upcoming days show the target as an outline: what's still to be logged.
        const height = upcoming
          ? Math.round((target / scale) * BAR_TRACK_HEIGHT)
          : empty ? 3 : Math.max(4, Math.round((day.hours / scale) * BAR_TRACK_HEIGHT))
        return (
          <div key={day.date} className="flex-1 min-w-0 flex flex-col items-center gap-1">
            <span className={`text-[11px] font-semibold tabular-nums whitespace-nowrap ${text}`}>
              {empty && !under ? '–' : formatDayHours(day.hours)}
            </span>
            <div className="w-full flex items-end justify-center" style={{ height: BAR_TRACK_HEIGHT }}>
              <div className={`w-6 rounded-t ${color}`} style={{ height }} />
            </div>
            <DayLabel weekday={day.weekday} today={day.date === today} />
          </div>
        )
      })}
    </div>
  )
}

export default function SubmitTimesheetNotification(): JSX.Element {
  const [week, setWeek] = useState<TimesheetWeek | null>(null)
  // Week shown in the header; set as soon as the user navigates, before its data arrives.
  const [displayStart, setDisplayStart] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [phase, setPhase] = useState<Phase>('review')
  const [error, setError] = useState<string | null>(null)
  const [submittedAt, setSubmittedAt] = useState<string | null>(null)
  const [harvestBaseUrl, setHarvestBaseUrl] = useState('https://app.harvestapp.com')

  const [{ mode, week: launchWeek }] = useState(getLaunchParams)
  const scheduled = mode !== null
  const [autoSubmitOn, setAutoSubmitOn] = useState(false)
  // Any submit attempt, week change or trip to Harvest ends the countdown for good.
  const [autoCancelled, setAutoCancelled] = useState(false)
  const [countdown, setCountdown] = useState(AUTO_SUBMIT_SECONDS)
  const [closeCountdown, setCloseCountdown] = useState<number | null>(null)

  const refreshOnFocusRef = useRef(false)
  const handleSubmitRef = useRef<() => void>(() => {})

  /**
   * `weekStart` is any day of the week to show. `silent` keeps the current week on screen while
   * reloading (no loading row); `previewRange` shows its range in the header before data arrives.
   */
  const load = useCallback(async (weekStart?: string, silent = false, previewRange = true): Promise<void> => {
    if (!silent) setLoading(true)
    if (weekStart && previewRange) setDisplayStart(weekStart)
    setError(null)
    try {
      const data = await window.jarvest.getTimesheetWeek(weekStart)
      setWeek(data)
      setDisplayStart(data.periodStart)
      setPhase(data.approvalsEnabled === false ? 'approvals-off' : 'review')
    } catch (err) {
      // Don't leave the previous week's numbers under the new week's label.
      if (!silent) setWeek(null)
      setError(err instanceof Error ? err.message : 'Failed to load your timesheet')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // The launch day isn't the week's first day: let the loaded week set the header range.
    load(launchWeek ?? undefined, false, false)
    window.jarvest.getConfig().then((cfg) => {
      if (cfg.harvest.baseUrl) setHarvestBaseUrl(cfg.harvest.baseUrl)
      setAutoSubmitOn(cfg.automation.autoSubmit)
    })
  }, [load, launchWeek])

  const handleSubmit = async (): Promise<void> => {
    if (!week) return
    setAutoCancelled(true)
    setPhase('submitting')
    setError(null)
    const result = await window.jarvest.submitTimesheet(week.periodStart, week.periodEnd, week.runningEntry?.id)
    if (result.ok) {
      const now = new Date()
      setSubmittedAt(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`)
      setWeek({ ...week, status: 'submitted', runningEntry: null })
      setPhase('submitted')
      if (scheduled) startCloseCountdown()
    } else if (result.code === 'approvals-disabled') {
      setPhase('approvals-off')
    } else {
      setError(result.message)
      setPhase('review')
    }
  }

  handleSubmitRef.current = handleSubmit

  const startCloseCountdown = (): void => {
    let remaining = CLOSE_DELAY_SECONDS
    setCloseCountdown(remaining)
    const timer = setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        clearInterval(timer)
        setCloseCountdown(0)
        window.jarvest.dismiss()
      } else {
        setCloseCountdown(remaining)
      }
    }, 1000)
  }

  const openWeekInHarvest = (dismissAfter = true): void => {
    const [y, m, d] = (week?.periodStart ?? '').split('-')
    const path = week ? `/time/week/${y}/${m}/${d}` : '/time'
    window.jarvest.openExternal(`${harvestBaseUrl}${path}`)
    if (dismissAfter) window.jarvest.dismiss()
    else {
      refreshOnFocusRef.current = true
      setAutoCancelled(true)
    }
  }

  const goToWeek = (weekStart: string): void => {
    setAutoCancelled(true)
    load(weekStart)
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
  const upcomingDays = week ? week.days.filter((d) => isUpcoming(d, target)) : []
  const alreadyDone = week?.status === 'submitted' || week?.status === 'approved'
  const isEmpty = !!week && week.totalHours === 0

  // Harvest has nothing to submit in an empty week, so it never counts down.
  const autoActive =
    mode === 'auto' && autoSubmitOn && !autoCancelled && !loading && phase === 'review' &&
    week?.status === 'not-submitted' && !isEmpty

  useEffect(() => {
    if (!autoActive) return
    let remaining = AUTO_SUBMIT_SECONDS
    setCountdown(remaining)
    const timer = setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        clearInterval(timer)
        setCountdown(0)
        handleSubmitRef.current()
      } else {
        setCountdown(remaining)
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [autoActive])

  const status = autoActive ? <CountdownStatus>Auto-submit in {countdown}s</CountdownStatus> : null

  let actions: JSX.Element
  if (phase === 'submitted' || phase === 'approvals-off') {
    actions = (
      <>
        <CloseButton onClick={dismiss} countdown={closeCountdown} />
        <Button variant="primary" onClick={() => openWeekInHarvest()}>
          {phase === 'submitted' ? 'View in Harvest' : 'Open Harvest'}
          <ExternalLinkIcon />
        </Button>
      </>
    )
  } else if (week?.runningEntry && !alreadyDone) {
    actions = (
      <>
        <Button onClick={dismiss} disabled={phase === 'submitting'}>{scheduled ? 'Dismiss' : 'Cancel'}</Button>
        <Button variant="danger" onClick={handleSubmit} disabled={busy}>
          {phase === 'submitting' ? <LoaderIcon className="w-3.5 h-3.5" /> : <SquareIcon className="w-3.5 h-3.5" />}
          {phase === 'submitting' ? 'Submitting…' : scheduled ? 'Stop & submit' : 'Stop timer & submit'}
        </Button>
      </>
    )
  } else if (scheduled && isEmpty && !alreadyDone) {
    actions = (
      <>
        <Button onClick={dismiss}>Close</Button>
        <Button variant="primary" onClick={() => openWeekInHarvest()}>
          Open Harvest
          <ExternalLinkIcon />
        </Button>
      </>
    )
  } else {
    // Shorter labels when scheduled, so the countdown fits beside them.
    const label = phase === 'submitting' ? 'Submitting…'
      : week?.status === 'approved' ? 'Approved'
      : week?.status === 'submitted' ? 'Submitted'
      : scheduled ? 'Submit now'
      : 'Submit for approval'
    actions = (
      <>
        <Button onClick={dismiss} disabled={phase === 'submitting'}>
          {alreadyDone ? 'Close' : scheduled ? 'Dismiss' : 'Cancel'}
        </Button>
        <Button variant="primary" onClick={handleSubmit} disabled={busy || !week || alreadyDone || isEmpty}>
          {phase === 'submitting' ? <LoaderIcon className="w-3.5 h-3.5" /> : <SendIcon className="w-3.5 h-3.5" />}
          {label}
        </Button>
      </>
    )
  }

  return (
    <NotificationShell title="Submit timesheet" status={status} actions={actions}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => displayStart && goToWeek(shiftWeek(displayStart, -1))}
          disabled={busy || !displayStart || phase === 'submitted'}
          className="w-7 h-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition-colors"
          aria-label="Previous week"
        >
          <ChevronLeftIcon className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0 flex flex-col items-center leading-tight">
          {displayStart ? (
            <>
              <p className="text-sm font-semibold text-slate-900">{formatRange(displayStart, weekEnd(displayStart))}</p>
              <p className="text-[11px] text-slate-500">{weeksAgoLabel(displayStart, isCurrentWeekStart(displayStart))}</p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold"><Sk>14 – 20 Dec 2026</Sk></p>
              <p className="text-[11px]"><Sk>This week</Sk></p>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => displayStart && goToWeek(shiftWeek(displayStart, 1))}
          disabled={busy || !displayStart || isCurrentWeekStart(displayStart) || phase === 'submitted'}
          className="w-7 h-7 flex items-center justify-center rounded-[7px] border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-white transition-colors"
          aria-label="Next week"
        >
          <ChevronRightIcon className="w-4 h-4" />
        </button>
      </div>

      {loading || !week ? (
        error && !week ? null : (
          <>
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-slate-500">Total tracked</p>
                <p className="text-[28px] font-bold leading-tight tracking-tight"><Sk>00h 00m</Sk></p>
              </div>
              <span className="text-[11px] font-semibold"><Sk className="inline-block rounded-full px-2 py-[3px]">Not submitted</Sk></span>
            </div>
            <DayBarsSkeleton firstWeekday={displayStart ? parseDate(displayStart).getDay() : null} />
            <div className={MESSAGE_SLOT_CLASS}>
              <div className="rounded-lg bg-slate-100 animate-pulse" />
            </div>
          </>
        )
      ) : (
        <>
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-slate-500">Total tracked</p>
              <p className="text-[28px] font-bold leading-tight tracking-tight text-slate-900 tabular-nums">
                {formatHours(week.totalHours)}
              </p>
            </div>
            {phase !== 'approvals-off' && <StatusPill status={week.status} />}
          </div>

          <DayBars days={week.days} target={target} />

          <div className={MESSAGE_SLOT_CLASS}>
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
          ) : isEmpty ? (
            <Message>No time tracked this week.</Message>
          ) : underDays.length > 0 || upcomingDays.length > 0 ? (
            <Banner tone="warning">
              {upcomingDays.length > 0 && (
                <p>
                  The week isn&apos;t over: {joinNames(upcomingDays.map((d) => DAY_NAMES[d.weekday]))}{' '}
                  {upcomingDays.length === 1 ? "isn't" : "aren't"} logged yet.
                </p>
              )}
              {underDays.length > 0 && (
                <>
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
                </>
              )}
            </Banner>
          ) : (
            <Banner tone="info">Submitting notifies your approvers; entries lock once approved.</Banner>
          )}
          </div>
        </>
      )}

      {error && <Banner tone="error">{error}</Banner>}
    </NotificationShell>
  )
}
