import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { apiRequest, jsonBody } from '../services/api'
import { Btn, cell, Empty, Loading, Notice, type PageProps, Panel, SearchBox, Status, Table } from './shared'

type UserOrder = {
  _id?: string
  orderId?: string
  totalAmount?: number | string
  orderStatus?: string
  serviceType?: string
  deliveryType?: string
  orderMode?: string
  paymentMethod?: string
  paymentMode?: string
  paymentOption?: string
  paymentStatus?: string
  advancePaidAmount?: number | string
  balanceAmountToCollect?: number | string
  isAdvanceVerified?: boolean
  paymentCaptured?: boolean
  createdAt?: string | null
}

type AdminUser = {
  _id?: string
  id?: string
  name?: string
  email?: string
  phone?: string
  isChef?: boolean
  isAdmin?: boolean
  createdAt?: string
  orderCount?: number
  totalSpent?: number
  orders?: UserOrder[]
  receivedOrderCount?: number
  totalEarned?: number
  receivedOrders?: UserOrder[]
  chefId?: string | null
}

type Props = PageProps & { adminUser?: { _id?: string; id?: string } }

const formatMoney = (value: unknown): string =>
  `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const formatDate = (value?: string | null): string => {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return date.toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  })
}

const formatOrderMode = (order: UserOrder): string => {
  const raw = String(order.orderMode || order.deliveryType || '').trim()
  if (!raw) return '—'
  const normalized = raw.toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
  if (normalized === 'doorstep and service' || normalized === 'doorstep+service' || normalized === 'doorstep + service') return 'Doorstep + Service'
  if (normalized === 'standard') return 'Standard'
  if (normalized === 'doorstep') return 'Doorstep'
  return raw.replace(/\b\w/g, (character) => character.toUpperCase())
}

const formatPaymentMode = (order: UserOrder): string => {
  const raw = String(order.paymentMode || order.paymentMethod || '').trim().toLowerCase()
  if (!raw) return 'Not recorded'
  if (['cod', 'cash', 'cash_on_delivery', 'cash on delivery'].includes(raw)) return 'COD'
  if (['razorpay', 'online', 'upi', 'card', 'netbanking', 'wallet'].includes(raw)) return 'Online'
  return raw.replace(/[_-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())
}

const formatPaymentOption = (order: UserOrder): string => {
  const option = String(order.paymentOption || '').trim().toLowerCase()
  if (option === 'advance') return 'Advance payment'
  if (option === 'full') return 'Full payment'
  return 'Payment option not recorded'
}

const formatPaymentStatus = (order: UserOrder): string => {
  const status = String(order.paymentStatus || '').trim()
  if (status) return status
  if (order.paymentCaptured) return 'Paid'
  if (order.isAdvanceVerified) return 'Advance verified'
  return 'Not recorded'
}

const statusClasses = (status?: string): string => {
  const value = String(status || 'Placed').toLowerCase()
  if (value === 'delivered' || value === 'cash collected') return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (value.includes('cancel')) return 'border-rose-200 bg-rose-50 text-rose-700'
  if (value.includes('prepar') || value.includes('packing')) return 'border-amber-200 bg-amber-50 text-amber-700'
  if (value.includes('delivery')) return 'border-blue-200 bg-blue-50 text-blue-700'
  return 'border-slate-200 bg-slate-100 text-slate-600'
}

// A user is labelled NEW for the first 24 hours after their account was created.
const isNewUser = (user: AdminUser, currentTime: number): boolean => {
  if (!user.createdAt) return false
  const createdAt = new Date(user.createdAt).getTime()
  if (!Number.isFinite(createdAt)) return false
  const ageInMilliseconds = currentTime - createdAt
  return ageInMilliseconds >= 0 && ageInMilliseconds < 24 * 60 * 60 * 1000
}

export default function AllUsers({ apiToken, adminUser }: Props) {
  const [rows, setRows] = useState<AdminUser[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('All')
  const [expandedUserId, setExpandedUserId] = useState('')
  const [savingUserId, setSavingUserId] = useState('')
  const [currentTime, setCurrentTime] = useState(() => Date.now())
  const historySectionRef = useRef<HTMLElement | null>(null)

  // Recheck periodically so the NEW tag disappears automatically after 24 hours,
  // even if the admin page stays open without a refresh.
  useEffect(() => {
    const intervalId = window.setInterval(() => setCurrentTime(Date.now()), 30 * 1000)
    return () => window.clearInterval(intervalId)
  }, [])

  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      let response: any
      try {
        response = await apiRequest('/auth/admin/users', apiToken)
      } catch {
        response = await apiRequest('/auth/users', apiToken)
      }
      setRows(Array.isArray(response?.users) ? response.users : Array.isArray(response) ? response : [])
    } catch (err) {
      setRows([])
      setError(err instanceof Error ? err.message : 'Failed to load users.')
    } finally {
      setBusy(false)
    }
  }, [apiToken])

  useEffect(() => { void load() }, [load])

  // After the history section is rendered, smoothly bring it into view.
  useEffect(() => {
    if (!expandedUserId) return
    historySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [expandedUserId])

  const self = String(adminUser?._id || adminUser?.id || '')

  // Counts are derived from the complete user list returned by the backend,
  // so they remain accurate regardless of the currently selected filter/search.
  const memberCounts = useMemo(() => ({
    All: rows.length,
    Customers: rows.filter((user) => !user.isChef && !user.isAdmin).length,
    Chefs: rows.filter((user) => Boolean(user.isChef)).length,
    Admins: rows.filter((user) => Boolean(user.isAdmin)).length,
  }), [rows])

  const shown = useMemo(() => {
    const query = q.trim().toLowerCase()
    return rows.filter((user) => {
      const matchesRole = filter === 'Chefs'
        ? Boolean(user.isChef)
        : filter === 'Admins'
          ? Boolean(user.isAdmin)
          : filter === 'Customers'
            ? !user.isChef && !user.isAdmin
            : true
      const matchesSearch = !query || [user.name, user.email, user.phone]
        .some((value) => String(value || '').toLowerCase().includes(query))
      return matchesRole && matchesSearch
    })
  }, [rows, q, filter])

  const toggle = async (user: AdminUser, kind: 'chef' | 'admin', value: boolean) => {
    const userId = String(user._id || '')
    if (!userId) {
      setError('This account does not have a valid user ID.')
      return
    }
    setSavingUserId(userId)
    setError('')
    setNotice('')
    try {
      const result: any = await apiRequest(
        `/auth/admin/users/${userId}/toggle-${kind}`,
        apiToken,
        jsonBody('PATCH', { [kind === 'chef' ? 'isChef' : 'isAdmin']: value }),
      )
      if (result?.user) {
        setRows((previous) => previous.map((item) =>
          String(item._id) === userId ? { ...item, ...result.user } : item,
        ))
      } else {
        await load()
      }
      setNotice(`${user.name || 'User'} ${kind === 'chef' ? 'chef' : 'administrator'} access ${value ? 'enabled' : 'disabled'}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not update ${kind} access.`)
    } finally {
      setSavingUserId('')
    }
  }

  const customerOrders = (user: AdminUser): UserOrder[] => Array.isArray(user.orders) ? user.orders : []
  const chefOrders = (user: AdminUser): UserOrder[] => Array.isArray(user.receivedOrders) ? user.receivedOrders : []
  const customerCount = (user: AdminUser): number =>
    Number.isFinite(Number(user.orderCount)) ? Number(user.orderCount) : customerOrders(user).length
  const chefCount = (user: AdminUser): number =>
    Number.isFinite(Number(user.receivedOrderCount)) ? Number(user.receivedOrderCount) : chefOrders(user).length

  const renderOrderHistory = (title: string, orders: UserOrder[], emptyText: string) => (
    <section className="rounded-xl border border-[#e8ece5] bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-[#20382c]">{title}</h4>
        <span className="rounded-full bg-[#f1f6f0] px-2.5 py-1 text-xs font-bold text-[#315b40]">
          {orders.length} {orders.length === 1 ? 'order' : 'orders'}
        </span>
      </div>
      {!orders.length ? (
        <p className="rounded-lg bg-[#f8faf7] px-3 py-5 text-center text-xs text-[#7c887e]">{emptyText}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1120px] text-left">
            <thead><tr className="border-b border-[#edf0eb] text-[10px] uppercase tracking-wide text-[#89948b]">
              <th className="px-3 py-2 font-bold">Order ID</th>
              <th className="px-3 py-2 font-bold">Service</th>
              <th className="px-3 py-2 font-bold">Date</th>
              <th className="px-3 py-2 font-bold">Amount</th>
              <th className="px-3 py-2 font-bold">Order mode</th>
              <th className="px-3 py-2 font-bold">Payment mode</th>
              <th className="px-3 py-2 font-bold">Payment details</th>
              <th className="px-3 py-2 font-bold">Payment status</th>
              <th className="px-3 py-2 font-bold">Order status</th>
            </tr></thead>
            <tbody>
              {orders.map((order, index) => (
                <tr key={String(order._id || order.orderId || index)} className="border-b border-[#f0f2ee] last:border-0">
                  <td className="px-3 py-3 text-xs font-semibold text-[#314638]">{order.orderId || order._id || 'Order ID unavailable'}</td>
                  <td className="px-3 py-3 text-xs text-[#59675d]">{order.serviceType || '—'}</td>
                  <td className="px-3 py-3 text-xs text-[#59675d]">{formatDate(order.createdAt)}</td>
                  <td className="px-3 py-3 text-xs font-semibold text-[#314638]">{formatMoney(order.totalAmount)}</td>
                  <td className="px-3 py-3 text-xs text-[#59675d]">{formatOrderMode(order)}</td>
                  <td className="px-3 py-3 text-xs font-semibold text-[#314638]">{formatPaymentMode(order)}</td>
                  <td className="px-3 py-3 text-xs text-[#59675d]">
                    <div className="font-semibold text-[#314638]">{formatPaymentOption(order)}</div>
                    <div className="mt-1 whitespace-nowrap">Advance paid: {formatMoney(order.advancePaidAmount)}</div>
                    <div className="mt-0.5 whitespace-nowrap">Balance due: {formatMoney(order.balanceAmountToCollect)}</div>
                  </td>
                  <td className="px-3 py-3 text-xs text-[#59675d]">
                    <div>{formatPaymentStatus(order)}</div>
                    {order.isAdvanceVerified && <div className="mt-1 text-[10px] font-semibold text-emerald-700">Advance verified</div>}
                  </td>
                  <td className="px-3 py-3"><span className={`inline-flex rounded-full border px-2 py-1 text-[10px] font-bold ${statusClasses(order.orderStatus)}`}>{order.orderStatus || 'Placed'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )

  return (
    <Panel
      title="User management"
      subtitle="Search accounts, review customer and chef order history, and manage access. Your own administrator access is protected."
      action={<Btn onClick={() => void load()} disabled={busy}>{busy ? 'Refreshing…' : 'Refresh users'}</Btn>}
    >
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox value={q} onChange={setQ} placeholder="Search name, phone or email" />
        <select value={filter} onChange={(event) => setFilter(event.target.value)} className="rounded-lg border border-[#dfe5dc] bg-white px-3 py-2 text-sm text-[#263a2e]" aria-label="Filter users by role">
          {(['All', 'Chefs', 'Customers', 'Admins'] as const).map((option) => (
            <option key={option} value={option}>
              {option} ({memberCounts[option]})
            </option>
          ))}
        </select>
      </div>

      {error && <Notice error>{error}</Notice>}
      {notice && <Notice>{notice}</Notice>}

      {busy ? <Loading label="Loading users and order histories…" /> : !shown.length ? (
        <Empty title="No users found" description="Try changing the search text or role filter." />
      ) : (
        <div className="space-y-3">
          <Table headers={['User', 'Contact', 'Role', 'Customer orders', 'Chef orders', 'Chef access', 'Admin access', 'History']}>
            {shown.map((user) => {
              const userId = String(user._id || user.id || '')
              const isSelf = userId === self
              const expanded = expandedUserId === userId
              const isSaving = savingUserId === userId
              const newUser = isNewUser(user, currentTime)
              return (
                <tr key={userId || user.email || user.name} className="hover:bg-[#fbfcfa]">
                  <td className={cell}>
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-[#20382c]">{user.name || 'Unnamed user'}</strong>
                      {newUser && <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-emerald-700">NEW</span>}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#8a958c]">{user.email || 'No email'}</div>
                  </td>
                  <td className={cell}>{user.phone || user.email || '—'}</td>
                  <td className={cell}><Status>{user.isAdmin ? 'Admin' : user.isChef ? 'Chef' : 'Customer'}</Status></td>
                  <td className={cell}><span className="font-bold text-[#20382c]">{customerCount(user)}</span>{user.orderCount !== undefined && <div className="text-[10px] text-[#89948b]">Spent {formatMoney(user.totalSpent)}</div>}</td>
                  <td className={cell}>{user.isChef ? <><span className="font-bold text-[#20382c]">{chefCount(user)}</span>{user.receivedOrderCount !== undefined && <div className="text-[10px] text-[#89948b]">Order value {formatMoney(user.totalEarned)}</div>}</> : <span className="text-xs text-[#a0aaa2]">—</span>}</td>
                  <td className={cell}><input type="checkbox" checked={!!user.isChef} disabled={isSelf || isSaving} onChange={(event) => void toggle(user, 'chef', event.target.checked)} aria-label={`Enable chef access for ${user.name || 'user'}`} className="h-4 w-4 accent-[#1d6848]" /></td>
                  <td className={cell}><input type="checkbox" checked={!!user.isAdmin} disabled={isSelf || isSaving} onChange={(event) => void toggle(user, 'admin', event.target.checked)} aria-label={`Enable admin access for ${user.name || 'user'}`} className="h-4 w-4 accent-[#1d6848]" />{isSelf && <div className="mt-1 text-[10px] text-[#89948b]">Your account</div>}</td>
                  <td className={cell}><Btn onClick={() => setExpandedUserId(expanded ? '' : userId)} disabled={!userId}>{expanded ? 'Hide history' : 'View history'}</Btn></td>
                </tr>
              )
            })}
          </Table>

          {shown.filter((user) => String(user._id || user.id || '') === expandedUserId).map((user) => (
            <section ref={historySectionRef} key={`history-${expandedUserId}`} id="selected-user-order-history" className="scroll-mt-6 space-y-4 rounded-2xl border border-[#dfe8dd] bg-[#f8faf7] p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><h3 className="text-base font-bold text-[#20382c]">{user.name || 'User'} — order history</h3><p className="mt-1 text-xs text-[#7c887e]">Customer orders and chef-received orders are shown separately.</p></div>
                <Btn onClick={() => setExpandedUserId('')}>Close history</Btn>
              </div>
              <div className={`grid gap-3 ${user.isChef ? 'sm:grid-cols-2' : 'sm:grid-cols-1'}`}>
                <div className="rounded-xl border border-[#e8ece5] bg-white p-4"><p className="text-xs text-[#7c887e]">Orders placed as customer</p><p className="mt-1 text-2xl font-black text-[#20382c]">{customerCount(user)}</p><p className="mt-1 text-xs text-[#7c887e]">Total order value: {formatMoney(user.totalSpent)}</p></div>
                {user.isChef && <div className="rounded-xl border border-[#e8ece5] bg-white p-4"><p className="text-xs text-[#7c887e]">Orders received as chef</p><p className="mt-1 text-2xl font-black text-[#20382c]">{chefCount(user)}</p><p className="mt-1 text-xs text-[#7c887e]">Total received order value: {formatMoney(user.totalEarned)}</p></div>}
              </div>
              {renderOrderHistory('Customer order history', Array.isArray(user.orders) ? user.orders : [], 'This account has not placed any orders.')}
              {user.isChef && renderOrderHistory('Orders received by this chef', Array.isArray(user.receivedOrders) ? user.receivedOrders : [], 'This chef has not received any orders yet.')}
            </section>
          ))}
        </div>
      )}
    </Panel>
  )
}
