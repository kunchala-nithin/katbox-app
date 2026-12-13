import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  ChefHat,
  Clock3,
  RefreshCw,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type DashboardPage = 'All Orders' | 'All Users' | 'All Chefs'

type OrderRecord = {
  _id?: string
  orderId?: string
  totalAmount?: number | string
  orderStatus?: string
  serviceType?: string
  createdAt?: string
  userName?: string
  userPhone?: string
  chefName?: string
  refundAmount?: number | string
  refundStatus?: string
  refundedAt?: string
}

type UserRecord = { _id?: string; isChef?: boolean }
type ChefRecord = { _id?: string; userIsChef?: boolean }
type Period = '7d' | '30d' | '90d' | 'all'

type DashboardData = {
  orders: OrderRecord[]
  users: number
  chefs: number
}

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'https://katbox-app.onrender.com').replace(/\/+$/, '')

async function readApiResponse<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  })

  let result: any
  try {
    result = await response.json()
  } catch {
    throw new Error(`The server returned an invalid response (${response.status}).`)
  }

  if (!response.ok || result?.success !== true) {
    throw new Error(result?.message || `Request failed (${response.status}).`)
  }

  return result as T
}

function money(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}

function compactMoney(value: number) {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)}k`
  return `₹${Math.round(value)}`
}

function normalizedStatus(status?: string) {
  const value = String(status || 'Placed').trim().toLowerCase()
  if (value.includes('deliver') || value.includes('complete')) return 'Completed'
  if (value.includes('cancel')) return 'Cancelled'
  if (value.includes('refund')) return 'Refunded'
  if (value.includes('prepar') || value.includes('pack') || value.includes('ready') || value.includes('accept')) return 'In progress'
  return 'Placed'
}

function statusClass(status: string) {
  if (status === 'Completed') return 'bg-emerald-50 text-emerald-700'
  if (status === 'Cancelled' || status === 'Refunded') return 'bg-rose-50 text-rose-700'
  if (status === 'In progress') return 'bg-amber-50 text-amber-700'
  return 'bg-sky-50 text-sky-700'
}

function MetricCard({
  title,
  value,
  note,
  icon: Icon,
  tone,
  loading,
}: {
  title: string
  value: string
  note: string
  icon: typeof Wallet
  tone: string
  loading: boolean
}) {
  return (
    <article className="rounded-2xl border border-[#e8ece5] bg-white p-5 shadow-[0_5px_20px_rgba(25,55,40,0.035)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-3 text-2xl font-bold tracking-tight text-[#183b2d] sm:text-3xl">
            {loading ? <span className="inline-block h-8 w-24 animate-pulse rounded-md bg-slate-100" /> : value}
          </p>
        </div>
        <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tone}`}>
          <Icon size={20} />
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">{note}</p>
    </article>
  )
}

