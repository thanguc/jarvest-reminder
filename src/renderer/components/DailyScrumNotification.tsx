import { useState, useEffect, useRef, Fragment, type KeyboardEvent } from 'react'
import { AppConfig, HarvestProjectAssignment } from '../../shared/types'
import NotificationShell from './NotificationShell'
import { ArrowRightIcon, CalendarIcon, CheckIcon, LoaderIcon, PlusIcon, SearchIcon } from './Icons'
import { AlertSlot, Banner, Button, CloseButton, FieldLabel, LoadingRow } from './ui'
import { useFloatingList } from './useFloatingList'

function todayString(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function isWorkday(dateStr: string, workDays: number[]): boolean {
  const [y, m, d] = dateStr.split('-').map(Number)
  return workDays.includes(new Date(y, m - 1, d).getDay())
}

function formatDateDisplay(dateStr: string): string {
  const [y, m, d] = dateStr.split('-')
  if (!y || !m || !d) return dateStr
  return `${d}/${m}/${y}`
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// Day of week (0 = Sunday) of a complete, valid dd/MM/yyyy text, or null while it is
// still being typed or invalid, so the chip never shows a stale day.
function weekdayOfText(text: string): number | null {
  const match = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (!match) return null
  const [, d, m, y] = match.map(Number)
  const date = new Date(y, m - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null
  return date.getDay()
}

const CLOSE_DELAY_SECONDS = 5
// Room above the shell for the search list to open upward (see useFloatingList).
const SEARCH_LIST_RESERVE = 150

type Step = 1 | 2 | 3 | 4

// ── Breadcrumb ────────────────────────────────────────────────────────────────

function Breadcrumb({
  items,
  onNavigate,
  disabled
}: {
  items: { label: string; step: Step }[]
  onNavigate: (step: Step) => void
  disabled: boolean
}): JSX.Element {
  return (
    <div className="text-xs leading-relaxed">
      {items.map((item, idx) => (
        <Fragment key={item.step}>
          {idx > 0 && <span className="mx-1 text-base text-slate-500 select-none">›</span>}
          {/* An inline span (not a <button>, which is inline-block) so a long label wraps across lines. */}
          <span
            role="button"
            tabIndex={disabled ? -1 : 0}
            aria-disabled={disabled}
            onClick={() => !disabled && onNavigate(item.step)}
            onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !disabled) onNavigate(item.step) }}
            className={`text-[13px] ${disabled ? 'text-slate-400 cursor-default' : 'text-[#1558BC] hover:underline cursor-pointer'}`}
          >
            {item.label}
          </span>
        </Fragment>
      ))}
    </div>
  )
}

// ── Searchable dropdown ───────────────────────────────────────────────────────
//
// The list is hidden until the input is focused. It is rendered as
// position:fixed (useFloatingList) so it escapes the shell's overflow:hidden
// and can overlay the header, the action bar, or anything else.

