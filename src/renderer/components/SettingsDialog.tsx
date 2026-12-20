import { useState, useEffect, useRef, type ReactNode } from 'react'
import { AppConfig, DEFAULT_CONFIG, UpdateInfo } from '../../shared/types'
import Logo from './Logo'
import ExternalLinkIcon from './ExternalLinkIcon'
import { AlertSlot, HoverTooltip } from './ui'
import {
  ArrowDownToLineIcon,
  BellIcon,
  CheckIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CloseIcon,
  DownloadIcon,
  InfoIcon,
  KanbanIcon,
  LoaderIcon,
  MinusIcon,
  PlayIcon,
  PlusIcon,
  PowerIcon,
  RotateCwIcon,
  SendIcon,
  SlidersIcon,
  SquareIcon,
  TimerIcon,
  TriangleAlertIcon,
  ClockIcon,
  UnplugIcon
} from './Icons'

const BLUE = '#1558BC'
const ORANGE = '#F27A20'
const MIN_CHECK_PERIOD = 5
const MAX_CHECK_PERIOD = 240
const CHECK_PERIOD_STEP = 5

function renderMarkdown(markdown: string): string {
  const lines = markdown.trim().split('\n')
  const html: string[] = []
  let inList = false

  const inlineFormat = (text: string): string =>
    text
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code class="bg-slate-100 px-0.5 rounded text-[10px]">$1</code>')
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="#" class="text-[#1558BC] hover:underline" onclick="event.preventDefault()">$1</a>')

  for (const raw of lines) {
    const line = raw.trimEnd()

    if (/^#{1,6}\s/.test(line)) {
      if (inList) { html.push('</ul>'); inList = false }
      const level = line.match(/^(#+)/)?.[1].length ?? 2
      const text = line.replace(/^#+\s*/, '')
      const tag = level <= 2 ? 'h3' : 'h4'
      const cls = level <= 2
        ? 'text-xs font-semibold text-slate-700 mt-2 mb-1'
        : 'text-xs font-medium text-slate-600 mt-1.5 mb-1'
      html.push(`<${tag} class="${cls}">${inlineFormat(text)}</${tag}>`)
    } else if (/^[-*]\s/.test(line)) {
      if (!inList) { html.push('<ul class="list-disc pl-4 space-y-1.5 marker:text-[#F27A20]">'); inList = true }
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

function SectionLabel({ children }: { children: ReactNode }): JSX.Element {
  return (
    <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em] mb-2">{children}</p>
  )
}

function Switch({
  checked,
  onChange,
  label,
  small = false
}: {
  checked: boolean
  onChange: () => void
  label: string
  small?: boolean
}): JSX.Element {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative inline-flex shrink-0 items-center rounded-full p-[3px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1558BC] focus-visible:ring-offset-1 ${
        small ? 'w-[34px] h-5' : 'w-[38px] h-[22px]'
      } ${checked ? 'bg-[#1558BC]' : 'bg-slate-300'}`}
    >
      <span
        className={`pointer-events-none inline-block rounded-full bg-white shadow transform transition-transform ${
          small ? 'w-3.5 h-3.5' : 'w-4 h-4'
        } ${checked ? (small ? 'translate-x-3.5' : 'translate-x-4') : 'translate-x-0'}`}
      />
    </button>
  )
}

function IconTile({ color, children }: { color: string; children: ReactNode }): JSX.Element {
  return (
    <div
      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
      style={{ backgroundColor: `${color}1A`, color }}
    >
      {children}
    </div>
  )
}

// Hover tooltip shown above its `group` parent, right-aligned with it.
// Native time input with the browser's picker indicator replaced by our own clock icon,
// so both fields render an identical icon regardless of platform styling.
function TimeField({
  value,
  onChange,
  hasError,
  label
}: {
  value: string
  onChange: (value: string) => void
  hasError: boolean
  label: string
}): JSX.Element {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="relative w-[124px] h-8 shrink-0">
      <input
        ref={ref}
        type="time"
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full h-full pl-2.5 pr-8 text-[13px] font-medium border rounded-[7px] bg-white focus:outline-none focus:ring-2 focus:ring-[#1558BC]/40 [&::-webkit-calendar-picker-indicator]:hidden ${fieldBorder(hasError)}`}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Pick ${label.toLowerCase()}`}
        onClick={() => ref.current?.showPicker?.()}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
      >
        <ClockIcon className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}

interface ConnectRowProps {
  label: string
  accentColor: string
  icon: ReactNode
  connected: boolean
  displayName: string
  authorizing: boolean
  error: string
  onAuthorize: () => void
  onDisconnect: () => void
}

function ConnectRow({
  label,
  accentColor,
  icon,
  connected,
  displayName,
  authorizing,
  error,
  onAuthorize,
  onDisconnect
}: ConnectRowProps): JSX.Element {
  let subtitle: ReactNode
  if (connected) {
    subtitle = <p className="text-xs text-slate-500 truncate">{displayName}</p>
  } else if (authorizing) {
    subtitle = (
      <p className="text-xs text-slate-500 leading-snug">
        Finish signing in in the browser tab, then come back here.
      </p>
    )
  } else if (error) {
    subtitle = <p className="text-xs text-red-600 leading-snug">{error}</p>
  } else {
    subtitle = <p className="text-xs text-slate-400">Not connected</p>
  }

  return (
    <div className={`flex items-center gap-2.5 px-3 py-2.5 first:rounded-t-[10px] last:rounded-b-[10px] ${error && !connected ? 'bg-red-50/60' : ''}`}>
      <IconTile color={accentColor}>{icon}</IconTile>
      <div className="flex-1 min-w-0 space-y-0.5">
        <div className="flex items-center gap-1.5">
          <p className="text-[13px] font-semibold text-slate-900">{label}</p>
          {connected && (
            <span className="inline-flex items-center gap-1 rounded-full bg-green-600/10 px-1.5 py-0.5 text-[10px] font-semibold text-green-600">
              <span className="w-1.5 h-1.5 rounded-full bg-green-600" />
              Connected
            </span>
          )}
        </div>
        {subtitle}
      </div>
      {connected ? (
        <div className="relative group shrink-0">
          <button
            onClick={onDisconnect}
            aria-label={`Disconnect ${label}`}
            className="w-7 h-7 flex items-center justify-center rounded-[7px] text-red-600 border border-red-200 bg-red-50 hover:bg-red-100 hover:border-red-300 transition-colors"
          >
            <UnplugIcon className="w-[15px] h-[15px]" />
          </button>
          <HoverTooltip text="Disconnect" tone="neutral" />
        </div>
      ) : (
        <button
          onClick={onAuthorize}
          disabled={authorizing}
          style={{ backgroundColor: accentColor }}
          className="shrink-0 flex items-center gap-1.5 text-xs text-white px-2.5 py-1.5 rounded-[7px] hover:opacity-90 disabled:opacity-60 transition-opacity font-semibold"
        >
          {authorizing ? <LoaderIcon className="w-3.5 h-3.5" /> : null}
          {authorizing ? 'Waiting…' : `Authorize ${label}`}
          {authorizing ? null : <ExternalLinkIcon className="w-3 h-3" />}
        </button>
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

const TABS: ReadonlyArray<readonly [Tab, string, (p: { className?: string }) => JSX.Element]> = [
  ['reminder', 'Reminder', BellIcon],
  ['general', 'General', SlidersIcon],
  ['about', 'About', InfoIcon]
]

const fieldBorder = (hasError: boolean): string =>
  hasError ? 'border-red-400 border-[1.5px]' : 'border-slate-300'

export default function SettingsDialog(): JSX.Element {
  const [activeTab, setActiveTab] = useState<Tab>(getInitialTab)
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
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
    forceDirty ||
    JSON.stringify(config.schedule) !== JSON.stringify(savedConfig.current.schedule) ||
    JSON.stringify(config.automation) !== JSON.stringify(savedConfig.current.automation)
  const hasErrors = Object.values(errors).some(Boolean)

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
    if (config.schedule.checkPeriodMinutes < MIN_CHECK_PERIOD || config.schedule.checkPeriodMinutes > MAX_CHECK_PERIOD) {
      e['schedule.checkPeriod'] = `Must be between ${MIN_CHECK_PERIOD} and ${MAX_CHECK_PERIOD} minutes`
    }
    setSaved(false)
    setSaveFailed(false)
    if (Object.keys(e).length > 0) {
      setErrors(e)
      setForceDirty(true)
      return
    }
    setErrors({})
    setForceDirty(false)
    setSaving(true)
    try {
      await window.jarvest.saveConfig(config)
      savedConfig.current = config
      setSaved(true)
    } catch (err) {
      console.log('[settings] save failed', err)
      setSaveFailed(true)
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
    setSaveFailed(false)
  }

  const clearError = (key: string): void => setErrors((prev) => ({ ...prev, [key]: '' }))

  const toggleAutomation = (key: keyof AppConfig['automation']): void => {
    setConfig((prev) => ({ ...prev, automation: { ...prev.automation, [key]: !prev.automation[key] } }))
    setSaved(false)
    setSaveFailed(false)
  }

  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const automationRows: ReadonlyArray<{
    key: keyof AppConfig['automation']
    title: string
    Icon: (p: { className?: string }) => JSX.Element
  }> = [
    { key: 'autoStart', title: 'Auto-start timer', Icon: PlayIcon },
    { key: 'autoStop', title: 'Auto-stop timer', Icon: SquareIcon },
    { key: 'autoSubmit', title: 'Auto-submit timesheet', Icon: SendIcon }
  ]
  // Weeks start on Monday in the UI; values stay JS getDay() numbers (0 = Sunday).
  const weekOrder = [1, 2, 3, 4, 5, 6, 0]

  const toggleDay = (day: number): void => {
    const current = config.schedule.workDays
    if (current.includes(day)) {
      updateSchedule('workDays', current.filter((d) => d !== day))
    } else {
      updateSchedule('workDays', [...current, day].sort())
    }
  }

  // Functional update so it stays correct when called repeatedly from the hold-to-repeat timer.
  const stepCheckPeriod = (delta: number): void => {
    setConfig((prev) => {
      const current = Number(prev.schedule.checkPeriodMinutes) || MIN_CHECK_PERIOD
      const next = Math.min(MAX_CHECK_PERIOD, Math.max(MIN_CHECK_PERIOD, current + delta))
      return { ...prev, schedule: { ...prev.schedule, checkPeriodMinutes: next } }
    })
    setSaved(false)
    setSaveFailed(false)
    clearError('schedule.checkPeriod')
  }

  // Press and hold − / + to keep stepping: one step immediately, repeat after a short delay.
  const repeatTimer = useRef<{ delay?: ReturnType<typeof setTimeout>; interval?: ReturnType<typeof setInterval> }>({})
  const stopRepeat = (): void => {
    clearTimeout(repeatTimer.current.delay)
    clearInterval(repeatTimer.current.interval)
    repeatTimer.current = {}
  }
  const startRepeat = (delta: number): void => {
    stopRepeat()
    stepCheckPeriod(delta)
    repeatTimer.current.delay = setTimeout(() => {
      repeatTimer.current.interval = setInterval(() => stepCheckPeriod(delta), 80)
    }, 400)
  }
  useEffect(() => stopRepeat, [])
  const stepperHandlers = (delta: number): React.ButtonHTMLAttributes<HTMLButtonElement> => ({
    onPointerDown: (e) => { if (e.button === 0) startRepeat(delta) },
    onPointerUp: stopRepeat,
    onPointerLeave: stopRepeat,
    onPointerCancel: stopRepeat,
    // Keyboard activation (Enter/Space) fires click with detail 0; pointer clicks are already handled.
    onClick: (e) => { if (e.detail === 0) stepCheckPeriod(delta) }
  })

  const setTime = (which: 'Start' | 'End', value: string): void => {
    if (!value) return
    const [h, m] = value.split(':').map(Number)
    if (isNaN(h) || isNaN(m)) return
    updateSchedule(`work${which}Hour`, h)
    updateSchedule(`work${which}Minute`, m)
    clearError('schedule.workHours')
  }

  const pad = (n: number): string => String(n).padStart(2, '0')
  const currentVersion = updateInfo?.currentVersion ?? '...'
  const isLatest = updateInfo?.status === 'idle' && !updateInfo.availableVersion

  if (loading) {
    return (
      <div className="bg-white rounded-[10px] shadow-2xl border border-slate-200 flex items-center justify-center h-full">
        <LoaderIcon className="h-6 w-6 text-[#1558BC]" />
      </div>
    )
  }

  // ── Update card content per status ──
  const renderUpdateRow = (): JSX.Element => {
    const outlineBtn = 'shrink-0 text-xs font-semibold text-[#1558BC] bg-white border border-slate-200 px-3 py-1.5 rounded-[7px] hover:bg-slate-50 transition-colors'
    let tile: JSX.Element
    let title: string
    let sub: ReactNode
    let action: JSX.Element | null = null

    switch (updateInfo?.status) {
      case 'checking':
        tile = <IconTile color={BLUE}><LoaderIcon className="w-4 h-4" /></IconTile>
        title = 'Checking for updates…'
        sub = <p className="text-xs text-slate-500">You're on v{currentVersion}</p>
        break
      case 'downloading':
        tile = <IconTile color={ORANGE}><DownloadIcon className="w-4 h-4" /></IconTile>
        title = `Downloading ${updateInfo.availableVersion ? `v${updateInfo.availableVersion}` : 'update'}…`
        sub = (
          <>
            <p className="text-xs text-slate-500">{Math.round(updateInfo.downloadProgress)}%</p>
            <div className="w-full bg-slate-200 rounded-full h-[5px] mt-1">
              <div
                className="h-[5px] rounded-full bg-gradient-to-r from-[#F27A20] to-[#1558BC] transition-all"
                style={{ width: `${updateInfo.downloadProgress}%` }}
              />
            </div>
          </>
        )
        break
      case 'ready':
        tile = <IconTile color="#16A34A"><RotateCwIcon className="w-4 h-4" /></IconTile>
        title = `v${updateInfo.availableVersion} is ready`
        sub = <p className="text-xs text-green-600">Restart to apply the update</p>
        action = (
          <button
            onClick={() => window.jarvest.installUpdate()}
            className="shrink-0 text-xs font-semibold text-white bg-green-600 px-3 py-1.5 rounded-[7px] hover:bg-green-700 transition-colors"
          >
            Restart
          </button>
        )
        break
      case 'error':
        tile = <IconTile color="#DC2626"><TriangleAlertIcon className="w-4 h-4" /></IconTile>
        title = 'Update check failed'
        sub = <p className="text-xs text-red-600">{updateInfo.error || 'Something went wrong. Try again later.'}</p>
        action = <button onClick={() => window.jarvest.checkForUpdates()} className={outlineBtn}>Retry</button>
        break
      default:
        if (updateInfo?.availableVersion) {
          tile = <IconTile color={ORANGE}><DownloadIcon className="w-4 h-4" /></IconTile>
          title = `Version ${updateInfo.availableVersion} is available`
          sub = <p className="text-xs text-slate-500">You're on v{currentVersion} · install takes a quick restart</p>
          action = (
            <button
              onClick={() => window.jarvest.checkForUpdates()}
              className="shrink-0 flex items-center gap-1.5 text-xs font-semibold text-white bg-[#1558BC] px-3 py-1.5 rounded-[7px] hover:bg-[#0f4a9e] transition-colors"
            >
              <ArrowDownToLineIcon className="w-3.5 h-3.5" />
              Update
            </button>
          )
        } else {
          tile = <IconTile color="#16A34A"><CircleCheckIcon className="w-4 h-4" /></IconTile>
          title = "You're up to date"
          sub = <p className="text-xs text-slate-500">v{currentVersion} is the latest version</p>
          action = <button onClick={() => window.jarvest.checkForUpdates()} className={outlineBtn}>Check now</button>
        }
    }

    return (
      <div className="flex items-center gap-3 p-3">
        {tile}
        <div className="flex-1 min-w-0 space-y-0.5">
          <p className="text-[13px] font-semibold text-slate-900">{title}</p>
          {sub}
        </div>
        {action}
      </div>
    )
  }

  // ── Footer save status (Reminder tab only) ──
  let footerStatus: JSX.Element | null = null
  if (!saving) {
    if (hasErrors || saveFailed) {
      footerStatus = (
        <span className="flex items-center gap-1.5 text-xs font-medium text-red-600">
          <CircleAlertIcon className="w-3.5 h-3.5" />
          {hasErrors ? 'Some values are invalid. Please check again.' : "Couldn't save settings. Please try again."}
        </span>
      )
    } else if (saved) {
      footerStatus = (
        <span className="flex items-center gap-1.5 text-xs font-medium text-green-600">
          <CircleCheckIcon className="w-3.5 h-3.5" />
          Settings saved
        </span>
      )
    } else if (isDirty) {
      footerStatus = (
        <span className="flex items-center gap-1.5 text-xs font-medium text-[#F27A20]">
          <span className="w-[7px] h-[7px] rounded-full bg-[#F27A20]" />
          Unsaved changes
        </span>
      )
    }
  }

  return (
    <div className="bg-white rounded-[10px] shadow-2xl border border-slate-200 overflow-hidden flex flex-col h-full text-slate-900">
      {/* Header */}
      <div
        className="flex items-center gap-2.5 h-14 pl-4 pr-3 shrink-0 bg-gradient-to-r from-[#F27A20] to-[#1558BC] cursor-move"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <Logo size={30} />
        <div className="flex-1 min-w-0">
          <p className="text-[15px] font-semibold text-white leading-tight">Settings</p>
          <p className="text-[11px] text-white/80 leading-tight mt-px">Jarvest Reminder · v{currentVersion}</p>
        </div>
        <button
          onClick={handleClose}
          className="w-7 h-7 flex items-center justify-center rounded-md text-white bg-white/[0.12] hover:bg-white/25 transition-colors"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <CloseIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="px-4 pt-3 pb-1 shrink-0">
        <div className="flex gap-0.5 p-[3px] rounded-[9px] bg-slate-100">
          {TABS.map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex-1 h-[30px] flex items-center justify-center gap-1.5 rounded-[7px] text-[13px] transition-colors ${
                activeTab === key
                  ? 'bg-white text-[#1558BC] font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.12)]'
                  : 'text-slate-500 font-medium hover:text-slate-700'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 min-h-0 overflow-auto px-4 py-2.5">
        {activeTab === 'reminder' && (
          <div className="space-y-3.5">
            <section>
              <SectionLabel>Connections</SectionLabel>
              <div className="rounded-[10px] border border-slate-200 bg-white divide-y divide-slate-200">
                <ConnectRow
                  label="Jira"
                  accentColor={BLUE}
                  icon={<KanbanIcon className="w-[17px] h-[17px]" />}
                  connected={!!config.jira.accessToken}
                  displayName={config.jira.userDisplayName}
                  authorizing={authorizingJira}
                  error={jiraError}
                  onAuthorize={handleAuthorizeJira}
                  onDisconnect={handleDisconnectJira}
                />
                <ConnectRow
                  label="Harvest"
                  accentColor={ORANGE}
                  icon={<TimerIcon className="w-[17px] h-[17px]" />}
                  connected={!!config.harvest.accessToken}
                  displayName={config.harvest.userDisplayName}
                  authorizing={authorizingHarvest}
                  error={harvestError}
                  onAuthorize={handleAuthorizeHarvest}
                  onDisconnect={handleDisconnectHarvest}
                />
              </div>
            </section>

            <section>
              <SectionLabel>Schedule</SectionLabel>
              <div className="space-y-2">
                <div className="flex items-center gap-2 h-8">
                  <label className="w-[92px] shrink-0 text-[13px] text-slate-700">Work hours</label>
                  <TimeField
                    value={`${pad(config.schedule.workStartHour)}:${pad(config.schedule.workStartMinute)}`}
                    onChange={(v) => setTime('Start', v)}
                    hasError={!!errors['schedule.workHours']}
                    label="Work start time"
                  />
                  <span className="text-slate-400 text-[13px]">→</span>
                  <TimeField
                    value={`${pad(config.schedule.workEndHour)}:${pad(config.schedule.workEndMinute)}`}
                    onChange={(v) => setTime('End', v)}
                    hasError={!!errors['schedule.workHours']}
                    label="Work end time"
                  />
                  <div className="flex-1" />
                  <AlertSlot error={errors['schedule.workHours']} />
                </div>

                <div className="flex items-center gap-2 h-8">
                  <label className="w-[92px] shrink-0 text-[13px] text-slate-700">Work days</label>
                  <div className="flex-1 flex gap-1">
                    {weekOrder.map((i) => {
                      const label = dayLabels[i]
                      const on = config.schedule.workDays.includes(i)
                      return (
                        <button
                          key={label}
                          onClick={() => { toggleDay(i); clearError('schedule.workDays') }}
                          className={`flex-1 h-8 rounded-[7px] text-xs transition-colors ${
                            on
                              ? 'bg-[#1558BC] text-white font-semibold hover:bg-[#0f4a9e]'
                              : 'bg-slate-100 text-slate-400 font-medium hover:bg-slate-200 hover:text-slate-500'
                          }`}
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                  <AlertSlot error={errors['schedule.workDays']} />
                </div>

                <div className="flex items-center gap-2 h-8">
                  <label className="w-[92px] shrink-0 text-[13px] text-slate-700">Check every</label>
                  <div className={`flex items-stretch h-8 border rounded-[7px] overflow-hidden ${fieldBorder(!!errors['schedule.checkPeriod'])}`}>
                    <button
                      {...stepperHandlers(-CHECK_PERIOD_STEP)}
                      className="w-[30px] flex items-center justify-center bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                      aria-label="Decrease"
                    >
                      <MinusIcon className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={MIN_CHECK_PERIOD}
                      max={MAX_CHECK_PERIOD}
                      value={config.schedule.checkPeriodMinutes}
                      onChange={(e) => {
                        updateSchedule('checkPeriodMinutes', Number(e.target.value))
                        clearError('schedule.checkPeriod')
                      }}
                      className="w-11 text-center text-[13px] font-semibold border-x border-slate-300 focus:outline-none focus:bg-blue-50/50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <button
                      {...stepperHandlers(CHECK_PERIOD_STEP)}
                      className="w-[30px] flex items-center justify-center bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                      aria-label="Increase"
                    >
                      <PlusIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="text-[13px] text-slate-500">minutes</span>
                  <div className="flex-1" />
                  <AlertSlot error={errors['schedule.checkPeriod']} />
                </div>
              </div>
            </section>

            <section>
              <SectionLabel>Automation</SectionLabel>
              <div className="rounded-[10px] border border-slate-200 bg-white divide-y divide-slate-200">
                {automationRows.map(({ key, title, Icon }) => {
                  const on = config.automation[key]
                  return (
                    <div key={key} className="flex items-center gap-2.5 h-[38px] px-3">
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${on ? 'text-[#1558BC]' : 'text-slate-400'}`} />
                      <p className={`flex-1 min-w-0 truncate text-[13px] font-semibold ${on ? 'text-slate-900' : 'text-slate-500'}`}>
                        {title}
                      </p>
                      <Switch small checked={on} label={title} onChange={() => toggleAutomation(key)} />
                    </div>
                  )
                })}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'general' && (
          <div className="space-y-3.5">
            <section>
              <SectionLabel>Startup</SectionLabel>
              <div className="rounded-[10px] border border-slate-200 bg-white p-3 flex items-center gap-3">
                <IconTile color={BLUE}><PowerIcon className="w-4 h-4" /></IconTile>
                <div className="flex-1 min-w-0 space-y-[3px]">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[13px] font-semibold text-slate-900">Run on Windows startup</p>
                    <span className="rounded-full bg-[#F27A20]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#C25A0C]">
                      Recommended
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 leading-snug">
                    Keeps Jarvest Reminder running every time you log in, so you never miss a reminder.
                  </p>
                </div>
                <Switch
                  checked={config.runOnStartup}
                  label="Run on Windows startup"
                  onChange={() => {
                    const newValue = !config.runOnStartup
                    setConfig((prev) => ({ ...prev, runOnStartup: newValue }))
                    savedConfig.current = { ...savedConfig.current, runOnStartup: newValue }
                    window.jarvest.setRunOnStartup(newValue)
                  }}
                />
              </div>
            </section>

            <section>
              <SectionLabel>Updates</SectionLabel>
              <div className="rounded-[10px] border border-slate-200 bg-white">
                {renderUpdateRow()}
                {releaseNotes && (
                  <details className="group border-t border-slate-200 p-3">
                    <summary className="flex items-center gap-1.5 cursor-pointer list-none">
                      <ChevronRightIcon className="w-3.5 h-3.5 text-slate-500 transition-transform group-open:rotate-90" />
                      <p className="text-xs font-semibold text-slate-700">What's new in {releaseNotes.version}</p>
                    </summary>
                    <div
                      className="max-h-36 overflow-auto mt-2 pl-5 text-xs text-slate-500 leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: renderMarkdown(releaseNotes.body) }}
                    />
                  </details>
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'about' && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="rounded-xl shadow-[0_8px_20px_rgba(11,79,204,0.25)]">
              <Logo size={64} />
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-3.5">Jarvest Reminder</h2>
            <span className="mt-1.5 rounded-full bg-[#1558BC]/10 px-2 py-[3px] text-[11px] font-semibold text-[#1558BC]">
              v{currentVersion}{isLatest ? ' · latest' : ''}
            </span>
            <p className="text-[13px] text-slate-500 mt-3 max-w-[300px] leading-relaxed">
              Reminds you to log time in Harvest when you have Jira tickets in progress.
            </p>
            <p className="text-[11px] text-slate-400 mt-3.5">Made by Thang Uong</p>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center gap-2 h-14 px-4 shrink-0 bg-slate-50 border-t border-slate-200">
        <div className="flex-1 min-w-0">{activeTab === 'reminder' && footerStatus}</div>
        <button
          onClick={handleClose}
          className="px-3.5 py-[7px] text-[13px] font-medium text-slate-700 bg-white border border-slate-200 rounded-[7px] hover:bg-slate-100 transition-colors"
        >
          Close
        </button>
        {activeTab === 'reminder' && (
          <button
            onClick={handleSave}
            disabled={saving || !isDirty}
            className="flex items-center gap-1.5 px-[18px] py-[7px] text-[13px] font-semibold bg-[#1558BC] text-white rounded-[7px] hover:bg-[#0f4a9e] disabled:opacity-40 disabled:hover:bg-[#1558BC] transition-colors"
          >
            {saving ? <LoaderIcon className="w-3.5 h-3.5" /> : <CheckIcon className="w-3.5 h-3.5" />}
            {saving ? 'Saving…' : 'Save'}
          </button>
        )}
      </div>
    </div>
  )
}
