'use client'

import { useTheme } from 'next-themes'
import { Toaster as Sonner } from 'sonner'

function Toaster() {
  const { resolvedTheme } = useTheme()
  return (
    <Sonner
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast: '!rounded-lg !border-border !bg-surface !text-fg !shadow-overlay !text-small',
          description: '!text-muted',
        },
      }}
    />
  )
}

export { Toaster }
