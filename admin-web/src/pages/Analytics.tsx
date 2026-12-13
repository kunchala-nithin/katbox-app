import { useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
  Bar,
} from 'recharts'
import { Download, RefreshCw, TrendingUp, ShoppingBag, Wallet, RotateCcw } from 'lucide-react'
import { apiRequest } from '../services/api'
import { Empty, Loading, Notice, type PageProps, Panel } from './shared'

type AnalyticsOrder = {
  _id?: string
  orderId?: string
  totalAmount?: number | string
  refundAmount?: number | string
  refundStatus?: string
  refundedAt?: string
  orderStatus?: string
  serviceType?: string
  createdAt?: string
}
type Period = '7d' | '30d' | '90d' | 'all'

const money = (value: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0,
}).format(value)

const compactMoney = (value: number) => value >= 100000
  ? `₹${(value / 100000).toFixed(1)}L`
  : value >= 1000 ? `₹${(value / 1000).toFixed(1)}k` : `₹${Math.round(value)}`

function Metric({ title, value, note, icon: Icon }: {
  title: string; value: string; note: string; icon: typeof Wallet
}) {
  return (
    <article className="rounded-2xl border border-[#e9ece5] bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-sm text-[#7c887e]">{title}</p><p className="mt-2 text-2xl font-bold text-[#20382c]">{value}</p></div>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#eff5ef] text-[#286448]"><Icon size={19} /></span>
      </div>
      <p className="mt-3 text-xs leading-5 text-[#849087]">{note}</p>
    </article>
  )
}

