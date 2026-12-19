import { useState, useEffect } from 'react'
import NotificationShell from './NotificationShell'
import { WifiIcon } from './Icons'
import { CloseButton, StatusRow } from './ui'

const CLOSE_DELAY_SECONDS = 5

export default function GoOnlineNotification(): JSX.Element {
  const [closeCountdown, setCloseCountdown] = useState(CLOSE_DELAY_SECONDS)

  const reason = new URLSearchParams(window.location.search).get('reason')
  const isTimerDetected = reason === 'timer-detected'

  useEffect(() => {
    let remaining = CLOSE_DELAY_SECONDS
    const interval = setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        clearInterval(interval)
        setCloseCountdown(0)
        window.jarvest.dismiss()
      } else {
        setCloseCountdown(remaining)
      }
    }, 1000)
    return () => clearInterval(interval)
  }, [])

  const handleDismiss = (): void => {
    window.jarvest.dismiss()
  }

  return (
    <NotificationShell
      title="Back online"
      actions={<CloseButton onClick={handleDismiss} countdown={closeCountdown} />}
    >
      <StatusRow icon={<WifiIcon className="w-5 h-5" />} color="#16A34A" title="You're back online">
        {isTimerDetected
          ? "A running timer was detected in Harvest, so you've been switched back to online mode."
          : 'Timer checks and reminders have resumed.'}
      </StatusRow>
    </NotificationShell>
  )
}
