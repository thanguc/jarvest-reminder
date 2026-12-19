import { useState, useEffect, useRef } from 'react'
import { AppConfig, DEFAULT_CONFIG, UpdateInfo } from '../../shared/types'
import Logo from './Logo'
import ExternalLinkIcon from './ExternalLinkIcon'

function renderMarkdown(markdown: string): string {
  const lines = markdown.trim().split('\n')
  const html: string[] = []
  let inList = false

  const inlineFormat = (text: string): string =>
    text
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code class="bg-gray-100 px-0.5 rounded text-[10px]">$1</code>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="#" class="text-blue-600 hover:underline" onclick="event.preventDefault()">$1</a>')

  for (const raw of lines) {
    const line = raw.trimEnd()

    if (/^#{1,6}\s/.test(line)) {
      if (inList) { html.push('</ul>'); inList = false }
      const level = line.match(/^(#+)/)?.[1].length ?? 2
      const text = line.replace(/^#+\s*/, '')
      const tag = level <= 2 ? 'h3' : 'h4'
      const cls = level <= 2
        ? 'text-xs font-semibold text-gray-700 mt-2 mb-0.5'
        : 'text-xs font-medium text-gray-600 mt-1.5 mb-0.5'
      html.push(`<${tag} class="${cls}">${inlineFormat(text)}</${tag}>`)
    } else if (/^[-*]\s/.test(line)) {
      if (!inList) { html.push('<ul class="list-disc list-inside space-y-0.5 ml-1">'); inList = true }
      html.push(`<li>${inlineFormat(line.replace(/^[-*]\s/, ''))}</li>`)
    } else if (line === '') {
      if (inList) { html.push('</ul>'); inList = false }
    } else {
      if (inList) { html.push('</ul>'); inList = false }
      html.push(`<p class="mt-0.5">${inlineFormat(line)}</p>`)
    }
  }

  if (inList) html.push('</ul>')
  return html.join('\n')
}

function SpinnerIcon(): JSX.Element {
  return (
    <svg className="w-4 h-4 animate-spin text-current" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  )
}

interface ConnectCardProps {
  label: string
  accentColor: string
  connected: boolean
  displayName: string
  authorizing: boolean
  error: string
  onAuthorize: () => void
  onDisconnect: () => void
}

function ConnectCard({
  label,
  accentColor,
  connected,
  displayName,
  authorizing,
  error,
  onAuthorize,
  onDisconnect
}: ConnectCardProps): JSX.Element {
  return (
    <div className={`rounded-lg border px-3 py-2.5 ${connected ? 'border-green-200 bg-green-50' : error ? 'border-red-200 bg-red-50' : 'border-gray-200 bg-gray-50'}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          {connected ? (
            <>
              <svg className="w-4 h-4 text-green-500 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              <div className="min-w-0">
                <p className="text-xs font-medium text-green-700">Connected</p>
                <p className="text-xs text-green-600 truncate">{displayName}</p>
              </div>
            </>
          ) : (
            <p className="text-xs text-gray-500">Not connected to {label}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          {connected ? (
            <button
              onClick={onDisconnect}
              className="text-xs text-red-500 transition-colors px-2 py-1 rounded hover:bg-red-50"
            >
              Disconnect
            </button>
          ) : (
            <button
              onClick={onAuthorize}
              disabled={authorizing}
              style={{ backgroundColor: accentColor }}
              className="flex items-center gap-1.5 text-xs text-white px-3 py-1.5 rounded-md hover:opacity-90 disabled:opacity-60 transition-opacity font-medium"
            >
              {authorizing ? <SpinnerIcon /> : null}
              {authorizing ? 'Waiting...' : `Authorize ${label}`}
              {authorizing ? null : <ExternalLinkIcon className="w-3 h-3" />}
            </button>
          )}
        </div>
      </div>
      {error && <p className="text-xs text-red-600 mt-1.5">{error}</p>}
      {authorizing && (
        <p className="text-xs text-gray-500 mt-1.5">
          A browser tab was opened — please sign in and allow access, then return here.
        </p>
      )}
    </div>
  )
}

type Tab = 'general' | 'reminder' | 'about'

function getInitialTab(): Tab {
  const params = new URLSearchParams(window.location.search)
  const tab = params.get('tab')
  if (tab === 'general' || tab === 'reminder' || tab === 'about') return tab
  return 'reminder'
}

export default function SettingsDialog(): JSX.Element {
  const [activeTab, setActiveTab] = useState<Tab>(getInitialTab)
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [forceDirty, setForceDirty] = useState(false)
  const [authorizingJira, setAuthorizingJira] = useState(false)
  const [authorizingHarvest, setAuthorizingHarvest] = useState(false)
  const [jiraError, setJiraError] = useState('')
  const [harvestError, setHarvestError] = useState('')
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null)
  const [releaseNotes, setReleaseNotes] = useState<{ version: string; body: string } | null>(null)
  const savedConfig = useRef<AppConfig>(DEFAULT_CONFIG)

  const isDirty =
    forceDirty || JSON.stringify(config.schedule) !== JSON.stringify(savedConfig.current.schedule)

  useEffect(() => {
    window.jarvest.getConfig().then((c) => {
      setConfig(c)
      savedConfig.current = c
      setLoading(false)
    })
    window.jarvest.getUpdateInfo().then(setUpdateInfo)
    window.jarvest.getReleaseNotes().then(setReleaseNotes)
    const unsub = window.jarvest.onUpdateStatusChanged(setUpdateInfo)
    return unsub
  }, [])

  const reloadConfig = async (): Promise<void> => {
    const c = await window.jarvest.getConfig()
    setConfig(c)
    savedConfig.current = c
  }

  const handleAuthorizeJira = async (): Promise<void> => {
    setJiraError('')
    setAuthorizingJira(true)
    try {
      const error = await window.jarvest.authorizeJira()
      if (error) {
        setJiraError(error)
      } else {
        await reloadConfig()
      }
    } finally {
      setAuthorizingJira(false)
    }
  }

  const handleAuthorizeHarvest = async (): Promise<void> => {
    setHarvestError('')
    setAuthorizingHarvest(true)
    try {
      const error = await window.jarvest.authorizeHarvest()
      if (error) {
        setHarvestError(error)
      } else {
        await reloadConfig()
      }
    } finally {
      setAuthorizingHarvest(false)
    }
  }

  const handleDisconnectJira = async (): Promise<void> => {
    await window.jarvest.disconnectJira()
    setJiraError('')
    await reloadConfig()
  }

  const handleDisconnectHarvest = async (): Promise<void> => {
    await window.jarvest.disconnectHarvest()
    setHarvestError('')
    await reloadConfig()
  }

  const handleSave = async (): Promise<void> => {
    const e: Record<string, string> = {}
    if (config.schedule.workDays.length === 0) e['schedule.workDays'] = 'Select at least one day'
    const startMinutes = config.schedule.workStartHour * 60 + config.schedule.workStartMinute
    const endMinutes = config.schedule.workEndHour * 60 + config.schedule.workEndMinute
    if (isNaN(startMinutes) || isNaN(endMinutes)) e['schedule.workHours'] = 'Invalid time value'
    else if (startMinutes >= endMinutes) e['schedule.workHours'] = 'Start time must be before end time'
    if (config.schedule.checkPeriodMinutes < 5 || config.schedule.checkPeriodMinutes > 240) e['schedule.checkPeriod'] = 'Must be between 5 and 240 minutes'
    if (Object.keys(e).length > 0) {
      setErrors(e)
      setForceDirty(true)
      return
    }
    setErrors({})
    setForceDirty(false)
    setSaving(true)
    setSaved(false)
    try {
      await window.jarvest.saveConfig(config)
      savedConfig.current = config
      setSaved(true)
    } finally {
      setSaving(false)
    }
  }

  const handleClose = (): void => {
    window.jarvest.dismiss()
  }

  const updateSchedule = (field: string, value: number | number[]): void => {
    setConfig((prev) => ({ ...prev, schedule: { ...prev.schedule, [field]: value } }))
    setSaved(false)
  }

  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  const toggleDay = (day: number): void => {
    const current = config.schedule.workDays
    if (current.includes(day)) {
      updateSchedule('workDays', current.filter((d) => d !== day))
    } else {
      updateSchedule('workDays', [...current, day].sort())
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-2xl border border-gray-200 flex items-center justify-center h-full">
        <svg className="animate-spin h-6 w-6 text-[#1558BC]" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow-2xl border border-gray-200 overflow-hidden flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-gradient-to-r from-[#F27A20] to-[#1558BC] cursor-move" style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
        <Logo size={20} />
        <span className="text-white font-semibold text-sm">Settings</span>
        <button
          onClick={handleClose}
          className="text-white/80 hover:text-white transition-colors p-1 rounded hover:bg-white/10"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        {([['reminder', 'Reminder'], ['general', 'General'], ['about', 'About']] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === key
                ? 'text-[#1558BC] border-b-2 border-[#1558BC]'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="flex-1 min-h-0 overflow-auto px-4 py-3 space-y-4">
        {activeTab === 'general' && (
          <>
            {/* Startup Section */}
            <fieldset>
              <legend className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Startup
              </legend>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 mr-3">
                    <p className="text-sm font-medium text-gray-700">Run on Windows startup</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      We highly recommend keeping this on — it ensures Jarvest Reminder is always running when you log in.
                    </p>
                  </div>
                  <button
                    role="switch"
                    aria-checked={config.runOnStartup}
                    onClick={() => {
                      const newValue = !config.runOnStartup
                      setConfig((prev) => ({ ...prev, runOnStartup: newValue }))
                      savedConfig.current = { ...savedConfig.current, runOnStartup: newValue }
                      window.jarvest.setRunOnStartup(newValue)
                    }}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-[#1558BC] focus:ring-offset-1 ${
                      config.runOnStartup ? 'bg-[#1558BC]' : 'bg-gray-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform ${
                        config.runOnStartup ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </fieldset>

            {/* Update Section */}
            <fieldset>
              <legend className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Updates
              </legend>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="min-w-0 mr-3">
                    <p className="text-sm font-medium text-gray-700">Check for updates</p>
                    {updateInfo?.status === 'idle' && !updateInfo.availableVersion && (
                      <p className="text-xs text-gray-500 mt-0.5">
                        v{updateInfo?.currentVersion ?? '...'} — You are on the latest version.
                      </p>
                    )}
                    {updateInfo?.status === 'idle' && updateInfo.availableVersion && (
                      <p className="text-xs text-gray-500 mt-0.5">
                        v{updateInfo.currentVersion} — Version <span className="font-medium">{updateInfo.availableVersion}</span> is available.
                      </p>
                    )}
                    {updateInfo?.status === 'checking' && (
                      <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1.5">
                        <SpinnerIcon /> Checking for updates...
                      </p>
                    )}
                    {updateInfo?.status === 'downloading' && (
                      <div className="mt-0.5 space-y-1">
                        <p className="text-xs text-gray-500 flex items-center gap-1.5">
                          <SpinnerIcon /> Downloading {updateInfo.availableVersion ? `v${updateInfo.availableVersion}` : 'update'}...
                        </p>
                        {updateInfo.downloadProgress > 0 && (
                          <div className="w-full bg-gray-200 rounded-full h-1.5">
                            <div
                              className="bg-[#1558BC] h-1.5 rounded-full transition-all"
                              style={{ width: `${updateInfo.downloadProgress}%` }}
                            />
                          </div>
                        )}
                      </div>
                    )}
                    {updateInfo?.status === 'ready' && (
                      <p className="text-xs text-green-600 mt-0.5">
                        Version {updateInfo.availableVersion} is ready — restart to apply.
                      </p>
                    )}
                    {updateInfo?.status === 'error' && (
                      <p className="text-xs text-red-600 mt-0.5">
                        {updateInfo.error || 'Update check failed.'}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0">
                    {updateInfo?.status === 'ready' ? (
                      <button
                        onClick={() => window.jarvest.installUpdate()}
                        className="flex items-center gap-1.5 text-xs text-white bg-green-600 px-3 py-1.5 rounded-md hover:bg-green-700 transition-colors font-medium"
                      >
                        Restart
                      </button>
                    ) : updateInfo?.status === 'idle' && updateInfo.availableVersion ? (
                      <button
                        onClick={() => window.jarvest.checkForUpdates()}
                        className="flex items-center gap-1.5 text-xs text-white bg-[#1558BC] px-3 py-1.5 rounded-md hover:bg-[#0f4a9e] transition-colors font-medium"
                      >
                        Update
                      </button>
                    ) : updateInfo?.status === 'checking' || updateInfo?.status === 'downloading' ? null : (
                      <button
                        onClick={() => window.jarvest.checkForUpdates()}
                        className="text-xs text-[#1558BC] hover:underline font-medium"
                      >
                        {updateInfo?.status === 'error' ? 'Retry' : 'Check now'}
                      </button>
                    )}
                  </div>
                </div>
                {releaseNotes && (
                  <details className="border-t border-gray-200 pt-2.5 group">
                    <summary className="flex items-center gap-1.5 cursor-pointer list-none">
                      <p className="text-xs font-medium text-gray-700">What's new in {releaseNotes.version}</p>
                      <svg
                        className="w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform group-open:rotate-90"
                        fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </summary>
                    <div
                      className="max-h-36 overflow-auto mt-1.5 text-xs text-gray-500 leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: renderMarkdown(releaseNotes.body) }}
                    />
                  </details>
                )}
              </div>
            </fieldset>
          </>
        )}

        {activeTab === 'about' && (
          <div className="flex flex-col items-center justify-center h-full text-center py-6">
            <Logo size={48} />
            <h2 className="text-lg font-semibold text-gray-800 mt-3">Jarvest Reminder</h2>
            <p className="text-xs text-gray-500 mt-1">
              v{updateInfo?.currentVersion ?? '...'}
            </p>
            <p className="text-sm text-gray-600 mt-3 max-w-xs">
              A desktop app that reminds you to log your time in Harvest when you have Jira tickets in progress.
            </p>
            <p className="text-xs text-gray-400 mt-6">
              Made by Thang Uong
            </p>
          </div>
        )}

        {activeTab === 'reminder' && (
          <>
            {/* Jira Section */}
            <fieldset>
              <legend className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Jira
              </legend>
              <ConnectCard
                label="Jira"
                accentColor="#1558BC"
                connected={!!config.jira.accessToken}
                displayName={config.jira.userDisplayName}
                authorizing={authorizingJira}
                error={jiraError}
                onAuthorize={handleAuthorizeJira}
                onDisconnect={handleDisconnectJira}
              />
            </fieldset>

            {/* Harvest Section */}
            <fieldset>
              <legend className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Harvest
              </legend>
              <ConnectCard
                label="Harvest"
                accentColor="#F27A20"
                connected={!!config.harvest.accessToken}
                displayName={config.harvest.userDisplayName}
                authorizing={authorizingHarvest}
                error={harvestError}
                onAuthorize={handleAuthorizeHarvest}
                onDisconnect={handleDisconnectHarvest}
              />
            </fieldset>

            {/* Schedule Section */}
            <fieldset>
              <legend className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                Schedule
              </legend>
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <label className="text-sm text-gray-600 w-24">Work hours</label>
                  <input
                    type="time"
                    value={`${String(config.schedule.workStartHour).padStart(2, '0')}:${String(config.schedule.workStartMinute).padStart(2, '0')}`}
                    onChange={(e) => {
                      if (!e.target.value) return
                      const [h, m] = e.target.value.split(':').map(Number)
                      if (isNaN(h) || isNaN(m)) return
                      updateSchedule('workStartHour', h)
                      updateSchedule('workStartMinute', m)
                      setErrors((prev) => ({ ...prev, 'schedule.workHours': '' }))
                    }}
                    className={`text-sm border rounded-md px-2 py-1 focus:outline-none focus:ring-2 ${
                      errors['schedule.workHours'] ? 'border-red-400 focus:ring-red-300' : 'border-gray-300 focus:ring-[#1558BC]'
                    }`}
                  />
                  <span className="text-gray-400">to</span>
                  <input
                    type="time"
                    value={`${String(config.schedule.workEndHour).padStart(2, '0')}:${String(config.schedule.workEndMinute).padStart(2, '0')}`}
                    onChange={(e) => {
                      if (!e.target.value) return
                      const [h, m] = e.target.value.split(':').map(Number)
                      if (isNaN(h) || isNaN(m)) return
                      updateSchedule('workEndHour', h)
                      updateSchedule('workEndMinute', m)
                      setErrors((prev) => ({ ...prev, 'schedule.workHours': '' }))
                    }}
                    className={`text-sm border rounded-md px-2 py-1 focus:outline-none focus:ring-2 ${
                      errors['schedule.workHours'] ? 'border-red-400 focus:ring-red-300' : 'border-gray-300 focus:ring-[#1558BC]'
                    }`}
                  />
                  {errors['schedule.workHours'] && (
                    <div className="relative group">
                      <svg className="w-4 h-4 text-red-500 cursor-pointer" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <div className="absolute bottom-full right-0 mb-1.5 hidden group-hover:block whitespace-nowrap bg-red-600 text-white text-xs rounded px-2 py-1 shadow-lg">
                        {errors['schedule.workHours']}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-sm text-gray-600 w-24">Work days</label>
                  <div className="flex gap-1">
                    {dayLabels.map((label, i) => (
                      <button
                        key={label}
                        onClick={() => { toggleDay(i); setErrors((prev) => ({ ...prev, 'schedule.workDays': '' })) }}
                        className={`w-8 h-8 rounded-full text-xs font-medium transition-colors ${
                          config.schedule.workDays.includes(i)
                            ? 'bg-[#1558BC] text-white'
                            : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                        }`}
                      >
                        {label.charAt(0)}
                      </button>
                    ))}
                  </div>
                  {errors['schedule.workDays'] && (
                    <div className="relative group">
                      <svg className="w-4 h-4 text-red-500 cursor-pointer" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <div className="absolute bottom-full right-0 mb-1.5 hidden group-hover:block whitespace-nowrap bg-red-600 text-white text-xs rounded px-2 py-1 shadow-lg">
                        {errors['schedule.workDays']}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-sm text-gray-600 w-24">Check every</label>
                  <input
                    type="number"
                    min="5"
                    max="240"
                    value={config.schedule.checkPeriodMinutes}
                    onChange={(e) => {
                      updateSchedule('checkPeriodMinutes', Number(e.target.value))
                      setErrors((prev) => ({ ...prev, 'schedule.checkPeriod': '' }))
                    }}
                    className={`w-20 text-sm border rounded-md px-2 py-1 focus:outline-none focus:ring-2 ${
                      errors['schedule.checkPeriod'] ? 'border-red-400 focus:ring-red-300' : 'border-gray-300 focus:ring-[#1558BC]'
                    }`}
                  />
                  <span className="text-sm text-gray-500">minutes</span>
                  {errors['schedule.checkPeriod'] && (
                    <div className="relative group">
                      <svg className="w-4 h-4 text-red-500 cursor-pointer" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <div className="absolute bottom-full right-0 mb-1.5 hidden group-hover:block whitespace-nowrap bg-red-600 text-white text-xs rounded px-2 py-1 shadow-lg">
                        {errors['schedule.checkPeriod']}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </fieldset>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-2 px-4 py-2.5 bg-gray-50 border-t border-gray-100">
        {saved && (
          <span className="text-xs text-[#1558BC] mr-auto">Settings saved!</span>
        )}
        <button
          onClick={handleClose}
          className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-800 hover:bg-gray-200 rounded-md transition-colors"
        >
          Close
        </button>
        {activeTab === 'reminder' && (
          <button
            onClick={handleSave}
            disabled={saving || !isDirty}
            className="px-4 py-1.5 text-sm bg-[#1558BC] text-white rounded-md hover:bg-[#0f4a9e] disabled:opacity-50 transition-colors font-medium"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        )}
      </div>
    </div>
  )
}
