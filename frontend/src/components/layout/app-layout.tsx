import { Outlet } from 'react-router-dom'

import { Footer } from '@/components/layout/footer'
import { MobileBottomNav, Navbar } from '@/components/layout/navbar'
import { useAuth } from '@/hooks/use-auth'
import { cn } from '@/lib/utils'

export function AppLayout() {
  const { user } = useAuth()

  return (
    <div className={cn('flex min-h-screen flex-col', user && 'pb-14 lg:pb-0')}>
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  )
}
