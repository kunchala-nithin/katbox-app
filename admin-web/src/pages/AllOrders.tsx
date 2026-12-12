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

type OrderSchedule = {
  date?: string
  timeSlot?: string
  address?: string
  status?: string
}

type OrderRecord = {
  _id?: string
  orderId?: string
  userId?: string | { _id?: string; id?: string }
  userName?: string
  userPhone?: string
  alternatePhone?: string
  customerName?: string
  customerPhone?: string
  user?: AdminUser
  name?: string
  phone?: string
  chefId?: string
  chefName?: string
  chefPhone?: string
  chefAlternatePhone?: string
  chefContactPhone?: string
  chef?: { name?: string; phone?: string; userPhone?: string; alternatePhone?: string }
  chefDetails?: { name?: string; phone?: string; alternatePhone?: string }
  restaurantName?: string
  restaurantPhone?: string
  totalAmount?: number | string
  orderStatus?: string
  serviceType?: string
  isQuickBites?: boolean | string
  refundAmount?: number | string
  refundStatus?: string
  createdAt?: string
  deliveryAddress?: string
  addressDetails?: string
  deliveryDate?: string
  deliverySlot?: string
  deliveryTimeSlot?: string
  quickDeliverySlot?: string
  eventDate?: string
  eventTime?: string
  targetDeliveryTime?: string
  estimatedDeliveryAt?: string
  orderDetails?: {
    deliveryAddress?: string
    addressDetails?: string
    deliveryDate?: string
    deliverySlot?: string
    deliveryTimeSlot?: string
    chefPhone?: string
    contactPhone?: string
  }
  deliverySchedules?: OrderSchedule[]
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

/** Chef details are stored on the order at placement time by the backend. */
const getChefName = (order: OrderRecord): string => {
  const candidates = [
    order.chefName,
    order.restaurantName,
    order.chef?.name,
    order.chefDetails?.name,
  ]
  const value = candidates.find((item) => typeof item === 'string' && item.trim())
  return value ? String(value).trim() : 'Chef details unavailable'
}

const getChefPhone = (order: OrderRecord): string => {
  const candidates = [
    order.chefPhone,
    order.restaurantPhone,
    order.chefContactPhone,
    order.orderDetails?.chefPhone,
    order.chef?.phone,
    order.chef?.userPhone,
    order.chefDetails?.phone,
  ]
  const value = candidates.find((item) => typeof item === 'string' && item.trim())
  return value ? String(value).trim() : 'Phone unavailable'
}

const getDeliveryLocation = (order: OrderRecord): string => {
  const scheduledAddress = order.deliverySchedules?.find((schedule) => schedule.address?.trim())?.address
  const candidates = [
    order.deliveryAddress,
    order.addressDetails,
    order.orderDetails?.deliveryAddress,
    order.orderDetails?.addressDetails,
    scheduledAddress,
  ]
  const value = candidates.find((item) => typeof item === 'string' && item.trim())
  return value ? String(value).trim() : 'Delivery location unavailable'
}

const isTimeOnlyValue = (value?: string): boolean => {
  if (!value) return false
  const raw = String(value).trim()
  // Accept values such as "9:56 PM", "09:56 am" and "21:56".
  // These are time slots, not dates. Parsing them with new Date() can
  // incorrectly produce a date in 2001 on some JavaScript engines.
  return /^(?:\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm)?|\d{1,2}\s*(?:am|pm))$/i.test(raw)
}

