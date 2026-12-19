import { useState, useEffect } from 'react'
import NotificationShell from './NotificationShell'
import ExternalLinkIcon from './ExternalLinkIcon'
import { ClockIcon } from './Icons'
import { Banner, Button, LoadingRow } from './ui'

export default function EndOfDayNoTimer(): JSX.Element {
  const [totalHours, setTotalHours] = useState<number | null>(null)
  const [loggedDate, setLoggedDate] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchHours = async (): Promise<void> => {
      try {
        const d = new Date()
        const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        const hours = await window.jarvest.getDailyHours(today)
        setTotalHours(hours)
        setLoggedDate(`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch hours')
      } finally {
        setLoading(false)
      }
    }
    fetchHours()
  }, [])

  const handleEdit = async (): Promise<void> => {
    const today = new Date().toISOString().split('T')[0]
    const url = `https://harvestapp.com/time/day/${today.replace(/-/g, '/')}`
    window.jarvest.openExternal(url)
    window.jarvest.dismiss()
  }

  const handleDismiss = (): void => {
    window.jarvest.dismiss()
  }

  const formatHours = (hours: number): string => {
    const h = Math.floor(hours)
    const m = Math.round((hours - h) * 60)
    if (m === 0) return `${h}h`
    return `${h}h ${m}m`
  }

  return (
    <NotificationShell
      title="Daily summary"
      actions={
        <>
          <Button onClick={handleDismiss}>Close</Button>
          <Button variant="primary" onClick={handleEdit}>
            Edit on Harvest
            <ExternalLinkIcon />
          </Button>
        </>
      }
    >
      {loading ? (
        <LoadingRow>Loading today's hours…</LoadingRow>
      ) : error ? (
        <Banner tone="error">{error}</Banner>
      ) : (
        <div className="flex flex-col items-center gap-1.5 py-1 text-center">
          <div className="w-11 h-11 mb-0.5 rounded-xl bg-[#1558BC]/10 flex items-center justify-center text-[#1558BC]">
            <ClockIcon className="w-[22px] h-[22px]" />
          </div>
          <p className="text-xs font-medium text-slate-500">
            Time logged today{loggedDate ? ` · ${loggedDate}` : ''}
          </p>
          <p className="text-[32px] leading-tight font-bold tracking-tight text-slate-900">
            {totalHours !== null ? formatHours(totalHours) : '—'}
          </p>
          <p className="text-xs text-slate-400">Review your time entries in Harvest before you leave.</p>
        </div>
      )}
    </NotificationShell>
  )
}
