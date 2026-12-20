import Store from 'electron-store'
import { AppConfig, DEFAULT_CONFIG, DailyScrumPrefs } from '../../shared/types'

interface OfflineStateData {
  active: boolean
  until: 'today' | 'manual' | null
  date: string | null
}

interface StoreSchema {
  config: AppConfig
  availableUpdateVersion: string | null
  previousVersion: string | null
  offlineState: OfflineStateData
  dailyScrumPrefs: DailyScrumPrefs
}

const store = new Store<StoreSchema>({
  defaults: {
    config: DEFAULT_CONFIG,
    availableUpdateVersion: null,
    previousVersion: null,
    offlineState: { active: false, until: null, date: null },
    dailyScrumPrefs: { projectId: null, taskId: null, notes: '' }
  }
})

export function getConfig(): AppConfig {
  const config = store.get('config')
  // Stores saved before a field existed don't get it from the defaults (no deep merge).
  return { ...config, automation: { ...DEFAULT_CONFIG.automation, ...config.automation } }
}

export function saveConfig(config: AppConfig): void {
  store.set('config', config)
}

export function isConfigured(): boolean {
  const config = getConfig()
  return !!(
    config.jira.accessToken &&
    config.jira.cloudId &&
    config.harvest.accessToken &&
    config.harvest.accountId
  )
}

export function getAvailableUpdateVersion(): string | null {
  return store.get('availableUpdateVersion')
}

export function setAvailableUpdateVersion(version: string | null): void {
  store.set('availableUpdateVersion', version)
}

export function getPreviousVersion(): string | null {
  return store.get('previousVersion')
}

export function setPreviousVersion(version: string | null): void {
  store.set('previousVersion', version)
}

export function getPersistedOfflineState(): OfflineStateData {
  return store.get('offlineState')
}

export function setPersistedOfflineState(state: OfflineStateData): void {
  store.set('offlineState', state)
}

export function getDailyScrumPrefs(): DailyScrumPrefs {
  return store.get('dailyScrumPrefs')
}

export function saveDailyScrumPrefs(prefs: DailyScrumPrefs): void {
  store.set('dailyScrumPrefs', prefs)
}
