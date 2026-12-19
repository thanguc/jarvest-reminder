import { useState, useEffect } from 'react'
import NotificationShell from './NotificationShell'
import { CircleCheckIcon } from './Icons'
import { Button, StatusRow } from './ui'

export default function UpdateSuccessNotification(): JSX.Element {
  const [version, setVersion] = useState<string>('')

  useEffect(() => {
    window.jarvest.getUpdateInfo().then((info) => {
      setVersion(info.currentVersion)
    })
  }, [])

  const handleDismiss = (): void => {
    window.jarvest.dismiss()
  }

  const handleViewChangelog = (): void => {
    window.jarvest.openSettings('general')
  }

  return (
    <NotificationShell
      title="Update complete"
      actions={
        <>
          <Button onClick={handleDismiss}>Close</Button>
          <Button variant="primary" onClick={handleViewChangelog}>View Changelog</Button>
        </>
      }
    >
      <StatusRow icon={<CircleCheckIcon className="w-5 h-5" />} color="#16A34A" title="Update successful">
        Jarvest Reminder has been updated{version ? ` to v${version}` : ''}.
      </StatusRow>
    </NotificationShell>
  )
}
