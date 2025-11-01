import {
  productAreaDetails,
  productAreaLabels,
  productAreas,
  type ProductArea,
} from '@/lib/scenarios'

/** Native radios styled as cards: keyboard and form behaviour come for free. */
export function ProductAreaField({
  defaultValue,
  errors,
}: {
  defaultValue: ProductArea | null
  errors?: string[]
}) {
  return (
    <fieldset className="grid gap-2" aria-describedby={errors ? 'product_area-error' : undefined}>
      <legend className="text-small text-fg mb-2 font-medium">What you sell</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {productAreas.map((area) => (
          <label
            key={area}
            className="border-border bg-surface hover:bg-hover has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-accent flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors duration-120 has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
          >
            <input
              type="radio"
              name="product_area"
              value={area}
              required
              defaultChecked={area === defaultValue}
              className="mt-1 accent-(--accent) focus-visible:outline-none"
            />
            <span className="grid">
              <span className="text-small text-fg font-medium">{productAreaLabels[area]}</span>
              <span className="text-small text-muted">{productAreaDetails[area]}</span>
            </span>
          </label>
        ))}
      </div>
      {errors && (
        <p id="product_area-error" className="text-small text-danger">
          Pick what you sell.
        </p>
      )}
    </fieldset>
  )
}
