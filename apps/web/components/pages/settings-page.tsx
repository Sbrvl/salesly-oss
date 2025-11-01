"use client"

import { useState } from "react"
import { Settings as SettingsIcon, Trash2, AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

export function SettingsPage() {
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const handleDeleteAccount = async () => {
    setIsDeleting(true)
    setDeleteError(null)

    try {
      const response = await fetch('/api/user/delete', {
        method: 'DELETE',
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to delete account')
      }

      // Redirect to logout after successful deletion
      window.location.href = '/auth/logout'
    } catch (error) {
      console.error('Error deleting account:', error)
      setDeleteError(error instanceof Error ? error.message : 'Failed to delete account')
      setIsDeleting(false)
    }
  }

  return (
    <div className="min-h-full bg-[#09090b] text-zinc-100">
      {/* Header - matches Dashboard, Leaderboard, Interview */}
      <div className="border-b border-zinc-800 px-8 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-800">
            <SettingsIcon className="h-5 w-5 text-zinc-300" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-zinc-100">Settings</h1>
            <p className="mt-1 text-sm text-zinc-500">Manage your account and preferences</p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-4xl p-8">
        <div className="space-y-6">
          {/* Account Actions Section */}
          <div className="rounded-xl border border-zinc-800 bg-[#18181b] p-6">
            <h2 className="text-lg font-semibold text-zinc-100 mb-2">Account Actions</h2>
            <p className="text-sm text-zinc-500 mb-4">
              Sign out of your account. You will be redirected to the landing page.
            </p>
            <a
              href="/auth/logout"
              className="inline-flex items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800/80 px-4 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-700 hover:text-zinc-100"
            >
              Log Out
            </a>
          </div>

          {/* Danger Zone */}
          <div className="rounded-xl border border-red-900/50 bg-red-950/20 p-6">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="h-5 w-5 text-red-400" />
              <h2 className="text-lg font-semibold text-red-400">Danger Zone</h2>
            </div>
            <p className="text-sm text-zinc-500 mb-4">
              Permanently delete your account and all associated data. This action cannot be undone.
              All your progress, results, and profile information will be permanently removed.
            </p>

            {deleteError && (
              <div className="mb-4 rounded-md bg-red-900/30 border border-red-800 p-3 text-sm text-red-300">
                {deleteError}
              </div>
            )}

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="destructive"
                  className="bg-red-600 hover:bg-red-700"
                  disabled={isDeleting}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  {isDeleting ? 'Deleting...' : 'Delete Account'}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="border-zinc-800 bg-[#18181b]">
                <AlertDialogHeader>
                  <AlertDialogTitle className="text-zinc-100">Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription className="text-zinc-400">
                    This action cannot be undone. This will permanently delete your account
                    and remove all your data from our servers.
                  </AlertDialogDescription>
                  <div className="mt-2 text-sm text-zinc-400">
                    <p className="mb-2">This includes:</p>
                    <ul className="list-disc list-inside space-y-1">
                      <li>Your profile and settings</li>
                      <li>All practice results and scores</li>
                      <li>Your leaderboard position</li>
                    </ul>
                  </div>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="border-zinc-700 bg-zinc-800 text-zinc-100 hover:bg-zinc-700">
                    Cancel
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDeleteAccount}
                    className="bg-red-600 text-white hover:bg-red-700"
                    disabled={isDeleting}
                  >
                    {isDeleting ? 'Deleting...' : 'Yes, delete my account'}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </div>
    </div>
  )
}
