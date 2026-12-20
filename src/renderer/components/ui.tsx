// Small building blocks shared by the Settings dialog and the notification windows,
// so every window uses the same buttons, banners, tooltips and status lines.
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { CircleAlertIcon, CircleCheckIcon, InfoIcon, LoaderIcon, TimerIcon, TriangleAlertIcon } from './Icons'

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'dark'

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'px-4 font-semibold text-white bg-[#1558BC] border-transparent hover:bg-[#0f4a9e] disabled:hover:bg-[#1558BC]',
  danger: 'px-4 font-semibold text-white bg-red-600 border-transparent hover:bg-red-700 disabled:hover:bg-red-600',
  dark: 'px-4 font-semibold text-white bg-slate-700 border-transparent hover:bg-slate-800 disabled:hover:bg-slate-700',
  secondary: 'px-3.5 font-medium text-slate-700 bg-white border-slate-200 hover:bg-slate-100 disabled:hover:bg-white'
}

export function Button({
  variant = 'secondary',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }): JSX.Element {
  return (
    <button
      type="button"
      className={`shrink-0 inline-flex items-center gap-1.5 py-[7px] text-[13px] leading-5 rounded-[7px] border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${BUTTON_VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

/** Close button that shows the seconds left before the window closes itself. */
export function CloseButton({
  onClick,
  countdown,
  label = 'Close'
}: {
  onClick: () => void
  countdown?: number | null
  label?: string
}): JSX.Element {
  return (
    <Button onClick={onClick}>
      {label}
      {countdown != null && <span className="font-medium text-slate-400 tabular-nums">{countdown}s</span>}
    </Button>
  )
}

/** Left side of a notification footer: countdowns and other quiet status text. */
export function FooterStatus({ icon, children }: { icon?: ReactNode; children: ReactNode }): JSX.Element {
  return (
    <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500 min-w-0">
      {icon}
      <span className="truncate">{children}</span>
    </span>
  )
}

export function CountdownStatus({ children }: { children: ReactNode }): JSX.Element {
  return <FooterStatus icon={<TimerIcon className="w-[13px] h-[13px]" />}>{children}</FooterStatus>
}

export function Message({ children }: { children: ReactNode }): JSX.Element {
  return <p className="text-[13px] leading-relaxed text-slate-600">{children}</p>
}

type BannerTone = 'error' | 'success' | 'warning' | 'info'

const BANNER_TONES: Record<BannerTone, string> = {
  error: 'bg-red-50 border-red-200 text-red-700',
  success: 'bg-green-50 border-green-200 text-green-700',
  warning: 'bg-[#F27A20]/[0.08] border-[#F27A20]/25 text-orange-800',
  info: 'bg-[#1558BC]/[0.06] border-[#1558BC]/15 text-slate-700'
}

const BANNER_ICONS: Record<BannerTone, ReactNode> = {
  error: <CircleAlertIcon className="w-[15px] h-[15px] mt-px" />,
  success: <CircleCheckIcon className="w-[15px] h-[15px] mt-px" />,
  warning: <TriangleAlertIcon className="w-[15px] h-[15px] mt-px" />,
  info: <InfoIcon className="w-[15px] h-[15px] mt-px text-[#1558BC]" />
}

export function Banner({
  tone,
  icon,
  children
}: {
  tone: BannerTone
  icon?: ReactNode
  children: ReactNode
}): JSX.Element {
  return (
    <div className={`flex items-start gap-2 rounded-lg border px-3 py-[9px] text-xs leading-[1.45] ${BANNER_TONES[tone]}`}>
      {icon ?? BANNER_ICONS[tone]}
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  )
}

/** Icon tile + title + detail, used by the short one-message notifications. */
export function StatusRow({
  icon,
  color,
  title,
  children
}: {
  icon: ReactNode
  color: string
  title: ReactNode
  children?: ReactNode
}): JSX.Element {
  return (
    <div className="flex items-center gap-3">
      <div
        className="w-10 h-10 rounded-[10px] flex items-center justify-center shrink-0"
        style={{ backgroundColor: `${color}1A`, color }}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        {children && <p className="mt-[3px] text-xs leading-[1.45] text-slate-500">{children}</p>}
      </div>
    </div>
  )
}

export function LoadingRow({ children }: { children: ReactNode }): JSX.Element {
  return (
    <div className="h-[52px] flex items-center justify-center gap-2 text-[13px] text-slate-500">
      <LoaderIcon className="w-4 h-4 text-[#1558BC]" />
      {children}
    </div>
  )
}

export function FieldLabel({ children, hint }: { children: ReactNode; hint?: ReactNode }): JSX.Element {
  return (
    <p className="mb-1.5 text-[11px] font-semibold tracking-[0.06em] uppercase text-slate-500">
      {children}
      {hint && <span className="ml-1 normal-case tracking-normal font-normal text-slate-400">{hint}</span>}
    </p>
  )
}

type TooltipTone = 'error' | 'warning' | 'neutral'

const TOOLTIP_TONES: Record<TooltipTone, string> = {
  error: 'bg-red-600',
  warning: 'bg-amber-600',
  neutral: 'bg-slate-800'
}

/** Shown when the nearest `group` ancestor is hovered; right-aligned above it. */
export function HoverTooltip({ text, tone }: { text: string; tone: TooltipTone }): JSX.Element {
  return (
    <div
      className={`absolute bottom-full right-0 mb-1 hidden group-hover:block z-10 pointer-events-none whitespace-nowrap ${TOOLTIP_TONES[tone]} text-white text-[11px] font-medium rounded-md px-2 py-[5px] shadow-lg`}
    >
      {text}
    </div>
  )
}

// Always rendered so the field never reflows when a message appears.
export function AlertSlot({ error, warning }: { error?: string; warning?: string }): JSX.Element {
  return (
    <div className="relative group w-4 h-4 shrink-0">
      {error ? (
        <>
          <CircleAlertIcon className="w-4 h-4 text-red-600 cursor-pointer" />
          <HoverTooltip text={error} tone="error" />
        </>
      ) : warning ? (
        <>
          <TriangleAlertIcon className="w-4 h-4 text-amber-600 cursor-pointer" />
          <HoverTooltip text={warning} tone="warning" />
        </>
      ) : null}
    </div>
  )
}
