// Lucide-style stroke icons (24×24, stroke 2) shared by the Settings dialog and notifications.
import type { ReactNode } from 'react'

function Svg({ className = 'w-4 h-4', children }: { className?: string; children: ReactNode }): JSX.Element {
  return (
    <svg
      className={`shrink-0 ${className}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

type IconProps = { className?: string }

export const CloseIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Svg>
)
export const BellIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <path d="M10.268 21a2 2 0 0 0 3.464 0" />
    <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
  </Svg>
)
export const SlidersIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <path d="M21 4h-7" /><path d="M10 4H3" /><path d="M21 12h-9" /><path d="M8 12H3" />
    <path d="M21 20h-5" /><path d="M12 20H3" /><path d="M14 2v4" /><path d="M8 10v4" /><path d="M16 18v4" />
  </Svg>
)
export const InfoIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></Svg>
)
export const KanbanIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M8 7v7" /><path d="M12 7v4" /><path d="M16 7v9" /></Svg>
)
export const TimerIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="M10 2h4" /><path d="m12 14 3-3" /><circle cx="12" cy="14" r="8" /></Svg>
)
export const PowerIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="M12 2v10" /><path d="M18.4 6.6a9 9 0 1 1-12.77.04" /></Svg>
)
export const DownloadIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></Svg>
)
export const ArrowDownToLineIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="M12 17V3" /><path d="m6 11 6 6 6-6" /><path d="M19 21H5" /></Svg>
)
export const CircleCheckIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></Svg>
)
export const CircleAlertIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" /></Svg>
)
export const TriangleAlertIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
    <path d="M12 9v4" /><path d="M12 17h.01" />
  </Svg>
)
export const RotateCwIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /></Svg>
)
export const CheckIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="M20 6 9 17l-5-5" /></Svg>
)
export const MinusIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="M5 12h14" /></Svg>
)
export const PlusIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="M5 12h14" /><path d="M12 5v14" /></Svg>
)
export const ChevronRightIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="m9 18 6-6-6-6" /></Svg>
)
export const ClockIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><circle cx="12" cy="12" r="10" /><path d="M12 6v6h4.5" /></Svg>
)
export const UnplugIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <path d="m19 5 3-3" /><path d="m2 22 3-3" />
    <path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z" />
    <path d="M7.5 13.5 10 11" /><path d="M10.5 16.5 13 14" />
    <path d="m12 6 6 6 2.3-2.3a2.4 2.4 0 0 0 0-3.4l-2.6-2.6a2.4 2.4 0 0 0-3.4 0Z" />
  </Svg>
)
export const LoaderIcon = ({ className = 'w-4 h-4' }: IconProps): JSX.Element => (
  <Svg className={`animate-spin ${className}`}><path d="M21 12a9 9 0 1 1-6.219-8.56" /></Svg>
)
export const SettingsIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </Svg>
)
export const PlayIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><polygon points="6 3 20 12 6 21 6 3" /></Svg>
)
export const SquareIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><rect width="18" height="18" x="3" y="3" rx="2" /></Svg>
)
export const RefreshIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" />
    <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" />
  </Svg>
)
export const ChevronLeftIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="m15 18-6-6 6-6" /></Svg>
)
export const SendIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <path d="M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z" />
    <path d="m21.854 2.147-10.94 10.939" />
  </Svg>
)
export const ChevronDownIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="m6 9 6 6 6-6" /></Svg>
)
export const ArrowRightIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></Svg>
)
export const SearchIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></Svg>
)
export const CalendarIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <path d="M8 2v4" /><path d="M16 2v4" /><rect width="18" height="18" x="3" y="4" rx="2" /><path d="M3 10h18" />
  </Svg>
)
export const InboxIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
    <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
  </Svg>
)
export const MoonIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></Svg>
)
export const SunIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="4" /><path d="M12 2v2" /><path d="M12 20v2" /><path d="m4.93 4.93 1.41 1.41" />
    <path d="m17.66 17.66 1.41 1.41" /><path d="M2 12h2" /><path d="M20 12h2" /><path d="m6.34 17.66-1.41 1.41" />
    <path d="m19.07 4.93-1.41 1.41" />
  </Svg>
)
export const InfinityIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}><path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z" /></Svg>
)
export const WifiIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <path d="M12 20h.01" /><path d="M2 8.82a15 15 0 0 1 20 0" /><path d="M5 12.859a10 10 0 0 1 14 0" /><path d="M8.5 16.429a5 5 0 0 1 7 0" />
  </Svg>
)
export const WifiOffIcon = (p: IconProps): JSX.Element => (
  <Svg {...p}>
    <path d="M12 20h.01" /><path d="M8.5 16.429a5 5 0 0 1 7 0" /><path d="M5 12.859a10 10 0 0 1 5.17-2.69" />
    <path d="M19 12.859a10 10 0 0 0-2.007-1.523" /><path d="M2 8.82a15 15 0 0 1 4.177-2.643" />
    <path d="M22 8.82a15 15 0 0 0-11.288-3.764" /><path d="m2 2 20 20" />
  </Svg>
)
