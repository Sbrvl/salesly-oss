/** Five bars that rise with the input level; decorative, the timer carries the state. */
export function LevelMeter({ level }: { level: number }) {
  return (
    <span aria-hidden className="flex h-5 items-center gap-0.5">
      {[0.15, 0.35, 0.55, 0.75, 0.9].map((threshold, index) => (
        <span
          key={threshold}
          className="bg-accent w-1 rounded-full transition-[height,opacity] duration-120"
          style={{
            height: level > threshold ? 6 + index * 3 : 4,
            opacity: level > threshold ? 1 : 0.3,
          }}
        />
      ))}
    </span>
  )
}
