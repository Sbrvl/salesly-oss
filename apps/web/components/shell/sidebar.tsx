'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogoMark } from '@/components/logo'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { appNav, type AppHref } from '@/lib/navigation'
import { navIcons } from './nav-icons'
import { UserMenu, type ShellUser } from './user-menu'

const labelClass = 'truncate group-data-[collapsed=true]/sidebar:sr-only max-md:sr-only'

function NavItem({ href, label, collapsed }: { href: AppHref; label: string; collapsed: boolean }) {
  const pathname = usePathname()
  const active = pathname === href || pathname.startsWith(`${href}/`)
  const Icon = navIcons[href]
  const link = (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className="text-small text-fg hover:bg-hover aria-[current=page]:bg-accent-soft [&_svg]:text-muted aria-[current=page]:[&_svg]:text-accent flex h-7 items-center gap-2 rounded-md px-2 transition-colors duration-120 [&_svg]:size-4 [&_svg]:shrink-0"
    >
      <Icon strokeWidth={1.5} aria-hidden />
      <span className={labelClass}>{label}</span>
    </Link>
  )
  if (!collapsed) return link
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}

export function Sidebar({ user, collapsed }: { user: ShellUser; collapsed: boolean }) {
  const main = appNav.filter(({ href }) => href !== '/settings')
  return (
    <aside
      data-collapsed={collapsed}
      className="group/sidebar bg-sunken flex w-60 shrink-0 flex-col gap-4 px-2 py-3 transition-[width] duration-240 ease-in-out data-[collapsed=true]:w-14 max-md:w-14"
    >
      <Link
        href="/practice"
        className="text-body flex h-8 items-center gap-2 rounded-md px-2 font-medium"
      >
        <LogoMark className="size-5" />
        <span className={labelClass}>Salesly</span>
      </Link>
      <nav aria-label="Main" className="grid gap-0.5">
        {main.map(({ href, label }) => (
          <NavItem key={href} href={href} label={label} collapsed={collapsed} />
        ))}
      </nav>
      <div className="mt-auto grid gap-0.5">
        <NavItem href="/settings" label="Settings" collapsed={collapsed} />
        <UserMenu user={user} />
      </div>
    </aside>
  )
}
