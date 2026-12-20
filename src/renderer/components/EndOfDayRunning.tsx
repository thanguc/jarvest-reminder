import { useState, useEffect, useRef } from 'react'
import { AppConfig, HarvestTimeEntry } from '../../shared/types'
import NotificationShell from './NotificationShell'
import { CheckIcon, MoonIcon, SquareIcon } from './Icons'
import { Banner, Button, CloseButton, CountdownStatus, LoadingRow, Message } from './ui'

const AUTO_STOP_SECONDS = 60
const CLOSE_DELAY_SECONDS = 5

export default function EndOfDayRunning(): JSX.Element {
  const [entry, setEntry] = useState<HarvestTimeEntry | null>(null)
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [stopping, setStopping] = useState(false)
  const [stopped, setStopped] = useState(false)
  const [countdown, setCountdown] = useState(AUTO_STOP_SECONDS)
  const [closeCountdown, setCloseCountdown] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const closeCountdownRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    const fetchData = async (): Promise<void> => {
      try {
        const [timer, cfg] = await Promise.all([
          window.jarvest.getRunningTimer(),
          window.jarvest.getConfig(),
        ])
        setEntry(timer)
        setConfig(cfg)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch timer')
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  const autoStop = !!config?.automation.autoStop

  // Start countdown when entry is loaded, and only when auto-stop is on
  useEffect(() => {
    if (!entry || !autoStop) return

    countdownRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          // Auto-stop
          if (countdownRef.current) clearInterval(countdownRef.current)
          handleStopTimer()
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current)
    }
  }, [entry, autoStop])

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

  const handleStopTimer = async (): Promise<void> => {
    if (!entry || stopping || stopped) return
    setStopping(true)
    if (countdownRef.current) clearInterval(countdownRef.current)
    try {
      await window.jarvest.stopTimer(entry.id)
      setStopping(false)
      setStopped(true)
      const withinWorkingHours = await window.jarvest.isWithinWorkingHours()
      if (withinWorkingHours) {
        startCloseCountdown()
      }
      // Outside working hours: main process will show eod-summary after a short delay
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stop timer')
      setStopping(false)
    }
  }

  const handleDismiss = (): void => {
    if (countdownRef.current) clearInterval(countdownRef.current)
    if (closeCountdownRef.current) clearInterval(closeCountdownRef.current)
    window.jarvest.dismiss()
  }

  const formatTime = (hour: number, minute: number): string => {
    const period = hour >= 12 ? 'PM' : 'AM'
    const h = hour % 12 || 12
    const m = minute.toString().padStart(2, '0')
    return `${h}:${m} ${period}`
  }

  const formatHours = (hours: number): string => {
    const h = Math.floor(hours)
    const m = Math.round((hours - h) * 60)
    if (m === 0) return `${h}h`
    return `${h}h ${m}m`
  }

  const status =
    entry && autoStop && countdown > 0 && !stopping && !stopped ? (
      <CountdownStatus>Auto-stop in {countdown}s</CountdownStatus>
    ) : null

  return (
    <NotificationShell
      title="Timer still running"
      status={status}
      actions={
        <>
          <CloseButton onClick={handleDismiss} countdown={closeCountdown} label={stopped ? 'Close' : 'Dismiss'} />
          <Button variant="danger" onClick={handleStopTimer} disabled={stopping || stopped || !entry}>
            {stopped ? <CheckIcon className="w-3.5 h-3.5" /> : <SquareIcon className="w-3.5 h-3.5" />}
            {stopping ? 'Stopping…' : stopped ? 'Stopped' : 'Stop Timer'}
          </Button>
        </>
      }
    >
      {loading ? (
        <LoadingRow>Loading your timer…</LoadingRow>
      ) : !entry && !error ? (
        <Message>No running timer found.</Message>
      ) : (
        <>
          {entry && (
            <>
              <Banner tone="warning" icon={<MoonIcon className="w-4 h-4 mt-px text-orange-700" />}>
                <p className="text-[13px] font-semibold text-orange-800">Your work day has ended</p>
                <p className="mt-0.5 text-orange-800">
                  {config && (
                    <>
                      <button
                        type="button"
                        onClick={() => window.jarvest.openSettings('reminder')}
                        className="font-medium text-orange-700 underline hover:text-orange-600 transition-colors"
                        title="Change work hours"
                      >
                        {formatTime(config.schedule.workStartHour, config.schedule.workStartMinute)} – {formatTime(config.schedule.workEndHour, config.schedule.workEndMinute)}
                      </button>
                      {' · '}
                    </>
                  )}
                  but a timer is still running.
                </p>
              </Banner>

              <div className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50">
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-slate-900 truncate">{entry.project.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500 truncate">{entry.notes || entry.task.name}</p>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-0.5">
                  <p className={`text-lg font-bold leading-tight ${stopped ? 'text-slate-500' : 'text-[#1558BC]'}`}>
                    {formatHours(entry.hours)}
                  </p>
                  {stopped ? (
                    <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                      Stopped
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-[11px] font-medium text-green-600">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-600 animate-pulse" />
                      Running
                    </span>
                  )}
                </div>
              </div>
            </>
          )}
          {error && <Banner tone="error">{error}</Banner>}
        </>
      )}
    </NotificationShell>
  )
}
