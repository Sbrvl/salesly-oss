'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { appNav } from '@/lib/navigation'

export function Breadcrumb() {
  const pathname = usePathname()
  const section = appNav.find(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
  if (!section) return null
  const leaf =
    pathname === section.href
      ? null
      : pathname.startsWith('/practice/rounds/')
        ? 'Random round'
        : section.detail

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="text-small flex items-center gap-1.5">
        <li className={leaf ? 'text-muted' : 'text-fg font-medium'}>
          {leaf ? (
            <Link href={section.href} className="hover:text-fg rounded-sm">
              {section.label}
            </Link>
          ) : (
            <span aria-current="page">{section.label}</span>
          )}
        </li>
        {leaf && (
          <>
            <li aria-hidden className="text-muted">
              /
            </li>
            <li aria-current="page" className="text-fg truncate font-medium">
              {leaf}
            </li>
          </>
        )}
      </ol>
    </nav>
  )
}
