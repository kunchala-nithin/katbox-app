import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { apiRequest, jsonBody } from '../services/api'
import {
  Btn,
  Empty,
  Loading,
  Notice,
  type PageProps,
  Panel,
  SearchBox,
} from './shared'

type ChefStatusFilter = 'All' | 'Active' | 'Blocked' | 'Offline'
type ChefSortKey = 'name' | 'rating' | 'orders' | 'earnings'
type CouponServiceType = 'catering' | 'mealbox' | 'homemade' | 'quickbites'
type FoodType = 'VEG' | 'NONVEG' | 'BOTH'

type Coupon = {
  _id?: string
  code?: string
  type?: 'percent' | 'flat'
  value?: number | string
  description?: string
  serviceType?: CouponServiceType
}

type ChefOrder = {
  _id?: string
  orderId?: string
  orderStatus?: string
  serviceType?: string
  createdAt?: string
  totalAmount?: number | string
  userName?: string
  userPhone?: string
}

type Chef = {
  _id: string
  id?: string
  name?: string
  businessName?: string
  avatar?: string
  phone?: string
  userPhone?: string
  userEmail?: string
  email?: string
  fssaiNo?: string
  location?: string
  city?: string
  address?: string
  specialty?: string
  exp?: string | number
  price?: string | number
  foodType?: FoodType
  isAvailable?: boolean
  userIsChef?: boolean
  averageRating?: number | string
  rating?: number | string
  totalReviews?: number | string
  coupons?: Coupon[]
  orderCount?: number
  deliveredCount?: number
  totalEarned?: number
  receivedOrders?: ChefOrder[]
  aadhar?: string
  [key: string]: unknown
}

type EditForm = {
  name: string
  exp: string
  phone: string
  aadhar: string
  location: string
  specialty: string
  price: string
  foodType: FoodType
  fssaiNo: string
  isAvailable: boolean
}

const FILTER_TABS: ChefStatusFilter[] = ['All', 'Active', 'Blocked', 'Offline']

const SERVICE_TYPE_LABEL: Record<CouponServiceType, string> = {
  catering: 'Catering',
  mealbox: 'MealBox',
  homemade: 'Homemade',
  quickbites: 'Quick Bites',
}

const SERVICE_TYPE_OPTIONS: CouponServiceType[] = [
  'catering',
  'mealbox',
  'homemade',
  'quickbites',
]

const ORDER_SERVICE_LABEL: Record<string, string> = {
  catering: 'Catering',
  mealbox: 'MealBox',
  homemade: 'Homemade',
  quickbites: 'Quick Bites',
}

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200'

const EMPTY_EDIT_FORM: EditForm = {
  name: '',
  exp: '',
  phone: '',
  aadhar: '',
  location: '',
  specialty: '',
  price: '',
  foodType: 'BOTH',
  fssaiNo: '',
  isAvailable: true,
}

const formatMoney = (value: unknown) =>
  `₹${(Number(value) || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`

const formatOrderDate = (value?: string) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

const getOrderStatusClasses = (status?: string) => {
  const value = String(status || '').toLowerCase()
  if (value.includes('deliver') || value.includes('complete') || value.includes('collect')) {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  }
  if (value.includes('cancel')) return 'border-rose-200 bg-rose-50 text-rose-700'
  if (value.includes('prep') || value.includes('pack')) return 'border-blue-200 bg-blue-50 text-blue-700'
  if (value.includes('out') || value.includes('delivery')) return 'border-amber-200 bg-amber-50 text-amber-700'
  return 'border-slate-200 bg-slate-100 text-slate-600'
}

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback

const makeEditForm = (chef: Chef): EditForm => ({
  name: String(chef.name || ''),
  exp: String(chef.exp ?? ''),
  phone: String(chef.phone || ''),
  aadhar: String(chef.aadhar || ''),
  location: String(chef.location || ''),
  specialty: String(chef.specialty || ''),
  price: String(chef.price ?? ''),
  foodType: chef.foodType === 'VEG' || chef.foodType === 'NONVEG' ? chef.foodType : 'BOTH',
  fssaiNo: String(chef.fssaiNo || ''),
  isAvailable: chef.isAvailable !== false,
})

