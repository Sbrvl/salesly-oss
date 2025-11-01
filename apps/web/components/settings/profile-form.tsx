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
import { FocusField } from './focus-field'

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

  useEffect(() => {
    if (state.status === 'saved') toast.success('Profile saved')
    if (state.message) toast.error(state.message)
  }, [state])

  return (
    <form action={action} className="grid gap-5">
      <Field name="display_name" label="Display name" errors={errors.display_name}>
        {(describedBy) => (
          <Input
            id="display_name"
            name="display_name"
            defaultValue={profile?.display_name ?? ''}
            maxLength={60}
            autoComplete="nickname"
            aria-describedby={describedBy}
            aria-invalid={errors.display_name ? true : undefined}
          />
        )}
      </Field>
      <FocusField defaultValue={profile?.focus ?? 'sales'} />
      <Field
        name="role_title"
        label="Role"
        hint="The job you do or are applying for."
        errors={errors.role_title}
      >
        {(describedBy) => (
          <Input
            id="role_title"
            name="role_title"
            defaultValue={profile?.role_title ?? ''}
            maxLength={80}
            placeholder="e.g. Account executive"
            aria-describedby={describedBy}
            aria-invalid={errors.role_title ? true : undefined}
          />
        )}
      </Field>
      <Field
        name="context"
        label="Context"
        hint="What you sell, or the company and team you are interviewing with."
        errors={errors.context}
      >
        {(describedBy) => (
          <Textarea
            id="context"
            name="context"
            defaultValue={profile?.context ?? ''}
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
          <Select name="weekly_goal" defaultValue={String(profile?.weekly_goal ?? 3)}>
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