export default function Analytics({ apiToken }: PageProps) {
  const [orders, setOrders] = useState<AnalyticsOrder[]>([])
  const [busy, setBusy] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState<Period>('30d')

  const loadOrders = async (manual = false) => {
    if (manual) setRefreshing(true)
    else setBusy(true)
    setError('')
    try {
      const result = await apiRequest<{ orders?: AnalyticsOrder[] }>('/api/orders/all', apiToken)
      setOrders(Array.isArray(result.orders) ? result.orders : [])
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load analytics data.')
    } finally {
      setBusy(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    let active = true
    if (!apiToken) {
      setBusy(false)
      setError('Your admin API session is unavailable. Please sign in again.')
      return () => { active = false }
    }
    setBusy(true)
    setError('')
    apiRequest<{ orders?: AnalyticsOrder[] }>('/api/orders/all', apiToken)
      .then((result) => { if (active) setOrders(Array.isArray(result.orders) ? result.orders : []) })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : 'Unable to load analytics data.') })
      .finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [apiToken])

  const periodStart = useMemo(() => {
    if (period === 'all') return null
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - (period === '7d' ? 6 : period === '30d' ? 29 : 89))
    return date
  }, [period])

  const filteredOrders = useMemo(() => orders.filter((order) => {
    if (!periodStart) return true
    if (!order.createdAt) return false
    const created = new Date(order.createdAt)
    return !Number.isNaN(created.getTime()) && created >= periodStart
  }), [orders, periodStart])

  const grossOrderValue = filteredOrders.reduce((sum, order) => {
    const amount = Number(order.totalAmount)
    return sum + (Number.isFinite(amount) ? amount : 0)
  }, 0)

  const refundsMarkedProcessed = filteredOrders.reduce((sum, order) => {
    if (String(order.refundStatus || '').trim().toLowerCase() !== 'refunded') return sum
    const amount = Number(order.refundAmount)
    return sum + (Number.isFinite(amount) ? amount : 0)
  }, 0)

  const netOrderValue = Math.max(0, grossOrderValue - refundsMarkedProcessed)
  const averageOrderValue = grossOrderValue / (filteredOrders.length || 1)

  const serviceData = useMemo(() => {
    const groups = new Map<string, { service: string; orders: number; value: number }>()
    filteredOrders.forEach((order) => {
      const service = String(order.serviceType || 'Other').replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      const current = groups.get(service) || { service, orders: 0, value: 0 }
      current.orders += 1
      const amount = Number(order.totalAmount)
      current.value += Number.isFinite(amount) ? amount : 0
      groups.set(service, current)
    })
    return Array.from(groups.values()).sort((a, b) => b.value - a.value)
  }, [filteredOrders])

  const trendData = useMemo(() => {
    const groups = new Map<string, { label: string; gross: number; refunds: number; net: number }>()
    const dates = filteredOrders.map((order) => order.createdAt ? new Date(order.createdAt) : null)
      .filter((date): date is Date => Boolean(date && !Number.isNaN(date.getTime())))
    if (period === 'all') {
      const first = dates.length ? new Date(Math.min(...dates.map((date) => date.getTime()))) : new Date()
      const cursor = new Date(first.getFullYear(), first.getMonth(), 1)
      const last = new Date()
      last.setDate(1)
      while (cursor <= last) {
        const key = `${cursor.getFullYear()}-${cursor.getMonth()}`
        groups.set(key, { label: cursor.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }), gross: 0, refunds: 0, net: 0 })
        cursor.setMonth(cursor.getMonth() + 1)
      }
      filteredOrders.forEach((order) => {
        if (!order.createdAt) return
        const date = new Date(order.createdAt)
        const bucket = groups.get(`${date.getFullYear()}-${date.getMonth()}`)
        if (!bucket) return
        const amount = Number(order.totalAmount) || 0
        const refund = String(order.refundStatus || '').toLowerCase() === 'refunded' ? Number(order.refundAmount) || 0 : 0
        bucket.gross += amount
        bucket.refunds += refund
        bucket.net += amount - refund
      })
    } else {
      const days = period === '7d' ? 7 : period === '30d' ? 30 : 90
      const start = periodStart || new Date()
      for (let index = 0; index < days; index += 1) {
        const date = new Date(start)
        date.setDate(start.getDate() + index)
        const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
        groups.set(key, { label: date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), gross: 0, refunds: 0, net: 0 })
      }
      filteredOrders.forEach((order) => {
        if (!order.createdAt) return
        const date = new Date(order.createdAt)
        const bucket = groups.get(`${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`)
        if (!bucket) return
        const amount = Number(order.totalAmount) || 0
        const refund = String(order.refundStatus || '').toLowerCase() === 'refunded' ? Number(order.refundAmount) || 0 : 0
        bucket.gross += amount
        bucket.refunds += refund
        bucket.net += amount - refund
      })
    }
    return Array.from(groups.values())
  }, [filteredOrders, period, periodStart])

  const downloadCsv = () => {
    const header = ['Order ID', 'Created At', 'Service', 'Order Status', 'Gross Order Value', 'Refund Amount', 'Refund Status']
    const rows = filteredOrders.map((order) => [
      order.orderId || order._id || '', order.createdAt || '', order.serviceType || '', order.orderStatus || '',
      Number(order.totalAmount) || 0, String(order.refundStatus || '').toLowerCase() === 'refunded' ? Number(order.refundAmount) || 0 : 0,
      order.refundStatus || '',
    ])
    const csv = [header, ...rows].map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `katbox-analytics-${period}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-5">
      {error && <Notice error>{error}</Notice>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-lg font-bold text-[#20382c]">Business performance</h2><p className="mt-1 text-sm text-[#7c887e]">Order value and refund records from the protected Admin orders endpoint.</p></div>
        <div className="flex flex-wrap gap-2">
          <select value={period} onChange={(event) => setPeriod(event.target.value as Period)} className="rounded-lg border border-[#dfe6dd] bg-white px-3 py-2 text-sm text-[#294536]">
            <option value="7d">Last 7 days</option><option value="30d">Last 30 days</option><option value="90d">Last 90 days</option><option value="all">All available orders</option>
          </select>
          <button onClick={() => void loadOrders(true)} disabled={refreshing || busy} className="inline-flex items-center gap-2 rounded-lg border border-[#dfe6dd] bg-white px-3 py-2 text-sm font-semibold text-[#294536] hover:bg-[#f4f7f2] disabled:opacity-50"><RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} /> Refresh</button>
          <button onClick={downloadCsv} disabled={busy || filteredOrders.length === 0} className="inline-flex items-center gap-2 rounded-lg bg-[#174b38] px-3 py-2 text-sm font-semibold text-white hover:bg-[#103c2c] disabled:opacity-50"><Download size={14} /> Export CSV</button>
        </div>
      </div>

      {busy ? <Loading label="Loading business analytics…" /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric title="Gross order value" value={money(grossOrderValue)} note="Total order value in the selected period; not cash collected." icon={Wallet} />
            <Metric title="Refunds marked processed" value={money(refundsMarkedProcessed)} note="Refund records marked Refunded by the admin system." icon={RotateCcw} />
            <Metric title="Net order value after recorded refunds" value={money(netOrderValue)} note="Gross order value minus recorded processed refunds." icon={TrendingUp} />
            <Metric title="Average order value" value={money(averageOrderValue)} note={`Across ${filteredOrders.length.toLocaleString('en-IN')} returned verified orders.`} icon={ShoppingBag} />
          </div>

          <Panel title="Order value trend" subtitle="Gross order value and recorded refunds grouped by day or month.">
            {trendData.length ? <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 10, left: 4, bottom: 0 }}>
                  <defs><linearGradient id="analyticsGrossFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#286448" stopOpacity={0.22}/><stop offset="95%" stopColor="#286448" stopOpacity={0.01}/></linearGradient></defs>
                  <CartesianGrid stroke="#edf1eb" strokeDasharray="4 4" vertical={false}/>
                  <XAxis dataKey="label" tick={{ fill: '#849087', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={22}/>
                  <YAxis tickFormatter={compactMoney} tick={{ fill: '#849087', fontSize: 11 }} axisLine={false} tickLine={false} width={55}/>
                  <Tooltip formatter={(value, name) => [money(Number(value) || 0), String(name)]} contentStyle={{ borderRadius: 12, border: '1px solid #e8ece5', fontSize: 12 }}/>
                  <Area type="monotone" dataKey="gross" name="Gross order value" stroke="#286448" strokeWidth={2.5} fill="url(#analyticsGrossFill)"/>
                  <Area type="monotone" dataKey="refunds" name="Refunds marked processed" stroke="#c45b5b" strokeWidth={2} fill="#c45b5b" fillOpacity={0.07}/>
                </AreaChart>
              </ResponsiveContainer>
            </div> : <Empty title="No order data for this period" description="Try a wider date range or refresh the data."/>}
          </Panel>

          <Panel title="Service-wise performance" subtitle="Order count and gross order value grouped by service type.">
            {serviceData.length ? <div className="h-[280px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={serviceData} margin={{ top: 10, right: 12, left: 4, bottom: 8 }}>
                  <CartesianGrid stroke="#edf1eb" strokeDasharray="4 4" vertical={false}/>
                  <XAxis dataKey="service" tick={{ fill: '#64746a', fontSize: 11 }} axisLine={false} tickLine={false}/>
                  <YAxis tickFormatter={compactMoney} tick={{ fill: '#849087', fontSize: 11 }} axisLine={false} tickLine={false} width={55}/>
                  <Tooltip formatter={(value) => money(Number(value) || 0)}/>
                  <Bar dataKey="value" name="Gross order value" fill="#286448" radius={[7, 7, 0, 0]}/>
                </BarChart>
              </ResponsiveContainer>
            </div> : <Empty/>}
            {serviceData.length > 0 && <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[420px] text-left text-sm"><thead><tr className="border-b border-[#edf0eb] text-xs text-[#7c887e]"><th className="py-2">Service</th><th className="py-2 text-right">Orders</th><th className="py-2 text-right">Gross order value</th></tr></thead><tbody>{serviceData.map((item) => <tr key={item.service} className="border-b border-[#f0f2ee]"><td className="py-3 font-medium text-[#294536]">{item.service}</td><td className="py-3 text-right text-[#59685e]">{item.orders}</td><td className="py-3 text-right font-semibold text-[#20382c]">{money(item.value)}</td></tr>)}</tbody></table></div>}
          </Panel>

          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
            Financial interpretation: the Admin orders endpoint returns orders marked advance-verified, paid or payment-captured. `totalAmount` represents order value and may include unpaid balance. `refundStatus: Refunded` is an admin record; the backend documentation says the actual money movement is handled outside the app. These figures are operational analytics, not bank settlement or accounting totals.
          </div>
        </>
      )}
    </div>
  )
}
