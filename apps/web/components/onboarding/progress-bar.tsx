/** The 2px bar across the top of onboarding; it eases to each new width over 240ms. */
export function ProgressBar({ value }: { value: number }) {
  return (
    <div
      role="progressbar"
      aria-label="Onboarding progress"
      aria-valuenow={value}
      className="bg-border h-0.5 w-full"
    >
      <div
        className="bg-accent h-full transition-[width] duration-240 ease-out motion-reduce:transition-none"
        style={{ width: `${value}%` }}
      />
    </div>
  )
}
