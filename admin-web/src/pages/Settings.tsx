import { useMemo, useState } from 'react'
import { KeyRound, ShieldCheck, UserRound, Copy, Check } from 'lucide-react'

type AdminUser = {
  _id?: string
  name?: string
  email?: string
  isAdmin?: boolean
}

type SettingsPageProps = {
  apiToken: string | null
  adminUser: AdminUser
}

export default function SettingsPage({
  apiToken,
  adminUser,
}: SettingsPageProps) {
  const [copied, setCopied] = useState(false)

  const accountName = useMemo(
    () => adminUser.name?.trim() || 'Administrator',
    [adminUser.name],
  )

  const accountEmail = adminUser.email?.trim() || 'Email not available'
  const accountStatus = adminUser.isAdmin ? 'Administrator access enabled' : 'Administrator access not confirmed'

  const copyAccountId = async () => {
    if (!adminUser._id) return

    try {
      await navigator.clipboard.writeText(adminUser._id)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-[#e7e9e1] bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-xl bg-[#edf4ef] p-3 text-[#174b38]">
            <UserRound size={21} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[#183b2d]">Administrator profile</h2>
            <p className="text-sm text-gray-500">Account details for the currently signed-in administrator.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-gray-100 bg-[#fafbf9] p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Name</p>
            <p className="mt-2 text-base font-semibold text-gray-800">{accountName}</p>
          </div>

          <div className="rounded-xl border border-gray-100 bg-[#fafbf9] p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Email</p>
            <p className="mt-2 break-all text-base font-semibold text-gray-800">{accountEmail}</p>
          </div>

          <div className="rounded-xl border border-gray-100 bg-[#fafbf9] p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Role</p>
            <p className="mt-2 text-base font-semibold text-gray-800">{adminUser.isAdmin ? 'Super Admin' : 'Not verified'}</p>
          </div>

          <div className="rounded-xl border border-gray-100 bg-[#fafbf9] p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">Account status</p>
            <p className="mt-2 text-base font-semibold text-gray-800">{accountStatus}</p>
          </div>
        </div>

        {adminUser._id && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 p-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">KatBox account ID</p>
              <p className="mt-1 break-all font-mono text-xs text-gray-600">{adminUser._id}</p>
            </div>
            <button
              type="button"
              onClick={() => void copyAccountId()}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Copy ID'}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <article className="rounded-2xl border border-[#e7e9e1] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-xl bg-[#edf4ef] p-3 text-[#174b38]">
              <ShieldCheck size={21} />
            </div>
            <div>
              <h2 className="font-semibold text-[#183b2d]">Access and security</h2>
              <p className="text-xs text-gray-500">Current website access state</p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#fafbf9] p-3">
              <span className="text-sm text-gray-600">KatBox admin API session</span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${apiToken ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}>
                {apiToken ? 'Connected' : 'Unavailable'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#fafbf9] p-3">
              <span className="text-sm text-gray-600">Admin permission</span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${adminUser.isAdmin ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-700'}`}>
                {adminUser.isAdmin ? 'Verified' : 'Not verified'}
              </span>
            </div>
          </div>

          <p className="mt-4 text-xs leading-5 text-gray-500">
            Sign-in and administrator authorization are managed by the existing Clerk and KatBox backend flow. This page does not change passwords, roles or security settings.
          </p>
        </article>

        <article className="rounded-2xl border border-[#e7e9e1] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-xl bg-[#fff6e7] p-3 text-[#a17a2e]">
              <KeyRound size={21} />
            </div>
            <div>
              <h2 className="font-semibold text-[#183b2d]">Login management</h2>
              <p className="text-xs text-gray-500">Keep your administrator account secure</p>
            </div>
          </div>

          <ul className="space-y-3 text-sm leading-6 text-gray-600">
            <li>Use only your authorized Google account to access the Admin website.</li>
            <li>Do not share your login session or administrator credentials.</li>
            <li>Sign out when using a shared or public computer.</li>
            <li>Manage authentication methods through your configured Clerk sign-in experience.</li>
          </ul>
        </article>
      </div>
    </section>
  )
}