export default function AllChefs({ apiToken }: PageProps) {
  const [chefs, setChefs] = useState<Chef[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [filterTab, setFilterTab] = useState<ChefStatusFilter>('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortKey, setSortKey] = useState<ChefSortKey>('name')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [togglingChefId, setTogglingChefId] = useState('')
  const [deletingChefId, setDeletingChefId] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)
  const [editingChef, setEditingChef] = useState<Chef | null>(null)
  const [editForm, setEditForm] = useState<EditForm>(EMPTY_EDIT_FORM)
  const [expandedCouponsChefId, setExpandedCouponsChefId] = useState('')
  const [addingCouponToChefId, setAddingCouponToChefId] = useState('')
  const [newCouponCode, setNewCouponCode] = useState('')
  const [newCouponType, setNewCouponType] = useState<'percent' | 'flat'>('percent')
  const [newCouponValue, setNewCouponValue] = useState('')
  const [newCouponDescription, setNewCouponDescription] = useState('')
  const [newCouponServiceType, setNewCouponServiceType] = useState<CouponServiceType>('catering')
  const [savingCoupon, setSavingCoupon] = useState(false)
  const [deletingCouponId, setDeletingCouponId] = useState('')
  const [ordersChef, setOrdersChef] = useState<Chef | null>(null)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const response: any = await apiRequest('/api/chefs/admin/all', apiToken)
      setChefs(Array.isArray(response?.chefs) ? response.chefs : [])
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load chefs.'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [apiToken])

  useEffect(() => {
    void load()
  }, [load])

  const stats = useMemo(() => {
    const total = chefs.length
    const blocked = chefs.filter((chef) => chef.userIsChef === false).length
    const offline = chefs.filter((chef) => chef.isAvailable === false).length
    return { total, active: total - blocked, blocked, offline }
  }, [chefs])

  const filteredChefs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return chefs.filter((chef) => {
      const blocked = chef.userIsChef === false
      const offline = chef.isAvailable === false
      if (filterTab === 'Active' && blocked) return false
      if (filterTab === 'Blocked' && !blocked) return false
      if (filterTab === 'Offline' && !offline) return false
      if (!query) return true
      const searchable = [
        chef.name,
        chef.businessName,
        chef.location,
        chef.specialty,
        chef.phone,
        chef.userPhone,
        chef.userEmail,
        chef.email,
        chef.fssaiNo,
      ].filter(Boolean).join(' ').toLowerCase()
      return searchable.includes(query)
    })
  }, [chefs, filterTab, searchQuery])

  useEffect(() => {
    setPage(1)
  }, [searchQuery, filterTab, pageSize])

  const sortedChefs = useMemo(() => {
    const valueFor = (chef: Chef) => {
      if (sortKey === 'rating') return Number(chef.averageRating || chef.rating || 0)
      if (sortKey === 'orders') return Number(chef.orderCount || 0)
      if (sortKey === 'earnings') return Number(chef.totalEarned || 0)
      return String(chef.name || chef.businessName || '').toLocaleLowerCase()
    }
    return [...filteredChefs].sort((a, b) => {
      const left = valueFor(a)
      const right = valueFor(b)
      const comparison = typeof left === 'number' && typeof right === 'number'
        ? left - right
        : String(left).localeCompare(String(right))
      return sortDirection === 'asc' ? comparison : -comparison
    })
  }, [filteredChefs, sortKey, sortDirection])

  const totalPages = Math.max(1, Math.ceil(sortedChefs.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageChefs = sortedChefs.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const pageStart = sortedChefs.length ? (currentPage - 1) * pageSize + 1 : 0
  const pageEnd = Math.min(currentPage * pageSize, sortedChefs.length)

  const changeSort = (key: ChefSortKey) => {
    if (sortKey === key) setSortDirection((direction) => direction === 'asc' ? 'desc' : 'asc')
    else { setSortKey(key); setSortDirection(key === 'name' ? 'asc' : 'desc') }
  }

  const updateChef = (chefId: string, patch: Partial<Chef>) => {
    setChefs((previous) => previous.map((chef) =>
      String(chef._id || chef.id) === chefId ? { ...chef, ...patch } : chef,
    ))
  }

  const handleToggleBlock = async (chef: Chef, nextValue: boolean) => {
    const chefId = String(chef._id || chef.id || '')
    if (!chefId || togglingChefId === chefId) return
    const previousValue = chef.userIsChef !== false
    setTogglingChefId(chefId)
    setError('')
    setNotice('')
    updateChef(chefId, { userIsChef: nextValue })
    try {
      const response: any = await apiRequest(
        `/api/chefs/admin/${chefId}/toggle-block`,
        apiToken,
        jsonBody('PATCH', { isChef: nextValue }),
      )
      if (response?.success) {
        updateChef(chefId, { userIsChef: response.isChef !== false })
        setNotice(`${chef.name || 'Chef'} access ${nextValue ? 'enabled' : 'blocked'}.`)
      } else {
        throw new Error(response?.message || 'Could not update chef access.')
      }
    } catch (err) {
      updateChef(chefId, { userIsChef: previousValue })
      setError(getErrorMessage(err, 'Failed to update chef status. Please try again.'))
    } finally {
      setTogglingChefId('')
    }
  }

  const openEditModal = (chef: Chef) => {
    setEditingChef(chef)
    setEditForm(makeEditForm(chef))
    setError('')
    setNotice('')
  }

  const closeEditModal = () => {
    if (savingEdit) return
    setEditingChef(null)
    setEditForm(EMPTY_EDIT_FORM)
  }

  const setEditField = <K extends keyof EditForm,>(key: K, value: EditForm[K]) => {
    setEditForm((previous) => ({ ...previous, [key]: value }))
  }

  const handleSaveEdit = async () => {
    if (!editingChef) return
    const chefId = String(editingChef._id || editingChef.id || '')
    if (!chefId) return
    if (!editForm.name.trim() || !editForm.exp.trim() || !editForm.location.trim() ||
      !editForm.specialty.trim() || !editForm.price.trim()) {
      setError('Please fill name, experience, location, specialty and price.')
      return
    }
    if (editForm.phone && editForm.phone.length !== 10) {
      setError('Phone number must be exactly 10 digits.')
      return
    }
    if (editForm.aadhar && editForm.aadhar.length !== 12) {
      setError('Aadhaar number must be exactly 12 digits.')
      return
    }

    setSavingEdit(true)
    setError('')
    try {
      const response: any = await apiRequest(
        `/api/chefs/admin/${chefId}`,
        apiToken,
        jsonBody('PATCH', {
          name: editForm.name.trim(),
          exp: editForm.exp.trim(),
          phone: editForm.phone.trim(),
          aadhar: editForm.aadhar.trim(),
          location: editForm.location.trim(),
          specialty: editForm.specialty.trim(),
          price: editForm.price.trim(),
          foodType: editForm.foodType,
          fssaiNo: editForm.fssaiNo.trim(),
          isAvailable: editForm.isAvailable,
        }),
      )
      if (response?.success && response?.chef) {
        updateChef(chefId, response.chef)
        setNotice('Chef profile updated successfully.')
        setEditingChef(null)
      } else {
        throw new Error(response?.message || 'Failed to update chef profile.')
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update chef profile.'))
    } finally {
      setSavingEdit(false)
    }
  }

  const handleDeleteChef = async (chef: Chef) => {
    const chefId = String(chef._id || chef.id || '')
    if (!chefId || deletingChefId) return
    const confirmed = window.confirm(
      `Permanently delete "${chef.name || chef.businessName || 'this chef'}"? This removes the chef profile, menus, categories and linked Cloudinary images, and resets the linked user's chef flag.`,
    )
    if (!confirmed) return
    setDeletingChefId(chefId)
    setError('')
    setNotice('')
    try {
      const response: any = await apiRequest(`/api/chefs/admin/${chefId}`, apiToken, { method: 'DELETE' })
      if (response?.success) {
        setChefs((previous) => previous.filter((item) => String(item._id || item.id) !== chefId))
        if (expandedCouponsChefId === chefId) setExpandedCouponsChefId('')
        if (ordersChef && String(ordersChef._id || ordersChef.id) === chefId) setOrdersChef(null)
        setNotice('Chef and related data deleted successfully.')
      } else {
        throw new Error(response?.message || 'Failed to delete chef.')
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete chef.'))
    } finally {
      setDeletingChefId('')
    }
  }

  const resetCouponForm = () => {
    setNewCouponCode('')
    setNewCouponType('percent')
    setNewCouponValue('')
    setNewCouponDescription('')
    setNewCouponServiceType('catering')
  }

  const toggleCouponsSection = (chefId: string) => {
    if (expandedCouponsChefId === chefId) {
      setExpandedCouponsChefId('')
      setAddingCouponToChefId('')
      resetCouponForm()
    } else {
      setExpandedCouponsChefId(chefId)
      setAddingCouponToChefId('')
      resetCouponForm()
    }
  }

  const openAddCouponForm = (chefId: string) => {
    setAddingCouponToChefId(chefId)
    resetCouponForm()
  }

  const cancelAddCoupon = () => {
    setAddingCouponToChefId('')
    resetCouponForm()
  }

  const handleSaveNewCoupon = async (chefId: string) => {
    const code = newCouponCode.trim().toUpperCase()
    const value = newCouponValue.trim()
    if (!code) {
      setError('Enter a coupon code (e.g. WELCOME10).')
      return
    }
    if (!value || Number.isNaN(Number(value)) || Number(value) <= 0) {
      setError('Enter a valid discount number.')
      return
    }
    if (newCouponType === 'percent' && Number(value) > 100) {
      setError('Percent discount cannot exceed 100.')
      return
    }

    setSavingCoupon(true)
    setError('')
    try {
      const response: any = await apiRequest(
        `/api/chefs/admin/${chefId}/coupons`,
        apiToken,
        jsonBody('POST', {
          code,
          type: newCouponType,
          value,
          description: newCouponDescription.trim(),
          serviceType: newCouponServiceType,
        }),
      )
      if (response?.success) {
        const coupons = Array.isArray(response.coupons) ? response.coupons : []
        updateChef(chefId, { coupons })
        setAddingCouponToChefId('')
        resetCouponForm()
        setNotice('Coupon added successfully.')
      } else {
        throw new Error(response?.message || 'Failed to add coupon.')
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to add coupon.'))
    } finally {
      setSavingCoupon(false)
    }
  }

  const handleDeleteCoupon = async (chefId: string, coupon: Coupon) => {
    const couponId = String(coupon._id || '')
    if (!couponId) {
      setError('This coupon cannot be deleted because its ID is missing.')
      return
    }
    if (!window.confirm(`Delete coupon "${coupon.code || ''}"?`)) return
    setDeletingCouponId(couponId)
    setError('')
    try {
      const response: any = await apiRequest(
        `/api/chefs/admin/${chefId}/coupons/${couponId}`,
        apiToken,
        { method: 'DELETE' },
      )
      if (response?.success) {
        updateChef(chefId, { coupons: Array.isArray(response.coupons) ? response.coupons : [] })
        setNotice('Coupon deleted successfully.')
      } else {
        throw new Error(response?.message || 'Failed to delete coupon.')
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete coupon.'))
    } finally {
      setDeletingCouponId('')
    }
  }

  const renderCouponForm = (chefId: string) => (
    <div className="mt-3 rounded-xl border border-[#e8ece5] bg-white p-4">
      <h4 className="mb-3 text-sm font-bold text-[#20382c]">New Coupon</h4>
      <label className="mb-1 block text-xs font-semibold text-[#53645a]">Coupon code</label>
      <input
        value={newCouponCode}
        onChange={(event) => setNewCouponCode(event.target.value.toUpperCase())}
        placeholder="e.g. WELCOME10"
        autoCapitalize="characters"
        className="mb-3 w-full rounded-lg border border-[#dfe5dc] bg-[#fbfcfa] px-3 py-2 text-sm outline-none focus:border-[#1d6848]"
      />
      <label className="mb-1 block text-xs font-semibold text-[#53645a]">Discount type</label>
      <div className="mb-3 grid grid-cols-2 gap-2">
        {(['percent', 'flat'] as const).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setNewCouponType(type)}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold ${newCouponType === type ? 'border-[#166534] bg-[#166534] text-white' : 'border-[#dfe5dc] bg-white text-[#53645a]'}`}
          >
            {type === 'percent' ? '% Off' : '₹ Flat'}
          </button>
        ))}
      </div>
      <label className="mb-1 block text-xs font-semibold text-[#53645a]">
        {newCouponType === 'percent' ? 'Percent value' : 'Amount (₹)'}
      </label>
      <input
        inputMode="numeric"
        value={newCouponValue}
        onChange={(event) => setNewCouponValue(event.target.value.replace(/[^0-9]/g, ''))}
        placeholder={newCouponType === 'percent' ? 'e.g. 10' : 'e.g. 50'}
        className="mb-3 w-full rounded-lg border border-[#dfe5dc] bg-[#fbfcfa] px-3 py-2 text-sm outline-none focus:border-[#1d6848]"
      />
      <label className="mb-1 block text-xs font-semibold text-[#53645a]">Service type</label>
      <div className="mb-3 flex flex-wrap gap-2">
        {SERVICE_TYPE_OPTIONS.map((service) => (
          <button
            key={service}
            type="button"
            onClick={() => setNewCouponServiceType(service)}
            className={`rounded-lg border px-3 py-2 text-xs font-semibold ${newCouponServiceType === service ? 'border-[#166534] bg-[#166534] text-white' : 'border-[#dfe5dc] bg-white text-[#53645a]'}`}
          >
            {SERVICE_TYPE_LABEL[service]}
          </button>
        ))}
      </div>
      <label className="mb-1 block text-xs font-semibold text-[#53645a]">Description (optional)</label>
      <input
        value={newCouponDescription}
        onChange={(event) => setNewCouponDescription(event.target.value)}
        placeholder="e.g. First order only"
        className="mb-4 w-full rounded-lg border border-[#dfe5dc] bg-[#fbfcfa] px-3 py-2 text-sm outline-none focus:border-[#1d6848]"
      />
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={cancelAddCoupon} disabled={savingCoupon} className="rounded-lg border border-[#dfe5dc] px-4 py-2 text-sm font-semibold text-[#53645a] disabled:opacity-50">Cancel</button>
        <button type="button" onClick={() => void handleSaveNewCoupon(chefId)} disabled={savingCoupon} className="rounded-lg bg-[#166534] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {savingCoupon ? 'Saving…' : 'Save Coupon'}
        </button>
      </div>
    </div>
  )

  const renderChefTableRows = (chef: Chef) => {
    const chefId = String(chef._id || chef.id || '')
    const blocked = chef.userIsChef === false
    const offline = chef.isAvailable === false
    const coupons = Array.isArray(chef.coupons) ? chef.coupons : []
    const reviewsCount = Number(chef.totalReviews) || 0
    const rating = Number(chef.averageRating || chef.rating || 0).toFixed(1)
    const orderCount = Number(chef.orderCount) || 0
    const deliveredCount = Number(chef.deliveredCount) || 0
    const totalEarned = Number(chef.totalEarned) || 0
    const isCouponsExpanded = expandedCouponsChefId === chefId
    const isAddingCoupon = addingCouponToChefId === chefId
    const isToggling = togglingChefId === chefId
    const isDeleting = deletingChefId === chefId

    return (
      <Fragment key={chefId}>
        <tr className="border-b border-[#edf0eb] align-top transition hover:bg-[#f8faf7]">
          <td className="whitespace-nowrap px-4 py-4">
            <div className="flex min-w-[190px] items-center gap-3">
              <img src={chef.avatar || DEFAULT_AVATAR} alt={`${chef.name || 'Chef'} avatar`} onError={(event) => { event.currentTarget.src = DEFAULT_AVATAR }} className="h-11 w-11 shrink-0 rounded-full border border-[#dce8dc] object-cover" />
              <div className="min-w-0">
                <div className="truncate text-sm font-extrabold text-[#20382c]">{chef.name || chef.businessName || 'Chef'}</div>
                <div className="mt-0.5 max-w-[180px] truncate text-xs text-[#77847a]">{chef.specialty || 'Home Chef'}</div>
                <div className="mt-1 text-[11px] text-[#8a958c]">{chef.exp ? `${chef.exp} yrs experience` : 'Experience not set'}</div>
              </div>
            </div>
          </td>
          <td className="px-4 py-4">
            <div className="min-w-[190px] space-y-1 text-xs">
              <div className="font-semibold text-[#314638]">{chef.phone || chef.userPhone || 'Phone not added'}</div>
              <div className="max-w-[220px] break-all text-[#68766c]">{chef.userEmail || chef.email || 'Email not added'}</div>
            </div>
          </td>
          <td className="px-4 py-4">
            <div className="min-w-[140px] text-xs">
              <div className="font-bold text-[#314638]">{chef.fssaiNo ? String(chef.fssaiNo) : '—'}</div>
              <div className="mt-1 max-w-[170px] text-[#77847a]">{chef.location || chef.city || chef.address || 'Location not set'}</div>
            </div>
          </td>
          <td className="px-4 py-4">
            <div className="min-w-[105px] space-y-1">
              <div className="text-sm font-extrabold text-amber-700">★ {rating}</div>
              <div className="text-xs text-[#77847a]">{reviewsCount} reviews</div>
            </div>
          </td>
          <td className="px-4 py-4">
            <div className="min-w-[120px] space-y-1 text-xs">
              <div className="font-extrabold text-[#20382c]">{orderCount} orders</div>
              <div className="text-[#77847a]">{deliveredCount} delivered</div>
              <div className="font-bold text-emerald-800">{formatMoney(totalEarned)} earned</div>
            </div>
          </td>
          <td className="px-4 py-4">
            <div className="min-w-[130px] space-y-1.5">
              <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold ${blocked ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{blocked ? 'Blocked' : 'Active'}</span>
              <div><span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${offline ? 'bg-slate-100 text-slate-600' : 'bg-blue-50 text-blue-700'}`}>{offline ? 'Offline' : 'Available'}</span></div>
              <label className="flex items-center gap-2 pt-1 text-[11px] font-semibold text-[#657368]">
                <input type="checkbox" checked={!blocked} disabled={isToggling || isDeleting} onChange={(event) => void handleToggleBlock(chef, event.target.checked)} className="h-4 w-4 accent-[#1d6848]" />
                {isToggling ? 'Updating…' : 'Access enabled'}
              </label>
            </div>
          </td>
          <td className="px-4 py-4">
            <div className="flex min-w-[190px] flex-wrap gap-1.5">
              <button type="button" onClick={() => setOrdersChef(chef)} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100">Orders</button>
              <button type="button" onClick={() => toggleCouponsSection(chefId)} className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100">Coupons ({coupons.length})</button>
              <button type="button" disabled={isDeleting} onClick={() => openEditModal(chef)} className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 disabled:opacity-50">Edit</button>
              <button type="button" disabled={isDeleting} onClick={() => void handleDeleteChef(chef)} className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 disabled:opacity-50">{isDeleting ? 'Deleting…' : 'Delete'}</button>
            </div>
          </td>
        </tr>
        {isCouponsExpanded && (
          <tr key={`${chefId}-coupons`} className="border-b border-[#e8ece5] bg-[#fbfcfa]">
            <td colSpan={7} className="px-4 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h4 className="text-sm font-extrabold text-[#20382c]">{chef.name || 'Chef'} — Coupons</h4><p className="mt-0.5 text-xs text-[#77847a]">Manage promotional coupons assigned to this chef.</p></div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">{coupons.length} coupon{coupons.length === 1 ? '' : 's'}</span>
              </div>
              {coupons.length ? (
                <div className="mt-3 overflow-x-auto rounded-xl border border-[#e8ece5] bg-white">
                  <table className="w-full min-w-[650px] text-left text-xs">
                    <thead className="bg-[#f5f7f3] text-[10px] font-extrabold uppercase tracking-wider text-[#78857b]"><tr><th className="px-3 py-2.5">Code</th><th className="px-3 py-2.5">Discount</th><th className="px-3 py-2.5">Service</th><th className="px-3 py-2.5">Description</th><th className="px-3 py-2.5">Action</th></tr></thead>
                    <tbody>{coupons.map((coupon, index) => {
                      const couponId = String(coupon._id || '')
                      const valueLabel = coupon.type === 'percent' ? `${coupon.value}% OFF` : `₹${coupon.value} OFF`
                      const serviceLabel = coupon.serviceType ? SERVICE_TYPE_LABEL[coupon.serviceType] || coupon.serviceType : 'Catering'
                      return <tr key={couponId || `coupon-${index}`} className="border-t border-[#edf0eb]"><td className="px-3 py-2.5 font-extrabold text-[#20382c]">{coupon.code || 'NO CODE'}</td><td className="px-3 py-2.5 font-bold text-emerald-800">{valueLabel}</td><td className="px-3 py-2.5 text-[#53645a]">{serviceLabel}</td><td className="px-3 py-2.5 text-[#77847a]">{coupon.description || '—'}</td><td className="px-3 py-2.5"><button type="button" disabled={deletingCouponId === couponId} onClick={() => void handleDeleteCoupon(chefId, coupon)} className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-bold text-rose-700 disabled:opacity-50">{deletingCouponId === couponId ? 'Deleting…' : 'Delete'}</button></td></tr>
                    })}</tbody>
                  </table>
                </div>
              ) : <p className="mt-3 rounded-lg border border-dashed border-[#dfe5dc] p-4 text-center text-xs text-[#89948b]">No coupons have been added for this chef.</p>}
              {!isAddingCoupon ? <button type="button" onClick={() => openAddCouponForm(chefId)} className="mt-3 rounded-lg bg-[#166534] px-4 py-2 text-xs font-bold text-white hover:bg-green-900">+ Add Coupon</button> : <div className="mt-3 max-w-2xl">{renderCouponForm(chefId)}</div>}
            </td>
          </tr>
        )}
      </Fragment>
    )
  }

  return (
    <Panel
      title="Chef management"
      subtitle="A clear workspace to review chef accounts, performance, compliance and promotions."
      action={<div className="flex items-center gap-2"><span className="hidden text-xs text-[#829087] sm:inline">{chefs.length} chef profiles</span><Btn onClick={() => { setRefreshing(true); void load(true) }} disabled={loading || refreshing}>{refreshing ? 'Refreshing…' : '↻ Refresh'}</Btn></div>}
    >
      <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: 'Total chefs', value: stats.total, note: 'All registered profiles', tone: 'text-[#20382c]', icon: '♙' },
          { label: 'Active accounts', value: stats.active, note: 'Access enabled', tone: 'text-emerald-700', icon: '✓' },
          { label: 'Blocked accounts', value: stats.blocked, note: 'Access disabled', tone: 'text-rose-700', icon: '⊘' },
          { label: 'Offline kitchens', value: stats.offline, note: 'Not accepting orders', tone: 'text-amber-700', icon: '◷' },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-[#e6ebe4] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(20,40,25,0.03)]">
            <div className="flex items-start justify-between"><p className="text-xs font-semibold text-[#78857b]">{item.label}</p><span className={`flex h-8 w-8 items-center justify-center rounded-lg bg-[#f1f6f0] text-sm font-black ${item.tone}`}>{item.icon}</span></div>
            <p className={`mt-2 text-2xl font-black tracking-tight ${item.tone}`}>{item.value}</p>
            <p className="mt-0.5 text-[11px] text-[#8a958c]">{item.note}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 rounded-xl border border-[#e5eae3] bg-white p-3 sm:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 flex-1">
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#78857b]">Find a chef</label>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1"><SearchBox value={searchQuery} onChange={setSearchQuery} placeholder="Name, phone, email, location or FSSAI number…" /></div>
              {searchQuery && <button type="button" onClick={() => setSearchQuery('')} className="shrink-0 rounded-lg border border-[#dfe5dc] px-3 py-2 text-xs font-bold text-[#53645a] hover:bg-[#f6f8f4]">Clear</button>}
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div><label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#78857b]">Sort by</label><select value={sortKey} onChange={(event) => { setSortKey(event.target.value as ChefSortKey); setSortDirection(event.target.value === 'name' ? 'asc' : 'desc') }} className="h-10 min-w-[145px] rounded-lg border border-[#dfe5dc] bg-white px-3 text-xs font-semibold text-[#314638] outline-none focus:border-[#1d6848]"><option value="name">Chef name</option><option value="rating">Rating</option><option value="orders">Total orders</option><option value="earnings">Total earnings</option></select></div>
            <button type="button" onClick={() => setSortDirection((direction) => direction === 'asc' ? 'desc' : 'asc')} className="h-10 rounded-lg border border-[#dfe5dc] px-3 text-xs font-bold text-[#53645a] hover:bg-[#f6f8f4]" title="Change sort direction">{sortDirection === 'asc' ? '↑ Ascending' : '↓ Descending'}</button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-[#edf0eb] pt-3">
          {FILTER_TABS.map((tab) => {
            const count = tab === 'All' ? stats.total : tab === 'Active' ? stats.active : tab === 'Blocked' ? stats.blocked : stats.offline
            return <button key={tab} type="button" onClick={() => setFilterTab(tab)} className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition ${filterTab === tab ? 'border-[#1d6848] bg-[#eaf3ec] text-[#145536]' : 'border-[#e5eae3] bg-white text-[#647268] hover:bg-[#f7f9f6]'}`}>{tab}<span className={`rounded-md px-1.5 py-0.5 text-[10px] ${filterTab === tab ? 'bg-white text-[#145536]' : 'bg-[#f1f4ef] text-[#78857b]'}`}>{count}</span></button>
          })}
        </div>
      </div>

      {error && <Notice error>{error}</Notice>}
      {notice && <Notice>{notice}</Notice>}

      {loading ? <Loading label="Loading chefs…" /> : !sortedChefs.length ? (
        <Empty title={searchQuery.trim() || filterTab !== 'All' ? 'No matching chefs' : 'No chefs yet'} description={searchQuery.trim() || filterTab !== 'All' ? 'Try another search term or choose a different status filter.' : 'Chef profiles will appear here after registration.'} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#e3e9e1] bg-white shadow-[0_2px_8px_rgba(24,48,30,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e8ece5] bg-[#fbfcfa] px-4 py-3">
            <div><h3 className="text-sm font-extrabold text-[#20382c]">Chef directory</h3><p className="mt-0.5 text-xs text-[#7c887e]">Review each profile and take action from the same row.</p></div>
            <div className="flex items-center gap-2 text-xs text-[#78857b]"><span className="rounded-md bg-[#edf4ed] px-2.5 py-1.5 font-bold text-[#1d6848]">{sortedChefs.length} matching</span><label className="flex items-center gap-2">Rows <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))} className="rounded-md border border-[#dfe5dc] bg-white px-2 py-1.5 font-semibold text-[#314638]"><option value={5}>5</option><option value={10}>10</option><option value={20}>20</option><option value={50}>50</option></select></label></div>
          </div>
          <div className="max-h-[68vh] overflow-auto">
            <table className="w-full min-w-[1120px] border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-[#f1f5f0] text-[10px] font-extrabold uppercase tracking-wider text-[#657469] shadow-[0_1px_0_#e3e9e1]"><tr><th className="px-4 py-3">Chef</th><th className="px-4 py-3">Contact</th><th className="px-4 py-3">FSSAI / Location</th><th className="px-4 py-3">Rating</th><th className="px-4 py-3">Orders & earnings</th><th className="px-4 py-3">Account status</th><th className="px-4 py-3">Actions</th></tr></thead>
              <tbody>{pageChefs.map((chef) => renderChefTableRows(chef))}</tbody>
            </table>
          </div>
          <div className="flex flex-col gap-3 border-t border-[#e8ece5] bg-[#fbfcfa] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[#78857b]">Showing <strong className="text-[#314638]">{pageStart}–{pageEnd}</strong> of <strong className="text-[#314638]">{sortedChefs.length}</strong> chefs</p>
            <div className="flex items-center gap-1.5"><button type="button" onClick={() => setPage(1)} disabled={currentPage === 1} className="rounded-lg border border-[#dfe5dc] px-2.5 py-2 text-xs font-bold text-[#53645a] disabled:cursor-not-allowed disabled:opacity-40">First</button><button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={currentPage === 1} className="rounded-lg border border-[#dfe5dc] px-3 py-2 text-xs font-bold text-[#53645a] disabled:cursor-not-allowed disabled:opacity-40">Previous</button><span className="px-2 text-xs font-bold text-[#314638]">Page {currentPage} of {totalPages}</span><button type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={currentPage === totalPages} className="rounded-lg border border-[#dfe5dc] px-3 py-2 text-xs font-bold text-[#53645a] disabled:cursor-not-allowed disabled:opacity-40">Next</button><button type="button" onClick={() => setPage(totalPages)} disabled={currentPage === totalPages} className="rounded-lg border border-[#dfe5dc] px-2.5 py-2 text-xs font-bold text-[#53645a] disabled:cursor-not-allowed disabled:opacity-40">Last</button></div>
          </div>
        </div>
      )}


      {editingChef && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="edit-chef-title">
          <button type="button" aria-label="Close edit dialog" onClick={closeEditModal} className="absolute inset-0 cursor-default" />
          <div className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#e8ece5] px-5 py-4">
              <div><h3 id="edit-chef-title" className="text-lg font-extrabold text-[#20382c]">Edit Chef Profile</h3><p className="mt-0.5 text-xs text-[#7c887e]">{editingChef.name || ''}</p></div>
              <button type="button" onClick={closeEditModal} disabled={savingEdit} className="rounded-full bg-[#f1f4ef] px-3 py-1.5 text-sm font-bold text-[#53645a]">Close</button>
            </div>
            <div className="max-h-[calc(92vh-140px)] overflow-y-auto px-5 py-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-xs font-bold text-[#53645a]">Chef name<input value={editForm.name} onChange={(e) => setEditField('name', e.target.value)} className="mt-1 w-full rounded-lg border border-[#dfe5dc] px-3 py-2.5 text-sm font-medium text-[#20382c]" /></label>
                <label className="text-xs font-bold text-[#53645a]">Experience (years)<input value={editForm.exp} onChange={(e) => setEditField('exp', e.target.value)} inputMode="numeric" className="mt-1 w-full rounded-lg border border-[#dfe5dc] px-3 py-2.5 text-sm font-medium text-[#20382c]" /></label>
                <label className="text-xs font-bold text-[#53645a]">Phone number<input value={editForm.phone} onChange={(e) => setEditField('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" maxLength={10} className="mt-1 w-full rounded-lg border border-[#dfe5dc] px-3 py-2.5 text-sm font-medium text-[#20382c]" /></label>
                <label className="text-xs font-bold text-[#53645a]">Aadhaar number<input value={editForm.aadhar} onChange={(e) => setEditField('aadhar', e.target.value.replace(/\D/g, '').slice(0, 12))} inputMode="numeric" maxLength={12} className="mt-1 w-full rounded-lg border border-[#dfe5dc] px-3 py-2.5 text-sm font-medium text-[#20382c]" /></label>
                <label className="text-xs font-bold text-[#53645a] sm:col-span-2">Location<input value={editForm.location} onChange={(e) => setEditField('location', e.target.value)} className="mt-1 w-full rounded-lg border border-[#dfe5dc] px-3 py-2.5 text-sm font-medium text-[#20382c]" /></label>
                <label className="text-xs font-bold text-[#53645a] sm:col-span-2">Specialty<input value={editForm.specialty} onChange={(e) => setEditField('specialty', e.target.value)} className="mt-1 w-full rounded-lg border border-[#dfe5dc] px-3 py-2.5 text-sm font-medium text-[#20382c]" /></label>
                <label className="text-xs font-bold text-[#53645a]">Starting price (₹)<input value={editForm.price} onChange={(e) => setEditField('price', e.target.value)} inputMode="decimal" className="mt-1 w-full rounded-lg border border-[#dfe5dc] px-3 py-2.5 text-sm font-medium text-[#20382c]" /></label>
                <label className="text-xs font-bold text-[#53645a]">FSSAI number<input value={editForm.fssaiNo} onChange={(e) => setEditField('fssaiNo', e.target.value)} className="mt-1 w-full rounded-lg border border-[#dfe5dc] px-3 py-2.5 text-sm font-medium text-[#20382c]" /></label>
                <div className="sm:col-span-2">
                  <span className="text-xs font-bold text-[#53645a]">Food type</span>
                  <div className="mt-1 flex gap-2">
                    {(['VEG', 'NONVEG', 'BOTH'] as const).map((type) => <button key={type} type="button" onClick={() => setEditField('foodType', type)} className={`flex-1 rounded-lg border px-3 py-2 text-xs font-bold ${editForm.foodType === type ? 'border-[#1d6848] bg-[#1d6848] text-white' : 'border-[#dfe5dc] bg-white text-[#53645a]'}`}>{type}</button>)}
                  </div>
                </div>
                <label className="flex items-center justify-between rounded-xl border border-[#e8ece5] bg-[#f8faf7] p-3 text-sm font-bold text-[#314638] sm:col-span-2">
                  Kitchen availability
                  <span className="flex items-center gap-2"><span className={editForm.isAvailable ? 'text-emerald-700' : 'text-rose-700'}>{editForm.isAvailable ? 'Open for orders' : 'Closed for orders'}</span><input type="checkbox" checked={editForm.isAvailable} onChange={(e) => setEditField('isAvailable', e.target.checked)} className="h-4 w-4 accent-[#1d6848]" /></span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#e8ece5] px-5 py-4">
              <button type="button" onClick={closeEditModal} disabled={savingEdit} className="rounded-lg border border-[#dfe5dc] px-4 py-2.5 text-sm font-bold text-[#53645a] disabled:opacity-50">Cancel</button>
              <button type="button" onClick={() => void handleSaveEdit()} disabled={savingEdit} className="rounded-lg bg-[#1d6848] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{savingEdit ? 'Saving…' : 'Save Changes'}</button>
            </div>
          </div>
        </div>
      )}

      {ordersChef && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="chef-orders-title">
          <button type="button" aria-label="Close order history" onClick={() => setOrdersChef(null)} className="absolute inset-0 cursor-default" />
          <div className="relative z-10 flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
            <div className="border-b border-[#e8ece5] px-5 py-4">
              <div className="flex items-center justify-between">
                <div><h3 id="chef-orders-title" className="text-lg font-extrabold text-[#20382c]">Order History</h3><p className="mt-0.5 text-xs text-[#7c887e]">{ordersChef.name || ''}</p></div>
                <button type="button" onClick={() => setOrdersChef(null)} className="rounded-full bg-[#f1f4ef] px-3 py-1.5 text-sm font-bold text-[#53645a]">Close</button>
              </div>
              <div className="mt-3 grid grid-cols-3 divide-x divide-emerald-200 rounded-xl border border-emerald-200 bg-emerald-50 py-3">
                <div className="text-center"><p className="text-[10px] font-extrabold tracking-wider text-emerald-800">RECEIVED</p><p className="mt-1 text-xl font-black text-[#20382c]">{Number(ordersChef.orderCount) || 0}</p></div>
                <div className="text-center"><p className="text-[10px] font-extrabold tracking-wider text-emerald-800">DELIVERED</p><p className="mt-1 text-xl font-black text-emerald-700">{Number(ordersChef.deliveredCount) || 0}</p></div>
                <div className="text-center"><p className="text-[10px] font-extrabold tracking-wider text-emerald-800">EARNED</p><p className="mt-1 text-lg font-black text-emerald-700">{formatMoney(ordersChef.totalEarned)}</p></div>
              </div>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
              {!Array.isArray(ordersChef.receivedOrders) || !ordersChef.receivedOrders.length ? (
                <div className="py-12 text-center"><p className="text-sm font-bold text-[#20382c]">No orders received yet</p><p className="mt-1 text-xs text-[#7c887e]">Orders placed by customers for this chef will appear here.</p></div>
              ) : ordersChef.receivedOrders.map((order, index) => {
                const service = String(order.serviceType || '').toLowerCase()
                return (
                  <article key={String(order._id || `order-${index}`)} className="rounded-xl border border-[#e5eae3] bg-[#f8faf7] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-extrabold text-emerald-900">#{order.orderId || '——'}</span>
                      <span className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold ${getOrderStatusClasses(order.orderStatus)}`}>{String(order.orderStatus || 'Placed')}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md border border-[#e5eae3] bg-white px-2 py-1 text-xs font-bold text-[#53645a]">{ORDER_SERVICE_LABEL[service] || order.serviceType || '—'}</span>
                      <span className="text-xs font-semibold text-[#7c887e]">{formatOrderDate(order.createdAt)}</span>
                    </div>
                    {(order.userName || order.userPhone) && <p className="mt-2 text-xs font-semibold text-[#7c887e]">{order.userName || 'Customer'}{order.userPhone ? ` • ${order.userPhone}` : ''}</p>}
                    <div className="mt-3 flex items-center justify-between border-t border-[#e5eae3] pt-2"><span className="text-xs font-bold text-[#7c887e]">Order Value</span><span className="text-sm font-black text-[#20382c]">{formatMoney(order.totalAmount)}</span></div>
                  </article>
                )
              })}
            </div>
            <div className="border-t border-[#e8ece5] px-5 py-3"><button type="button" onClick={() => setOrdersChef(null)} className="w-full rounded-xl bg-[#166534] px-4 py-3 text-sm font-extrabold text-white">Close</button></div>
          </div>
        </div>
      )}
    </Panel>
  )
}
