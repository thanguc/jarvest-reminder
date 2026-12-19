import { useState, useRef, type ReactNode } from 'react'
import NotificationShell from './NotificationShell'
import { InfinityIcon, SunIcon, WifiOffIcon } from './Icons'
import { Button, CloseButton, Message, StatusRow } from './ui'

const CLOSE_DELAY_SECONDS = 5

type OfflineOption = 'today' | 'manual'

const OPTIONS: ReadonlyArray<{ value: OfflineOption; label: string; detail: string; icon: (p: { className?: string }) => JSX.Element }> = [
  { value: 'today', label: 'Just today', detail: 'Back online tomorrow', icon: SunIcon },
  { value: 'manual', label: 'Until I go online', detail: 'Resume from the tray menu', icon: InfinityIcon }
]

function OptionCard({
  checked,
  label,
  detail,
  icon,
  onSelect
}: {
  checked: boolean
  label: string
  detail: string
  icon: ReactNode
  onSelect: () => void
}): JSX.Element {
  return (
    <label
      className={`flex-1 min-w-0 flex flex-col gap-1.5 p-3 rounded-lg border cursor-pointer transition-colors ${
        checked ? 'border-[#1558BC] ring-1 ring-[#1558BC] bg-[#1558BC]/[0.05]' : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      <span className="flex items-center justify-between">
        <span className={checked ? 'text-[#1558BC]' : 'text-slate-500'}>{icon}</span>
        <input
          type="radio"
          name="offline-option"
          checked={checked}
          onChange={onSelect}
          className="w-4 h-4 accent-[#1558BC] cursor-pointer"
        />
      </span>
      <span className={`text-[13px] font-semibold ${checked ? 'text-[#1558BC]' : 'text-slate-900'}`}>{label}</span>
      <span className="text-[11px] text-slate-500">{detail}</span>
    </label>
  )
}

export default function OfflineNotification(): JSX.Element {
  const [option, setOption] = useState<OfflineOption>('today')
  const [phase, setPhase] = useState<'choosing' | 'offline'>('choosing')
  const [closeCountdown, setCloseCountdown] = useState<number | null>(null)
  const closeRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const startCloseCountdown = (): void => {
    let remaining = CLOSE_DELAY_SECONDS
    setCloseCountdown(remaining)
    closeRef.current = setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        if (closeRef.current) clearInterval(closeRef.current)
        setCloseCountdown(0)
        window.jarvest.dismiss()
      } else {
        setCloseCountdown(remaining)
      }
    }, 1000)
  }

  const handleOfflineNow = async (): Promise<void> => {
    await window.jarvest.goOffline(option)
    setPhase('offline')
    startCloseCountdown()
  }

  const handleDismiss = (): void => {
    if (closeRef.current) clearInterval(closeRef.current)
    window.jarvest.dismiss()
  }

  return (
    <NotificationShell
      title="Go offline"
      actions={
        phase === 'choosing' ? (
          <>
            <Button onClick={handleDismiss}>Never mind</Button>
            <Button variant="dark" onClick={handleOfflineNow}>
              <WifiOffIcon className="w-3.5 h-3.5" />
              Go Offline
            </Button>
          </>
        ) : (
          <CloseButton onClick={handleDismiss} countdown={closeCountdown} />
        )
      }
    >
      {phase === 'choosing' ? (
        <>
          <Message>In offline mode you won't be reminded to start a timer. How long do you want to stay offline?</Message>
          <div className="flex gap-2">
            {OPTIONS.map(({ value, label, detail, icon: Icon }) => (
              <OptionCard
                key={value}
                checked={option === value}
                label={label}
                detail={detail}
                icon={<Icon className="w-4 h-4" />}
                onSelect={() => setOption(value)}
              />
            ))}
          </div>
        </>
      ) : (
        <StatusRow icon={<WifiOffIcon className="w-5 h-5" />} color="#64748B" title="You're offline">
          Timer reminders are paused.{' '}
          {option === 'today'
            ? 'Checks resume automatically tomorrow.'
            : 'Use "Go Online" from the tray menu to resume, or start a timer in Harvest.'}
        </StatusRow>
      )}
    </NotificationShell>
  )
}