function SearchDropdown({
  search,
  onSearchChange,
  items,
  selectedId,
  onSelect,
  searchPlaceholder,
  emptyText,
  autoFocus
}: {
  search: string
  onSearchChange: (v: string) => void
  items: { id: number; name: string }[]
  selectedId: number | null
  onSelect: (id: number) => void
  searchPlaceholder: string
  emptyText: string
  autoFocus?: boolean
}): JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const listStyle = useFloatingList(inputRef, isOpen, items.length)

  // Auto-focus when step becomes active
  useEffect(() => {
    if (autoFocus) {
      const t = setTimeout(() => inputRef.current?.focus(), 30)
      return () => clearTimeout(t)
    }
    return undefined
  }, [autoFocus])

  const openList = (): void => setIsOpen(true)

  const closeList = (): void => {
    setTimeout(() => setIsOpen(false), 150)
  }

  return (
    <div>
      <div className="relative">
        <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-[15px] h-[15px] text-slate-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          onFocus={openList}
          onBlur={closeList}
          placeholder={searchPlaceholder}
          className="w-full h-9 text-[13px] text-slate-900 placeholder:text-slate-400 border border-slate-200 rounded-lg pl-8 pr-2.5 bg-white focus:outline-none focus:border-[#1558BC] focus:ring-1 focus:ring-[#1558BC]"
        />
      </div>
      {isOpen && (
        <ul
          style={listStyle}
          className="p-1 bg-white border border-slate-200 rounded-lg shadow-[0_6px_16px_rgba(15,23,42,0.12)] overflow-y-auto"
        >
          {items.length === 0 ? (
            <li className="px-2 py-[7px] text-[13px] text-slate-400 italic">{emptyText}</li>
          ) : (
            items.map((item) => {
              const isSelected = item.id === selectedId
              return (
                <li
                  key={item.id}
                  title={item.name}
                  onMouseDown={(e) => { e.preventDefault(); onSelect(item.id) }}
                  className={`flex items-center gap-2 px-2 py-[7px] rounded-md text-[13px] cursor-pointer ${
                    isSelected ? 'bg-[#1558BC]/[0.06] text-[#1558BC] font-medium' : 'text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex-1 min-w-0 truncate">{item.name}</span>
                  {isSelected && <CheckIcon className="w-3.5 h-3.5 text-[#1558BC]" />}
                </li>
              )
            })
          )}
        </ul>
      )}
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

export default function DailyScrumNotification(): JSX.Element {
  const [assignments, setAssignments] = useState<HarvestProjectAssignment[]>([])
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [step, setStep] = useState<Step>(1)

  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null)
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null)
  const [notes, setNotes] = useState('')
  const [minutes, setMinutes] = useState<number | null>(null)
  const [selectedDate, setSelectedDate] = useState(todayString())
  const [dateText, setDateText] = useState(() => formatDateDisplay(todayString()))

  const [projectSearch, setProjectSearch] = useState('')
  const [taskSearch, setTaskSearch] = useState('')
  const [dateError, setDateError] = useState('')
  const [minutesError, setMinutesError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [closeCountdown, setCloseCountdown] = useState<number | null>(null)

  const minutesRef = useRef<HTMLInputElement>(null)
  const hiddenDateRef = useRef<HTMLInputElement>(null)
  const dateInputRef = useRef<HTMLInputElement>(null)
  const closeCountdownRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Load projects + prefs + config; jump to step 4 if both project & task are already saved
  useEffect(() => {
    const init = async (): Promise<void> => {
      try {
        const [projectAssignments, prefs, appConfig] = await Promise.all([
          window.jarvest.getHarvestProjects(),
          window.jarvest.getDailyScrumPrefs(),
          window.jarvest.getConfig()
        ])
        setAssignments(projectAssignments)
        setConfig(appConfig)
        if (prefs.projectId !== null) setSelectedProjectId(prefs.projectId)
        if (prefs.taskId !== null) setSelectedTaskId(prefs.taskId)
        if (prefs.notes) setNotes(prefs.notes)
        if (prefs.projectId !== null && prefs.taskId !== null) {
          setStep(4)
        }
      } catch (err) {
        console.error('Failed to load daily scrum data', err)
      } finally {
        setLoading(false)
      }
    }
    init()
  }, [])

  // Auto-focus minutes input when on step 4
  useEffect(() => {
    if (step === 4 && !loading) {
      const t = setTimeout(() => minutesRef.current?.select(), 30)
      return () => clearTimeout(t)
    }
    return undefined
  }, [step, loading])

  // Derived
  const selectedProject = assignments.find((a) => a.project.id === selectedProjectId)
  const selectedTask = selectedProject?.task_assignments.find((ta) => ta.task.id === selectedTaskId)?.task

  const projectOptions = assignments.map((a) => ({ id: a.project.id, name: a.project.name }))
  const taskOptions = selectedProject?.task_assignments.map((ta) => ({ id: ta.task.id, name: ta.task.name })) ?? []

  const filteredProjects = projectSearch.trim()
    ? projectOptions.filter((p) => p.name.toLowerCase().includes(projectSearch.toLowerCase()))
    : projectOptions

  const filteredTasks = taskSearch.trim()
    ? taskOptions.filter((t) => t.name.toLowerCase().includes(taskSearch.toLowerCase()))
    : taskOptions

  // Handlers
  const handleProjectSelect = (id: number): void => {
    if (id !== selectedProjectId) {
      setSelectedProjectId(id)
      setSelectedTaskId(null)
    }
    setProjectSearch('')
    setStep(2)
  }

  const handleTaskSelect = (id: number): void => {
    setSelectedTaskId(id)
    setTaskSearch('')
    setStep(3)
  }

  const handleNavigate = (targetStep: Step): void => setStep(targetStep)

  const handleDateTextChange = (val: string): void => {
    setDateText(val)
    const match = val.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
    if (match) {
      const d = match[1].padStart(2, '0')
      const m = match[2].padStart(2, '0')
      const y = match[3]
      const parsed = new Date(Number(y), Number(m) - 1, Number(d))
      const valid = !isNaN(parsed.getTime())
        && parsed.getDate() === Number(d)
        && parsed.getMonth() === Number(m) - 1
      if (valid) {
        setSelectedDate(`${y}-${m}-${d}`)
        setDateError('')
      } else {
        setDateError('Invalid date')
      }
    } else {
      setDateError('')
    }
  }

  const handlePickerChange = (val: string): void => {
    const date = val || todayString()
    setSelectedDate(date)
    setDateText(formatDateDisplay(date))
    setDateError('')
  }

  const startCloseCountdown = (): void => {
    let remaining = CLOSE_DELAY_SECONDS
    setCloseCountdown(remaining)
    closeCountdownRef.current = setInterval(() => {
      remaining -= 1
      if (remaining <= 0) {
        if (closeCountdownRef.current) clearInterval(closeCountdownRef.current)
        window.jarvest.dismiss()
      } else {
        setCloseCountdown(remaining)
      }
    }, 1000)
  }

  const handleSave = async (): Promise<void> => {
    if (minutes === null || minutes <= 1) {
      setMinutesError('Time spent must be greater than 1 minute')
      return
    }
    setSaving(true)
    setSaveError('')
    try {
      await window.jarvest.logDailyScrum(selectedProjectId!, selectedTaskId!, minutes / 60, notes, selectedDate)
      await window.jarvest.saveDailyScrumPrefs({ projectId: selectedProjectId, taskId: selectedTaskId, notes })
      setSaved(true)
      startCloseCountdown()
    } catch (err) {
      // Electron prefixes errors thrown in ipcMain.handle with
      // "Error invoking remote method '<channel>': Error: " — strip it.
      const message = err instanceof Error
        ? err.message.replace(/^Error invoking remote method '[^']*':\s*(\w*Error:\s*)?/, '')
        : ''
      setSaveError(message || 'Failed to log entry')
      setSaving(false)
    }
  }

  // Keep project/task/notes and the date; start a fresh entry with a new time.
  const handleLogAnother = (): void => {
    if (closeCountdownRef.current) clearInterval(closeCountdownRef.current)
    setCloseCountdown(null)
    setSaved(false)
    setSaving(false)
    setSaveError('')
    setMinutes(null)
    setMinutesError('')
    setTimeout(() => minutesRef.current?.focus(), 30)
  }

  // Enter in any step-4 field saves the entry.
  const handleEnterToSave = (e: KeyboardEvent): void => {
    if (e.key !== 'Enter' || isFormDisabled) return
    e.preventDefault()
    handleSave()
  }

  const handleClose = (): void => {
    if (closeCountdownRef.current) clearInterval(closeCountdownRef.current)
    window.jarvest.dismiss()
  }

  const isFormDisabled = saving || saved
  const notWorkday = !!config && !isWorkday(selectedDate, config.schedule.workDays)
  const typedWeekday = weekdayOfText(dateText)
  const typedIsWorkday = typedWeekday !== null && (!config || config.schedule.workDays.includes(typedWeekday))

  // Breadcrumb items — one per completed step before the current one
  const breadcrumbItems: { label: string; step: Step }[] = []
  if (step >= 2 && selectedProject) {
    breadcrumbItems.push({ label: selectedProject.project.name, step: 1 })
  }
  if (step >= 3 && selectedTask) {
    breadcrumbItems.push({ label: selectedTask.name, step: 2 })
  }
  if (step >= 4) {
    breadcrumbItems.push({ label: notes.trim() || 'No notes', step: 3 })
  }

  const fieldBox = (hasError: boolean): string =>
    `relative flex items-center h-9 rounded-lg border ${
      hasError
        ? 'border-red-500 bg-white'
        : isFormDisabled
          ? 'border-slate-200 bg-slate-50'
          : 'border-slate-200 bg-white focus-within:border-[#1558BC] focus-within:ring-1 focus-within:ring-[#1558BC]'
    }`
  const inputClass =
    'flex-1 min-w-0 h-full bg-transparent text-[13px] text-slate-900 focus:outline-none disabled:text-slate-400 disabled:cursor-not-allowed'

  return (
    <NotificationShell
      title="Log daily scrum"
      topReserve={step <= 2 ? SEARCH_LIST_RESERVE : 0}
      actions={
        <>
          <CloseButton onClick={handleClose} countdown={closeCountdown} />
          {step === 3 && (
            <Button variant="primary" onClick={() => setStep(4)}>
              Next
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Button>
          )}
          {step === 4 && saved && (
            <Button variant="primary" onClick={handleLogAnother}>
              <PlusIcon className="w-3.5 h-3.5" />
              Log another
            </Button>
          )}
          {step === 4 && !saved && (
            <Button variant="primary" onClick={handleSave} disabled={isFormDisabled}>
              {saving ? <LoaderIcon className="w-3.5 h-3.5" /> : <CheckIcon className="w-3.5 h-3.5" />}
              {saving ? 'Saving…' : 'Save Entry'}
            </Button>
          )}
        </>
      }
    >
      {loading ? (
        <LoadingRow>Loading projects…</LoadingRow>
      ) : (
        <>
          {breadcrumbItems.length > 0 && (
            <Breadcrumb items={breadcrumbItems} onNavigate={handleNavigate} disabled={isFormDisabled} />
          )}

          {step === 1 && (
            <div>
              <FieldLabel>Project</FieldLabel>
              <SearchDropdown
                search={projectSearch}
                onSearchChange={setProjectSearch}
                items={filteredProjects}
                selectedId={selectedProjectId}
                onSelect={handleProjectSelect}
                searchPlaceholder="Search projects…"
                emptyText="No projects found"
              />
            </div>
          )}

          {step === 2 && (
            <div>
              <FieldLabel>Task</FieldLabel>
              <SearchDropdown
                search={taskSearch}
                onSearchChange={setTaskSearch}
                items={filteredTasks}
                selectedId={selectedTaskId}
                onSelect={handleTaskSelect}
                searchPlaceholder="Search tasks…"
                emptyText="No tasks found"
              />
            </div>
          )}

          {step === 3 && (
            <div>
              <FieldLabel hint="(optional)">Notes</FieldLabel>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add a note for this scrum entry…"
                rows={3}
                className="w-full text-[13px] text-slate-900 placeholder:text-slate-400 border border-slate-200 rounded-lg px-2.5 py-2 bg-white focus:outline-none focus:border-[#1558BC] focus:ring-1 focus:ring-[#1558BC] resize-none"
              />
            </div>
          )}

          {step === 4 && (
            <>
              <div className="flex gap-3" onKeyDown={handleEnterToSave}>
                {/* Date field */}
                <div className="flex-1 min-w-0">
                  <FieldLabel>Date</FieldLabel>
                  <div className={`gap-2 px-2.5 ${fieldBox(!!dateError)}`}>
                    {typedWeekday !== null && (
                      <span
                        // Clicking the chip puts the caret in the date input, as if it were part of it.
                        onMouseDown={(e) => { e.preventDefault(); dateInputRef.current?.focus() }}
                        className={`shrink-0 w-8 text-center py-[3px] rounded-[5px] text-[11px] font-semibold leading-none select-none cursor-text ${
                          isFormDisabled
                            ? 'bg-slate-100 text-slate-400'
                            : typedIsWorkday
                              ? 'bg-[#1558BC]/[0.08] text-[#1558BC]'
                              : 'bg-[#D97706]/[0.08] text-[#D97706]'
                        }`}
                      >
                        {WEEKDAY_LABELS[typedWeekday]}
                      </span>
                    )}
                    <input
                      ref={dateInputRef}
                      type="text"
                      value={dateText}
                      onChange={(e) => handleDateTextChange(e.target.value)}
                      onBlur={() => {
                        const match = dateText.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
                        if (!match) setDateText(formatDateDisplay(selectedDate))
                      }}
                      placeholder="dd/MM/yyyy"
                      disabled={isFormDisabled}
                      className={inputClass}
                    />
                    <AlertSlot error={dateError || undefined} warning={notWorkday ? 'This date is not a work day' : undefined} />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => hiddenDateRef.current?.showPicker?.()}
                      disabled={isFormDisabled}
                      className="shrink-0 text-slate-500 hover:text-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed"
                      aria-label="Pick a date"
                    >
                      <CalendarIcon className="w-[15px] h-[15px]" />
                    </button>
                    {/* Hidden native date input — provides the picker popup */}
                    <input
                      ref={hiddenDateRef}
                      type="date"
                      value={selectedDate}
                      onChange={(e) => handlePickerChange(e.target.value)}
                      tabIndex={-1}
                      className="absolute opacity-0 bottom-0 right-0 w-8 h-full pointer-events-none"
                    />
                  </div>
                </div>

                {/* Time spent field. The border sits on the wrapper (outside the suffix's
                    background), so it renders with one even width all the way round. */}
                <div className="flex-1 min-w-0">
                  <FieldLabel>Spent time</FieldLabel>
                  <div className={`pl-2.5 gap-2 ${fieldBox(!!minutesError)}`}>
                    <input
                      ref={minutesRef}
                      type="number"
                      min={0}
                      value={minutes ?? ''}
                      onChange={(e) => {
                        setMinutes(e.target.value === '' ? null : Math.max(0, parseInt(e.target.value, 10) || 0))
                        setMinutesError('')
                      }}
                      disabled={isFormDisabled}
                      className={`${inputClass} [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
                    />
                    <AlertSlot error={minutesError || undefined} />
                    <span className="self-stretch flex items-center px-2.5 text-xs text-slate-500 bg-slate-50 border-l border-slate-200 rounded-r-[7px] select-none">
                      min
                    </span>
                  </div>
                </div>
              </div>
              {saved && selectedProject && selectedTask && (
                <Banner tone="success">
                  Logged {minutes}m to <strong>{selectedProject.project.name}</strong> / <strong>{selectedTask.name}</strong>
                </Banner>
              )}
              {saveError && <Banner tone="error">{saveError}</Banner>}
            </>
          )}
        </>
      )}
    </NotificationShell>
  )
}
