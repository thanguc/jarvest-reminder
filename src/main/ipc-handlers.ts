import { app, BrowserWindow, ipcMain, shell } from 'electron'
import https from 'https'
import { getConfig, saveConfig, getDailyScrumPrefs, saveDailyScrumPrefs } from './services/config'
import {
  getRunningTimer,
  getDailyHours,
  startTimerForTicket,
  stopTimer,
  getProjectAssignments,
  logTimeEntry,
  getTimesheetWeek,
  submitTimesheet,
  clearHarvestCache,
  ApprovalsDisabledError
} from './services/harvest'
import { getInProgressTickets } from './services/jira'
import { authorizeHarvest, authorizeJira, disconnectHarvest, disconnectJira } from './services/oauth'
import { showNotification, showSettings, resizeNotificationWindow } from './windows'
import { AppConfig, DailyScrumPrefs, JiraIssue, SubmitTimesheetResult } from '../shared/types'
import { isWithinWorkingHoursNow, restartScheduler, handleGoOnline } from './scheduler'
import { isOfflineMode, setOfflineMode, getOfflineUntil } from './offline-state'
import { markEodSummaryShown } from './eod-state'
import { refreshTrayStatus, forceRefreshTrayStatus, getTrayMenuState, handleTrayMenuAction } from './tray'
import { hideTrayMenu } from './windows'
import { getUpdateInfo, checkForUpdates, installUpdate } from './updater'

