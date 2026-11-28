import * as React from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { CalendarDays, CircleDot, Inbox, LayoutList, Menu, Plus, Settings, Store, Wallet, ChevronsUpDown, Search } from 'lucide-react'
import { CommandMenuProvider, useCommandMenu } from './command-menu'
import { useAppState, useMe } from '@/data/store'
import { useActions } from '@/data/actions'
import { computeBlockers } from '@/data/blockers'
import { Logo } from './brand'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { Link } from 'react-router-dom'

function useNav() {
  const s = useAppState()
  const me = useMe()
  const pending = s.inbox.filter((i) => i.status === 'pending').length
  const critical = React.useMemo(() => computeBlockers(s).filter((b) => b.severity === 'critical').length, [s])
  return [
    { to: '/', label: 'This week', icon: CircleDot, count: critical, end: true },
    { to: '/calendar', label: 'Calendar', icon: CalendarDays },
    { to: '/events', label: 'Events', icon: LayoutList },
    { to: '/inbox', label: 'Inbox', icon: Inbox, count: pending },
    ...(me.role === 'owner' ? [{ to: '/money', label: 'Money', icon: Wallet }] : []),
    { to: '/vendors', label: 'Vendors', icon: Store },
    { to: '/settings', label: 'Settings', icon: Settings },
  ] as { to: string; label: string; icon: typeof CircleDot; count?: number; end?: boolean }[]
}

function RoleSwitcher({ compact = false }: { compact?: boolean }) {
  const s = useAppState()
  const me = useMe()
  const { setRole } = useActions()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className={cn('flex items-center gap-2.5 rounded-xl text-left transition-colors hover:bg-accent', compact ? 'p-1' : 'w-full p-2')}>
          <span className="flex size-8 items-center justify-center rounded-full bg-foreground text-[11px] font-medium text-background">{me.initials}</span>
          {!compact && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{me.name}</span>
                <span className="block text-xs text-muted-foreground">{me.role === 'owner' ? 'Owner' : 'Project lead'}</span>
              </span>
              <ChevronsUpDown className="size-4 text-muted-foreground" />
            </>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={compact ? 'end' : 'start'} className="w-60">
        <DropdownMenuLabel>View as (demo of roles & permissions)</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={me.id} onValueChange={setRole}>
          {s.users.map((u) => (
            <DropdownMenuRadioItem key={u.id} value={u.id}>
              <span className="flex flex-col">
                <span>{u.name}</span>
                <span className="text-xs text-muted-foreground">{u.role === 'owner' ? 'Owner · sees margins & cash' : 'Project lead · assigned events'}</span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AppShell() {
  return (
    <CommandMenuProvider>
      <Shell />
    </CommandMenuProvider>
  )
}

function SearchButton() {
  const { open } = useCommandMenu()
  return (
    <button onClick={open} className="mb-3 flex h-10 w-full items-center gap-2 rounded-lg border bg-card px-3 text-sm text-muted-foreground transition-colors hover:text-foreground">
      <Search className="size-4" />
      <span className="flex-1 text-left">Search</span>
      <kbd className="rounded border px-1.5 font-mono text-[10px]">⌘K</kbd>
    </button>
  )
}

function Shell() {
  const { open: openSearch } = useCommandMenu()
  const nav = useNav()
  const s = useAppState()
  const [more, setMore] = React.useState(false)
  const loc = useLocation()
  React.useEffect(() => {
    window.scrollTo(0, 0)
    setMore(false)
  }, [loc.pathname])

  const mobilePrimary = nav.filter((n) => ['/', '/events', '/inbox', '/calendar'].includes(n.to))

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[248px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-sidebar px-3 py-4 md:flex">
        <div className="flex items-center justify-between px-2 pb-6">
          <Logo />
        </div>
        <Button asChild className="mb-3 justify-start" size="default">
          <Link to="/events/new">
            <Plus /> New event
          </Link>
        </Button>
        <SearchButton />
        <nav className="flex flex-col gap-0.5">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cn('flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground', isActive && 'bg-accent font-medium text-foreground')
              }
            >
              <n.icon className="size-4" />
              <span className="flex-1">{n.label}</span>
              {!!n.count && <span className={cn('min-w-5 rounded-full px-1.5 text-center text-[11px] leading-5 tabular', n.to === '/' ? 'bg-critical text-white' : 'bg-foreground text-background')}>{n.count}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          <div className="rounded-xl border bg-card px-3 py-3 text-xs text-muted-foreground">
            <div className="mb-0.5 font-medium text-foreground">{s.org.shortName}</div>
            {s.org.city} · {s.org.plan} plan
          </div>
          <RoleSwitcher />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/85 px-4 backdrop-blur md:hidden">
        <Logo />
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="ghost" aria-label="Search" onClick={openSearch}>
            <Search />
          </Button>
          <Button asChild size="icon-sm" variant="ghost" aria-label="New event">
            <Link to="/events/new">
              <Plus />
            </Link>
          </Button>
          <RoleSwitcher compact />
        </div>
      </header>

      <main className="min-w-0 px-4 pt-6 pb-28 sm:px-6 md:px-10 md:pt-10 md:pb-16">
        <div className="mx-auto w-full max-w-[880px]">
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom nav — thumb reachable */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-background/92 pb-safe backdrop-blur md:hidden">
        {mobilePrimary.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn('relative flex flex-col items-center gap-1 pt-2.5 text-[11px] text-muted-foreground', isActive && 'text-foreground')}>
            {({ isActive }) => (
              <>
                <n.icon className={cn('size-5', isActive && 'stroke-[2.25]')} />
                {n.label}
                {!!n.count && <span className={cn('absolute top-1.5 left-1/2 ml-2 min-w-4 rounded-full px-1 text-center text-[10px] leading-4 tabular', n.to === '/' ? 'bg-critical text-white' : 'bg-foreground text-background')}>{n.count}</span>}
              </>
            )}
          </NavLink>
        ))}
        <button onClick={() => setMore(true)} className="flex flex-col items-center gap-1 pt-2.5 text-[11px] text-muted-foreground">
          <Menu className="size-5" />
          More
        </button>
      </nav>
      <Sheet open={more} onOpenChange={setMore}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
          </SheetHeader>
          <div className="grid gap-1 px-3 pb-4">
            {nav
              .filter((n) => !mobilePrimary.includes(n))
              .map((n) => (
                <NavLink key={n.to} to={n.to} className="flex h-12 items-center gap-3 rounded-lg px-3 text-[15px] hover:bg-accent">
                  <n.icon className="size-5 text-muted-foreground" />
                  {n.label}
                </NavLink>
              ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
