import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiRequest, jsonBody } from '../services/api'
import {
  Btn,
  cell,
  Empty,
  Loading,
  Notice,
  type PageProps,
  Panel,
  SearchBox,
  Status,
  Table,
} from './shared'

type AdminUser = {
  _id?: string
  id?: string
  name?: string
  email?: string
  phone?: string
  mobile?: string
}

type OrderRecord = {
  _id?: string
  orderId?: string
  userId?: string | { _id?: string; id?: string }
  userName?: string
  userPhone?: string
  customerName?: string
  customerPhone?: string
  user?: AdminUser
  name?: string
  phone?: string
  totalAmount?: number | string
  orderStatus?: string
  refundAmount?: number | string
  refundStatus?: string
  createdAt?: string
}

const getId = (value: OrderRecord['userId']): string => {
  if (!value) return ''
  if (typeof value === 'string') return value
  return String(value._id || value.id || '')
}

const getOrderCustomerName = (
  order: OrderRecord,
  usersById: Map<string, AdminUser>,
): string => {
  const linkedUser = usersById.get(getId(order.userId))
  const candidates = [
    order.userName,
    order.customerName,
    order.user?.name,
    linkedUser?.name,
    order.name,
  ]
  const name = candidates.find((value) => typeof value === 'string' && value.trim())
  return name ? String(name).trim() : 'Customer details unavailable'
}

const getOrderCustomerContact = (
  order: OrderRecord,
  usersById: Map<string, AdminUser>,
): string => {
  const linkedUser = usersById.get(getId(order.userId))
  return String(
    order.userPhone ||
      order.customerPhone ||
      order.user?.phone ||
      order.user?.mobile ||
      linkedUser?.phone ||
      linkedUser?.mobile ||
      linkedUser?.email ||
      order.phone ||
      '',
  ).trim()
}

export default function AllOrders({ apiToken }: PageProps) {
  const [rows, setRows] = useState<OrderRecord[]>([])
  const [usersById, setUsersById] = useState<Map<string, AdminUser>>(new Map())
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')

  const load = useCallback(async () => {
    setBusy(true)
    setError('')

    const [ordersResult, usersResult] = await Promise.allSettled([
      apiRequest<{ orders?: OrderRecord[] }>('/api/orders/all', apiToken),
      apiRequest<{ users?: AdminUser[] }>('/auth/admin/users', apiToken),
    ])

    if (ordersResult.status === 'fulfilled') {
      const orders = Array.isArray(ordersResult.value.orders)
        ? ordersResult.value.orders
        : []
      setRows(orders)
    } else {
      setRows([])
      setError(ordersResult.reason instanceof Error
        ? ordersResult.reason.message
        : 'Failed to load orders.')
    }

    if (usersResult.status === 'fulfilled') {
      const users = Array.isArray(usersResult.value.users)
        ? usersResult.value.users
        : []
      const lookup = new Map<string, AdminUser>()
      users.forEach((user) => {
        const id = String(user._id || user.id || '')
        if (id) lookup.set(id, user)
      })
      setUsersById(lookup)
    } else {
      // The order's stored userName remains available as a fallback if the
      // account lookup endpoint is temporarily unavailable.
      setUsersById(new Map())
    }

    setBusy(false)
  }, [apiToken])

  useEffect(() => {
    void load()
  }, [load])

  const shown = useMemo(() => {
    const query = q.trim().toLowerCase()
    if (!query) return rows

    return rows.filter((order) => {
      const customerName = getOrderCustomerName(order, usersById).toLowerCase()
      const customerContact = getOrderCustomerContact(order, usersById).toLowerCase()
      return [
        order.orderId,
        order._id,
        customerName,
        customerContact,
        order.orderStatus,
      ].some((value) => String(value || '').toLowerCase().includes(query))
    })
  }, [rows, usersById, q])

  const change = async (order: OrderRecord, status: string) => {
    const orderIdentifier = order.orderId || order._id
    if (!orderIdentifier) {
      setError('This order does not have a valid order ID.')
      return
    }

    try {
      await apiRequest(
        `/api/orders/${orderIdentifier}/status`,
        apiToken,
        jsonBody('PATCH', { status }),
      )
      await load()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update order status.')
    }
  }

  const refund = async (order: OrderRecord) => {
    const currentStatus = String(order.orderStatus || '').toLowerCase()
    if (currentStatus !== 'cancelled' && currentStatus !== 'canceled') {
      setError('Refunds can only be marked processed for cancelled orders.')
      return
    }

    if (Number(order.refundAmount || 0) <= 0) {
      setError('There is no refund amount due for this order.')
      return
    }

    const amount = Number(order.refundAmount || 0)
    if (!window.confirm(
      `Confirm that ₹${amount.toLocaleString('en-IN')} has already been refunded to the customer. This only records the refund as processed.`,
    )) return

    const orderIdentifier = order.orderId || order._id
    if (!orderIdentifier) {
      setError('This order does not have a valid order ID.')
      return
    }

    try {
      await apiRequest(
        `/api/orders/${orderIdentifier}/refund`,
        apiToken,
        jsonBody('PATCH'),
      )
      await load()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update refund status.')
    }
  }

  return (
    <Panel
      title="Order operations"
      subtitle="Monitor orders, update status and process refunds where appropriate."
    >
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder="Search order ID, customer, phone or status"
        />
        <Btn onClick={() => void load()}>Refresh</Btn>
      </div>

      {error && <Notice error>{error}</Notice>}

      {busy ? (
        <Loading />
      ) : !shown.length ? (
        <Empty />
      ) : (
        <Table headers={['Order', 'Customer', 'Amount', 'Status', 'Update status', 'Refund']}>
          {shown.map((order) => {
            const customerName = getOrderCustomerName(order, usersById)
            const customerContact = getOrderCustomerContact(order, usersById)
            const status = order.orderStatus || 'Placed'
            const refunded = String(order.refundStatus || '').toLowerCase() === 'refunded'

            return (
              <tr key={order._id || order.orderId}>
                <td className={cell}>
                  <strong>{order.orderId || order._id || '—'}</strong>
                  <div className="text-xs text-[#8a958c]">
                    {order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN') : ''}
                  </div>
                </td>
                <td className={cell}>
                  <strong className="block">{customerName}</strong>
                  {customerContact && (
                    <span className="mt-0.5 block text-xs text-[#8a958c]">{customerContact}</span>
                  )}
                </td>
                <td className={cell}>
                  ₹{Number(order.totalAmount || 0).toLocaleString('en-IN')}
                </td>
                <td className={cell}>
                  <Status>{status}</Status>
                </td>
                <td className={cell}>
                  <select
                    value={status}
                    onChange={(event) => void change(order, event.target.value)}
                    className="max-w-[175px] rounded-lg border border-[#dfe5dc] px-2 py-2 text-xs"
                  >
                    {[
                      'Placed',
                      'Confirmed',
                      'Accepted',
                      'Preparing',
                      'Prepared & Packing',
                      'Ready',
                      'Out for Delivery',
                      'Delivered',
                      'Cancelled',
                    ].map((value) => (
                      <option key={value} value={value}>{value}</option>
                    ))}
                  </select>
                </td>
                <td className={cell}>
                  <Btn red onClick={() => void refund(order)}>
                    {refunded ? 'Refunded' : 'Mark refund processed'}
                  </Btn>
                </td>
              </tr>
            )
          })}
        </Table>
      )}
    </Panel>
  )
}
