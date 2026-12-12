import { useEffect, useRef, useState } from 'react'
import { SignIn, useAuth } from '@clerk/react'
import {
  LayoutDashboard,
  Users,
  ChefHat,
  ShoppingBag,
  Image,
  MessageSquare,
  Bell,
  ChartNoAxesCombined,
  Settings,
  Search,
  Menu,
  X,
  ChevronDown,
  CalendarDays,
  ArrowUpRight,
  CircleHelp,
  LogOut,
  Utensils,
  Clock3,
  Wallet,
  Activity,
} from 'lucide-react'
import './App.css'
import AnalyticsPage from './pages/Analytics'
import AllUsersPage from './pages/AllUsers'
import AllChefsPage from './pages/AllChefs'
import AllOrdersPage from './pages/AllOrders'
import BannersPage from './pages/Banners'
import MessagesPage from './pages/Messages'
import NotificationsPage from './pages/Notifications'
import SettingsPage from './pages/Settings'

type AdminUser = {
  _id?: string
  name?: string
  email?: string
  isAdmin?: boolean
}

const authStyles = `
  .auth-screen {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 24px;
    padding: 32px 18px;
    background: #f7f8f4;
    color: #183b2d;
    box-sizing: border-box;
  }
  .auth-panel {
    width: min(100%, 460px);
    box-sizing: border-box;
    padding: 38px 34px 30px;
    border: 1px solid #e7e9e1;
    border-radius: 22px;
    background: #fff;
    box-shadow: 0 18px 55px rgba(24, 59, 45, .08);
    text-align: center;
  }
  .auth-brand-mark {
    width: 52px;
    height: 52px;
    display: grid;
    place-items: center;
    margin: 0 auto 10px;
    border-radius: 16px;
    background: #174b38;
    color: #f3d58a;
  }
  .auth-brand-name {
    color: #173d2e;
    font-size: 29px;
    font-weight: 800;
    letter-spacing: -1.5px;
  }
  .auth-brand-name span { color: #c89b42; }
  .auth-eyebrow {
    margin-top: 30px;
    color: #a17a2e;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: 2px;
  }
  .auth-panel h1 {
    margin: 9px 0 10px;
    color: #183b2d;
    font-size: 29px;
    letter-spacing: -1px;
  }
  .auth-description {
    max-width: 340px;
    margin: 0 auto 24px;
    color: #727b73;
    font-size: 14px;
    line-height: 1.65;
  }
  .clerk-signin-wrap {
    display: flex;
    justify-content: center;
    width: 100%;
    margin-top: 18px;
  }
  .clerk-signin-wrap > * { width: 100%; }
  .auth-security-note {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin: 24px 0 0;
    color: #7d867d;
    font-size: 11px;
  }
  .auth-security-note span {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #3b9a68;
  }
  .auth-copyright {
    color: #8b938b;
    font-size: 11px;
  }
  .auth-loading-panel { padding-top: 42px; padding-bottom: 42px; }
  .auth-loading-panel p {
    margin: 18px 0 0;
    color: #727b73;
    font-size: 13px;
  }
  .auth-spinner {
    width: 25px;
    height: 25px;
    margin: 26px auto 0;
    border: 3px solid #e5eadf;
    border-top-color: #174b38;
    border-radius: 50%;
    animation: katbox-auth-spin .8s linear infinite;
  }
  @keyframes katbox-auth-spin { to { transform: rotate(360deg); } }
  .auth-message-icon {
    width: 42px;
    height: 42px;
    display: grid;
    place-items: center;
    margin: 28px auto 12px;
    border-radius: 50%;
    background: #fff2e8;
    color: #b65b2a;
    font-size: 22px;
    font-weight: 800;
  }
  .auth-action-button, .auth-secondary-button {
    width: 100%;
    min-height: 46px;
    border: 0;
    border-radius: 10px;
    cursor: pointer;
    font: inherit;
    font-size: 13px;
    font-weight: 700;
  }
  .auth-action-button { background: #174b38; color: #fff; }
  .auth-secondary-button {
    margin-top: 10px;
    border: 1px solid #e2e7df;
    background: #fff;
    color: #405348;
  }
  @media (max-width: 520px) {
    .auth-panel { padding: 30px 20px 25px; border-radius: 17px; }
    .auth-panel h1 { font-size: 25px; }
  }
`

