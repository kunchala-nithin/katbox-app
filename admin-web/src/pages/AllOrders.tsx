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
  items?: unknown
  selections?: unknown
  addons?: unknown
  menuName?: string
  menuImage?: string
  occasion?: string
  guests?: number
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


type PreviewItem = {
  name: string
  image?: string
  quantity?: number | string
  price?: number | string
  selectedQtyConfig?: string
  isExtra?: boolean
  details?: string
}

type PreviewSection = {
  title: string
  items: PreviewItem[]
}

const parseStoredValue = (value: unknown): any => {
  if (typeof value !== 'string') return value
  const trimmed = value.trim()
  if (!trimmed) return null
  try {
    return JSON.parse(trimmed)
  } catch {
    return null
  }
}

const getItemName = (item: any): string =>
  String(item?.name || item?.itemName || item?.title || item?.dishName || 'Unnamed item')

const getItemImage = (item: any): string =>
  String(item?.image || item?.imageUrl || item?.photo || item?.thumbnail || '')

const getPreviewSections = (order: OrderRecord): PreviewSection[] => {
  const service = getServiceType(order).toLowerCase()
  const items = parseStoredValue(order.items)
  const selections = parseStoredValue(order.selections)
  const addons = parseStoredValue(order.addons)
  const sections: PreviewSection[] = []

  const toPreviewItem = (item: any, extra = false): PreviewItem => ({
    name: getItemName(item),
    image: getItemImage(item),
    quantity: item?.quantity ?? item?.qty ?? item?.count ?? 1,
    price: item?.price ?? item?.totalPrice,
    selectedQtyConfig: item?.selectedQtyConfig || item?.serving || '',
    isExtra: extra,
    details: item?.isComboComponent ? item?.comboName || 'Combo item' : '',
  })

  if (service === 'homemade' || service === 'quickbites') {
    const list = Array.isArray(items) ? items : []
    if (list.length) {
      const comboMap = new Map<string, any>()
      const displayItems: PreviewItem[] = []
      list.forEach((item: any, index: number) => {
        if (item?.isComboComponent) {
          const key = String(item.comboKey || item.comboId || item.comboName || `combo-${index}`)
          const existing = comboMap.get(key)
          if (existing) {
            existing.details = `${existing.details ? `${existing.details} + ` : ''}${getItemName(item)}`
          } else {
            const combo = toPreviewItem(item)
            combo.name = String(item.comboName || item.comboTitle || getItemName(item))
            combo.details = getItemName(item)
            comboMap.set(key, combo)
            displayItems.push(combo)
          }
        } else {
          displayItems.push(toPreviewItem(item))
        }
      })
      sections.push({
        title: service === 'quickbites' ? 'QuickBites ordered items' : 'Homemade ordered dishes',
        items: displayItems,
      })
    }
  } else if (service === 'catering') {
    if (Array.isArray(selections)) {
      selections.forEach((category: any) => {
        const selected = Array.isArray(category?.selected) ? category.selected : []
        const extras = Array.isArray(category?.extraSelected) ? category.extraSelected : []
        const categoryItems = [
          ...selected.map((item: any) => toPreviewItem(item, false)),
          ...extras.map((item: any) => toPreviewItem(item, true)),
        ]
        if (categoryItems.length) {
          sections.push({
            title: String(category?.category || category?.name || 'Selected dishes'),
            items: categoryItems,
          })
        }
      })
    }
    if (Array.isArray(addons) && addons.length) {
      sections.push({
        title: 'Event add-ons',
        items: addons.map((item: any) => toPreviewItem(item, true)),
      })
    }
    if (!sections.length && Array.isArray(items) && items.length) {
      sections.push({ title: 'Ordered catering items', items: items.map((item: any) => toPreviewItem(item)) })
    }
  } else if (service === 'mealbox') {
    if (selections && typeof selections === 'object' && !Array.isArray(selections)) {
      Object.entries(selections).forEach(([day, dayItems]) => {
        if (day === 'pausedDates' || !Array.isArray(dayItems) || !dayItems.length) return
        const daySections = new Map<string, PreviewItem[]>()
        dayItems.forEach((item: any) => {
          const rawSection = String(item?.section || item?.category || (item?.type === 'addon' ? "ADD ON'S" : 'Mains'))
          const title = rawSection.toLowerCase().includes('starter')
            ? 'Starters'
            : rawSection.toLowerCase().includes('addon') || rawSection.toLowerCase().includes('add on')
              ? "Add-ons"
              : rawSection
          if (!daySections.has(title)) daySections.set(title, [])
          daySections.get(title)!.push(toPreviewItem(item, item?.type === 'addon'))
        })
        daySections.forEach((dayItemsList, sectionTitle) => {
          sections.push({ title: `${day} · ${sectionTitle}`, items: dayItemsList })
        })
      })
    } else if (Array.isArray(selections)) {
      selections.forEach((category: any) => {
        const selected = Array.isArray(category?.selected) ? category.selected : []
        const extras = Array.isArray(category?.extraSelected) ? category.extraSelected : []
        const categoryItems = [
          ...selected.map((item: any) => toPreviewItem(item)),
          ...extras.map((item: any) => toPreviewItem(item, true)),
        ]
        if (categoryItems.length) sections.push({ title: String(category?.category || 'Selected items'), items: categoryItems })
      })
    }
    if (!sections.length && Array.isArray(items) && items.length) {
      sections.push({ title: 'MealBox ordered items', items: items.map((item: any) => toPreviewItem(item)) })
    }
  }

  // Preserve a useful fallback for older orders whose service-specific payload
  // was stored in a different field.
  if (!sections.length && Array.isArray(items) && items.length) {
    sections.push({ title: 'Customer ordered items', items: items.map((item: any) => toPreviewItem(item)) })
  }

  return sections
}

