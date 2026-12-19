import { net } from 'electron'
import { getConfig } from './config'
import { refreshHarvestToken } from './oauth'
import {
  HarvestTimeEntry,
  HarvestPlatformResult,
  HarvestProjectAssignment,
  JiraIssue,
  TimesheetDay,
  TimesheetProject,
  TimesheetStatus,
  TimesheetWeek
} from '../../shared/types'

const BASE_URL = 'https://api.harvestapp.com/v2'
const FETCH_TIMEOUT_MS = 30_000

function getHeaders(): Record<string, string> {
  const config = getConfig()
  return {
    Authorization: `Bearer ${config.harvest.accessToken}`,
    'Harvest-Account-Id': config.harvest.accountId,
    'User-Agent': 'JarvestReminder',
    'Content-Type': 'application/json'
  }
}

async function harvestFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const url = `${BASE_URL}${path}`
  let res = await net.fetch(url, {
    ...options,
    headers: { ...getHeaders(), ...(options.headers as Record<string, string>) },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
  })

  if (res.status === 401) {
    await refreshHarvestToken()
    res = await net.fetch(url, {
      ...options,
      headers: { ...getHeaders(), ...(options.headers as Record<string, string>) },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    })
  }

  return res
}

// Harvest error bodies are JSON like {"message": "..."} (e.g. 422 when the
// day's hours are approved/locked). Surface that message instead of raw JSON.
async function harvestErrorMessage(res: Response, fallback: string): Promise<string> {
  const text = await res.text().catch(() => '')
  try {
    const message = JSON.parse(text)?.message
    if (typeof message === 'string' && message.trim()) return message
  } catch {
    // not JSON — fall through
  }
  return `${fallback} (${res.status})${text ? `: ${text}` : ''}`
}

export async function getRunningTimer(): Promise<HarvestTimeEntry | null> {
  const res = await harvestFetch('/time_entries?is_running=true')
  if (!res.ok) throw new Error(`Harvest API error: ${res.status}`)
  const data = await res.json()
  const entries: HarvestTimeEntry[] = data.time_entries
  return entries.length > 0 ? entries[0] : null
}

export async function getDailyEntries(date: string): Promise<HarvestTimeEntry[]> {
  const res = await harvestFetch(`/time_entries?from=${date}&to=${date}`)
  if (!res.ok) throw new Error(`Harvest API error: ${res.status}`)
  const data = await res.json()
  return data.time_entries
}

export async function getDailyHours(date: string): Promise<number> {
  const entries = await getDailyEntries(date)
  return entries.reduce((sum, e) => sum + e.hours, 0)
}

export async function stopTimer(entryId: number): Promise<void> {
  const res = await harvestFetch(`/time_entries/${entryId}/stop`, { method: 'PATCH' })
  if (!res.ok) throw new Error(`Harvest API error: ${res.status}`)
}

export async function getPlatformSuggestion(
  issue: JiraIssue
): Promise<HarvestPlatformResult> {
  const config = getConfig()
  const domain = config.jira.domain
  const permalink = encodeURIComponent(
    `https://${domain}.atlassian.net/browse/${issue.key}`
  )
  const externalItemId = encodeURIComponent(issue.id)
  const externalItemName = encodeURIComponent(`${issue.key}: ${issue.fields.summary}`)
  const externalGroupId = encodeURIComponent(issue.fields.project.id)
  const externalGroupName = encodeURIComponent(issue.fields.project.name)

  const queryString = [
    `permalink=${permalink}`,
    `external_item_id=${externalItemId}`,
    `external_item_name=${externalItemName}`,
    `external_group_id=${externalGroupId}`,
    `external_group_name=${externalGroupName}`,
    `service=JIRA`,
    `app_name=JIRA`
  ].join('&')

  const res = await harvestFetch(`/platform?${queryString}`)
  if (!res.ok) throw new Error(`Harvest Platform API error: ${res.status}`)
  const data = await res.json()

  return {
    project_id: data.suggested_project_id ?? null,
    task_id: data.suggested_task_id ?? null,
    project_name: null,
    task_name: null
  }
}

export async function startTimerForTicket(issue: JiraIssue): Promise<HarvestTimeEntry> {
  const config = getConfig()
  const domain = config.jira.domain

  const suggestion = await getPlatformSuggestion(issue)

  if (!suggestion.project_id || !suggestion.task_id) {
    throw new Error(
      'No Harvest project/task mapping found for this Jira ticket. ' +
        'Please log time for this project in Harvest first to establish a mapping.'
    )
  }

  const d = new Date()
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const body = {
    project_id: suggestion.project_id,
    task_id: suggestion.task_id,
    spent_date: today,
    notes: `${issue.key}: ${issue.fields.summary}`,
    is_running: true,
    external_reference: {
      id: issue.id,
      group_id: issue.fields.project.id,
      permalink: `https://${domain}.atlassian.net/browse/${issue.key}`,
      service: 'app.asana.com',
      service_icon_url: `https://${domain}.atlassian.net/favicon.ico`
    }
  }

  const res = await harvestFetch('/time_entries', {
    method: 'POST',
    body: JSON.stringify(body)
  })

  if (!res.ok) {
    throw new Error(await harvestErrorMessage(res, 'Failed to create time entry'))
  }

  return await res.json()
}