type Page =
  | 'Dashboard'
  | 'Analytics'
  | 'All Users'
  | 'All Chefs'
  | 'All Orders'
  | 'Banners'
  | 'Messages'
  | 'Notifications'
  | 'Settings'

const navigation = [
  {
    label: 'OVERVIEW',
    items: [
      { name: 'Dashboard' as Page, icon: LayoutDashboard },
      { name: 'Analytics' as Page, icon: ChartNoAxesCombined },
    ],
  },
  {
    label: 'MANAGEMENT',
    items: [
      { name: 'All Users' as Page, icon: Users },
      { name: 'All Chefs' as Page, icon: ChefHat },
      { name: 'All Orders' as Page, icon: ShoppingBag },
    ],
  },
  {
    label: 'PLATFORM',
    items: [
      { name: 'Banners' as Page, icon: Image },
      { name: 'Messages' as Page, icon: MessageSquare },
      { name: 'Notifications' as Page, icon: Bell },
    ],
  },
]

const pageDescriptions: Record<Page, string> = {
  Dashboard: 'Here is what is happening across your KatBox platform.',
  Analytics: 'Understand your platform performance and business trends.',
  'All Users': 'View and manage customers, chefs and administrators.',
  'All Chefs': 'Manage chef accounts, availability and onboarding.',
  'All Orders': 'Monitor customer orders and manage order operations.',
  Banners: 'Manage promotional banners displayed across KatBox.',
  Messages: 'Review customer enquiries and platform messages.',
  Notifications: 'Send and manage platform notifications.',
  Settings: 'Manage your administrator preferences.',
}


