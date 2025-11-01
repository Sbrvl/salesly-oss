/** A 6px pill across the onboarding header; it springs to each new width. */
export function ProgressBar({ value }: { value: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Onboarding progress"
      aria-valuenow={value}
      className="bg-sunken h-1.5 w-full overflow-hidden rounded-full"
    >
      <div
        className="bg-accent ease-spring h-full rounded-full transition-[width] duration-280 motion-reduce:transition-none"
        style={{ width: `${value}%` }}
      />
    </div>
  )
}
