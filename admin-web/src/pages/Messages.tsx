
import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiRequest, jsonBody } from '../services/api'
import {
 
  Loading,

  type PageProps,
  Panel,
} from './shared'

type MessageType = 'join' | 'newsletter'
type JoinRole = 'customer' | 'chef'
type FilterKey = 'all' | 'new' | 'customer' | 'chef' | 'newsletter'

type AdminMessage = {
  _id: string
  type?: MessageType
  role?: JoinRole
  name?: string
  email?: string
  phone?: string
  city?: string
  about?: string
  source?: string
  subject?: string
  message?: string
  content?: string
  status?: string
  isRead?: boolean
  createdAt?: string
  updatedAt?: string
}

const FILTERS: {
  key: FilterKey
  label: string
  color: string
}[] = [
  { key: 'all', label: 'All messages', color: 'green' },
  { key: 'new', label: 'Unread', color: 'rose' },
  { key: 'customer', label: 'Customers', color: 'emerald' },
  { key: 'chef', label: 'Chef partners', color: 'amber' },
  { key: 'newsletter', label: 'Newsletter', color: 'violet' },
]

const isRead = (message: AdminMessage) =>
  message.status === 'read' || message.isRead === true

const isNew = (message: AdminMessage) => !isRead(message)

const getType = (message: AdminMessage): MessageType =>
  message.type === 'newsletter' ? 'newsletter' : 'join'

const getDisplayName = (message: AdminMessage) => {
  if (getType(message) === 'newsletter') {
    return 'Newsletter Subscriber'
  }

  return message.name?.trim() || 'Unnamed sender'
}

const getRole = (message: AdminMessage) => {
  if (getType(message) === 'newsletter') return 'Newsletter'
  return message.role === 'chef' ? 'Chef Partner' : 'Customer'
}

const getInitials = (name?: string) => {
  if (!name?.trim()) return '?'

  const parts = name.trim().split(/\s+/)

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }

  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

const getMessageText = (message: AdminMessage) =>
  message.about?.trim() ||
  message.message?.trim() ||
  message.content?.trim() ||
  message.subject?.trim() ||
  ''

const getPreview = (message: AdminMessage) => {
  if (getType(message) === 'newsletter') {
    return message.email || 'Newsletter subscription'
  }

  return (
    getMessageText(message) ||
    [message.email, message.phone].filter(Boolean).join(' · ') ||
    'No additional information'
  )
}

const formatDate = (value?: string) => {
  if (!value) return 'Unknown'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const formatRelative = (value?: string) => {
  if (!value) return ''

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  const mins = Math.floor((Date.now() - date.getTime()) / 60000)

  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`

  const hours = Math.floor(mins / 60)

  if (hours < 24) return `${hours}h ago`

  const days = Math.floor(hours / 24)

  if (days < 7) return `${days}d ago`

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const getAccent = (message: AdminMessage) => {
  if (getType(message) === 'newsletter') {
    return {
      text: 'text-violet-700',
      bg: 'bg-violet-50',
      border: 'border-violet-200',
      dot: 'bg-violet-500',
    }
  }

  if (message.role === 'chef') {
    return {
      text: 'text-amber-700',
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      dot: 'bg-amber-500',
    }
  }

  return {
    text: 'text-blue-700',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    dot: 'bg-blue-500',
  }
}

function StatCard({
  label,
  value,
  description,
  icon,
  accent,
}: {
  label: string
  value: number
  description: string
  icon: string
  accent: string
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#e8ede8] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl ${accent}`}>
        <span className="text-lg">{icon}</span>
      </div>

      <p className="text-3xl font-bold tracking-tight text-[#203a2b]">
        {value}
      </p>

      <p className="mt-1 text-sm font-semibold text-[#46584b]">
        {label}
      </p>

      <p className="mt-1 text-xs text-[#929d94]">
        {description}
      </p>
    </div>
  )
}

function DetailItem({
  label,
  value,
}: {
  label: string
  value?: string
}) {
  return (
    <div className="min-w-0 rounded-xl border border-[#edf0eb] bg-[#fafbf9] p-3">
      <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#98a298]">
        {label}
      </p>

      <p className="break-words text-sm font-semibold text-[#35483a]">
        {value || 'Not provided'}
      </p>
    </div>
  )
}

