import React, { useRef, useEffect, useState } from 'react'
import Logo from './Logo'
import { SettingsIcon } from './Icons'

// Keep in sync with NOTIFICATION_MAX_HEIGHT in src/main/windows.ts: main clamps the
// window to this height, so the reserve above the shell must not push it past it.
const NOTIFICATION_MAX_HEIGHT = 640

interface NotificationShellProps {
  title: string
  children: React.ReactNode
  actions: React.ReactNode
  /** Left side of the footer: countdowns and other quiet status text. */
  status?: React.ReactNode
  /**
   * Transparent pixels wanted above the shell, so a dropdown can open upward over
   * it (see useFloatingList). Shrunk when needed to keep the window within its max height.
   */
  topReserve?: number
}

export default function NotificationShell({
  title,
  children,
  actions,
  status,
  topReserve = 0
}: NotificationShellProps): JSX.Element {
  const shellRef = useRef<HTMLDivElement>(null)
  const [reserve, setReserve] = useState(0)

  useEffect(() => {
    const el = shellRef.current
    if (!el) return
    const resize = (): void => {
      const height = el.offsetHeight
      const fitted = Math.max(0, Math.min(topReserve, NOTIFICATION_MAX_HEIGHT - height))
      setReserve(fitted)
      window.jarvest.resizeNotification(height + fitted)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    return () => observer.disconnect()
  }, [topReserve])

  return (
    <div className="p-5">
      {reserve > 0 && <div style={{ height: reserve }} />}
      <div
        ref={shellRef}
        className="bg-white rounded-[10px] border border-slate-200 shadow-[0_6px_20px_rgba(15,23,42,0.18)] overflow-hidden flex flex-col"
      >
        <div className="flex items-center gap-2.5 h-12 pl-3.5 pr-2.5 bg-gradient-to-r from-[#F27A20] to-[#1558BC]">
          <Logo size={26} />
          <div className="flex-1 min-w-0 leading-tight">
            <p className="text-white font-semibold text-sm truncate">{title}</p>
            <p className="text-white/80 text-[11px]">Jarvest Reminder</p>
          </div>
          <button
            type="button"
            onClick={() => window.jarvest.openSettings()}
            className="w-7 h-7 flex items-center justify-center rounded-md text-white bg-white/[0.12] hover:bg-white/20 transition-colors"
            title="Settings"
            aria-label="Settings"
          >
            <SettingsIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-3">{children}</div>

        <div className="flex items-center gap-2 h-[52px] px-3.5 bg-slate-50 border-t border-slate-200">
          <div className="flex-1 min-w-0 flex items-center">{status}</div>
          {actions}
        </div>
      </div>
    </div>
  )
}
