import { net } from 'electron'
import { getConfig } from './config'
import { refreshHarvestToken } from './oauth'
import {
  HarvestTimeEntry,
  HarvestPlatformResult,
  HarvestProjectAssignment,
  JiraIssue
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