function App() {
  const { isLoaded, isSignedIn, getToken, signOut, sessionId } = useAuth()
  const [authStatus, setAuthStatus] = useState<'checking' | 'authenticated' | 'denied' | 'error'>('checking')
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null)
  const [katboxToken, setKatboxToken] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const attemptedSession = useRef<string | null>(null)

  useEffect(() => {
    if (!isLoaded) return

    if (!isSignedIn) {
      attemptedSession.current = null
      setAuthStatus('checking')
      setAdminUser(null)
      setKatboxToken(null)
      setErrorMessage('')
      return
    }

    if (!sessionId || attemptedSession.current === sessionId) return
    attemptedSession.current = sessionId

    let cancelled = false

    const verifyAdminAccess = async () => {
      setAuthStatus('checking')
      setErrorMessage('')

      try {
        const clerkToken = await getToken()
        if (!clerkToken) {
          throw new Error('Your sign-in session could not be verified. Please sign in again.')
        }

        const apiBaseUrl = (import.meta.env.VITE_API_URL || 'https://katbox-app.onrender.com').replace(/\/+$/, '')
        const response = await fetch(`${apiBaseUrl}/auth/admin/clerk-login`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${clerkToken}`,
            'Content-Type': 'application/json',
          },
        })

        const result = await response.json().catch(() => ({}))

        if (!response.ok || result.success !== true || !result.token || !result.user) {
          const message = result.message || (
            response.status === 403
              ? 'This Google account is not authorized to access KatBox Admin.'
              : 'Unable to verify your KatBox administrator account.'
          )

          if (!cancelled) {
            setErrorMessage(message)
            setAuthStatus(response.status === 403 ? 'denied' : 'error')
          }
          return
        }

        if (!cancelled) {
          setAdminUser(result.user as AdminUser)
          setKatboxToken(result.token as string)
          setAuthStatus('authenticated')
        }
      } catch (error) {
        if (!cancelled) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'A network error occurred while connecting to KatBox.'
          )
          setAuthStatus('error')
        }
      }
    }

    void verifyAdminAccess()

    return () => {
      cancelled = true
    }
  }, [isLoaded, isSignedIn, getToken, sessionId, retryCount])

  const handleLogout = async () => {
    attemptedSession.current = null
    setAdminUser(null)
    setKatboxToken(null)
    setErrorMessage('')
    setAuthStatus('checking')
    await signOut()
  }

  if (!isLoaded) {
    return <AuthLoading message="Loading secure KatBox Admin sign-in..." />
  }

  if (!isSignedIn) {
    return <LoginScreen />
  }

  if (authStatus === 'checking') {
    return <AuthLoading message="Verifying administrator access..." />
  }

  if (authStatus === 'denied') {
    return (
      <AuthMessage
        title="Admin access required"
        message={errorMessage || 'This account is not authorized to access the KatBox Admin website.'}
        actionLabel="Sign out"
        onAction={handleLogout}
      />
    )
  }

  if (authStatus === 'error') {
    return (
      <AuthMessage
        title="Unable to connect"
        message={errorMessage || 'Something went wrong while verifying your account.'}
        actionLabel="Try again"
        onAction={() => {
          attemptedSession.current = null
          setRetryCount((count) => count + 1)
        }}
        secondaryLabel="Sign out"
        onSecondaryAction={handleLogout}
      />
    )
  }

  if (!adminUser) {
    return <AuthLoading message="Finishing administrator sign-in..." />
  }

  return <AdminDashboard adminUser={adminUser} apiToken={katboxToken} onLogout={handleLogout} />
}

function AuthLoading({ message }: { message: string }) {
  return (
    <main className="auth-screen">
      <style>{authStyles}</style>
      <section className="auth-panel auth-loading-panel">
        <div className="auth-brand-mark"><Utensils size={25} /></div>
        <div className="auth-brand-name">katbox<span>.</span></div>
        <div className="auth-spinner" />
        <p>{message}</p>
      </section>
    </main>
  )
}

function LoginScreen() {
  return (
    <main className="auth-screen">
      <style>{authStyles}</style>
      <section className="auth-panel">
        <div className="auth-brand-mark"><Utensils size={25} /></div>
        <div className="auth-brand-name">katbox<span>.</span></div>
        <div className="auth-eyebrow">ADMINISTRATION PORTAL</div>
        <h1>Welcome back.</h1>
        <p className="auth-description">
          Sign in with your authorized Google account to manage the KatBox platform.
        </p>
        <div className="clerk-signin-wrap">
          <SignIn routing="hash" />
        </div>
        <p className="auth-security-note">
          <span /> Protected administrator access
        </p>
      </section>
      <div className="auth-copyright">© {new Date().getFullYear()} KatBox. All rights reserved.</div>
    </main>
  )
}

function AuthMessage({
  title,
  message,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
}: {
  title: string
  message: string
  actionLabel: string
  onAction: () => void
  secondaryLabel?: string
  onSecondaryAction?: () => void
}) {
  return (
    <main className="auth-screen">
      <style>{authStyles}</style>
      <section className="auth-panel auth-message-panel">
        <div className="auth-brand-mark"><Utensils size={25} /></div>
        <div className="auth-brand-name">katbox<span>.</span></div>
        <div className="auth-message-icon">!</div>
        <h1>{title}</h1>
        <p className="auth-description">{message}</p>
        <button className="auth-action-button" onClick={onAction}>{actionLabel}</button>
        {secondaryLabel && onSecondaryAction && (
          <button className="auth-secondary-button" onClick={onSecondaryAction}>
            {secondaryLabel}
          </button>
        )}
      </section>
    </main>
  )
}

function getLocalDateInputValue(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDatePickerLabel(value: string) {
  if (!value) return 'Select order date'
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function AdminDashboard({ onLogout, adminUser, apiToken }: { onLogout: () => void; adminUser: AdminUser; apiToken: string | null }) {
  const [activePage, setActivePage] = useState<Page>('Dashboard')
  const [orderDateMode, setOrderDateMode] = useState<'today' | 'all' | 'custom'>('today')
  const [orderDateFilter, setOrderDateFilter] = useState(() => getLocalDateInputValue())
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [search, setSearch] = useState('')

  const navigate = (page: Page) => {
    setActivePage(page)
    setSidebarOpen(false)
  }

  return (
    <div className="admin-layout" data-admin-token-ready={Boolean(apiToken)}>
      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <Utensils size={23} strokeWidth={2.2} />
          </div>
          <div className="brand-copy">
            <span className="brand-name">katbox<span>.</span></span>
            <span className="brand-caption">ADMINISTRATION</span>
          </div>
          <button
            className="mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={19} />
          </button>
        </div>

        <div className="workspace-card">
          <div className="workspace-icon">
            <ChefHat size={18} />
          </div>
          <div className="workspace-info">
            <strong>KatBox Platform</strong>
            <span>Administration</span>
          </div>
          <ChevronDown size={15} className="workspace-chevron" />
        </div>

        <nav className="sidebar-navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-group-label">{group.label}</p>
              {group.items.map((item) => {
                const Icon = item.icon
                const selected = activePage === item.name

                return (
                  <button
                    key={item.name}
                    className={`nav-item ${selected ? 'nav-item-active' : ''}`}
                    onClick={() => navigate(item.name)}
                  >
                    <Icon size={18} strokeWidth={1.8} />
                    <span>{item.name}</span>
                    {selected && <span className="active-indicator" />}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button
            className={`nav-item ${activePage === 'Settings' ? 'nav-item-active' : ''}`}
            onClick={() => navigate('Settings')}
          >
            <Settings size={18} strokeWidth={1.8} />
            <span>Settings</span>
          </button>

          <div className="sidebar-help">
            <div className="help-icon">
              <CircleHelp size={18} />
            </div>
            <div>
              <strong>Need help?</strong>
              <span>Contact platform support</span>
            </div>
          </div>

          <div className="sidebar-footer">
            <div className="profile-avatar">A</div>
            <div className="profile-info">
              <strong>{adminUser.name || 'Administrator'}</strong>
              <span>{adminUser.email || 'Platform Admin'}</span>
            </div>
            <button className="icon-button logout-button" title="Logout" onClick={onLogout}>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu icon-button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>
            <div className="breadcrumb">
              <span>KatBox</span>
              <span className="breadcrumb-divider">/</span>
              <strong>{activePage}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="top-search">
              <Search size={17} />
              <input
                type="search"
                placeholder="Search anything..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <kbd>⌘ K</kbd>
            </div>
            <button className="icon-button notification-button" title="Notifications">
              <Bell size={19} />
              <span className="notification-dot" />
            </button>
            <div className="topbar-profile">
              <div className="profile-avatar">A</div>
              <div className="top-profile-copy">
                <strong>{adminUser.name || 'Administrator'}</strong>
                <span>Super Admin</span>
              </div>
              <ChevronDown size={15} />
            </div>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">KATBOX CONTROL CENTER</div>
              <h1>{activePage}</h1>
              <p>{pageDescriptions[activePage]}</p>
            </div>
            <div className="heading-actions">
              {activePage === 'All Orders' ? (
                <div
                  className="date-display"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 9,
                    minWidth: 230,
                    padding: '8px 10px',
                    border: '1px solid #e3e9e3',
                    borderRadius: 12,
                    background: '#ffffff',
                    boxShadow: '0 2px 8px rgba(24, 59, 45, 0.04)',
                    color: '#254536',
                  }}
                  title="Choose which orders to display"
                >
                  <CalendarDays size={17} color="#557463" />
                  <select
                    aria-label="Order date filter"
                    value={orderDateMode}
                    onChange={(event) => {
                      const mode = event.target.value as 'today' | 'all' | 'custom'
                      setOrderDateMode(mode)
                      if (mode === 'today') setOrderDateFilter(getLocalDateInputValue())
                      if (mode === 'all') setOrderDateFilter('')
                      if (mode === 'custom' && !orderDateFilter) {
                        setOrderDateFilter(getLocalDateInputValue())
                      }
                    }}
                    style={{
                      flex: 1,
                      minWidth: 125,
                      border: 0,
                      outline: 'none',
                      background: 'transparent',
                      color: '#254536',
                      fontSize: 12,
                      fontWeight: 750,
                      cursor: 'pointer',
                    }}
                  >
                    <option value="today">Today</option>
                    <option value="all">All Orders</option>
                    <option value="custom">Custom Date</option>
                  </select>
                  {orderDateMode === 'custom' ? (
                    <input
                      type="date"
                      aria-label="Select custom order date"
                      value={orderDateFilter || getLocalDateInputValue()}
                      onChange={(event) => setOrderDateFilter(event.target.value)}
                      style={{
                        maxWidth: 142,
                        border: '1px solid #e3e9e3',
                        borderRadius: 8,
                        background: '#f8faf7',
                        color: '#315642',
                        padding: '6px 7px',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        whiteSpace: 'nowrap',
                        color: '#829187',
                        fontSize: 11,
                        fontWeight: 650,
                      }}
                    >
                      {orderDateMode === 'today'
                        ? formatDatePickerLabel(orderDateFilter)
                        : 'Every date'}
                    </span>
                  )}
                </div>
              ) : (
                <div className="date-display">
                  <CalendarDays size={16} />
                  <span>{new Date().toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}</span>
                </div>
              )}
            </div>
          </div>

          {activePage === 'Dashboard' ? <Dashboard apiToken={apiToken} /> : null}
          {activePage === 'Analytics' ? <AnalyticsPage apiToken={apiToken} /> : null}
          {activePage === 'All Users' ? <AllUsersPage apiToken={apiToken} adminUser={adminUser} /> : null}
          {activePage === 'All Chefs' ? <AllChefsPage apiToken={apiToken} /> : null}
          {activePage === 'All Orders' ? <AllOrdersPage apiToken={apiToken} dateFilter={orderDateFilter} /> : null}
          {activePage === 'Banners' ? <BannersPage apiToken={apiToken} /> : null}
          {activePage === 'Messages' ? <MessagesPage apiToken={apiToken} /> : null}
          {activePage === 'Notifications' ? <NotificationsPage apiToken={apiToken} /> : null}
          {activePage === 'Settings' ? <SettingsPage apiToken={apiToken} adminUser={adminUser} /> : null}

          <footer className="page-footer">
            <span>© {new Date().getFullYear()} KatBox. All rights reserved.</span>
            <span>Admin Portal <span className="footer-separator">·</span> Version 1.0</span>
          </footer>
        </div>
      </main>
    </div>
  )
}

function Dashboard({ apiToken }: { apiToken: string | null }) {
  const [dashboardData, setDashboardData] = useState<{
    revenue: number
    orders: number
    users: number
    chefs: number
  } | null>(null)
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [dashboardError, setDashboardError] = useState('')

  useEffect(() => {
    if (!apiToken) return
    let cancelled = false

    const loadDashboard = async () => {
      setDashboardLoading(true)
      setDashboardError('')
      const apiBaseUrl = (import.meta.env.VITE_API_URL || 'https://katbox-app.onrender.com').replace(/\/+$/, '')
      const headers = { Authorization: `Bearer ${apiToken}` }

      try {
        const [ordersResponse, usersResponse, chefsResponse] = await Promise.all([
          fetch(`${apiBaseUrl}/api/orders/all`, { headers }),
          fetch(`${apiBaseUrl}/auth/admin/users`, { headers }),
          fetch(`${apiBaseUrl}/api/chefs/admin/all`, { headers }),
        ])

        const [ordersResult, usersResult, chefsResult] = await Promise.all([
          ordersResponse.json(),
          usersResponse.json(),
          chefsResponse.json(),
        ])

        const failed = [
          { response: ordersResponse, result: ordersResult },
          { response: usersResponse, result: usersResult },
          { response: chefsResponse, result: chefsResult },
        ].find(({ response, result }) => !response.ok || result?.success !== true)

        if (failed) {
          throw new Error(failed.result?.message || `Dashboard API request failed (${failed.response.status}).`)
        }

        const orders = Array.isArray(ordersResult.orders) ? ordersResult.orders : []
        const users = Array.isArray(usersResult.users) ? usersResult.users : []
        const chefs = Array.isArray(chefsResult.chefs) ? chefsResult.chefs : []

        const revenue = orders.reduce((sum: number, order: any) => {
          const amount = Number(order.totalAmount)
          return sum + (Number.isFinite(amount) ? amount : 0)
        }, 0)

        if (!cancelled) {
          setDashboardData({
            revenue,
            orders: typeof ordersResult.count === 'number' ? ordersResult.count : orders.length,
            users: typeof usersResult.total === 'number' ? usersResult.total : users.length,
            chefs: chefs.filter((chef: any) => chef.userIsChef !== false).length,
          })
        }
      } catch (error) {
        if (!cancelled) {
          setDashboardError(error instanceof Error ? error.message : 'Unable to load dashboard data.')
          setDashboardData(null)
        }
      } finally {
        if (!cancelled) setDashboardLoading(false)
      }
    }

    void loadDashboard()
    return () => { cancelled = true }
  }, [apiToken])

  const formatCurrency = (amount: number) => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)

  const metrics = [
    {
      title: 'Total Revenue',
      value: dashboardLoading ? '…' : dashboardData ? formatCurrency(dashboardData.revenue) : '—',
      note: dashboardLoading ? 'Loading verified orders' : dashboardData ? 'Gross value of paid / verified orders' : 'Data unavailable',
      icon: Wallet,
      color: 'gold',
    },
    {
      title: 'Total Orders',
      value: dashboardLoading ? '…' : dashboardData ? dashboardData.orders.toLocaleString('en-IN') : '—',
      note: dashboardLoading ? 'Loading orders' : dashboardData ? 'Paid / verified orders' : 'Data unavailable',
      icon: ShoppingBag,
      color: 'green',
    },
    {
      title: 'Registered Users',
      value: dashboardLoading ? '…' : dashboardData ? dashboardData.users.toLocaleString('en-IN') : '—',
      note: dashboardLoading ? 'Loading user accounts' : dashboardData ? 'All registered accounts' : 'Data unavailable',
      icon: Users,
      color: 'blue',
    },
    {
      title: 'Active Chefs',
      value: dashboardLoading ? '…' : dashboardData ? dashboardData.chefs.toLocaleString('en-IN') : '—',
      note: dashboardLoading ? 'Loading chef accounts' : dashboardData ? 'Chef profiles with chef access enabled' : 'Data unavailable',
      icon: ChefHat,
      color: 'purple',
    },
  ]

  return (
    <>
      <section className="welcome-banner">
        <div className="welcome-content">
          <div className="welcome-tag">
            <Activity size={14} />
            PLATFORM OVERVIEW
          </div>
          <h2>Welcome to your control center.</h2>
          <p>
            Manage your chefs, customers, orders and marketplace operations
            from one place.
          </p>
        </div>
        <div className="welcome-decoration">
          <div className="decoration-circle circle-one" />
          <div className="decoration-circle circle-two" />
          <div className="decoration-icon">
            <Utensils size={43} strokeWidth={1.3} />
          </div>
        </div>
      </section>

      <div className="section-title-row">
        <div>
          <h2>Platform overview</h2>
          <p>Your key business metrics</p>
        </div>
        <span className="live-status">
          <span /> {dashboardLoading ? 'Connecting to KatBox API…' : dashboardError ? 'API connection issue' : 'Live data connected'}
        </span>
      </div>

      <section className="metrics-grid">
        {metrics.map((metric) => {
          const Icon = metric.icon
          return (
            <article className="metric-card" key={metric.title}>
              <div className="metric-card-top">
                <span className="metric-title">{metric.title}</span>
                <div className={`metric-icon metric-${metric.color}`}>
                  <Icon size={19} />
                </div>
              </div>
              <div className="metric-value">{metric.value}</div>
              <div className="metric-note">{metric.note}</div>
            </article>
          )
        })}
      </section>

      <section className="dashboard-grid">
        <article className="panel revenue-panel">
          <div className="panel-heading">
            <div>
              <h3>Revenue overview</h3>
              <p>Track your marketplace revenue over time</p>
            </div>
            <button className="period-selector">
              <CalendarDays size={15} />
              This month
              <ChevronDown size={14} />
            </button>
          </div>
          <div className="empty-chart">
            <div className="chart-placeholder-icon">
              <ChartNoAxesCombined size={27} />
            </div>
            <strong>{dashboardError ? 'Unable to load revenue data' : dashboardLoading ? 'Loading revenue data…' : 'Revenue data connected'}</strong>
            <span>
              {dashboardError || (dashboardData ? 'The revenue metric above uses the paid / verified orders returned by the Admin API.' : 'Waiting for the Admin API response.')}
            </span>
          </div>
        </article>

        <article className="panel order-panel">
          <div className="panel-heading">
            <div>
              <h3>Order activity</h3>
              <p>Order status distribution</p>
            </div>
            <button className="subtle-icon-button" title="View orders">
              <ArrowUpRight size={18} />
            </button>
          </div>
          <div className="order-empty">
            <div className="order-empty-icon">
              <ShoppingBag size={25} />
            </div>
            <strong>{dashboardError ? 'Order data unavailable' : dashboardLoading ? 'Loading order data…' : `${dashboardData?.orders ?? 0} paid / verified orders loaded`}</strong>
            <span>
              {dashboardError || 'Order totals are sourced from the protected Admin orders endpoint.'}
            </span>
          </div>
        </article>
      </section>

      <section className="dashboard-grid lower-grid">
        <article className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <h3>Recent orders</h3>
              <p>Latest activity across KatBox</p>
            </div>
            <span className="panel-label">ORDERS</span>
          </div>
          <div className="table-empty">
            <Clock3 size={22} />
            <span>Recent orders will appear here once connected.</span>
          </div>
        </article>

        <article className="panel quick-panel">
          <div className="panel-heading">
            <div>
              <h3>Platform management</h3>
              <p>Quick access to admin sections</p>
            </div>
          </div>
          <div className="quick-links">
            <QuickLink icon={Users} label="Manage users" description="Customer accounts" />
            <QuickLink icon={ChefHat} label="Manage chefs" description="Chef accounts" />
            <QuickLink icon={ShoppingBag} label="Manage orders" description="Order operations" />
          </div>
        </article>
      </section>
    </>
  )
}

function QuickLink({
  icon: Icon,
  label,
  description,
}: {
  icon: typeof Users
  label: string
  description: string
}) {
  return (
    <div className="quick-link">
      <div className="quick-link-icon">
        <Icon size={18} />
      </div>
      <div>
        <strong>{label}</strong>
        <span>{description}</span>
      </div>
      <ArrowUpRight size={16} className="quick-link-arrow" />
    </div>
  )
}

export default App
