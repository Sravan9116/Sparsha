import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Gamepad2,
  Home,
  ListChecks,
  LogOut,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import type { Language, LanguageMode, ProfileResponse } from '../types/api';

export type DashboardRouteKey =
  | 'home'
  | 'conversations'
  | 'tasks'
  | 'games'
  | 'insights'
  | 'settings';

interface DashboardShellProps {
  activeNav: DashboardRouteKey;
  pageTitle: string;
  breadcrumb?: string;
  language: Language;
  languageMode: LanguageMode;
  profile: ProfileResponse | null;
  userEmail: string | null;
  isOnline: boolean;
  onNavigate: (route: string) => void;
  onChangeLanguageMode: (mode: LanguageMode) => void;
  onSignOut: () => Promise<void>;
  children: React.ReactNode;
}

interface NavItem {
  key: DashboardRouteKey;
  path: string;
  labelEn: string;
  labelTe: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'home', path: '/', labelEn: 'Home', labelTe: 'హోమ్', icon: Home },
  {
    key: 'conversations',
    path: '/chat',
    labelEn: 'Conversations',
    labelTe: 'సంభాషణలు',
    icon: MessageSquareText,
  },
  {
    key: 'tasks',
    path: '/tasks',
    labelEn: 'Wellness Tasks',
    labelTe: 'చిన్న పనులు',
    icon: ListChecks,
  },
  {
    key: 'games',
    path: '/games',
    labelEn: 'Games & Activities',
    labelTe: 'ఆటలు & విరామం',
    icon: Gamepad2,
  },
  {
    key: 'insights',
    path: '/insights',
    labelEn: 'Mood Insights',
    labelTe: 'అవలోకనం',
    icon: BarChart3,
  },
  {
    key: 'settings',
    path: '/settings',
    labelEn: 'Settings',
    labelTe: 'సెట్టింగ్స్',
    icon: Settings,
  },
];