export default function Dashboard({
  apiToken,
  onNavigate,
}: {
  apiToken: string | null
  onNavigate: (page: DashboardPage) => void
}) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState<Period>('30d')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const loadDashboard = useCallback(async (manual = false) => {
    if (!apiToken) {
      setLoading(false)
      setError('Your admin API session is not available. Please sign in again.')
      return
    }

    if (manual) setRefreshing(true)
    else setLoading(true)
    setError('')

    try {
      const [ordersResult, usersResult, chefsResult] = await Promise.all([
        readApiResponse<{ orders?: OrderRecord[]; count?: number }>('/api/orders/all', apiToken),
        readApiResponse<{ users?: UserRecord[]; total?: number }>('/auth/admin/users', apiToken),
        readApiResponse<{ chefs?: ChefRecord[]; total?: number }>('/api/chefs/admin/all', apiToken),
      ])

      const orders = Array.isArray(ordersResult.orders) ? ordersResult.orders : []
      const users = Array.isArray(usersResult.users) ? usersResult.users : []
      const chefs = Array.isArray(chefsResult.chefs) ? chefsResult.chefs : []

      setData({
        orders,
        users: typeof usersResult.total === 'number' ? usersResult.total : users.length,
        chefs: chefs.filter((chef) => chef.userIsChef !== false).length,
      })
      setLastUpdated(new Date())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load dashboard data.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [apiToken])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  const allOrders = data?.orders ?? []
  // This endpoint returns advance-verified, paid or payment-captured orders.
  // totalAmount is order value, not necessarily cash collected (some orders
  // have only an advance paid). Keep the dashboard labels explicit.
  const grossVerifiedOrderValue = useMemo(
    () => allOrders.reduce((sum, order) => {
      const amount = Number(order.totalAmount)
      return sum + (Number.isFinite(amount) ? amount : 0)
    }, 0),
    [allOrders],
  )

  const refundsMarkedProcessed = useMemo(
    () => allOrders.reduce((sum, order) => {
      if (String(order.refundStatus || '').trim().toLowerCase() !== 'refunded') return sum
      const amount = Number(order.refundAmount)
      return sum + (Number.isFinite(amount) ? amount : 0)
    }, 0),
    [allOrders],
  )

  const netOrderValueAfterRecordedRefunds = Math.max(0, grossVerifiedOrderValue - refundsMarkedProcessed)

  const periodStart = useMemo(() => {
    if (period === 'all') return null
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - (period === '7d' ? 6 : period === '30d' ? 29 : 89))
    return date
  }, [period])

  const periodOrders = useMemo(() => {
    if (!periodStart) return allOrders
    return allOrders.filter((order) => {
      const created = order.createdAt ? new Date(order.createdAt) : null
      return created && !Number.isNaN(created.getTime()) && created >= periodStart
    })
  }, [allOrders, periodStart])

  const periodRevenue = useMemo(() => periodOrders.reduce((sum, order) => {
    const amount = Number(order.totalAmount)
    return sum + (Number.isFinite(amount) ? amount : 0)
  }, 0), [periodOrders])

  const previousPeriodRevenue = useMemo(() => {
    if (period === 'all' || !periodStart) return null
    const duration = period === '7d' ? 7 : period === '30d' ? 30 : 90
    const previousStart = new Date(periodStart)
    previousStart.setDate(previousStart.getDate() - duration)
    return allOrders.reduce((sum, order) => {
      const created = order.createdAt ? new Date(order.createdAt) : null
      const amount = Number(order.totalAmount)
      if (created && !Number.isNaN(created.getTime()) && created >= previousStart && created < periodStart && Number.isFinite(amount)) return sum + amount
      return sum
    }, 0)
  }, [allOrders, period, periodStart])

  const revenueChange = previousPeriodRevenue && previousPeriodRevenue > 0
    ? ((periodRevenue - previousPeriodRevenue) / previousPeriodRevenue) * 100
    : null

  const chartData = useMemo(() => {
    const buckets = new Map<string, { label: string; revenue: number; orders: number; key: string }>()
    const now = new Date()

    if (period === 'all') {
      const validDates = periodOrders
        .map((order) => order.createdAt ? new Date(order.createdAt) : null)
        .filter((date): date is Date => Boolean(date && !Number.isNaN(date.getTime())))
      const first = validDates.length
        ? new Date(Math.min(...validDates.map((date) => date.getTime())))
        : new Date(now.getFullYear(), now.getMonth(), 1)
      const cursor = new Date(first.getFullYear(), first.getMonth(), 1)
      const last = new Date(now.getFullYear(), now.getMonth(), 1)
      while (cursor <= last) {
        const key = `${cursor.getFullYear()}-${cursor.getMonth()}`
        buckets.set(key, {
          key,
          label: cursor.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
          revenue: 0,
          orders: 0,
        })
        cursor.setMonth(cursor.getMonth() + 1)
      }
      periodOrders.forEach((order) => {
        if (!order.createdAt) return
        const date = new Date(order.createdAt)
        if (Number.isNaN(date.getTime())) return
        const bucket = buckets.get(`${date.getFullYear()}-${date.getMonth()}`)
        if (!bucket) return
        const amount = Number(order.totalAmount)
        bucket.revenue += Number.isFinite(amount) ? amount : 0
        bucket.orders += 1
      })
    } else {
      const days = period === '7d' ? 7 : period === '30d' ? 30 : 90
      const start = periodStart || new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1))
      for (let index = 0; index < days; index += 1) {
        const date = new Date(start)
        date.setDate(start.getDate() + index)
        const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
        buckets.set(key, {
          key,
          label: date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
          revenue: 0,
          orders: 0,
        })
      }
      periodOrders.forEach((order) => {
        if (!order.createdAt) return
        const date = new Date(order.createdAt)
        if (Number.isNaN(date.getTime())) return
        const bucket = buckets.get(`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`)
        if (!bucket) return
        const amount = Number(order.totalAmount)
        bucket.revenue += Number.isFinite(amount) ? amount : 0
        bucket.orders += 1
      })
    }

    return Array.from(buckets.values())
  }, [period, periodOrders, periodStart])

  const statusCounts = useMemo(() => {
    const counts = [
      { label: 'Placed', count: 0, color: 'bg-sky-500' },
      { label: 'In progress', count: 0, color: 'bg-amber-500' },
      { label: 'Completed', count: 0, color: 'bg-emerald-500' },
      { label: 'Cancelled / refunded', count: 0, color: 'bg-rose-500' },
    ]
    allOrders.forEach((order) => {
      const status = normalizedStatus(order.orderStatus)
      if (status === 'Cancelled' || status === 'Refunded') counts[3].count += 1
      else if (status === 'Completed') counts[2].count += 1
      else if (status === 'In progress') counts[1].count += 1
      else counts[0].count += 1
    })
    return counts
  }, [allOrders])

  const recentOrders = useMemo(() => [...allOrders]
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .slice(0, 6), [allOrders])

  const metrics = [
    { title: 'Gross Verified Order Value', value: money(grossVerifiedOrderValue), note: 'Total value of orders returned by the verified-orders API', icon: Wallet, tone: 'bg-amber-50 text-amber-700' },
    { title: 'Verified Orders', value: allOrders.length.toLocaleString('en-IN'), note: 'Advance-verified, paid or payment-captured orders', icon: ShoppingBag, tone: 'bg-emerald-50 text-emerald-700' },
    { title: 'Refunds Marked Processed', value: money(refundsMarkedProcessed), note: 'Refund records marked Refunded in KatBox', icon: Activity, tone: 'bg-rose-50 text-rose-700' },
    { title: 'Net Order Value After Recorded Refunds', value: money(netOrderValueAfterRecordedRefunds), note: 'Gross verified order value less recorded refunds', icon: Wallet, tone: 'bg-teal-50 text-teal-700' },
    { title: 'Registered Users', value: (data?.users ?? 0).toLocaleString('en-IN'), note: 'All registered platform accounts', icon: Users, tone: 'bg-sky-50 text-sky-700' },
    { title: 'Active Chef Profiles', value: (data?.chefs ?? 0).toLocaleString('en-IN'), note: 'Chef profiles with chef access enabled', icon: ChefHat, tone: 'bg-violet-50 text-violet-700' },
  ]

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#153e2e] via-[#1c553d] to-[#286448] px-6 py-7 text-white shadow-[0_12px_30px_rgba(21,62,46,0.14)] sm:px-8">
        <div className="relative z-10 max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold tracking-[0.13em] text-[#f3d58a]">
            <Activity size={13} /> PLATFORM OVERVIEW
          </div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Welcome to your control center.</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/75">Monitor orders, revenue, customers and chef activity from one place.</p>
          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-white/75">
            <span className="inline-flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${error ? 'bg-rose-300' : loading ? 'bg-amber-300' : 'bg-emerald-300'}`} />{error ? 'Connection issue' : loading ? 'Connecting to KatBox API' : 'Live data connected'}</span>
            {lastUpdated && <span>Last updated {lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>}
          </div>
        </div>
        <div className="pointer-events-none absolute -right-8 -top-20 h-72 w-72 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-2 -top-14 h-60 w-60 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute bottom-0 right-14 text-white/10"><ChefHat size={150} strokeWidth={1} /></div>
      </section>

      {error && (
        <div className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between">
          <span>{error}</span>
          <button onClick={() => void loadDashboard(true)} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-semibold hover:bg-rose-100">
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map((metric) => (
          <MetricCard key={metric.title} {...metric} loading={loading && !data} />
        ))}
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,0.85fr)]">
        <article className="min-w-0 rounded-2xl border border-[#e8ece5] bg-white p-5 shadow-[0_5px_20px_rgba(25,55,40,0.035)] sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="font-bold text-[#183b2d]">Gross verified order value</h3>
              <p className="mt-1 text-xs text-slate-500">Daily gross order value for orders returned by the verified-orders endpoint</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={period} onChange={(event) => setPeriod(event.target.value as Period)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#286448]">
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
                <option value="all">All available orders</option>
              </select>
              <button onClick={() => void loadDashboard(true)} disabled={refreshing} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60">
                <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} /> Refresh
              </button>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-2xl font-bold tracking-tight text-[#183b2d]">{loading && !data ? '—' : money(periodRevenue)}</p>
              <p className="mt-1 text-xs text-slate-500">{periodOrders.length.toLocaleString('en-IN')} verified orders · order value, not cash collected</p>
            </div>
            {revenueChange !== null && (
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${revenueChange >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                {revenueChange >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                {Math.abs(revenueChange).toFixed(1)}% vs previous period
              </span>
            )}
          </div>
          <div className="mt-4 h-[260px] w-full">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="katboxRevenueFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2b7652" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#2b7652" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#edf1eb" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#849087', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={22} />
                  <YAxis tickFormatter={compactMoney} tick={{ fill: '#849087', fontSize: 11 }} axisLine={false} tickLine={false} width={55} />
                  <Tooltip formatter={(value) => [money(Number(value) || 0), 'Revenue']} labelFormatter={(label) => `Date: ${label}`} contentStyle={{ borderRadius: 12, border: '1px solid #e8ece5', fontSize: 12 }} />
                  <Area type="monotone" dataKey="revenue" stroke="#286448" strokeWidth={2.5} fill="url(#katboxRevenueFill)" activeDot={{ r: 5, strokeWidth: 0 }} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="grid h-full place-items-center text-sm text-slate-500">No verified order data for this period.</div>
            )}
          </div>
        </article>

        <article className="rounded-2xl border border-[#e8ece5] bg-white p-5 shadow-[0_5px_20px_rgba(25,55,40,0.035)] sm:p-6">
          <div>
            <h3 className="font-bold text-[#183b2d]">Order activity</h3>
            <p className="mt-1 text-xs text-slate-500">Status breakdown of orders returned by the verified-orders endpoint</p>
          </div>
          <div className="mt-6 space-y-5">
            {statusCounts.map((item) => {
              const percentage = allOrders.length ? (item.count / allOrders.length) * 100 : 0
              return (
                <div key={item.label}>
                  <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2 text-slate-600"><span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />{item.label}</span>
                    <strong className="text-[#183b2d]">{item.count}</strong>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${item.color} transition-all`} style={{ width: `${percentage}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
          <div className="mt-7 rounded-xl bg-[#f4f7f2] p-4">
            <p className="text-xs font-medium text-slate-500">Verified order count</p>
            <p className="mt-1 text-2xl font-bold text-[#183b2d]">{allOrders.length.toLocaleString('en-IN')}</p>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">The backend includes orders marked advance-verified, paid or payment-captured. Some may have only an advance paid.</p>
          </div>
        </article>
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.85fr)]">
        <article className="min-w-0 overflow-hidden rounded-2xl border border-[#e8ece5] bg-white shadow-[0_5px_20px_rgba(25,55,40,0.035)]">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div>
              <h3 className="font-bold text-[#183b2d]">Recent orders</h3>
              <p className="mt-1 text-xs text-slate-500">Latest advance-verified, paid or payment-captured orders</p>
            </div>
            <button onClick={() => onNavigate('All Orders')} className="inline-flex items-center gap-1 text-xs font-bold text-[#286448] hover:text-[#153e2e]">View all <ArrowUpRight size={14} /></button>
          </div>
          {recentOrders.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[590px] text-left text-sm">
                <thead className="bg-slate-50/80 text-[11px] uppercase tracking-wide text-slate-500">
                  <tr><th className="px-5 py-3 font-semibold sm:px-6">Order</th><th className="px-4 py-3 font-semibold">Customer</th><th className="px-4 py-3 font-semibold">Service</th><th className="px-4 py-3 font-semibold">Status</th><th className="px-5 py-3 text-right font-semibold sm:px-6">Amount</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentOrders.map((order, index) => {
                    const status = normalizedStatus(order.orderStatus)
                    const amount = Number(order.totalAmount)
                    return (
                      <tr key={order._id || order.orderId || index} className="hover:bg-[#fbfcfa]">
                        <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-[#214b37] sm:px-6">{order.orderId || 'Order'}</td>
                        <td className="max-w-[150px] truncate px-4 py-3.5 text-slate-700">{order.userName || 'Customer'}</td>
                        <td className="whitespace-nowrap px-4 py-3.5 capitalize text-slate-500">{String(order.serviceType || '—').replace(/[-_]/g, ' ')}</td>
                        <td className="px-4 py-3.5"><span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClass(status)}`}>{status}</span></td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right font-semibold text-slate-800 sm:px-6">{money(Number.isFinite(amount) ? amount : 0)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid min-h-44 place-items-center px-5 text-center text-sm text-slate-500">{loading ? 'Loading recent orders…' : 'No advance-verified, paid or payment-captured orders found.'}</div>
          )}
        </article>

        <article className="rounded-2xl border border-[#e8ece5] bg-white p-5 shadow-[0_5px_20px_rgba(25,55,40,0.035)] sm:p-6">
          <div>
            <h3 className="font-bold text-[#183b2d]">Platform management</h3>
            <p className="mt-1 text-xs text-slate-500">Jump directly to an admin workspace</p>
          </div>
          <div className="mt-4 space-y-2">
            <button onClick={() => onNavigate('All Orders')} className="group flex w-full items-center gap-3 rounded-xl border border-slate-100 p-3 text-left transition hover:border-[#d5e5d9] hover:bg-[#f7faf6]">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><ShoppingBag size={18} /></span>
              <span className="min-w-0 flex-1"><strong className="block text-sm text-slate-800">Manage orders</strong><span className="mt-0.5 block text-xs text-slate-500">Review and update customer orders</span></span>
              <ArrowUpRight size={16} className="text-slate-400 transition group-hover:text-[#286448]" />
            </button>
            <button onClick={() => onNavigate('All Users')} className="group flex w-full items-center gap-3 rounded-xl border border-slate-100 p-3 text-left transition hover:border-[#d5e5d9] hover:bg-[#f7faf6]">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-700"><Users size={18} /></span>
              <span className="min-w-0 flex-1"><strong className="block text-sm text-slate-800">Manage users</strong><span className="mt-0.5 block text-xs text-slate-500">View customer and admin accounts</span></span>
              <ArrowUpRight size={16} className="text-slate-400 transition group-hover:text-[#286448]" />
            </button>
            <button onClick={() => onNavigate('All Chefs')} className="group flex w-full items-center gap-3 rounded-xl border border-slate-100 p-3 text-left transition hover:border-[#d5e5d9] hover:bg-[#f7faf6]">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 text-violet-700"><ChefHat size={18} /></span>
              <span className="min-w-0 flex-1"><strong className="block text-sm text-slate-800">Manage chefs</strong><span className="mt-0.5 block text-xs text-slate-500">Manage chef profiles and access</span></span>
              <ArrowUpRight size={16} className="text-slate-400 transition group-hover:text-[#286448]" />
            </button>
          </div>
          <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-500"><Clock3 size={13} /> Dashboard refreshes when you revisit or press Refresh.</div>
        </article>
      </section>
    </div>
  )
}
