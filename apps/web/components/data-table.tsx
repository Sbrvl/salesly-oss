import { cn } from '@/lib/utils'

/** Notion-style table: row dividers only, sticky uppercase header, 36px rows. */
export function DataTable({
  columns,
  children,
  label,
}: {
  columns: { label: string; className?: string }[]
  children: React.ReactNode
  label: string
}) {
  return (
    <div className="overflow-x-auto">
      <table className="text-small w-full border-collapse" aria-label={label}>
        <thead className="bg-surface sticky top-0">
          <tr className="border-border border-b">
            {columns.map((column) => (
              <th
                key={column.label}
                scope="col"
                className={cn(
                  'text-micro text-muted h-9 px-3 text-left uppercase',
                  column.className,
                )}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&_tr]:border-border [&_td]:h-9 [&_td]:px-3 [&_tr]:border-b">
          {children}
        </tbody>
      </table>
    </div>
  )
}