export function registerIpcHandlers(): void {
  ipcMain.handle('get-config', () => {
    return getConfig()
  })

  ipcMain.handle('save-config', (_event, config: AppConfig) => {
    saveConfig(config)
    app.setLoginItemSettings({ openAtLogin: config.runOnStartup })
    restartScheduler()
    forceRefreshTrayStatus().catch(console.error)
  })

  ipcMain.handle('set-run-on-startup', (_event, enabled: boolean) => {
    const config = getConfig()
    config.runOnStartup = enabled
    saveConfig(config)
    app.setLoginItemSettings({ openAtLogin: enabled })
  })

  ipcMain.handle('get-running-timer', async () => {
    return await getRunningTimer()
  })

  ipcMain.handle('get-daily-hours', async (_event, { date }: { date: string }) => {
    return await getDailyHours(date)
  })

  ipcMain.handle('get-jira-tickets', async () => {
    return await getInProgressTickets()
  })

  ipcMain.handle('start-timer-for-ticket', async (_event, issue: JiraIssue) => {
    const result = await startTimerForTicket(issue)
    forceRefreshTrayStatus().catch(console.error)
    return result
  })

  ipcMain.handle('stop-timer', async (_event, { entryId }: { entryId: number }) => {
    await stopTimer(entryId)
    forceRefreshTrayStatus().catch(console.error)
    if (!isWithinWorkingHoursNow()) {
      // Let the IPC response reach the renderer before replacing the window
      setTimeout(() => {
        markEodSummaryShown()
        showNotification('eod-summary')
      }, 300)
    }
  })

  ipcMain.handle('dismiss', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win && !win.isDestroyed()) {
      win.close()
    }
  })

  ipcMain.handle('resize-notification', (_event, { height }: { height: number }) => {
    resizeNotificationWindow(height)
  })

  ipcMain.handle('is-within-working-hours', () => {
    return isWithinWorkingHoursNow()
  })

  ipcMain.handle('reschedule-eod-check', () => {
    // EOD rechecks are now scheduled automatically at fixed intervals — no-op
  })

  ipcMain.handle('show-eod-summary', () => {
    markEodSummaryShown()
    showNotification('eod-summary')
  })

  ipcMain.handle('open-external', async (_event, { url }: { url: string }) => {
    await shell.openExternal(url)
  })

  ipcMain.handle('open-settings', (_event, args?: { tab?: string }) => {
    showSettings(args?.tab)
  })

  ipcMain.handle('get-harvest-projects', async () => {
    return await getProjectAssignments()
  })

  ipcMain.handle('authorize-jira', async () => {
    try {
      await authorizeJira()
      forceRefreshTrayStatus().catch(console.error)
      return null
    } catch (e) {
      return (e as Error).message
    }
  })

  ipcMain.handle('authorize-harvest', async () => {
    try {
      await authorizeHarvest()
      clearHarvestCache()
      forceRefreshTrayStatus().catch(console.error)
      return null
    } catch (e) {
      return (e as Error).message
    }
  })

  ipcMain.handle('disconnect-jira', () => {
    disconnectJira()
    forceRefreshTrayStatus().catch(console.error)
  })

  ipcMain.handle('disconnect-harvest', () => {
    disconnectHarvest()
    clearHarvestCache()
    forceRefreshTrayStatus().catch(console.error)
  })

  ipcMain.handle('get-update-info', () => {
    return getUpdateInfo()
  })

  ipcMain.handle('check-for-updates', () => {
    checkForUpdates()
  })

  ipcMain.handle('install-update', () => {
    installUpdate()
  })

  ipcMain.handle('go-offline', async (_event, { until }: { until: 'today' | 'manual' }) => {
    // Stop any running timer before going offline
    try {
      const runningTimer = await getRunningTimer()
      if (runningTimer) {
        await stopTimer(runningTimer.id)
      }
    } catch (err) {
      console.error('[ipc] go-offline: failed to stop running timer:', err)
    }
    setOfflineMode(until)
    forceRefreshTrayStatus().catch(console.error)
  })

  ipcMain.handle('go-online', async () => {
    await handleGoOnline()
  })

  ipcMain.handle('get-offline-state', () => {
    return { active: isOfflineMode(), until: getOfflineUntil() }
  })

  ipcMain.handle('get-tray-menu-state', () => {
    return getTrayMenuState()
  })

  ipcMain.handle('tray-menu-action', (_event, { action }: { action: string }) => {
    handleTrayMenuAction(action)
  })

  ipcMain.handle('close-tray-menu', () => {
    hideTrayMenu()
  })

  ipcMain.handle('get-daily-scrum-prefs', () => {
    return getDailyScrumPrefs()
  })

  ipcMain.handle('save-daily-scrum-prefs', (_event, prefs: DailyScrumPrefs) => {
    saveDailyScrumPrefs(prefs)
  })

  ipcMain.handle('log-daily-scrum', async (_event, {
    projectId,
    taskId,
    hours,
    notes,
    spentDate
  }: { projectId: number; taskId: number; hours: number; notes: string; spentDate?: string }) => {
    await logTimeEntry(projectId, taskId, hours, notes, spentDate)
    forceRefreshTrayStatus().catch(console.error)
  })

  ipcMain.handle('get-timesheet-week', async (_event, { weekStart }: { weekStart?: string }) => {
    return await getTimesheetWeek(weekStart)
  })

  // Returns a result instead of throwing: errors thrown across IPC lose their type,
  // and the renderer needs to tell "approvals disabled" apart from other failures.
  ipcMain.handle('submit-timesheet', async (_event, {
    periodStart,
    periodEnd,
    stopEntryId
  }: { periodStart: string; periodEnd: string; stopEntryId?: number }): Promise<SubmitTimesheetResult> => {
    try {
      if (stopEntryId !== undefined) {
        await stopTimer(stopEntryId)
        forceRefreshTrayStatus().catch(console.error)
      }
      await submitTimesheet(periodStart, periodEnd)
      console.log(`[ipc] submitted timesheet ${periodStart}..${periodEnd}`)
      return { ok: true }
    } catch (err) {
      console.error('[ipc] submit-timesheet failed:', err)
      return {
        ok: false,
        code: err instanceof ApprovalsDisabledError ? 'approvals-disabled' : 'error',
        message: (err as Error).message
      }
    }
  })

  ipcMain.handle('get-release-notes', async () => {
    return new Promise<{ version: string; body: string } | null>((resolve) => {
      const req = https.get(
        'https://api.github.com/repos/thanguc/jarvest-reminder/releases/latest',
        { headers: { 'User-Agent': 'jarvest-reminder' } },
        (res) => {
          let data = ''
          res.on('data', (chunk) => (data += chunk))
          res.on('end', () => {
            try {
              const json = JSON.parse(data)
              resolve({ version: json.tag_name as string, body: (json.body as string) || '' })
            } catch {
              resolve(null)
            }
          })
        }
      )
      req.on('error', () => resolve(null))
    })
  })
}
