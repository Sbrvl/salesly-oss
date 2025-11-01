'use client'

import { Command as CommandPrimitive } from 'cmdk'
import { SearchIcon } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

// Plain substring matching: cmdk's default fuzzy score ranks loosely related titles too high.
function containsFilter(value: string, search: string, keywords: string[] = []): number {
  const query = search.trim().toLowerCase()
  return [value, ...keywords].some((text) => text.toLowerCase().includes(query)) ? 1 : 0
}

function CommandDialog({
  title,
  description,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root> & { title: string; description: string }) {
  return (
    <DialogPrimitive.Root {...props}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="animate-in fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 fixed inset-0 z-50 bg-black/30 duration-240" />
        <DialogPrimitive.Content className="bg-surface shadow-overlay animate-in fade-in-0 zoom-in-[0.98] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 fixed top-[20vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-160 -translate-x-1/2 overflow-hidden rounded-lg duration-240 ease-out data-[state=closed]:duration-160">
          <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            {description}
          </DialogPrimitive.Description>
          <CommandPrimitive loop filter={containsFilter} className="flex flex-col">
            {children}
          </CommandPrimitive>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function CommandInput({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <div className="border-border flex h-12 items-center gap-3 border-b px-4">
      <SearchIcon className="text-muted size-4 shrink-0" aria-hidden />
      <CommandPrimitive.Input
        className={cn(
          'text-body text-fg placeholder:text-muted h-full w-full bg-transparent outline-none',
          className,
        )}
        {...props}
      />
    </div>
  )
}

function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      className={cn('max-h-90 scroll-py-2 overflow-y-auto p-2', className)}
      {...props}
    />
  )
}

function CommandEmpty(props: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return <CommandPrimitive.Empty className="text-small text-muted py-8 text-center" {...props} />
}

function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      className={cn(
        '[&_[cmdk-group-heading]]:text-micro [&_[cmdk-group-heading]]:text-muted [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:uppercase',
        className,
      )}
      {...props}
    />
  )
}

function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>) {
  return (
    <CommandPrimitive.Item
      className={cn(
        'text-small text-fg data-[selected=true]:bg-hover [&_svg]:text-muted flex h-9 cursor-default items-center gap-3 rounded-md px-2 select-none data-[disabled=true]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
        className,
      )}
      {...props}
    />
  )
}

function CommandShortcut({ className, ...props }: React.ComponentProps<'span'>) {
  return <span className={cn('ml-auto flex gap-1', className)} {...props} />
}

export {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
}
