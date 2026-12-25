import { useState, type ReactNode } from 'react'
import {
  CloseIcon,
  DashboardIcon,
  GraduationCapIcon,
  HistoryIcon,
  InfoIcon,
  LogOutIcon,
  MenuIcon,
  PlusCircleIcon,
  SettingsIcon,
  UserIcon,
} from './Icons'

export type AppView =
  | 'dashboard'
  | 'predict'
  | 'result'
  | 'history'
  | 'profile'
  | 'account'
  | 'about'

interface AppShellProps {
  activeView: AppView
  pageTitle: string
  userEmail?: string
  userLabel: string
  onNavigate: (view: Exclude<AppView, 'result'>) => void
  onSignOut: () => Promise<void>
  children: ReactNode
}

const NAV_ITEMS: Array<{
  id: Exclude<AppView, 'result'>
  label: string
  Icon: typeof DashboardIcon
}> = [
  { id: 'dashboard', label: 'Dashboard', Icon: DashboardIcon },
  { id: 'predict', label: 'New Prediction', Icon: PlusCircleIcon },
  { id: 'history', label: 'Prediction History', Icon: HistoryIcon },
  { id: 'profile', label: 'Profile', Icon: UserIcon },
  { id: 'account', label: 'Account Settings', Icon: SettingsIcon },
  { id: 'about', label: 'About', Icon: InfoIcon },
]

export default function AppShell({
  activeView,
  pageTitle,
  userEmail,
  userLabel,
  onNavigate,
  onSignOut,
  children,
}: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  const currentNavId: Exclude<AppView, 'result'> =
    activeView === 'result' ? 'predict' : activeView

  const handleSelect = (view: Exclude<AppView, 'result'>) => {
    setDrawerOpen(false)
    onNavigate(view)
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    try {
      await onSignOut()
    } catch {
      setSigningOut(false)
    }
  }

  return (
    <div className="workspace-shell">
      {drawerOpen && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <aside
        className={`workspace-sidebar${drawerOpen ? ' is-open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="sidebar-top">
          <button
            type="button"
            className="sidebar-brand"
            onClick={() => handleSelect('dashboard')}
          >
            <span className="brand-mark brand-mark-sm" aria-hidden="true">
              <GraduationCapIcon width={18} height={18} />
            </span>
            <span className="sidebar-brand-text">Superdb</span>
          </button>

          <button
            type="button"
            className="icon-button sidebar-close"
            aria-label="Close navigation menu"
            onClick={() => setDrawerOpen(false)}
          >
            <CloseIcon width={18} height={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = currentNavId === id
            return (
              <button
                key={id}
                type="button"
                className={`nav-link${isActive ? ' is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleSelect(id)}
              >
                <Icon width={17} height={17} />
                <span>{label}</span>
              </button>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <span className="sidebar-user-name">{userLabel}</span>
            {userEmail && <span className="sidebar-user-email">{userEmail}</span>}
          </div>
          <button
            type="button"
            className="nav-link nav-link-signout"
            disabled={signingOut}
            onClick={handleSignOut}
          >
            <LogOutIcon width={16} height={16} />
            <span>{signingOut ? 'Signing out...' : 'Sign out'}</span>
          </button>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="workspace-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-button mobile-menu-button"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <MenuIcon width={19} height={19} />
            </button>
            <div className="topbar-breadcrumb">
              <span className="breadcrumb-root">Superdb</span>
              <span className="breadcrumb-sep" aria-hidden="true">/</span>
              <span className="breadcrumb-current">{pageTitle}</span>
            </div>
          </div>

          {activeView !== 'predict' && (
            <button
              type="button"
              className="button button-sm topbar-cta"
              onClick={() => handleSelect('predict')}
            >
              New Prediction
            </button>
          )}
        </header>

        <main className="workspace-content">{children}</main>
      </div>
    </div>
  )
}
