'use client'

import { useActionState, useEffect } from 'react'
import { useFormStatus } from 'react-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { updateProfile, type ProfileFormState } from '@/lib/actions/profile'
import type { Profile } from '@/lib/data/profile'
import { profileLimits } from '@/lib/schemas'
import { productAreas } from '@/lib/scenarios'
import { ProductAreaField } from './product-area-field'

function Field({
  name,
  label,
  hint,
  errors,
  children,
}: {
  name: string
  label: string
  hint?: string
  errors?: string[]
  children: (describedBy: string | undefined) => React.ReactNode
}) {
  const describedBy = errors ? `${name}-error` : hint ? `${name}-hint` : undefined
  return (
    <div className="grid gap-2">
      <Label htmlFor={name}>{label}</Label>
      {children(describedBy)}
      {errors ? (
        <p id={`${name}-error`} className="text-small text-danger">
          {errors[0]}
        </p>
      ) : (
        hint && (
          <p id={`${name}-hint`} className="text-small text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  )
}

function SaveButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending} className="justify-self-start">
      {pending ? 'Saving…' : 'Save changes'}
    </Button>
  )
}

const goals = [1, 2, 3, 4, 5, 6, 7]

export function ProfileForm({ profile }: { profile: Profile | null }) {
  const [state, action] = useActionState<ProfileFormState, FormData>(updateProfile, {
    status: 'idle',
  })
  const errors = state.fieldErrors ?? {}
  // After a failed save the form shows what was submitted, not the stored profile.
  const value = (
    key: keyof NonNullable<ProfileFormState['values']>,
    stored: string | null | undefined,
  ) => state.values?.[key] ?? stored ?? ''

  useEffect(() => {
    if (state.status === 'saved') toast.success('Profile saved')
    if (state.message) toast.error(state.message)
  }, [state])

  return (
    <form
      key={state.values ? JSON.stringify(state.values) : 'stored'}
      action={action}
      className="grid gap-5"
    >
      <Field name="display_name" label="Display name" errors={errors.display_name}>
        {(describedBy) => (
          <Input
            id="display_name"
            name="display_name"
            defaultValue={value('display_name', profile?.display_name)}
            maxLength={60}
            autoComplete="nickname"
            aria-describedby={describedBy}
            aria-invalid={errors.display_name ? true : undefined}
          />
        )}
      </Field>
      <ProductAreaField
        defaultValue={
          productAreas.find((area) => area === value('product_area', profile?.product_area)) ?? null
        }
        errors={errors.product_area}
      />
      <Field
        name="role_title"
        label="Role"
        hint="SDR/BDR, account executive, sales engineer, founder, or your own title."
        errors={errors.role_title}
      >
        {(describedBy) => (
          <Input
            id="role_title"
            name="role_title"
            required
            defaultValue={value('role_title', profile?.role_title)}
            minLength={profileLimits.role.min}
            maxLength={profileLimits.role.max}
            placeholder="e.g. Account executive"
            aria-describedby={describedBy}
            aria-invalid={errors.role_title ? true : undefined}
          />
        )}
      </Field>
      <Field
        name="product_name"
        label="Product name"
        hint="Buyers ask about it by name. Past attempts keep the name they were asked with."
        errors={errors.product_name}
      >
        {(describedBy) => (
          <Input
            id="product_name"
            name="product_name"
            required
            defaultValue={value('product_name', profile?.product_name)}
            minLength={profileLimits.productName.min}
            maxLength={profileLimits.productName.max}
            aria-describedby={describedBy}
            aria-invalid={errors.product_name ? true : undefined}
          />
        )}
      </Field>
      <Field
        name="product_summary"
        label="What it does, and for whom"
        hint={`One line, ${profileLimits.productSummary.min} to ${profileLimits.productSummary.max} characters.`}
        errors={errors.product_summary}
      >
        {(describedBy) => (
          <Textarea
            id="product_summary"
            name="product_summary"
            required
            defaultValue={value('product_summary', profile?.product_summary)}
            minLength={profileLimits.productSummary.min}
            maxLength={profileLimits.productSummary.max}
            aria-describedby={describedBy}
            aria-invalid={errors.product_summary ? true : undefined}
          />
        )}
      </Field>
      <Field
        name="context"
        label="Anything else the coach should know"
        hint="Optional. Your market, deal size or the buyers you call."
        errors={errors.context}
      >
        {(describedBy) => (
          <Textarea
            id="context"
            name="context"
            defaultValue={value('context', profile?.context)}
            maxLength={500}
            aria-describedby={describedBy}
            aria-invalid={errors.context ? true : undefined}
          />
        )}
      </Field>
      <Field
        name="weekly_goal"
        label="Weekly goal"
        hint="A steady goal beats a streak."
        errors={errors.weekly_goal}
      >
        {(describedBy) => (
          <Select
            name="weekly_goal"
            defaultValue={value('weekly_goal', String(profile?.weekly_goal ?? 3))}
          >
            <SelectTrigger id="weekly_goal" className="w-56" aria-describedby={describedBy}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {goals.map((goal) => (
                <SelectItem key={goal} value={String(goal)}>
                  {goal} {goal === 1 ? 'session' : 'sessions'} a week
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <SaveButton />
    </form>
  )
}
