import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'

/** Props shared by pages rendered inside the authenticated admin shell. */
export type PageProps = {
  apiToken: string | null
}

type PanelProps = {
  title?: string
  subtitle?: string
  children: ReactNode
  action?: ReactNode
}

/** Consistent white content panel used throughout the admin website. */
export function Panel({ title, subtitle, children, action }: PanelProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#e8ece5] bg-white shadow-sm">
      {(title || subtitle || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[#edf0eb] px-5 py-4 sm:px-6">
          <div>
            {title && <h2 className="text-base font-semibold text-[#20382c]">{title}</h2>}
            {subtitle && <p className="mt-1 text-sm text-[#7c887e]">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  )
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  red?: boolean
  children: ReactNode
}

/** Shared button styling. All native button attributes remain available. */
export function Btn({ red = false, className = '', children, type = 'button', ...props }: BtnProps) {
  const appearance = red
    ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
    : 'border border-[#dfe6dd] bg-white text-[#294536] hover:bg-[#f4f7f2]'

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-lg px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${appearance} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

type NoticeProps = {
  error?: boolean
  children: ReactNode
}

export function Notice({ error = false, children }: NoticeProps) {
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={`mb-4 rounded-xl border px-4 py-3 text-sm ${
        error
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-[#dce9df] bg-[#f1f7f2] text-[#315b40]'
      }`}
    >
      {children}
    </div>
  )
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex min-h-24 items-center justify-center gap-3 text-sm text-[#7c887e]" role="status">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#dce5dc] border-t-[#1d6548]" />
      {label}
    </div>
  )
}

export function Empty({
  title = 'No records found',
  description = 'There is nothing to display here yet.',
}: {
  title?: string
  description?: string
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#dfe6dd] px-5 py-10 text-center">
      <p className="text-sm font-semibold text-[#405247]">{title}</p>
      <p className="mt-1 text-xs text-[#89948b]">{description}</p>
    </div>
  )
}

type SearchBoxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string
  onChange: (value: string) => void
}

export function SearchBox({ value, onChange, className = '', ...props }: SearchBoxProps) {
  return (
    <input
      type="search"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`min-w-0 flex-1 rounded-lg border border-[#dfe5dc] bg-white px-3 py-2 text-sm text-[#263a2e] outline-none placeholder:text-[#9aa39b] focus:border-[#7a9c82] focus:ring-2 focus:ring-[#e5eee6] ${className}`}
      {...props}
    />
  )
}

export function Status({ children }: { children: ReactNode }) {
  const label = String(children ?? '')
  const normalized = label.toLowerCase()
  const positive = ['active', 'available', 'delivered', 'read', 'approved', 'refunded'].some((word) =>
    normalized.includes(word),
  )
  const negative = ['blocked', 'inactive', 'cancelled', 'canceled', 'failed', 'rejected'].some((word) =>
    normalized.includes(word),
  )

  const color = positive
    ? 'bg-emerald-50 text-emerald-700'
    : negative
      ? 'bg-red-50 text-red-700'
      : 'bg-amber-50 text-amber-700'

  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${color}`}>
      {children}
    </span>
  )
}

export const cell = 'border-b border-[#edf0eb] px-4 py-3 align-middle text-sm text-[#435248]'

type TableProps = {
  headers: string[]
  children: ReactNode
}

export function Table({ headers, children }: TableProps) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[680px] border-collapse text-left">
        <thead>
          <tr className="bg-[#f7f9f6]">
            {headers.map((header) => (
              <th
                key={header}
                scope="col"
                className="border-b border-[#e9eee7] px-4 py-3 text-[11px] font-bold uppercase tracking-wide text-[#77847a]"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
