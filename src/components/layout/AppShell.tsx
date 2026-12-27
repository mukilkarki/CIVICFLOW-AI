import React, { useState } from 'react';
import {
  BarChart3,
  Cpu,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  SearchCheck,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useCivic, type AppView } from '../../context/CivicContext';
import { DEMO_BANNER_LABEL } from '../../lib/demo/demoData';

const PAGE_TITLES: Record<AppView, string> = {
  landing: 'Overview',
  auth: 'Sign In',
  citizen_dashboard: 'Citizen Dashboard',
  report: 'Report an Issue',
  tracking: 'Complaint Tracking',
  authority_dashboard: 'Authority Command Center',
  map: 'Interactive City Map',
  intelligence: 'AI Intelligence Center',
  incident_detail: 'Incident Details',
  analytics: 'Analytics & Reports',
  settings: 'Profile & Settings',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    view,
    navigate,
    user,
    activeRole,
    isDemoMode,
    switchDemoRole,
    exitDemoMode,
    logout,
    notifications,
    toasts,
    dismissToast,
  } = useCivic();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isStaff = activeRole === 'authority' || activeRole === 'administrator';
  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = isStaff
    ? [
        { id: 'authority_dashboard', label: 'Command Center', icon: ShieldAlert },
        { id: 'map', label: 'City Map', icon: Map },
        { id: 'intelligence', label: 'AI Center', icon: Cpu },
        { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        { id: 'report', label: 'Submit Report', icon: PlusCircle },
        { id: 'tracking', label: 'Track Complaints', icon: SearchCheck },
        { id: 'settings', label: 'Settings', icon: Settings },
      ]
    : [
        { id: 'citizen_dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'report', label: 'Report Issue', icon: PlusCircle },
        { id: 'tracking', label: 'Track Reports', icon: SearchCheck },
        { id: 'map', label: 'City Map', icon: Map },
        { id: 'settings', label: 'Settings', icon: Settings },
      ];

  const mobileBottomItems = navItems.slice(0, 4);

  const handleNav = (id: AppView) => {
    navigate(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#060B16] text-slate-50 flex">
      {/* Desktop / Laptop Collapsible Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-[#0C1425] border-r border-[#1E2E4E] transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[248px]'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#1E2E4E]">
          {!collapsed && (
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="text-base font-bold tracking-tight text-white whitespace-nowrap font-display truncate"
            >
              CIVICFLOW AI
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#16223B] transition-colors shrink-0"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = view === item.id || (view === 'incident_detail' && item.id === 'authority_dashboard');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/20 text-blue-300 border border-blue-500/30'
                    : 'text-slate-400 hover:text-white hover:bg-[#16223B] border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#1E2E4E] space-y-2">
          {!collapsed && (
            <div className="px-2 py-1 text-xs text-slate-400">
              <div className="text-slate-200 font-medium truncate">
                {isDemoMode ? `Demo ${activeRole}` : user?.displayName || 'Guest'}
              </div>
              <div className="truncate text-slate-500">
                {isDemoMode ? 'Sandbox Mode' : user?.role || 'Not signed in'}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center md:justify-start gap-3 px-3 py-2 rounded-lg text-sm text-slate-400 hover:text-white hover:bg-[#16223B] transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>{isDemoMode ? 'Exit Demo' : 'Sign Out'}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-64 max-w-[80vw] bg-[#0C1425] border-r border-[#1E2E4E] flex flex-col h-full z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#1E2E4E]">
              <span className="text-base font-bold text-white font-display">CIVICFLOW AI</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm font-medium ${
                      active ? 'bg-blue-600/20 text-blue-300' : 'text-slate-300 hover:bg-[#16223B]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-[#1E2E4E]">
              <button
                type="button"
                onClick={logout}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-sm text-slate-300 hover:bg-[#16223B] rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                <span>{isDemoMode ? 'Exit Demo' : 'Sign Out'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 md:h-16 bg-[#060B16]/95 backdrop-blur border-b border-[#1E2E4E] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-1.5 -ml-1.5 text-slate-300 hover:text-white shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-semibold text-white truncate">
                {PAGE_TITLES[view]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isDemoMode && (
              <div className="hidden sm:flex items-center gap-1 p-1 bg-[#0C1425] border border-[#1E2E4E] rounded-lg">
                {(['citizen', 'authority', 'administrator'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => switchDemoRole(r)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap capitalize ${
                      activeRole === r
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {r === 'administrator' ? 'Admin' : r}
                  </button>
                ))}
              </div>
            )}

            {unreadCount > 0 && (
              <span className="hidden sm:inline text-xs text-cyan-400 tabular-nums whitespace-nowrap">
                {unreadCount} unread
              </span>
            )}

            {view !== 'report' && (
              <button
                type="button"
                onClick={() => navigate('report')}
                className="px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Report Issue
              </button>
            )}
          </div>
        </header>

        {/* Explicit Demo Mode Notice Banner */}
        {isDemoMode && (
          <div className="bg-amber-950/35 border-b border-amber-700/40 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
            <span>{DEMO_BANNER_LABEL} — Fictional Verdantia Metro District workspace.</span>
            <button
              type="button"
              onClick={exitDemoMode}
              className="text-amber-100 underline underline-offset-2 hover:text-white whitespace-nowrap"
            >
              Leave Demo
            </button>
          </div>
        )}

        {/* Viewport Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 md:pb-10 max-w-[1440px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation (<= 15% viewport height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-[#0C1425]/95 backdrop-blur border-t border-[#1E2E4E] grid grid-cols-4"
      >
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-cyan-400' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[72px]">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast Stack */}
      <div className="fixed bottom-16 md:bottom-5 right-4 left-4 md:left-auto md:w-96 z-50 space-y-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto rounded-lg border px-4 py-3 text-xs flex items-start justify-between gap-3 shadow-lg ${
              t.tone === 'error'
                ? 'bg-red-950/95 border-red-800 text-red-100'
                : t.tone === 'success'
                ? 'bg-emerald-950/95 border-emerald-800 text-emerald-100'
                : 'bg-[#0C1425]/95 border-[#1E2E4E] text-slate-100'
            }`}
          >
            <span className="leading-relaxed">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss message"
              className="text-slate-400 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