export async function getProjectAssignments(): Promise<HarvestProjectAssignment[]> {
  const res = await harvestFetch('/users/me/project_assignments')
  if (!res.ok) throw new Error(`Harvest API error: ${res.status}`)
  const data = await res.json()
  return data.project_assignments
}

export async function logTimeEntry(
  projectId: number,
  taskId: number,
  hours: number,
  notes: string,
  spentDate?: string
): Promise<HarvestTimeEntry> {
  const d = new Date()
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const body = {
    project_id: projectId,
    task_id: taskId,
    spent_date: spentDate ?? today,
    hours,
    notes
  }
  const res = await harvestFetch('/time_entries', {
    method: 'POST',
    body: JSON.stringify(body)
  })
  if (!res.ok) {
    throw new Error(await harvestErrorMessage(res, 'Failed to log time entry'))
  }
  return await res.json()
}

// ── Timesheet approvals ──
// The approvals endpoints are beta (Harvest-Api-Stability: beta). Docs:
// https://help.getharvest.com/api-v2/approvals-api/approvals/approvals/

const WEEK_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

let cachedUserId: number | null = null
let cachedCompany: { weekStartDay: number; approvalsEnabled: boolean | null } | null = null

function toDateString(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function parseDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

async function getCurrentUserId(): Promise<number> {
  if (cachedUserId !== null) return cachedUserId
  const res = await harvestFetch('/users/me')
  if (!res.ok) throw new Error(`Harvest API error: ${res.status}`)
  const me = (await res.json()) as { id: number }
  cachedUserId = me.id
  return me.id
}

// GET /company may be restricted for some roles: fall back to a Monday week and
// leave approvalsEnabled unknown, so the submit call itself reports a 403.
async function getCompanyInfo(): Promise<{ weekStartDay: number; approvalsEnabled: boolean | null }> {
  if (cachedCompany) return cachedCompany
  try {
    const res = await harvestFetch('/company')
    if (!res.ok) throw new Error(`Harvest API error: ${res.status}`)
    const company = (await res.json()) as { week_start_day?: string; approval_feature?: boolean }
    const index = WEEK_DAYS.indexOf(company.week_start_day ?? '')
    cachedCompany = {
      weekStartDay: index >= 0 ? index : 1,
      approvalsEnabled: typeof company.approval_feature === 'boolean' ? company.approval_feature : null
    }
  } catch (err) {
    console.error('[harvest] company info unavailable, assuming Monday weeks:', err)
    cachedCompany = { weekStartDay: 1, approvalsEnabled: null }
  }
  return cachedCompany
}

/** Clears cached user/company info, e.g. after reconnecting Harvest. */
export function clearHarvestCache(): void {
  cachedUserId = null
  cachedCompany = null
}

type ApprovalLookup = { hours: number } | 'forbidden' | 'disabled'

async function getApprovalHours(
  userId: number,
  periodStart: string,
  periodEnd: string,
  status: 'submitted' | 'approved'
): Promise<ApprovalLookup> {
  const qs = `period_start=${periodStart}&period_end=${periodEnd}&user_id=${userId}&approval_status=${status}`
  const res = await harvestFetch(`/approvals?${qs}`)
  if (res.status === 403) {
    const message = await harvestErrorMessage(res, 'Forbidden')
    return /not enabled/i.test(message) ? 'disabled' : 'forbidden'
  }
  if (!res.ok) throw new Error(await harvestErrorMessage(res, 'Failed to read approvals'))
  const data = (await res.json()) as { approvals: { user_id: number; total_hours: number }[] }
  const hours = data.approvals
    .filter((a) => a.user_id === userId)
    .reduce((sum, a) => sum + Number(a.total_hours || 0), 0)
  return { hours }
}

/** Monday (or the company's week start) of the week containing `date`, as YYYY-MM-DD. */
export async function getWeekStart(date?: string): Promise<string> {
  const { weekStartDay } = await getCompanyInfo()
  const d = date ? parseDate(date) : new Date()
  const offset = (d.getDay() - weekStartDay + 7) % 7
  return toDateString(addDays(d, -offset))
}

export async function getTimesheetWeek(weekStart?: string): Promise<TimesheetWeek> {
  const [userId, company] = await Promise.all([getCurrentUserId(), getCompanyInfo()])
  const periodStart = await getWeekStart(weekStart)
  const start = parseDate(periodStart)
  const periodEnd = toDateString(addDays(start, 6))
  const today = toDateString(new Date())

  const res = await harvestFetch(
    `/time_entries?user_id=${userId}&from=${periodStart}&to=${periodEnd}&per_page=2000`
  )
  if (!res.ok) throw new Error(await harvestErrorMessage(res, 'Failed to load time entries'))
  const entries = ((await res.json()) as { time_entries: HarvestTimeEntry[] }).time_entries

  const { schedule } = getConfig()
  const dailyTargetHours = Math.max(
    0,
    schedule.workEndHour + schedule.workEndMinute / 60 - (schedule.workStartHour + schedule.workStartMinute / 60)
  )

  const days: TimesheetDay[] = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i)
    const date = toDateString(d)
    return {
      date,
      weekday: d.getDay(),
      hours: 0,
      isWorkDay: schedule.workDays.includes(d.getDay()),
      isFuture: date > today
    }
  })

  const projects = new Map<number, TimesheetProject>()
  let runningEntry: TimesheetWeek['runningEntry'] = null
  for (const e of entries) {
    const day = days.find((d) => d.date === e.spent_date)
    if (day) day.hours += e.hours
    let p = projects.get(e.project.id)
    if (!p) {
      p = { id: e.project.id, name: e.project.name, clientName: e.client?.name ?? null, tasks: [], hours: 0, billableHours: 0 }
      projects.set(e.project.id, p)
    }
    p.hours += e.hours
    if (e.billable) p.billableHours += e.hours
    if (!p.tasks.includes(e.task.name)) p.tasks.push(e.task.name)
    if (e.is_running) {
      runningEntry = { id: e.id, label: e.notes?.match(/^([A-Z]+-\d+):/)?.[1] ?? e.project.name, hours: e.hours }
    }
  }

  const totalHours = entries.reduce((s, e) => s + e.hours, 0)
  const billableHours = entries.reduce((s, e) => s + (e.billable ? e.hours : 0), 0)

  let status: TimesheetStatus = 'unknown'
  let approvalsEnabled = company.approvalsEnabled
  if (approvalsEnabled !== false) {
    try {
      const [approved, submitted] = await Promise.all([
        getApprovalHours(userId, periodStart, periodEnd, 'approved'),
        getApprovalHours(userId, periodStart, periodEnd, 'submitted')
      ])
      if (approved === 'disabled' || submitted === 'disabled') {
        approvalsEnabled = false
      } else if (approved !== 'forbidden' && submitted !== 'forbidden') {
        approvalsEnabled = true
        if (submitted.hours > 0) status = 'submitted'
        else if (approved.hours > 0) status = 'approved'
        else status = 'not-submitted'
      }
    } catch (err) {
      console.error('[harvest] approvals lookup failed:', err)
    }
  }
  // Without approvals access, a week whose every entry is locked as approved still reads as approved.
  if (status === 'unknown' && entries.length > 0 && entries.every((e) => e.is_locked && /approv/i.test(e.locked_reason ?? ''))) {
    status = 'approved'
  }

  return {
    periodStart,
    periodEnd,
    isCurrentWeek: periodStart <= today && today <= periodEnd,
    days,
    projects: [...projects.values()].sort((a, b) => b.hours - a.hours),
    totalHours,
    billableHours,
    dailyTargetHours,
    status,
    approvalsEnabled,
    runningEntry
  }
}

/**
 * Submits the user's own timesheet for approval. Harvest notifies approvers on every
 * successful call, so a timeout is reported instead of retried.
 */
export async function submitTimesheet(periodStart: string, periodEnd: string): Promise<void> {
  let res: Response
  try {
    res = await harvestFetch('/approvals/submit', {
      method: 'POST',
      body: JSON.stringify({ period_start: periodStart, period_end: periodEnd })
    })
  } catch (err) {
    if ((err as Error).name === 'TimeoutError' || (err as Error).name === 'AbortError') {
      throw new Error('Harvest did not respond in time. Check the week in Harvest before submitting again.')
    }
    throw err
  }
  if (res.status === 403) {
    const message = await harvestErrorMessage(res, 'Forbidden')
    if (/not enabled/i.test(message)) throw new ApprovalsDisabledError(message)
    throw new Error(message)
  }
  if (!res.ok) throw new Error(await harvestErrorMessage(res, 'Failed to submit timesheet'))
}

export class ApprovalsDisabledError extends Error {
  readonly code = 'approvals-disabled'
}
