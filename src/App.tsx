import * as React from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { StoreProvider, useAppState } from '@/data/store'
import { AppShell } from '@/components/app-shell'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { TodayPage } from '@/pages/today'
import { CalendarPage } from '@/pages/calendar'
import { EventsPage } from '@/pages/events'
import { EventPage } from '@/pages/event'
import { NewEventPage } from '@/pages/new-event'
import { InboxPage } from '@/pages/inbox'
import { MoneyPage } from '@/pages/money'
import { VendorsPage } from '@/pages/vendors'
import { SettingsPage } from '@/pages/settings'
import { PublicVendorPage } from '@/pages/public-vendor'
import { PublicClientPage } from '@/pages/public-client'

function Theme() {
  const { settings } = useAppState()
  React.useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#1a1917' : '#fafaf7')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [settings.theme])
  return null
}

export default function App() {
  return (
    <StoreProvider>
      <TooltipProvider delayDuration={300}>
        <Theme />
        <HashRouter>
          <Routes>
            <Route path="/v/:token" element={<PublicVendorPage />} />
            <Route path="/c/:token" element={<PublicClientPage />} />
            <Route element={<AppShell />}>
              <Route index element={<TodayPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="events" element={<EventsPage />} />
              <Route path="events/new" element={<NewEventPage />} />
              <Route path="events/:id" element={<EventPage />} />
              <Route path="inbox" element={<InboxPage />} />
              <Route path="money" element={<MoneyPage />} />
              <Route path="vendors" element={<VendorsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<TodayPage />} />
            </Route>
          </Routes>
        </HashRouter>
        <Toaster />
      </TooltipProvider>
    </StoreProvider>
  )
}