const getPreviewItemTotal = (item: PreviewItem): number | null => {
  const price = Number(item.price)
  const quantity = Number(item.quantity || 1)
  if (!Number.isFinite(price)) return null
  return price * (Number.isFinite(quantity) && quantity > 0 ? quantity : 1)
}

type AllOrdersProps = PageProps & { dateFilter?: string }

export default function AllOrders({ apiToken, dateFilter = '' }: AllOrdersProps) {
  const [rows, setRows] = useState<OrderRecord[]>([])
  const [usersById, setUsersById] = useState<Map<string, AdminUser>>(new Map())
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [previewOrder, setPreviewOrder] = useState<OrderRecord | null>(null)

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
            'Items preview',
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
                  <button
                    type="button"
                    onClick={() => setPreviewOrder(order)}
                    className="inline-flex items-center rounded-lg border border-[#d8e4d9] bg-[#f5f8f4] px-3 py-2 text-xs font-bold text-[#315642] transition hover:border-[#9bb9a1] hover:bg-[#edf4ec]"
                  >
                    Preview items
                  </button>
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

      {previewOrder && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#10251b]/55 p-4 backdrop-blur-sm"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreviewOrder(null)
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-items-preview-title"
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#e2e9e1] bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-[#edf1eb] px-5 py-4 sm:px-6">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[1.5px] text-[#8a9a8b]">
                  {getServiceType(previewOrder)} order
                </p>
                <h2 id="order-items-preview-title" className="mt-1 text-lg font-extrabold text-[#203d2e]">
                  Customer ordered items
                </h2>
                <p className="mt-1 text-xs text-[#7a887d]">
                  {previewOrder.orderId || previewOrder._id || 'Order'} · {getOrderCustomerName(previewOrder, usersById)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOrder(null)}
                aria-label="Close item preview"
                className="rounded-lg border border-[#e4eae2] px-3 py-2 text-sm font-semibold text-[#526457] hover:bg-[#f5f8f4]"
              >
                Close
              </button>
            </header>
            <div className="overflow-y-auto px-5 py-5 sm:px-6">
              {getPreviewSections(previewOrder).length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#dce5dc] bg-[#f8faf7] px-5 py-10 text-center">
                  <p className="text-sm font-bold text-[#415447]">No item details available</p>
                  <p className="mt-1 text-xs text-[#829087]">
                    This order does not contain a readable items, selections or add-ons list.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {getPreviewSections(previewOrder).map((section, sectionIndex) => (
                    <section key={`${section.title}-${sectionIndex}`} className="overflow-hidden rounded-xl border border-[#e6ece4]">
                      <div className="flex items-center justify-between bg-[#f5f8f3] px-4 py-3">
                        <h3 className="text-sm font-extrabold text-[#294936]">{section.title}</h3>
                        <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#627568]">
                          {section.items.length} {section.items.length === 1 ? 'item' : 'items'}
                        </span>
                      </div>
                      <div className="divide-y divide-[#edf1eb] px-4">
                        {section.items.map((item, itemIndex) => {
                          const itemTotal = getPreviewItemTotal(item)
                          return (
                            <div key={`${item.name}-${itemIndex}`} className="flex items-center gap-3 py-3">
                              {item.image ? (
                                <img
                                  src={item.image}
                                  alt=""
                                  className="h-12 w-12 shrink-0 rounded-lg border border-[#edf1eb] object-cover"
                                  onError={(event) => {
                                    event.currentTarget.style.visibility = 'hidden'
                                  }}
                                />
                              ) : (
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#f1f5ef] text-lg">
                                  🍽️
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-bold text-[#304538]">{item.name}</p>
                                {item.details && (
                                  <p className="mt-0.5 text-xs text-[#829087]">{item.details}</p>
                                )}
                                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#7d8a80]">
                                  <span>Qty: {item.quantity || 1}</span>
                                  {item.selectedQtyConfig && <span>· {item.selectedQtyConfig}</span>}
                                  {item.isExtra && (
                                    <span className="rounded-full bg-[#fff5e5] px-2 py-0.5 font-bold text-[#a66a13]">
                                      Extra selection
                                    </span>
                                  )}
                                </div>
                              </div>
                              {itemTotal !== null && (
                                <span className="shrink-0 text-xs font-extrabold text-[#315642]">
                                  ₹{itemTotal.toLocaleString('en-IN')}
                                </span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </div>
            <footer className="flex items-center justify-between border-t border-[#edf1eb] bg-[#fbfcfa] px-5 py-3 sm:px-6">
              <span className="text-xs text-[#7b887e]">Items shown from the saved order details.</span>
              <button
                type="button"
                onClick={() => setPreviewOrder(null)}
                className="rounded-lg bg-[#173e2d] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#24543d]"
              >
                Done
              </button>
            </footer>
          </section>
        </div>
      )}
    </Panel>
  )
}
