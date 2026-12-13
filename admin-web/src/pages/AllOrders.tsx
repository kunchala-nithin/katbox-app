import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiRequest, jsonBody } from '../services/api'
import { Empty, Loading, Notice, type PageProps } from './shared'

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
  latitude?: number | string
  longitude?: number | string
}

type OrderRecord = {
  [key: string]: any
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

const parseDateParts = (dateStr: string) => {
  if (!dateStr) return { dayName: 'MON', dayNumber: '17', month: 'JUN', fullString: 'Mon, 17 Jun' }
  const cleaned = dateStr.includes('–') ? dateStr.split('–')[0].trim() : dateStr.trim()
  const parts = cleaned.replace(/,/g, '').split(/\s+/)
  if (parts.length >= 2) {
    return {
      dayName: parts[0].substring(0, 3).toUpperCase(),
      dayNumber: parts[1],
      month: parts[2] ? parts[2].substring(0, 3).toUpperCase() : 'JUN',
      fullString: cleaned,
    }
  }
  return { dayName: 'DAY', dayNumber: '1', month: 'JUN', fullString: cleaned }
}

const spiceRawToLabel = (rawSpice: unknown): string => {
  const spice = String(rawSpice || '').trim().toLowerCase()
  if (!spice) return ''
  if (spice === 'less') return 'Less spicy'
  if (spice === 'medium') return 'Medium spicy'
  if (spice === 'very') return 'Very spicy'
  if (spice === 'noonion') return 'No onion & garlic'
  return String(rawSpice)
}

const resolveSpecialInstruction = (order: OrderRecord): { tag: string; label: string; text: string } => {
  const quick = order.specialInstructions as { spice?: string; noOnionsGarlic?: boolean; notes?: string } | undefined
  if (quick && (quick.spice || quick.noOnionsGarlic || quick.notes)) {
    const tag = String(quick.spice || '').trim()
    let label = spiceRawToLabel(tag)
    if (quick.noOnionsGarlic && !label.toLowerCase().includes('no onion')) {
      label = label ? `${label} • No onion & garlic` : 'No onion & garlic'
    }
    return { tag, label, text: String(quick.notes || '').trim() }
  }
  const legacy = (order.specialInstruction || {}) as { tag?: string; label?: string; text?: string }
  return {
    tag: String(legacy.tag || order.specialInstructionTag || '').trim(),
    label: String(legacy.label || order.specialInstructionLabel || '').trim(),
    text: String(legacy.text || order.specialInstructionText || '').trim(),
  }
}

const formatSpiceLevel = (raw: unknown): string => {
  const value = String(raw || '').trim().toLowerCase()
  if (!value) return ''
  if (value.includes('extra spicy') || value.includes('extra hot') || value.includes('very spicy')) return '🔥 Very spicy'
  if (value.includes('medium')) return '🌶 Medium spicy'
  if (value.includes('less spicy') || value.includes('mild') || value.includes('low')) return '🧊 Less spicy'
  if (value.includes('no onion') || value.includes('noonion') || value.includes('no garlic') || value.includes('onion & garlic') || value.includes('onion and garlic')) return '🚫🧄 No onion & garlic'
  if (value.includes('spicy') || value.includes('hot')) return '🌶 Spicy'
  if (value.includes('no spice') || value.includes('none')) return '⚪ No Spice'
  return String(raw)
}

type AllOrdersProps = PageProps & { dateFilter?: string }

const orderStatusOptions = [
  'Accepted',
  'Preparing',
  'Prepared & Packing',
  'Out for Delivery',
  'Delivered',
  'Cash Collected',
  'Cancelled',
]

const orderFilterTabs = ['All', 'Placed', 'Accepted', 'Preparing', 'Delivered', 'Cancelled'] as const

const money = (value: unknown) =>
  `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const getStatusTone = (status: string) => {
  const value = status.toLowerCase()
  if (value === 'delivered' || value === 'cash collected') return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  if (value.includes('cancel')) return 'bg-rose-50 text-rose-700 border-rose-200'
  if (value.includes('prepar') || value.includes('packing')) return 'bg-amber-50 text-amber-700 border-amber-200'
  if (value.includes('delivery')) return 'bg-blue-50 text-blue-700 border-blue-200'
  if (value === 'accepted' || value === 'confirmed') return 'bg-indigo-50 text-indigo-700 border-indigo-200'
  return 'bg-slate-100 text-slate-600 border-slate-200'
}

const getProgressIndex = (status: string) => {
  const value = status.toLowerCase()
  if (value.includes('cancel')) return -1
  if (value === 'placed') return 0
  if (value === 'accepted' || value === 'confirmed') return 1
  if (value === 'preparing') return 2
  if (value.includes('packing') || value === 'ready') return 3
  if (value.includes('delivery')) return 4
  if (value === 'delivered' || value === 'cash collected') return 5
  return 0
}

export default function AllOrders({ apiToken, dateFilter = '' }: AllOrdersProps) {
  // Empty date means All Orders. A specific date is applied only after the admin selects it.
  const [selectedDate, setSelectedDate] = useState(dateFilter)
  const [rows, setRows] = useState<OrderRecord[]>([])
  const [usersById, setUsersById] = useState<Map<string, AdminUser>>(new Map())
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState<(typeof orderFilterTabs)[number]>('All')
  const [selectedOrderId, setSelectedOrderId] = useState('')
  const [previewOrder, setPreviewOrder] = useState<OrderRecord | null>(null)
  const [previewDay, setPreviewDay] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [scheduleDropdown, setScheduleDropdown] = useState('')
  const [specialExpanded, setSpecialExpanded] = useState(false)
  const [priceExpanded, setPriceExpanded] = useState(false)
  const [refundBusy, setRefundBusy] = useState(false)

  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    const [ordersResult, usersResult] = await Promise.allSettled([
      apiRequest<{ orders?: OrderRecord[] }>('/api/orders/all', apiToken),
      apiRequest<{ users?: AdminUser[] }>('/auth/admin/users', apiToken),
    ])

    if (ordersResult.status === 'fulfilled') {
      setRows(Array.isArray(ordersResult.value.orders) ? ordersResult.value.orders : [])
    } else {
      setRows([])
      setError(ordersResult.reason instanceof Error ? ordersResult.reason.message : 'Failed to load orders.')
    }

    if (usersResult.status === 'fulfilled') {
      const lookup = new Map<string, AdminUser>()
      ;(usersResult.value.users || []).forEach((user) => {
        const id = String(user._id || user.id || '')
        if (id) lookup.set(id, user)
      })
      setUsersById(lookup)
    } else {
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
      if (selectedDate) {
        const created = order.createdAt ? new Date(order.createdAt) : null
        if (!created || Number.isNaN(created.getTime())) return false
        const localOrderDate = [
          created.getFullYear(),
          String(created.getMonth() + 1).padStart(2, '0'),
          String(created.getDate()).padStart(2, '0'),
        ].join('-')
        if (localOrderDate !== selectedDate) return false
      }

      const status = String(order.orderStatus || 'Placed')
      if (statusFilter !== 'All') {
        if (statusFilter === 'Preparing') {
          if (!['preparing', 'prepared & packing', 'ready'].includes(status.toLowerCase())) return false
        } else if (status.toLowerCase() !== statusFilter.toLowerCase()) {
          return false
        }
      }

      if (!query) return true
      const searchable = [
        order.orderId, order._id, getOrderCustomerName(order, usersById),
        getOrderCustomerContact(order, usersById), getChefName(order), getChefPhone(order),
        getDeliveryLocation(order), getDeliveryTime(order), getServiceType(order),
        order.menuName, order.orderStatus,
      ]
      return searchable.some((value) => String(value || '').toLowerCase().includes(query))
    })
  }, [rows, usersById, q, selectedDate, statusFilter])

  useEffect(() => {
    if (!shown.length) {
      setSelectedOrderId('')
      return
    }
    if (!shown.some((order) => String(order.orderId || order._id) === selectedOrderId)) {
      setSelectedOrderId(String(shown[0].orderId || shown[0]._id || ''))
    }
  }, [shown, selectedOrderId])

  const activeOrder = shown.find((order) => String(order.orderId || order._id) === selectedOrderId) || shown[0] || null
  const status = String(activeOrder?.orderStatus || 'Placed')
  const statusIndex = getProgressIndex(status)
  const service = activeOrder ? getServiceType(activeOrder) : ''
  const total = Number(activeOrder?.totalAmount || 0)
  const subtotal = Number(activeOrder?.subtotal ?? total)
  const advancePaid = Number(activeOrder?.advancePaidAmount || 0)
  const balanceDue = Number(activeOrder?.balanceAmountToCollect ?? Math.max(0, total - advancePaid))
  const deliveryFee = Number(activeOrder?.deliveryPrice || 0)
  const discount = Number(activeOrder?.discount || 0)
  const commission = Number(activeOrder?.commissionAmount || 0)
  const commissionRate = Number(activeOrder?.commissionRate || 0)
  const netChef = Math.max(0, total - commission)
  const refundAmount = Number(activeOrder?.refundAmount || 0)
  const isCancelled = ['cancelled', 'canceled'].includes(status.toLowerCase())
  const isRefunded = String(activeOrder?.refundStatus || '').toLowerCase() === 'refunded'
  const isCashCollected =
    String(activeOrder?.paymentStatus || '').toLowerCase() === 'collected' ||
    status.toLowerCase().includes('cash collected') ||
    status.toLowerCase().includes('amount collected')

  const schedules = useMemo(() => {
    if (!activeOrder) return []
    const explicit = Array.isArray(activeOrder.deliverySchedules) ? activeOrder.deliverySchedules : []
    const upcoming = Array.isArray(activeOrder.upcomingDeliveries) ? activeOrder.upcomingDeliveries : []
    const paused = Array.isArray(activeOrder.pausedDates) ? activeOrder.pausedDates : []
    const dates = Array.from(new Set([...explicit.map((item: any) => item.date), ...upcoming])).filter(Boolean)
    return dates.map((date: string) => {
      const match = explicit.find((item: any) => item.date === date)
      const isPaused = paused.includes(date) || match?.status === 'Paused'
      return {
        date,
        status: isPaused ? 'Paused' : String(match?.status || 'Scheduled'),
        timeSlot: String(match?.timeSlot || activeOrder.deliveryTimeSlot || ''),
        address: String(match?.address || activeOrder.addressDetails || activeOrder.deliveryAddress || ''),
        latitude: match?.latitude ?? activeOrder.latitude,
        longitude: match?.longitude ?? activeOrder.longitude,
      }
    })
  }, [activeOrder])

  const mealBoxDays = useMemo(() => {
    const selections = parseStoredValue(activeOrder?.selections)
    if (!selections || Array.isArray(selections) || typeof selections !== 'object') return []
    return Object.keys(selections).filter((key) => key !== 'pausedDates')
  }, [activeOrder])

  const updateOrderStatus = async (newStatus: string) => {
    if (!activeOrder) return
    const id = activeOrder.orderId || activeOrder._id
    if (!id) return setError('This order does not have a valid order ID.')
    setActionLoading(true)
    setError('')
    setNotice('')
    try {
      await apiRequest(`/api/orders/${id}/status`, apiToken, jsonBody('PATCH', { status: newStatus }))
      setRows((previous) => previous.map((order) =>
        String(order.orderId || order._id) === String(id) ? { ...order, orderStatus: newStatus } : order,
      ))
      setNotice(`Order status updated to ${newStatus}.`)
      setScheduleDropdown('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update order status.')
    } finally {
      setActionLoading(false)
    }
  }

  const updateScheduleStatus = async (dateStr: string, newStatus: string) => {
    if (!activeOrder) return
    const id = activeOrder.orderId || activeOrder._id
    if (!id) return
    setActionLoading(true)
    setError('')
    try {
      const result = await apiRequest<{ order?: OrderRecord }>(
        `/api/orders/${id}/schedule-status`,
        apiToken,
        jsonBody('PATCH', { dateStr, status: newStatus }),
      )
      if (result.order) {
        setRows((previous) => previous.map((order) =>
          String(order.orderId || order._id) === String(id) ? { ...order, ...result.order } : order,
        ))
      } else {
        await load()
      }
      setNotice(`${dateStr} schedule updated to ${newStatus}.`)
      setScheduleDropdown('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update delivery schedule.')
    } finally {
      setActionLoading(false)
    }
  }

  const processRefund = async () => {
    if (!activeOrder) return
    const id = activeOrder.orderId || activeOrder._id
    if (!id) return
    if (!isCancelled) {
      setError('Refunds can only be processed for cancelled orders.')
      return
    }
    if (refundAmount <= 0) {
      setError('There is no refund amount due for this order.')
      return
    }
    if (!window.confirm(`Confirm that ₹${refundAmount.toLocaleString('en-IN')} has already been refunded to the customer. This records the refund as processed.`)) return

    setRefundBusy(true)
    setError('')
    try {
      const result = await apiRequest<{ order?: OrderRecord }>(
        `/api/orders/${id}/refund`,
        apiToken,
        jsonBody('PATCH'),
      )
      if (result.order) {
        setRows((previous) => previous.map((order) =>
          String(order.orderId || order._id) === String(id) ? { ...order, ...result.order } : order,
        ))
      } else {
        await load()
      }
      setNotice('Refund marked as processed.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process refund.')
    } finally {
      setRefundBusy(false)
    }
  }

  const openPreview = (order: OrderRecord, day = '') => {
    const days = (() => {
      const value = parseStoredValue(order.selections)
      return value && !Array.isArray(value) && typeof value === 'object'
        ? Object.keys(value).filter((key) => key !== 'pausedDates')
        : []
    })()
    setPreviewDay(day || days[0] || '')
    setPreviewOrder(order)
  }

  const openMap = (address: string, latitude?: unknown, longitude?: unknown) => {
    const lat = Number(latitude)
    const lng = Number(longitude)
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)
    const target = hasCoords
      ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
    if (!address && !hasCoords) {
      setError('Delivery location is not available for this order.')
      return
    }
    window.open(target, '_blank', 'noopener,noreferrer')
  }

  const customerName = activeOrder ? getOrderCustomerName(activeOrder, usersById) : ''
  const customerPhone = activeOrder ? getOrderCustomerContact(activeOrder, usersById) : ''
  const chefName = activeOrder ? getChefName(activeOrder) : ''
  const chefPhone = activeOrder ? getChefPhone(activeOrder) : ''
  const deliveryAddress = activeOrder ? getDeliveryLocation(activeOrder) : ''
  const deliveryTime = activeOrder ? getDeliveryTime(activeOrder) : ''
  const specialInstruction = resolveSpecialInstruction(activeOrder || {})
  const placedCount = rows.filter((order) => String(order.orderStatus || 'Placed').toLowerCase() === 'placed').length
  const inProgressCount = rows.filter((order) => ['accepted', 'confirmed', 'preparing', 'prepared & packing', 'ready', 'out for delivery'].includes(String(order.orderStatus || '').toLowerCase())).length
  const completedCount = rows.filter((order) => ['delivered', 'cash collected'].includes(String(order.orderStatus || '').toLowerCase())).length
  const cancelledCount = rows.filter((order) => ['cancelled', 'canceled'].includes(String(order.orderStatus || '').toLowerCase())).length
  const countForTab = (tab: (typeof orderFilterTabs)[number]) => {
    if (tab === 'All') return rows.length
    if (tab === 'Preparing') return rows.filter((order) => ['preparing', 'prepared & packing', 'ready'].includes(String(order.orderStatus || '').toLowerCase())).length
    return rows.filter((order) => String(order.orderStatus || 'Placed').toLowerCase() === tab.toLowerCase()).length
  }

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#123b2b] via-[#174b36] to-[#0d3023] p-5 text-white shadow-lg sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-extrabold tracking-[1.5px] text-[#e5c77a]">
              <span className="h-2 w-2 rounded-full bg-emerald-300 shadow-[0_0_0_4px_rgba(52,211,153,.15)]" />
              KATBOX ADMIN · OPERATIONS
            </div>
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">Order management</h2>
            <p className="mt-1 text-sm text-emerald-50/75">
              Review orders, track fulfilment and manage customer requests from one place.
            </p>
          </div>
          <button onClick={() => void load()} disabled={busy} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/20 disabled:cursor-wait disabled:opacity-60">
            <span aria-hidden="true">↻</span> {busy ? 'Refreshing…' : 'Refresh orders'}
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: 'Total orders', value: rows.length, note: 'All records' },
            { label: 'Awaiting action', value: placedCount, note: 'Newly placed' },
            { label: 'In progress', value: inProgressCount, note: 'Being fulfilled' },
            { label: 'Completed', value: completedCount, note: `${cancelledCount} cancelled` },
          ].map((metric) => (
            <div key={metric.label} className="rounded-xl border border-white/10 bg-white/[0.08] px-3 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-50/70">{metric.label}</p>
              <p className="mt-1 text-2xl font-black tabular-nums">{metric.value}</p>
              <p className="mt-0.5 text-[10px] text-emerald-50/60">{metric.note}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-col gap-3">
          <label className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/[0.08] px-3 py-3 focus-within:border-[#e5c77a]">
            <span className="text-lg text-[#e5c77a]" aria-hidden="true">⌕</span>
            <input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Search by order ID, customer, chef, phone or address"
              aria-label="Search orders"
              className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-emerald-50/50"
            />
            {q && <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="rounded-md px-2 py-1 text-xs font-bold text-emerald-50/80 hover:bg-white/10 hover:text-white">Clear</button>}
          </label>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] p-3">
            <div className="mr-auto">
              <p className="text-xs font-extrabold text-white">Filter by order date</p>
              <p className="mt-0.5 text-[10px] text-emerald-50/65">
                {selectedDate
                  ? `Showing orders placed on ${new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`
                  : 'Showing all orders by default'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate('')}
              aria-pressed={!selectedDate}
              className={`rounded-lg border px-3 py-2 text-xs font-extrabold transition ${
                !selectedDate
                  ? 'border-[#e5c77a] bg-[#e5c77a] text-[#173b2c]'
                  : 'border-white/20 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              All orders
            </button>
            <label className="flex items-center gap-2 rounded-lg border border-white/20 bg-white px-3 py-2 text-xs font-bold text-slate-700">
              <span className="whitespace-nowrap">Choose date</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(event) => setSelectedDate(event.target.value)}
                aria-label="Filter orders by date"
                className="min-w-0 bg-transparent text-xs font-semibold text-slate-700 outline-none"
              />
            </label>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Filter orders by status">
            {orderFilterTabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                aria-pressed={statusFilter === tab}
                className={`shrink-0 rounded-xl border px-4 py-2.5 text-xs font-extrabold transition ${
                  statusFilter === tab
                    ? 'border-[#e5c77a] bg-[#e5c77a] text-[#173b2c] shadow-sm'
                    : 'border-white/15 bg-white/[0.06] text-emerald-50/80 hover:bg-white/15 hover:text-white'
                }`}
              >
                {tab}
                <span className="ml-2 rounded-full bg-black/10 px-1.5 py-0.5 tabular-nums opacity-80">{countForTab(tab)}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {selectedDate && (
        <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-800">
          Showing orders placed on {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}.
        </div>
      )}
      {error && <Notice error>{error}</Notice>}
      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{notice}</div>}

      {busy ? (
        <Loading />
      ) : !shown.length ? (
        <Empty />
      ) : (
        <div className="grid items-start gap-4 2xl:grid-cols-[minmax(320px,0.82fr)_minmax(0,1.65fr)]">
          <aside className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div>
                <h3 className="text-sm font-black text-slate-800">Orders queue</h3>
                <p className="mt-0.5 text-[11px] text-slate-500">{shown.length} matching orders</p>
              </div>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">{shown.length}</span>
            </div>
            <div className="max-h-[min(72vh,900px)] divide-y divide-slate-100 overflow-y-auto">
              {shown.map((order) => {
                const id = String(order.orderId || order._id || '')
                const active = id === String(activeOrder?.orderId || activeOrder?._id || '')
                const orderStatus = String(order.orderStatus || 'Placed')
                return (
                  <button
                    key={id}
                    onClick={() => {
                      setSelectedOrderId(id)
                      setSpecialExpanded(false)
                      setPriceExpanded(false)
                    }}
                    className={`block w-full px-4 py-4 text-left transition hover:bg-emerald-50/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1d6848] ${active ? 'border-l-4 border-[#1d6848] bg-emerald-50 pl-3' : 'border-l-4 border-transparent'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-xs font-black text-slate-800">{order.orderId || order._id}</span>
                      <span className={`shrink-0 rounded-full border px-2 py-1 text-[9px] font-extrabold ${getStatusTone(orderStatus)}`}>{orderStatus}</span>
                    </div>
                    <p className="mt-2 truncate text-sm font-bold text-slate-700">{getOrderCustomerName(order, usersById)}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span>{getServiceType(order)}</span>
                      <span>•</span>
                      <span>{order.createdAt ? new Date(order.createdAt).toLocaleString('en-IN') : 'Date unavailable'}</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] text-slate-500">{getChefName(order)}</span>
                      <strong className="shrink-0 text-sm text-slate-900">{money(order.totalAmount)}</strong>
                    </div>
                  </button>
                )
              })}
            </div>
          </aside>

          {activeOrder && (
            <main className="min-w-0 space-y-4">
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-100 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[1.4px] text-blue-600">Order overview</p>
                      <h3 className="mt-1 text-xl font-black text-slate-900">{activeOrder.orderId || activeOrder._id}</h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Placed {activeOrder.createdAt ? new Date(activeOrder.createdAt).toLocaleString('en-IN') : '—'}
                      </p>
                    </div>
                    <span className={`rounded-full border px-3 py-1.5 text-xs font-extrabold ${getStatusTone(status)}`}>{status}</span>
                  </div>

                  {status.toLowerCase() === 'placed' && activeOrder.isAdvanceVerified !== false && (
                    <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                      <span className="text-lg">◷</span>
                      <div>
                        <p className="text-sm font-extrabold">Awaiting chef acceptance</p>
                        <p className="mt-0.5 text-xs text-amber-800">Admin can override the order status using the control below.</p>
                      </div>
                    </div>
                  )}

                  {statusIndex > 0 && !isCancelled && (
                    <div className="mt-5">
                      <div className="flex items-center justify-between gap-1">
                        {['Accepted', 'Prep', 'Packing', 'Delivery', 'Completed'].map((stage, index) => {
                          const active = statusIndex >= index + 1
                          return (
                            <div key={stage} className="flex min-w-0 flex-1 flex-col items-center">
                              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-black ${active ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'}`}>
                                {active ? '✓' : index + 1}
                              </span>
                              <span className={`mt-1 truncate text-[9px] font-bold ${active ? 'text-blue-700' : 'text-slate-400'}`}>{stage}</span>
                            </div>
                          )
                        })}
                      </div>
                      <div className="mt-[-27px] mb-5 h-1 rounded-full bg-slate-100" />
                    </div>
                  )}

                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Admin status override</p>
                        <p className="mt-1 text-sm font-extrabold text-slate-800">{status}</p>
                      </div>
                      <select
                        value={status}
                        disabled={actionLoading || isCashCollected}
                        onChange={(event) => void updateOrderStatus(event.target.value)}
                        className="min-w-[190px] rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 outline-none focus:border-blue-400 disabled:opacity-50"
                      >
                        {[status, ...orderStatusOptions.filter((item) => item !== status)].map((item) => (
                          <option key={item} value={item}>{item}</option>
                        ))}
                      </select>
                    </div>
                    {isCashCollected && (
                      <p className="mt-2 text-xs font-semibold text-blue-700">Payment settled. Order status controls are locked.</p>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 p-5 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-100 p-4">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Customer</p>
                    <p className="mt-2 text-sm font-extrabold text-slate-800">{customerName}</p>
                    <p className="mt-1 text-xs text-slate-500">{customerPhone || 'Phone unavailable'}</p>
                    {activeOrder.alternatePhone && <p className="mt-1 text-xs text-slate-500">Alt: {activeOrder.alternatePhone}</p>}
                    {customerPhone && <a href={`tel:${customerPhone}`} className="mt-3 inline-flex rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100">Call customer</a>}
                  </div>
                  <div className="rounded-xl border border-slate-100 p-4">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Chef / Kitchen</p>
                    <p className="mt-2 text-sm font-extrabold text-slate-800">{chefName}</p>
                    <p className="mt-1 text-xs text-slate-500">{chefPhone}</p>
                    {chefPhone && <a href={`tel:${chefPhone}`} className="mt-3 inline-flex rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100">Call chef</a>}
                  </div>
                  <div className="rounded-xl border border-slate-100 p-4 sm:col-span-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Delivery address</p>
                    <p className="mt-2 text-sm font-semibold leading-6 text-slate-700">{deliveryAddress}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <span className="text-xs text-slate-500">Delivery: {deliveryTime}</span>
                      <button onClick={() => openMap(deliveryAddress, activeOrder.latitude, activeOrder.longitude)} className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100">Open map ↗</button>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-100 p-4">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Service type</p>
                    <p className="mt-2 text-sm font-extrabold text-slate-800">{service}</p>
                    <p className="mt-1 text-xs text-slate-500">{activeOrder.menuName || activeOrder.durationType || 'Customer order'}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 p-4">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Payment</p>
                    <p className="mt-2 text-sm font-extrabold text-slate-800">{String(activeOrder.paymentMethod || 'COD').toUpperCase()}</p>
                    <p className="mt-1 text-xs text-slate-500">Payment status: {activeOrder.paymentStatus || (activeOrder.isAdvanceVerified ? 'Advance verified' : 'Not confirmed')}</p>
                  </div>
                </div>
              </section>

              {service.toLowerCase() === 'mealbox' && schedules.length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">Delivery schedules</h3>
                      <p className="mt-1 text-xs text-slate-500">Per-date delivery status, address and menu preview.</p>
                    </div>
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">{schedules.length} deliveries</span>
                  </div>
                  <div className="mt-4 grid gap-3">
                    {schedules.map((schedule) => (
                      <div key={schedule.date} className="rounded-xl border border-slate-200 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-extrabold text-slate-800">{schedule.date}</p>
                            <p className="mt-1 text-xs text-slate-500">{schedule.timeSlot}</p>
                          </div>
                          <span className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold ${getStatusTone(schedule.status)}`}>{schedule.status}</span>
                        </div>
                        <p className="mt-3 text-xs leading-5 text-slate-600">{schedule.address || 'Delivery address unavailable'}</p>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button onClick={() => openPreview(activeOrder, (() => {
                            const day = parseDateParts(schedule.date).dayName.toLowerCase()
                            return mealBoxDays.find((value) => value.toLowerCase() === day) || mealBoxDays[0] || ''
                          })())} className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700">Menu preview</button>
                          {schedule.status !== 'Paused' && schedule.status !== 'Delivered' && !isCashCollected && (
                            <div className="relative">
                              <button onClick={() => setScheduleDropdown(scheduleDropdown === schedule.date ? '' : schedule.date)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700">
                                Update status ▾
                              </button>
                              {scheduleDropdown === schedule.date && (
                                <div className="absolute left-0 top-full z-20 mt-1 min-w-[190px] rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                  {['Preparing', 'Prepared & Packing', 'Out for Delivery', 'Delivered'].map((option) => (
                                    <button key={option} onClick={() => void updateScheduleStatus(schedule.date, option)} className="block w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-blue-50">{option}</button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                          <button onClick={() => openMap(schedule.address, schedule.latitude, schedule.longitude)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600">Map ↗</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black text-slate-900">Customer order items</h3>
                    <p className="mt-1 text-xs text-slate-500">{service} · preview the actual saved selections</p>
                  </div>
                  <button onClick={() => openPreview(activeOrder)} className="rounded-xl bg-[#1d6848] px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#164d36]">Preview items</button>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {getPreviewSections(activeOrder).length ? getPreviewSections(activeOrder).map((section) => (
                    <span key={section.title} className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">
                      {section.title}: {section.items.length} items
                    </span>
                  )) : <span className="text-xs text-slate-400">No saved item details found in this order payload.</span>}
                </div>
              </section>

              {specialInstruction.tag || specialInstruction.label || specialInstruction.text ? (
                <section className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5">
                  <button onClick={() => setSpecialExpanded((value) => !value)} className="flex w-full items-center justify-between text-left">
                    <span className="text-sm font-extrabold text-emerald-900">ⓘ Special instructions</span>
                    <span className="text-emerald-700">{specialExpanded ? '−' : '+'}</span>
                  </button>
                  {specialExpanded && (
                    <div className="mt-3 space-y-2 border-t border-emerald-100 pt-3 text-xs text-emerald-900">
                      {specialInstruction.label && <p><strong>Preference:</strong> {formatSpiceLevel(specialInstruction.label)}</p>}
                      {specialInstruction.text && <p><strong>Description:</strong> {specialInstruction.text}</p>}
                      {activeOrder.specialInstructions?.noOnionsGarlic && <p><strong>Dietary request:</strong> No onion & garlic</p>}
                    </div>
                  )}
                </section>
              ) : null}

              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <button onClick={() => setPriceExpanded((value) => !value)} className="flex w-full items-center justify-between text-left">
                  <div>
                    <h3 className="text-sm font-black text-slate-900">Bill & settlement summary</h3>
                    <p className="mt-1 text-xs text-slate-500">Payment, advance, balance and chef commission</p>
                  </div>
                  <span className="text-lg text-slate-500">{priceExpanded ? '⌃' : '⌄'}</span>
                </button>
                {priceExpanded && (
                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 text-xs">
                    <div className="flex justify-between gap-3"><span className="text-slate-500">Subtotal</span><strong>{money(subtotal)}</strong></div>
                    <div className="flex justify-between gap-3"><span className="text-slate-500">Delivery fee</span><strong>{money(deliveryFee)}</strong></div>
                    <div className="flex justify-between gap-3"><span className="text-slate-500">Discount</span><strong className="text-emerald-700">−{money(discount)}</strong></div>
                    <div className="flex justify-between gap-3 border-t border-slate-100 pt-3 text-sm"><span className="font-extrabold text-slate-800">Order total</span><strong className="text-slate-900">{money(total)}</strong></div>
                    <div className="flex justify-between gap-3"><span className="text-slate-500">Advance paid</span><strong>{money(advancePaid)}</strong></div>
                    <div className="flex justify-between gap-3"><span className="text-slate-500">Balance to collect</span><strong>{money(balanceDue)}</strong></div>
                    <div className="mt-2 rounded-xl bg-slate-50 p-3">
                      <div className="flex justify-between gap-3"><span className="text-slate-600">Commission {activeOrder.isCommissionFree ? '(Free)' : `(${Math.round(commissionRate * 100)}%)`}</span><strong>{money(commission)}</strong></div>
                      <div className="mt-2 flex justify-between gap-3 text-sm"><span className="font-extrabold text-slate-800">Net payable to chef</span><strong className="text-emerald-700">{money(netChef)}</strong></div>
                      {activeOrder.commissionNote && <p className="mt-2 text-[11px] leading-5 text-slate-500">{activeOrder.commissionNote}</p>}
                    </div>
                  </div>
                )}
              </section>

              {isCancelled && refundAmount > 0 && (
                <section className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-black text-rose-900">Cancellation & refund</h3>
                      <p className="mt-1 text-xs text-rose-700">Refund due: {money(refundAmount)}</p>
                      <p className="mt-1 text-xs text-rose-700">Status: {activeOrder.refundStatus || 'Pending'}</p>
                    </div>
                    <button disabled={isRefunded || refundBusy} onClick={() => void processRefund()} className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white disabled:cursor-not-allowed disabled:opacity-50">
                      {refundBusy ? 'Processing…' : isRefunded ? 'Refund processed' : 'Mark refund processed'}
                    </button>
                  </div>
                </section>
              )}
            </main>
          )}
        </div>
      )}

      {previewOrder && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setPreviewOrder(null)
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="admin-order-preview-heading" className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <header className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-blue-600">{getServiceType(previewOrder)} order</p>
                <h3 id="admin-order-preview-heading" className="mt-1 text-lg font-black text-slate-900">Customer order preview</h3>
                <p className="mt-1 text-xs text-slate-500">{previewOrder.orderId || previewOrder._id} · {getOrderCustomerName(previewOrder, usersById)}</p>
              </div>
              <button onClick={() => setPreviewOrder(null)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600">Close ✕</button>
            </header>
            {mealBoxDays.length > 0 && getServiceType(previewOrder).toLowerCase() === 'mealbox' && (
              <div className="flex gap-2 overflow-x-auto border-b border-slate-100 px-5 py-3">
                {mealBoxDays.map((day) => (
                  <button key={day} onClick={() => setPreviewDay(day)} className={`shrink-0 rounded-lg px-4 py-2 text-xs font-extrabold ${previewDay === day ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>{day}</button>
                ))}
              </div>
            )}
            <div className="overflow-y-auto p-5">
              {(() => {
                const sections = getPreviewSections(previewOrder)
                const serviceName = getServiceType(previewOrder).toLowerCase()
                const dayData = parseStoredValue(previewOrder.selections)
                const visibleSections = serviceName === 'mealbox' && dayData && !Array.isArray(dayData)
                  ? (() => {
                      const values = Array.isArray(dayData[previewDay]) ? dayData[previewDay] : []
                      const grouped = new Map<string, PreviewItem[]>()
                      values.forEach((item: any) => {
                        const raw = String(item.section || item.category || (item.type === 'addon' ? "ADD ON'S" : 'MAINS'))
                        const title = raw.toLowerCase().includes('starter') ? 'STARTERS' : raw.toLowerCase().includes('addon') || raw.toLowerCase().includes('add on') ? "ADD ON'S" : 'MAINS'
                        if (!grouped.has(title)) grouped.set(title, [])
                        grouped.get(title)!.push({
                          name: getItemName(item), image: getItemImage(item),
                          quantity: item.qty ?? item.quantity ?? 1,
                          price: item.price, isExtra: item.type === 'addon',
                        })
                      })
                      return Array.from(grouped.entries()).map(([title, items]) => ({ title: `${previewDay} · ${title}`, items }))
                    })()
                  : sections
                return visibleSections.length ? (
                  <div className="space-y-4">
                    {visibleSections.map((section, sectionIndex) => (
                      <section key={`${section.title}-${sectionIndex}`} className="overflow-hidden rounded-xl border border-slate-200">
                        <div className="flex items-center justify-between bg-slate-50 px-4 py-3">
                          <h4 className="text-xs font-black uppercase tracking-wide text-slate-700">{section.title}</h4>
                          <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-slate-500">{section.items.length} items</span>
                        </div>
                        <div className="divide-y divide-slate-100 px-4">
                          {section.items.map((item, index) => {
                            const itemTotal = getPreviewItemTotal(item)
                            return (
                              <div key={`${item.name}-${index}`} className="flex items-center gap-3 py-3">
                                {item.image ? <img src={item.image} alt="" className="h-12 w-12 rounded-xl border border-slate-100 object-cover" onError={(event) => { event.currentTarget.style.display = 'none' }} /> : <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100">🍽️</div>}
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-extrabold text-slate-800">{item.name}</p>
                                  {item.details && <p className="mt-0.5 text-xs text-slate-500">{item.details}</p>}
                                  <p className="mt-1 text-[11px] text-slate-500">Qty: {item.quantity || 1}{item.selectedQtyConfig ? ` · ${item.selectedQtyConfig}` : ''}</p>
                                  {item.isExtra && <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">Extra selection</span>}
                                </div>
                                {itemTotal !== null && <strong className="text-xs text-slate-800">{money(itemTotal)}</strong>}
                              </div>
                            )
                          })}
                        </div>
                      </section>
                    ))}
                  </div>
                ) : <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">No items found for this order.</div>
              })()}
            </div>
            <footer className="flex justify-end border-t border-slate-100 bg-slate-50 px-5 py-3">
              <button onClick={() => setPreviewOrder(null)} className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-extrabold text-white">Close Summary</button>
            </footer>
          </section>
        </div>
      )}
    </div>
  )
}