export default function Messages({ apiToken }: PageProps) {
  const [rows, setRows] = useState<AdminMessage[]>([])
  const [busy, setBusy] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all')
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null)
  const [markingId, setMarkingId] = useState<string | null>(null)

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true)
    } else {
      setBusy(true)
    }

    try {
      setError('')

      const result: any = await apiRequest('/api/messages/admin', apiToken)

      if (result?.success === false) {
        throw new Error(result.message || 'Unable to load messages.')
      }

      const messages = Array.isArray(result.messages)
        ? result.messages
        : Array.isArray(result.data)
          ? result.data
          : []

      setRows(messages)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load messages.',
      )
    } finally {
      setBusy(false)
      setRefreshing(false)
    }
  }, [apiToken])

  useEffect(() => {
    void load()
  }, [load])

  const markAsRead = useCallback(async (message: AdminMessage) => {
    if (isRead(message)) return

    try {
      setMarkingId(message._id)

      await apiRequest(
        `/api/messages/admin/${message._id}/read`,
        apiToken,
        jsonBody('PATCH'),
      )

      setRows((currentRows) =>
        currentRows.map((row) =>
          row._id === message._id
            ? { ...row, status: 'read', isRead: true }
            : row,
        ),
      )

      setError('')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update message status.',
      )
    } finally {
      setMarkingId(null)
    }
  }, [apiToken])

  const counts = useMemo(() => ({
    total: rows.length,
    new: rows.filter(isNew).length,
    customers: rows.filter(
      (message) =>
        getType(message) === 'join' && message.role !== 'chef',
    ).length,
    chefs: rows.filter(
      (message) =>
        getType(message) === 'join' && message.role === 'chef',
    ).length,
    newsletter: rows.filter(
      (message) => getType(message) === 'newsletter',
    ).length,
  }), [rows])

  const filteredMessages = useMemo(() => {
    let result = rows

    switch (activeFilter) {
      case 'new':
        result = result.filter(isNew)
        break

      case 'customer':
        result = result.filter(
          (message) =>
            getType(message) === 'join' && message.role !== 'chef',
        )
        break

      case 'chef':
        result = result.filter(
          (message) =>
            getType(message) === 'join' && message.role === 'chef',
        )
        break

      case 'newsletter':
        result = result.filter(
          (message) => getType(message) === 'newsletter',
        )
        break
    }

    const query = search.trim().toLowerCase()

    if (!query) return result

    return result.filter((message) => {
      const searchable = [
        message.type,
        message.role,
        message.name,
        message.email,
        message.phone,
        message.city,
        message.about,
        message.source,
        message.status,
        message.subject,
        message.message,
        message.content,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      return searchable.includes(query)
    })
  }, [rows, activeFilter, search])

  const toggleExpanded = (message: AdminMessage) => {
    const isOpening = selectedMessageId !== message._id

    setSelectedMessageId(isOpening ? message._id : null)

    if (isOpening && isNew(message)) {
      void markAsRead(message)
    }
  }

  return (
    <Panel
      title="Messages & enquiries"
      subtitle="Manage customer enquiries, chef partner applications and newsletter subscriptions."
    >
      <div className="space-y-6">

        {/* HEADER ACTIONS */}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#294333]">
              Communication centre
            </p>
            <p className="mt-1 text-xs text-[#89968c]">
              {counts.new > 0
                ? `${counts.new} unread messages require attention`
                : 'You are all caught up with your messages'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-[#dce6dd] bg-white px-4 py-2.5 text-sm font-semibold text-[#294b35] shadow-sm transition hover:border-[#8eaa92] hover:bg-[#f5f8f4] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className={refreshing ? 'animate-spin' : ''}>↻</span>
            {refreshing ? 'Refreshing...' : 'Refresh messages'}
          </button>
        </div>

        {/* STATISTICS */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            label="Total messages"
            value={counts.total}
            description="All website submissions"
            icon="▤"
            accent="bg-[#eaf2eb] text-[#315a3b]"
          />

          <StatCard
            label="Unread"
            value={counts.new}
            description="Awaiting review"
            icon="✉"
            accent="bg-rose-50 text-rose-600"
          />

          <StatCard
            label="Customers"
            value={counts.customers}
            description="Customer registrations"
            icon="♙"
            accent="bg-emerald-50 text-emerald-700"
          />

          <StatCard
            label="Chef partners"
            value={counts.chefs}
            description="Chef applications"
            icon="♨"
            accent="bg-amber-50 text-amber-700"
          />

          <StatCard
            label="Newsletter"
            value={counts.newsletter}
            description="Email subscribers"
            icon="✉"
            accent="bg-violet-50 text-violet-700"
          />
        </div>

        {/* MESSAGE TOOLBAR */}

        <div className="rounded-2xl border border-[#e8ede8] bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

            <div className="relative w-full lg:max-w-md">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg text-[#9aa69c]">
                ⌕
              </span>

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email, phone, city..."
                className="w-full rounded-xl border border-[#e4eae3] bg-[#fafbf9] py-3 pl-11 pr-10 text-sm text-[#35483a] outline-none transition placeholder:text-[#a4ada5] focus:border-[#6d9775] focus:bg-white focus:ring-4 focus:ring-[#315c3b]/5"
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-[#879489] hover:bg-[#edf2ed]"
                >
                  ×
                </button>
              )}
            </div>

            <p className="text-xs font-medium text-[#89968c]">
              Showing <strong className="text-[#294333]">{filteredMessages.length}</strong> of {counts.total} messages
            </p>
          </div>

          {/* FILTERS */}

          <div className="mt-4 flex flex-wrap gap-2">
            {FILTERS.map((filter) => {
              const active = activeFilter === filter.key

              const count =
                filter.key === 'all'
                  ? counts.total
                  : filter.key === 'new'
                    ? counts.new
                    : filter.key === 'customer'
                      ? counts.customers
                      : filter.key === 'chef'
                        ? counts.chefs
                        : counts.newsletter

              return (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => setActiveFilter(filter.key)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-[#315c3b] bg-[#315c3b] text-white shadow-sm'
                      : 'border-[#e5ebe4] bg-white text-[#68766b] hover:border-[#a7bba9] hover:bg-[#f6f9f5]'
                  }`}
                >
                  {filter.label}

                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-[#f0f3ef] text-[#637166]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* ERRORS */}

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
            <div>
              <p className="text-sm font-bold text-rose-800">
                Unable to complete the operation
              </p>
              <p className="mt-1 break-words text-xs text-rose-700">
                {error}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void load()}
              className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              Try again
            </button>
          </div>
        )}

        {/* MESSAGE LIST */}

        {busy ? (
          <div className="rounded-2xl border border-[#e8ede8] bg-white p-12">
            <Loading />
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="rounded-2xl border border-[#e8ede8] bg-white p-10 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#edf4ed] text-3xl text-[#315c3b]">
              ✉
            </div>

            <h3 className="mt-4 text-base font-bold text-[#294333]">
              {search || activeFilter !== 'all'
                ? 'No matching messages'
                : 'No messages yet'}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#879489]">
              {search || activeFilter !== 'all'
                ? 'Try another search keyword or change the selected filter.'
                : 'Customer submissions, chef applications and newsletter subscriptions from your website will appear here.'}
            </p>

            {(search || activeFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setActiveFilter('all')
                }}
                className="mt-5 rounded-xl bg-[#315c3b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#254b2f]"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredMessages.map((message) => {
              const expanded = selectedMessageId === message._id
              const unread = isNew(message)
              const accent = getAccent(message)
              const newsletter = getType(message) === 'newsletter'
              const displayName = getDisplayName(message)
              const messageText = getMessageText(message)

              return (
                <article
                  key={message._id}
                  className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:shadow-md ${
                    unread
                      ? 'border-[#b9cdbb] ring-1 ring-[#315c3b]/5'
                      : 'border-[#e8ede8]'
                  }`}
                >
                  {/* MESSAGE HEADER */}

                  <button
                    type="button"
                    onClick={() => toggleExpanded(message)}
                    aria-expanded={expanded}
                    className="flex w-full items-center gap-3 p-4 text-left transition hover:bg-[#fafcf9] sm:gap-4 sm:p-5"
                  >
                    {/* AVATAR */}

                    <div className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border text-sm font-extrabold ${accent.bg} ${accent.text} ${accent.border}`}>
                      {newsletter ? 'NL' : getInitials(message.name)}

                      {unread && (
                        <span className={`absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white ${accent.dot}`} />
                      )}
                    </div>

                    {/* MAIN CONTENT */}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className={`truncate text-sm ${unread ? 'font-bold text-[#263d2d]' : 'font-semibold text-[#526256]'}`}>
                          {displayName}
                        </h3>

                        {unread && (
                          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-rose-700">
                            Unread
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-2.5 py-1 text-[10px] font-bold ${accent.bg} ${accent.text} ${accent.border}`}>
                          {getRole(message)}
                        </span>

                        {message.city && !newsletter && (
                          <span className="truncate text-xs text-[#89968c]">
                            {message.city}
                          </span>
                        )}
                      </div>

                      <p className={`mt-2 truncate text-xs ${unread ? 'font-semibold text-[#596b5d]' : 'text-[#89968c]'}`}>
                        {getPreview(message)}
                      </p>
                    </div>

                    {/* DATE AND EXPAND */}

                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className="text-[10px] font-medium text-[#9aa59c]">
                        {formatRelative(message.createdAt)}
                      </span>

                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f6f2] text-sm text-[#68796b]">
                        {expanded ? '⌃' : '⌄'}
                      </span>
                    </div>
                  </button>

                  {/* EXPANDED MESSAGE DETAILS */}

                  {expanded && (
                    <div className="border-t border-[#edf0eb] bg-[#fcfdfb] p-4 sm:p-5">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-[#879489]">
                            Message details
                          </p>
                          <p className="mt-1 text-xs text-[#a0aaa1]">
                            Submitted on {formatDate(message.createdAt)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className={`rounded-full px-3 py-1.5 text-[10px] font-bold ${
                            isRead(message)
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}>
                            {isRead(message) ? 'Read' : 'Unread'}
                          </span>

                          {unread && (
                            <button
                              type="button"
                              disabled={markingId === message._id}
                              onClick={(event) => {
                                event.stopPropagation()
                                void markAsRead(message)
                              }}
                              className="rounded-lg bg-[#315c3b] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#254b2f] disabled:opacity-60"
                            >
                              {markingId === message._id
                                ? 'Updating...'
                                : 'Mark as read'}
                            </button>
                          )}
                        </div>
                      </div>

                      {newsletter ? (
                        <div className="mb-4 flex items-center gap-3 rounded-xl border border-violet-100 bg-violet-50/70 p-4">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-lg text-violet-700">
                            ✉
                          </div>

                          <div>
                            <p className="text-sm font-bold text-violet-800">
                              Newsletter subscription
                            </p>
                            <p className="mt-1 text-xs text-violet-600">
                              This person subscribed through the KatBox website.
                            </p>
                          </div>
                        </div>
                      ) : null}

                      {/* INFORMATION GRID */}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {newsletter ? (
                          <DetailItem
                            label="Email address"
                            value={message.email}
                          />
                        ) : (
                          <>
                            <DetailItem
                              label="Full name"
                              value={message.name}
                            />

                            <DetailItem
                              label="Email address"
                              value={message.email}
                            />

                            <DetailItem
                              label="Phone number"
                              value={message.phone}
                            />

                            <DetailItem
                              label="City"
                              value={message.city}
                            />

                            <DetailItem
                              label="Submission type"
                              value={getRole(message)}
                            />
                          </>
                        )}

                        <DetailItem
                          label="Status"
                          value={isRead(message) ? 'Read' : 'Unread'}
                        />

                        <DetailItem
                          label="Submitted"
                          value={formatDate(message.createdAt)}
                        />

                        {message.source && (
                          <div className="sm:col-span-2 lg:col-span-3">
                            <DetailItem
                              label="Submission source"
                              value={message.source}
                            />
                          </div>
                        )}
                      </div>

                      {/* FULL MESSAGE */}

                      {messageText ? (
                        <div className="mt-4 rounded-xl border border-[#e8ede8] bg-white p-4 sm:p-5">
                          <div className="mb-3 flex items-center gap-2">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#edf4ed] text-[#315c3b]">
                              ☰
                            </span>

                            <div>
                              <p className="text-xs font-bold uppercase tracking-wider text-[#526256]">
                                {message.subject ? 'Subject / message' : 'Notes from sender'}
                              </p>
                              {message.subject && (
                                <p className="mt-1 text-sm font-semibold text-[#294333]">
                                  {message.subject}
                                </p>
                              )}
                            </div>
                          </div>

                          <p className="whitespace-pre-wrap break-words text-sm leading-7 text-[#536357]">
                            {messageText}
                          </p>
                        </div>
                      ) : (
                        <p className="mt-4 rounded-xl border border-dashed border-[#e0e7df] p-4 text-sm text-[#98a398]">
                          No additional message or notes provided.
                        </p>
                      )}

                      {/* QUICK CONTACT ACTIONS */}

                      <div className="mt-4 flex flex-wrap gap-2">
                        {message.email && (
                          <a
                            href={`mailto:${message.email}`}
                            className="inline-flex items-center gap-2 rounded-xl border border-[#dce7dc] bg-white px-4 py-2.5 text-xs font-semibold text-[#315c3b] transition hover:bg-[#f1f6f0]"
                          >
                            ✉ Reply by email
                          </a>
                        )}

                        {message.phone && (
                          <a
                            href={`tel:${message.phone}`}
                            className="inline-flex items-center gap-2 rounded-xl border border-[#dce7dc] bg-white px-4 py-2.5 text-xs font-semibold text-[#315c3b] transition hover:bg-[#f1f6f0]"
                          >
                            ☎ Call sender
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}

        {/* FOOTER */}

        {!busy && rows.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e9eee8] pt-4">
            <p className="text-xs text-[#929d94]">
              Displaying {filteredMessages.length} of {counts.total} website submissions
            </p>

            <p className="text-xs font-medium text-[#718074]">
              KatBox · Communication centre
            </p>
          </div>
        )}
      </div>
    </Panel>
  )
}
