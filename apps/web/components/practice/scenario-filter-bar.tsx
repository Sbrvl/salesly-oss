'use client'

import { SearchIcon, XIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type { ScenarioFilters } from '@/lib/schemas'
import { difficultyLabels, kindLabels } from '@/lib/scenarios'
import { cn } from '@/lib/utils'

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
      <SelectTrigger className="hover:bg-hover h-auto flex-col items-start justify-start gap-0 rounded-md border-0 bg-transparent px-4 py-2 text-left sm:w-52 sm:flex-none [&>svg]:hidden">
        <span className="text-micro text-muted uppercase">{label}</span>
        <span className="text-small text-fg">
          <SelectValue />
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

/** Airbnb-style segmented bar: each segment shows its current value; state lives in the URL. */
export function ScenarioFilterBar({
  filters,
  topics,
}: {
  filters: ScenarioFilters
  topics: string[]
}) {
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
  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      <div
        aria-busy={pending}
        className={cn(
          'border-border bg-surface shadow-raised sm:divide-border grid flex-1 grid-cols-2 items-stretch rounded-lg border p-1 sm:flex sm:divide-x',
          pending && 'opacity-70',
        )}
      >
        <Segment
          label="Kind"
          value={filters.kind ?? any}
          onChange={(kind) => apply({ kind, topic: undefined })}
          options={[
            { value: any, label: 'Any kind' },
            ...Object.entries(kindLabels).map(([value, label]) => ({ value, label })),
          ]}
        />
        <Segment
          label="Topic"
          value={filters.topic ?? any}
          onChange={(topic) => apply({ topic })}
          options={[
            { value: any, label: 'Any topic' },
            ...topics.map((topic) => ({ value: topic, label: topic })),
          ]}
        />
        <Segment
          label="Level"
          value={filters.difficulty ? String(filters.difficulty) : any}
          onChange={(difficulty) => apply({ difficulty })}
          options={[
            { value: any, label: 'Any level' },
            ...Object.entries(difficultyLabels).map(([value, label]) => ({ value, label })),
          ]}
        />
        <label className="focus-within:outline-accent col-span-2 flex flex-1 items-center gap-2 rounded-md px-4 py-2 focus-within:outline-2 sm:col-span-1">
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
      </div>
      {active && (
        <Button variant="ghost" onClick={reset}>
          <XIcon aria-hidden />
          Reset
        </Button>
      )}
    </div>
  )
}
