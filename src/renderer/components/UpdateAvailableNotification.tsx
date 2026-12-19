import { useState, useEffect } from 'react'
import NotificationShell from './NotificationShell'
import { DownloadIcon } from './Icons'
import { Button, StatusRow } from './ui'

export default function UpdateAvailableNotification(): JSX.Element {
  const [version, setVersion] = useState<string>('')

  useEffect(() => {
    window.jarvest.getUpdateInfo().then((info) => {
      setVersion(info.availableVersion || '')
    })
  }, [])

  const handleDismiss = (): void => {
    window.jarvest.dismiss()
  }

  const handleUpdate = (): void => {
    window.jarvest.dismiss()
    window.jarvest.openSettings('general')
  }

  return (
    <NotificationShell
      title="Update available"
      actions={
        <>
          <Button onClick={handleDismiss}>Dismiss</Button>
          <Button variant="primary" onClick={handleUpdate}>
            <DownloadIcon className="w-3.5 h-3.5" />
            Update
          </Button>
        </>
      }
    >
      <StatusRow icon={<DownloadIcon className="w-5 h-5" />} color="#1558BC" title="A new version is available">
        {version ? `Version ${version} is ready to install.` : undefined}
      </StatusRow>
    </NotificationShell>
  )
}
