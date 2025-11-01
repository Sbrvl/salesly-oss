export function SettingsSection({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  const id = `settings-${title.toLowerCase()}`
  return (
    <section
      aria-labelledby={id}
      className="border-border border-t py-8 first-of-type:border-t-0 first-of-type:pt-0"
    >
      <h2 id={id} className="text-h3 text-fg">
        {title}
      </h2>
      {description && <p className="text-small text-muted mt-1">{description}</p>}
      <div className="mt-6">{children}</div>
    </section>
  )
}
