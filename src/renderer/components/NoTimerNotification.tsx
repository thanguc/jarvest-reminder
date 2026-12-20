import { useState, useEffect, useRef } from 'react'
import { JiraIssue } from '../../shared/types'
import NotificationShell from './NotificationShell'
import ExternalLinkIcon from './ExternalLinkIcon'
import { CheckIcon, ChevronDownIcon, InboxIcon, PlayIcon, RefreshIcon } from './Icons'
import { Banner, Button, CloseButton, CountdownStatus, LoadingRow, Message } from './ui'
import { useFloatingList } from './useFloatingList'

const AUTO_START_SECONDS = 60
const CLOSE_DELAY_SECONDS = 5
// Room above the shell for the ticket list to open upward (see useFloatingList).
const TICKET_LIST_RESERVE = 180

function TicketLabel({ ticket, selected = false }: { ticket: JiraIssue; selected?: boolean }): JSX.Element {
  return (
    <>
      <span className="shrink-0 rounded-[5px] bg-[#1558BC]/[0.08] px-1.5 py-0.5 text-[11px] font-semibold leading-4 text-[#1558BC]">
        {ticket.key}
      </span>
      <span className={`flex-1 min-w-0 truncate text-[13px] ${selected ? 'font-medium text-[#1558BC]' : 'text-slate-900'}`}>
        {ticket.fields.summary}
      </span>
    </>
  )
}

