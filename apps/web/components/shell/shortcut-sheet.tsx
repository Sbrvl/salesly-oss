'use client'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { shortcutList } from '@/lib/shortcuts'
import { ShortcutKeys } from './shortcut-keys'

export function ShortcutSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Focus the dialog itself rather than its close button, which would open with a ring. */}
      <DialogContent
        className="outline-none"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          ;(event.currentTarget as HTMLElement).focus()
        }}
      >
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Single keys work whenever you are not typing.</DialogDescription>
        </DialogHeader>
        <dl className="grid gap-1">
          {shortcutList.map((shortcut) => (
            <div key={shortcut.label} className="text-small flex h-8 items-center justify-between">
              <dt className="text-fg">{shortcut.label}</dt>
              <dd>
                <ShortcutKeys keys={shortcut.keys} />
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  )
}
