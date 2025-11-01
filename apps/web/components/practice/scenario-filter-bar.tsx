'use client'

import { SearchIcon, XIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useTransition } from 'react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { ScenarioFilters } from '@/lib/schemas'
import { callStageLabels, difficultyLabels, productAreaLabels } from '@/lib/scenarios'
import { cn } from '@/lib/utils'

const divider = (
  <span aria-hidden className="bg-border my-auto hidden h-8 w-px shrink-0 @4xl:block" />
)

const any = 'any'

function Segment({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="hover:bg-hover h-auto w-full shrink-0 gap-3 rounded-full border-0 bg-transparent px-4 py-1.5 text-left transition-colors duration-120 @4xl:w-44 @5xl:w-48">
        <span className="grid min-w-0">
          <span className="text-micro text-muted font-mono uppercase">{label}</span>
          <span className="text-small text-fg truncate">
            <SelectValue />
          </span>
        </span>
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * Airbnb-style segmented bar: each segment shows its current value, and Reset is always the last
 * segment so nothing shifts when a filter is set. State lives in the URL; narrow screens scroll it.
 */
export function ScenarioFilterBar({ filters }: { filters: ScenarioFilters }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const search = useRef<HTMLInputElement>(null)
  const debounce = useRef<ReturnType<typeof setTimeout>>(undefined)

  function apply(changes: Partial<Record<keyof ScenarioFilters, string | undefined>>) {
    const next = { ...filters, ...changes }
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(next)) {
      if (value !== undefined && value !== '' && value !== any) params.set(key, String(value))
    }
    const query = params.toString()
    startTransition(() =>
      router.replace(query ? `/practice?${query}` : '/practice', { scroll: false }),
    )
  }

  function onSearch(value: string) {
    clearTimeout(debounce.current)
    debounce.current = setTimeout(() => apply({ q: value }), 250)
  }

  function reset() {
    if (search.current) search.current.value = ''
    startTransition(() => router.replace('/practice', { scroll: false }))
  }

  const active = Object.values(filters).some((value) => value !== undefined)
  // A wrapped grid until the bar has room for one row; the container query sees the sidebar.
  return (
    <div className="@container mb-8">
      <div
        aria-busy={pending}
        className={cn(
          // relative: contains Radix's hidden native selects, which are absolutely placed.
          'border-border bg-sunken relative grid grid-cols-2 gap-1 rounded-xl border p-1 @4xl:flex @4xl:items-stretch @4xl:rounded-full',
          pending && 'opacity-70',
        )}
      >
        <Segment
          label="Call stage"
          value={filters.stage ?? any}
          onChange={(stage) => apply({ stage })}
          options={[
            { value: any, label: 'Any stage' },
            ...Object.entries(callStageLabels).map(([value, label]) => ({ value, label })),
          ]}
        />
        {divider}
        <Segment
          label="Product area"
          value={filters.area ?? any}
          onChange={(area) => apply({ area })}
          options={[
            { value: any, label: 'Any area' },
            ...Object.entries(productAreaLabels).map(([value, label]) => ({ value, label })),
          ]}
        />
        {divider}
        <Segment
          label="Level"
          value={filters.difficulty ? String(filters.difficulty) : any}
          onChange={(difficulty) => apply({ difficulty })}
          options={[
            { value: any, label: 'Any level' },
            ...Object.entries(difficultyLabels).map(([value, label]) => ({ value, label })),
          ]}
        />
        {divider}
        <label className="focus-within:outline-accent order-last col-span-2 flex min-w-48 flex-1 items-center gap-2 rounded-full px-4 py-2 focus-within:outline-2 @4xl:order-none @4xl:col-span-1">
          <SearchIcon className="text-muted size-4 shrink-0" aria-hidden />
          <span className="sr-only">Search scenarios</span>
          <input
            ref={search}
            type="search"
            defaultValue={filters.q}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search by title"
            className="text-small text-fg placeholder:text-muted w-full bg-transparent outline-none"
          />
        </label>
        <button
          type="button"
          onClick={reset}
          disabled={!active}
          className="text-small text-fg hover:bg-hover flex shrink-0 items-center justify-center gap-1.5 rounded-full px-4 font-medium transition-colors duration-120 disabled:pointer-events-none disabled:opacity-40"
        >
          <XIcon className="size-4" aria-hidden />
          Reset
        </button>
      </div>
    </div>
  )
}