export const DashboardShell: React.FC<DashboardShellProps> = ({
  activeNav,
  pageTitle,
  breadcrumb,
  language,
  languageMode,
  profile,
  userEmail,
  isOnline,
  onNavigate,
  onChangeLanguageMode,
  onSignOut,
  children,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem('sparsha_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.sessionStorage.setItem('sparsha_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setProfileMenuOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  const displayName =
    profile?.full_name?.trim() ||
    userEmail?.split('@')[0] ||
    profile?.email?.split('@')[0] ||
    'Member';
  const displayEmail = profile?.email || userEmail || 'Verified account';
  const initial = (displayName[0] || 'S').toUpperCase();

  const renderSidebarContent = (isDrawer: boolean) => {
    const isNarrow = collapsed && !isDrawer;
    return (
      <div className="flex h-full flex-col justify-between bg-white/95 text-espresso">
        {/* Brand Section */}
        <div>
          <div
            className={`flex items-center border-b border-latte/35 px-4 py-4 ${
              isNarrow ? 'justify-center' : 'justify-between gap-2'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onNavigate('/');
                setMobileOpen(false);
              }}
              className="flex min-w-0 items-center gap-2.5 text-left"
              title="Sparsha"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-burgundy text-ivory shadow-sm">
                <Sparkles className="h-4 w-4" />
              </span>
              {!isNarrow && (
                <div className="min-w-0">
                  <div className="truncate text-base font-bold leading-tight text-espresso">
                    {language === 'te' ? 'స్పర్శ' : 'Sparsha'}
                  </div>
                  <div className="truncate text-[11px] font-medium text-taupe">
                    Listen. Understand. Adapt. Connect.
                  </div>
                </div>
              )}
            </button>

            {isDrawer ? (
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-espresso/70 hover:bg-mocha/60"
              >
                <X className="h-5 w-5" />
              </button>
            ) : !isNarrow ? (
              <button
                type="button"
                onClick={toggleCollapse}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="rounded-lg p-1.5 text-espresso/65 hover:bg-mocha/60 hover:text-espresso"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            ) : null}
          </div>

          {isNarrow && !isDrawer && (
            <div className="flex justify-center border-b border-latte/25 py-2">
              <button
                type="button"
                onClick={toggleCollapse}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="rounded-lg p-1.5 text-espresso/65 hover:bg-mocha/60 hover:text-espresso"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Primary Navigation */}
          <nav aria-label="Primary navigation" className="space-y-1 px-3 py-4">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.key;
              const label = language === 'te' ? item.labelTe : item.labelEn;
              return (
                <button
                  key={item.key}
                  type="button"
                  title={isNarrow ? label : undefined}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => {
                    onNavigate(item.path);
                    setMobileOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isNarrow ? 'justify-center px-2' : 'text-left'
                  } ${
                    active
                      ? 'bg-burgundy text-ivory shadow-sm'
                      : 'text-espresso/80 hover:bg-mocha/65 hover:text-espresso'
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] shrink-0 ${
                      active ? 'text-ivory' : 'text-burgundy/80'
                    }`}
                  />
                  {!isNarrow && <span className="truncate">{label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Profile & Sign Out */}
        <div className="border-t border-latte/35 p-3">
          {!isNarrow ? (
            <div className="mb-2.5 flex items-center gap-2.5 rounded-xl bg-ivory px-3 py-2.5 border border-latte/35">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose/45 text-xs font-bold text-burgundy">
                {initial}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-espresso">
                  {displayName}
                </div>
                <div className="truncate text-[11px] text-taupe">{displayEmail}</div>
              </div>
            </div>
          ) : (
            <div className="mb-2.5 flex justify-center" title={`${displayName} (${displayEmail})`}>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-rose/45 text-xs font-bold text-burgundy">
                {initial}
              </div>
            </div>
          )}

          <button
            type="button"
            title={isNarrow ? 'Sign Out' : undefined}
            onClick={() => {
              setMobileOpen(false);
              void onSignOut();
            }}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-burgundy transition hover:bg-rose/25 ${
              isNarrow ? 'justify-center px-2' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!isNarrow && <span>{language === 'te' ? 'సైన్ అవుట్' : 'Sign Out'}</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-[100dvh] w-full bg-ivory text-espresso">
      {/* Persistent Desktop Left Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-latte/40 lg:sticky lg:top-0 lg:block lg:h-screen transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Tablet / Mobile Slide-Out Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div
            className="fixed inset-0 bg-espresso/40 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-latte/40 bg-white shadow-xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column: Minimal Header + Full-Width Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-latte/40 bg-ivory/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-latte/50 bg-white text-espresso hover:bg-mocha/50 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              {breadcrumb && (
                <div className="hidden items-center gap-1 text-[11px] font-medium text-taupe sm:flex">
                  <span>Sparsha</span>
                  <ChevronRight className="h-3 w-3" />
                  <span className="truncate">{breadcrumb}</span>
                </div>
              )}
              <h1 className="truncate text-base font-semibold text-espresso sm:text-lg">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose/30 px-2.5 py-1 text-xs font-semibold text-burgundy">
                <WifiOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}

            {/* Clean Language Selector: Auto, English, తెలుగు */}
            <div
              role="group"
              aria-label="Language mode selector"
              className="inline-flex rounded-xl border border-latte/55 bg-white p-0.5"
            >
              {(['auto', 'en', 'te'] as LanguageMode[]).map((opt) => {
                const active = languageMode === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onChangeLanguageMode(opt)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? 'bg-burgundy text-ivory shadow-sm'
                        : 'text-espresso/75 hover:text-espresso'
                    }`}
                  >
                    {opt === 'auto' ? 'Auto' : opt === 'en' ? 'English' : 'తెలుగు'}
                  </button>
                );
              })}
            </div>

            {/* Profile / Avatar Menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                aria-expanded={profileMenuOpen}
                aria-label="Account menu"
                className="inline-flex items-center gap-2 rounded-xl border border-latte/55 bg-white px-2.5 py-1.5 text-xs font-semibold text-espresso transition hover:bg-mocha/40"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose/45 text-[11px] font-bold text-burgundy">
                  {initial}
                </span>
                <span className="hidden max-w-[110px] truncate md:inline">
                  {displayName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-taupe" />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-latte/55 bg-white p-2 shadow-lg">
                  <div className="border-b border-latte/35 px-3 py-2">
                    <div className="truncate text-xs font-semibold text-espresso">
                      {displayName}
                    </div>
                    <div className="truncate text-[11px] text-taupe">{displayEmail}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onNavigate('/settings');
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium text-espresso hover:bg-mocha/50"
                  >
                    <Settings className="h-3.5 w-3.5 text-burgundy" />
                    Settings & Voice
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void onSignOut();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-burgundy hover:bg-rose/20"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-3 sm:px-6 sm:py-5 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
};
