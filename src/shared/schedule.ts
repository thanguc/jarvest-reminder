// Week helpers shared by the scheduler and the Settings dialog.
// Weeks run Monday → Sunday, as in Settings; day numbers stay JS getDay() values (0 = Sunday).

/** Position of a day in a Monday-first week: Mon = 0 … Sun = 6. */
export function weekPosition(day: number): number {
  return (day + 6) % 7
}

/** The latest work day of the week (Monday-first), or null when there are no work days. */
export function lastWorkDay(workDays: number[]): number | null {
  if (workDays.length === 0) return null
  return workDays.reduce((last, d) => (weekPosition(d) > weekPosition(last) ? d : last))
}
