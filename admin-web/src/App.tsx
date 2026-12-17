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
  CircleHelp,
  LogOut,
  Utensils,
} from 'lucide-react'
import './App.css'
import DashboardPage from './pages/Dashboard'
import AnalyticsPage from './pages/Analytics'
import AllUsersPage from './pages/AllUsers'
import AllChefsPage from './pages/AllChefs'
import AllOrdersPage from './pages/AllOrders'
import BannersPage from './pages/Banners'
import MessagesPage from './pages/Messages'
import NotificationsPage from './pages/Notifications'
import SettingsPage from './pages/Settings'
import AdminPushNotifications from './components/AdminPushNotifications'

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

function getInitialAdminPage(): Page {
  const requestedPage = new URLSearchParams(window.location.search).get('page')
  const validPages: Page[] = ['Dashboard', 'Analytics', 'All Users', 'All Chefs', 'All Orders', 'Banners', 'Messages', 'Notifications', 'Settings']
  return validPages.includes(requestedPage as Page) ? requestedPage as Page : 'Dashboard'
}

function AdminDashboard({ onLogout, adminUser, apiToken }: { onLogout: () => void; adminUser: AdminUser; apiToken: string | null }) {
  const [activePage, setActivePage] = useState<Page>(() => getInitialAdminPage())
  const [orderDateMode, setOrderDateMode] = useState<'today' | 'all' | 'custom'>('today')
  const [orderDateFilter, setOrderDateFilter] = useState(() => getLocalDateInputValue())
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [search, setSearch] = useState('')

  const navigate = (page: Page) => {
    setActivePage(page)
    const nextUrl = new URL(window.location.href)
    if (page === 'Dashboard') nextUrl.searchParams.delete('page')
    else nextUrl.searchParams.set('page', page)
    window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`)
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
            <AdminPushNotifications apiToken={apiToken} onOpenOrders={() => navigate('All Orders')} />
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

          {activePage === 'Dashboard' ? <DashboardPage apiToken={apiToken} onNavigate={navigate} /> : null}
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

export default App