function TicketDropdown({
  tickets,
  selectedIndex,
  onSelect,
  onRefresh
}: {
  tickets: JiraIssue[]
  selectedIndex: number
  onSelect: (i: number) => void
  onRefresh: () => void
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const anchorRef = useRef<HTMLButtonElement>(null)
  const listStyle = useFloatingList(anchorRef, open, tickets.length)

  useEffect(() => {
    const handleClick = (e: MouseEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const selected = tickets[selectedIndex]

  return (
    <div className="flex items-center gap-2 min-w-0">
      <div ref={ref} className="flex-1 min-w-0">
        <button
          ref={anchorRef}
          type="button"
          onClick={() => setOpen((o) => !o)}
          title={selected ? `${selected.key}: ${selected.fields.summary}` : undefined}
          className={`w-full h-9 flex items-center gap-2 px-2.5 rounded-lg border bg-white text-left transition-colors focus:outline-none ${
            open ? 'border-[#1558BC] ring-1 ring-[#1558BC]' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          {selected && <TicketLabel ticket={selected} />}
          <ChevronDownIcon
            className={`w-4 h-4 transition-transform ${open ? 'rotate-180 text-[#1558BC]' : 'text-slate-400'}`}
          />
        </button>
        {open && (
          <ul
            style={listStyle}
            className="p-1 bg-white border border-slate-200 rounded-lg shadow-[0_6px_16px_rgba(15,23,42,0.12)] overflow-y-auto"
          >
            {tickets.map((ticket, i) => {
              const isSelected = i === selectedIndex
              return (
                <li
                  key={ticket.id}
                  title={`${ticket.key}: ${ticket.fields.summary}`}
                  onClick={() => { onSelect(i); setOpen(false) }}
                  className={`flex items-center gap-2 px-2 py-[7px] rounded-md cursor-pointer ${
                    isSelected ? 'bg-[#1558BC]/[0.06]' : 'hover:bg-slate-50'
                  }`}
                >
                  <TicketLabel ticket={ticket} selected={isSelected} />
                  {isSelected && <CheckIcon className="w-3.5 h-3.5 text-[#1558BC]" />}
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <button
        type="button"
        onClick={onRefresh}
        className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-[#1558BC] hover:bg-slate-50 transition-colors"
        title="Refresh tickets"
        aria-label="Refresh tickets"
      >
        <RefreshIcon className="w-[15px] h-[15px]" />
      </button>
    </div>
  )
}

export default function NoTimerNotification(): JSX.Element {
  const [tickets, setTickets] = useState<JiraIssue[]>([])
  const [selectedIndex, setSelectedIndex] = useState<number>(0)
  const [loading, setLoading] = useState(true)
  const [starting, setStarting] = useState(false)
  const [started, setStarted] = useState(false)
  const [countdown, setCountdown] = useState(AUTO_START_SECONDS)
  const [closeCountdown, setCloseCountdown] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [withinWorkingHours, setWithinWorkingHours] = useState(false)
  const [autoStart, setAutoStart] = useState(false)
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const closeCountdownRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const selectedIndexRef = useRef(0)

  const fetchTickets = async (): Promise<void> => {
    setLoading(true)
    setError(null)
    try {
      const result = await window.jarvest.getJiraTickets()
      setTickets(result)
      setSelectedIndex(0)
      selectedIndexRef.current = 0
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch tickets')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchTickets()
    window.jarvest.isWithinWorkingHours().then(setWithinWorkingHours)
    window.jarvest.getConfig().then((cfg) => setAutoStart(cfg.automation.autoStart))
  }, [])

  // Start auto-start countdown only during working hours, and only when auto-start is on
  useEffect(() => {
    if (tickets.length === 0 || !withinWorkingHours || !autoStart) return

    let remaining = AUTO_START_SECONDS
    setCountdown(remaining)
    countdownRef.current = setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        if (countdownRef.current) clearInterval(countdownRef.current)
        setCountdown(0)
        handleStartTimer()
      } else {
        setCountdown(remaining)
      }
    }, 1000)

    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current)
    }
  }, [tickets, withinWorkingHours, autoStart])

  const startCloseCountdown = (): void => {
    let remaining = CLOSE_DELAY_SECONDS
    setCloseCountdown(remaining)
    closeCountdownRef.current = setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        if (closeCountdownRef.current) clearInterval(closeCountdownRef.current)
        setCloseCountdown(0)
        window.jarvest.dismiss()
      } else {
        setCloseCountdown(remaining)
      }
    }, 1000)
  }

  const handleStartTimer = async (): Promise<void> => {
    if (tickets.length === 0 || starting || started) return
    const selected = tickets[selectedIndexRef.current]
    if (countdownRef.current) clearInterval(countdownRef.current)
    setStarting(true)
    setError(null)
    try {
      await window.jarvest.startTimerForTicket(selected)
      setStarting(false)
      setStarted(true)
      startCloseCountdown()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start timer')
      setStarting(false)
    }
  }

  const handleBrowse = async (): Promise<void> => {
    const config = await window.jarvest.getConfig()
    const jql = encodeURIComponent(
      'assignee = currentUser() AND status in (Open, "To Do", "In Progress") ORDER BY updated DESC'
    )
    const url = `https://${config.jira.domain}.atlassian.net/issues/?jql=${jql}`
    window.jarvest.openExternal(url)
    window.jarvest.dismiss()
  }

  const handleDismiss = (): void => {
    if (countdownRef.current) clearInterval(countdownRef.current)
    if (closeCountdownRef.current) clearInterval(closeCountdownRef.current)
    window.jarvest.dismiss()
  }

  const hasTickets = tickets.length > 0
  const startedTicket = started ? tickets[selectedIndexRef.current] : undefined

  const status =
    hasTickets && !started && !starting && countdown > 0 && withinWorkingHours && autoStart ? (
      <CountdownStatus>Auto-start in {countdown}s</CountdownStatus>
    ) : null

  return (
    <NotificationShell
      title="No timer running"
      topReserve={hasTickets && !started ? TICKET_LIST_RESERVE : 0}
      status={status}
      actions={
        <>
          <CloseButton onClick={handleDismiss} countdown={closeCountdown} label={started ? 'Close' : 'Dismiss'} />
          {hasTickets || loading ? (
            <Button variant="primary" onClick={handleStartTimer} disabled={loading || starting || started}>
              {started ? <CheckIcon className="w-3.5 h-3.5" /> : <PlayIcon className="w-3.5 h-3.5" />}
              {starting ? 'Starting…' : started ? 'Started' : 'Start Timer'}
            </Button>
          ) : (
            <Button variant="primary" onClick={handleBrowse}>
              Browse Jira
              <ExternalLinkIcon />
            </Button>
          )}
        </>
      }
    >
      <Message>You don't have a Harvest timer running. Pick a ticket to start tracking time:</Message>

      {loading ? (
        <LoadingRow>Loading tickets…</LoadingRow>
      ) : !hasTickets && !error ? (
        <Banner tone="warning" icon={<InboxIcon className="w-4 h-4 text-orange-700" />}>
          <span className="text-[13px] leading-normal">
            You have no in-progress tickets. Browse your open issues in Jira to pick one.
          </span>
        </Banner>
      ) : (
        <>
          {hasTickets && (
            <>
              <TicketDropdown
                tickets={tickets}
                selectedIndex={selectedIndex}
                onSelect={(i) => { selectedIndexRef.current = i; setSelectedIndex(i) }}
                onRefresh={fetchTickets}
              />
              {!started && <p className="flex items-center justify-center gap-1 text-xs text-slate-500">
                Don't see your ticket?
                <button
                  type="button"
                  onClick={handleBrowse}
                  className="inline-flex items-center gap-[3px] font-medium text-[#1558BC] underline hover:text-[#0f4a9e]"
                >
                  Browse Jira
                  <ExternalLinkIcon className="w-3 h-3" />
                </button>
              </p>}
            </>
          )}
          {error && <Banner tone="error">{error}</Banner>}
          {startedTicket && <Banner tone="success">Timer started for {startedTicket.key}.</Banner>}
        </>
      )}
    </NotificationShell>
  )
}