const parseRealDate = (value?: string): Date | null => {
  if (!value || isTimeOnlyValue(value)) return null
  const parsed = new Date(String(value).trim())
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

const formatDate = (value?: string): string => {
  const parsed = parseRealDate(value)
  if (!parsed) return ''
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const getServiceType = (order: OrderRecord): string => {
  const raw = String(order.serviceType || '').toLowerCase().replace(/[-_\\s]/g, '')
  if (raw === 'quickbites' || order.isQuickBites === true || String(order.isQuickBites).toLowerCase() === 'true') return 'QuickBites'
  if (raw === 'homemade') return 'Homemade'
  if (raw === 'mealbox') return 'MealBox'
  if (raw === 'catering') return 'Catering'
  return order.serviceType ? String(order.serviceType) : 'Service unavailable'
}

const formatDateTime = (value?: string): string => {
  const parsed = parseRealDate(value)
  if (!parsed) return ''
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

const getDeliveryTime = (order: OrderRecord): string => {
  const normalizedService = String(order.serviceType || '').toLowerCase().replace(/[-_\s]/g, '')
  const isQuickBites =
    normalizedService === 'quickbites' ||
    order.isQuickBites === true ||
    String(order.isQuickBites).toLowerCase() === 'true'

  // QuickBites has a calculated delivery deadline. Use it only when it is a
  // valid full date-time; never parse a time-only slot as a calendar date.
  if (isQuickBites && order.estimatedDeliveryAt) {
    const quickBitesDateTime = formatDateTime(order.estimatedDeliveryAt)
    if (quickBitesDateTime) return quickBitesDateTime
  }

  const firstSchedule = order.deliverySchedules?.[0]
  const rawDateCandidates = [
    order.deliveryDate,
    order.orderDetails?.deliveryDate,
    firstSchedule?.date,
    order.eventDate,
  ]
  const date = rawDateCandidates.find(
    (value) => typeof value === 'string' && value.trim() && !isTimeOnlyValue(value),
  )

  const rawTimeCandidates = [
    order.quickDeliverySlot,
    order.deliverySlot,
    order.deliveryTimeSlot,
    order.orderDetails?.deliverySlot,
    order.orderDetails?.deliveryTimeSlot,
    firstSchedule?.timeSlot,
    order.eventTime,
    // Some legacy Homemade orders saved the selected time in a date-named
    // field. Treat it as a time slot instead of letting Date parse it as 2001.
    ...rawDateCandidates.filter((value) => isTimeOnlyValue(value)),
  ]
  const slot = rawTimeCandidates.find(
    (value) => typeof value === 'string' && value.trim(),
  )

  const formattedDate = formatDate(date)
  if (slot && formattedDate) return `${formattedDate} · ${String(slot).trim()}`
  if (formattedDate && !slot) return formattedDate
  if (slot) return String(slot).trim()

  const estimatedCandidates = [order.estimatedDeliveryAt, order.targetDeliveryTime]
  for (const estimated of estimatedCandidates) {
    const estimatedDateTime = formatDateTime(estimated)
    if (estimatedDateTime) return estimatedDateTime
  }

  return 'Delivery time unavailable'
}

type AllOrdersProps = PageProps & { dateFilter?: string }

export default function AllOrders({ apiToken, dateFilter = '' }: AllOrdersProps) {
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
      setError(
        ordersResult.reason instanceof Error
          ? ordersResult.reason.message
          : 'Failed to load orders.',
      )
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
    return rows.filter((order) => {
      if (dateFilter) {
        const created = order.createdAt ? new Date(order.createdAt) : null
        if (!created || Number.isNaN(created.getTime())) return false
        const localOrderDate = [
          created.getFullYear(),
          String(created.getMonth() + 1).padStart(2, '0'),
          String(created.getDate()).padStart(2, '0'),
        ].join('-')
        if (localOrderDate !== dateFilter) return false
      }

      if (!query) return true

      const searchableValues = [
        order.orderId,
        order._id,
        getOrderCustomerName(order, usersById),
        getOrderCustomerContact(order, usersById),
        getChefName(order),
        getChefPhone(order),
        getDeliveryLocation(order),
        getDeliveryTime(order),
        getServiceType(order),
        order.orderStatus,
      ]
      return searchableValues.some((value) =>
        String(value || '').toLowerCase().includes(query),
      )
    })
  }, [rows, usersById, q, dateFilter])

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
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Could not update order status.',
      )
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
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Could not update refund status.',
      )
    }
  }

  return (
    <Panel
      title="Order operations"
      subtitle="Monitor orders, customer and chef details, delivery information, status and refunds."
    >
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder="Search order, customer, chef, phone, location or status"
        />
        <Btn onClick={() => void load()}>Refresh</Btn>
      </div>
      {dateFilter && (
        <p className="mb-3 text-xs text-[#68766c]">
          Showing orders placed on {new Date(`${dateFilter}T00:00:00`).toLocaleDateString('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
          })}.
        </p>
      )}

      {error && <Notice error>{error}</Notice>}

      {busy ? (
        <Loading />
      ) : !shown.length ? (
        <Empty />
      ) : (
        <Table
          headers={[
            'Order',
            'Customer',
            'Chef',
            'Delivery location',
            'Delivery time',
            'Service type',
            'Amount',
            'Status',
            'Update status',
            'Refund',
          ]}
        >
          {shown.map((order) => {
            const customerName = getOrderCustomerName(order, usersById)
            const customerContact = getOrderCustomerContact(order, usersById)
            const chefName = getChefName(order)
            const chefPhone = getChefPhone(order)
            const deliveryLocation = getDeliveryLocation(order)
            const deliveryTime = getDeliveryTime(order)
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
                  <strong className="block">{chefName}</strong>
                  <span className="mt-0.5 block whitespace-nowrap text-xs text-[#8a958c]">
                    {chefPhone}
                  </span>
                </td>
                <td className={cell}>
                  <span className="block min-w-[180px] max-w-[260px] whitespace-normal text-xs leading-5 text-[#435248]">
                    {deliveryLocation}
                  </span>
                </td>
                <td className={cell}>
                  <span className="block min-w-[130px] whitespace-normal text-xs leading-5 text-[#435248]">
                    {deliveryTime}
                  </span>
                </td>
                <td className={cell}>
                  <span className="inline-flex rounded-full bg-[#eef4ed] px-2.5 py-1 text-xs font-semibold text-[#315642]">
                    {getServiceType(order)}
                  </span>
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
                  <Btn red onClick={() => void refund(order)} disabled={refunded}>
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
