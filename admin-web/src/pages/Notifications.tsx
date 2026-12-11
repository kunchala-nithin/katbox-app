import { useCallback, useEffect, useState } from 'react'
import { Btn, Empty, Loading, Notice, Panel, Status, type PageProps } from './shared'
import { apiRequest } from '../services/api'


type Recipient = {
  id: string
  name: string
  phone?: string
  email?: string
  role: 'chef' | 'customer'
}

type SendResult = {
  recipients?: number
  inAppCreated?: number
  pushAccepted?: number
  pushFailed?: number
  message?: string
}

const destinations = [
  { value: '', label: 'Default destination' },
  { value: 'home', label: 'Customer home' },
  { value: 'orders', label: 'Customer orders' },
  { value: 'profile', label: 'Customer profile' },
  { value: 'chef_orders', label: 'Chef orders' },
  { value: 'chef_profile', label: 'Chef profile' },
]

export default function Notifications({ apiToken }: PageProps) {
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [audience, setAudience] = useState<'customers' | 'chefs' | 'both' | 'selected'>('both')
  const [destination, setDestination] = useState('')
  const [recipients, setRecipients] = useState<Recipient[]>([])
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [recipientSearch, setRecipientSearch] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [imageUrl, setImageUrl] = useState('')
  const [imagePublicId, setImagePublicId] = useState('')
  const [loadingRecipients, setLoadingRecipients] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState<SendResult | null>(null)

  const loadRecipients = useCallback(async () => {
    setLoadingRecipients(true)
    try {
      const result: any = await apiRequest(
        '/api/admin-notifications/recipients?role=all&limit=100',
        apiToken,
      )
      setRecipients(Array.isArray(result.data) ? result.data : [])
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load recipients.')
    } finally {
      setLoadingRecipients(false)
    }
  }, [apiToken])

  useEffect(() => {
    void loadRecipients()
  }, [loadRecipients])

  const visibleRecipients = recipients.filter((recipient) => {
    const search = recipientSearch.trim().toLowerCase()
    return (
      !search ||
      recipient.name.toLowerCase().includes(search) ||
      (recipient.phone || '').toLowerCase().includes(search) ||
      (recipient.email || '').toLowerCase().includes(search)
    )
  })

  const toggleRecipient = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((selectedId) => selectedId !== id)
        : [...current, id],
    )
  }

  const uploadImage = async () => {
    if (!image) {
      setError('Choose an image before uploading.')
      return
    }

    const formData = new FormData()
    formData.append('image', image)
    setUploading(true)
    setError('')

    try {
      const result: any = await apiRequest(
        '/api/admin-notifications/upload-image',
        apiToken,
        { method: 'POST', body: formData },
      )
      if (!result.imageUrl) throw new Error('The server did not return an image URL.')
      setImageUrl(result.imageUrl)
      setImagePublicId(result.publicId || '')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed.')
    } finally {
      setUploading(false)
    }
  }

  const sendNotification = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSuccess(null)

    if (audience === 'selected' && selectedIds.length === 0) {
      setError('Select at least one recipient.')
      return
    }
    if (image && !imageUrl) {
      setError('Upload the selected image before sending.')
      return
    }

    setSending(true)
    try {
      const result: any = await apiRequest(
        '/api/admin-notifications/send',
        apiToken,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: title.trim(),
            message: message.trim(),
            audience,
            userIds: audience === 'selected' ? selectedIds : [],
            destination: destination || undefined,
            imageUrl: imageUrl || undefined,
            imagePublicId: imagePublicId || undefined,
          }),
        },
      )
      setSuccess(result as SendResult)
      setTitle('')
      setMessage('')
      setAudience('both')
      setDestination('')
      setSelectedIds([])
      setImage(null)
      setImageUrl('')
      setImagePublicId('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send notification.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-5">
      {error && <Notice error>{error}</Notice>}

      {success && (
        <div className="rounded-xl border border-[#cfe6d5] bg-[#f1faf3] p-4 text-sm text-[#245b38]">
          <strong>Notification processing completed.</strong>
          <p className="mt-1">
            Recipients: {success.recipients ?? 0} · In-app notifications: {success.inAppCreated ?? 0}
          </p>
          <p>
            Push accepted: {success.pushAccepted ?? 0} · Push failed: {success.pushFailed ?? 0}
          </p>
        </div>
      )}

      <Panel
        title="Send a notification"
        subtitle="Send a push notification and in-app message to KatBox customers or chefs."
      >
        <form onSubmit={sendNotification} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-[#425348]">
              Notification title
              <input
                required
                maxLength={100}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Example: Special offer for you"
                className="mt-1.5 w-full rounded-lg border border-[#dfe5dc] px-3 py-2.5"
              />
              <span className="mt-1 block text-xs text-[#89948b]">Up to 100 characters</span>
            </label>

            <label className="block text-sm font-medium text-[#425348]">
              Audience
              <select
                value={audience}
                onChange={(event) => setAudience(event.target.value as typeof audience)}
                className="mt-1.5 w-full rounded-lg border border-[#dfe5dc] bg-white px-3 py-2.5"
              >
                <option value="customers">Customers</option>
                <option value="chefs">Chefs</option>
                <option value="both">Customers and chefs</option>
                <option value="selected">Selected recipients</option>
              </select>
            </label>
          </div>

          <label className="block text-sm font-medium text-[#425348]">
            Message
            <textarea
              required
              maxLength={1000}
              rows={4}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Write the notification message..."
              className="mt-1.5 w-full resize-y rounded-lg border border-[#dfe5dc] px-3 py-2.5"
            />
            <span className="mt-1 block text-xs text-[#89948b]">Up to 1,000 characters</span>
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-[#425348]">
              App destination
              <select
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#dfe5dc] bg-white px-3 py-2.5"
              >
                {destinations.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium text-[#425348]">
              Optional notification image
              <input
                type="file"
                accept="image/*"
                onChange={(event) => {
                  setImage(event.target.files?.[0] || null)
                  setImageUrl('')
                  setImagePublicId('')
                }}
                className="mt-2 block w-full text-sm"
              />
              <span className="mt-1 block text-xs text-[#89948b]">Image limit: 8 MB</span>
            </label>
          </div>

          {image && (
            <div className="flex flex-wrap items-center gap-3 rounded-lg bg-[#f7f8f5] p-3">
              <span className="min-w-0 flex-1 truncate text-sm text-[#56645a]">
                {image.name}
              </span>
              {imageUrl ? (
                <Status>Image uploaded</Status>
              ) : (
                <Btn onClick={() => void uploadImage()} disabled={uploading}>
                  {uploading ? 'Uploading…' : 'Upload image'}
                </Btn>
              )}
            </div>
          )}

          {audience === 'selected' && (
            <section className="rounded-xl border border-[#e7ece5] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-[#294333]">Choose recipients</h3>
                  <p className="text-xs text-[#89948b]">
                    Only users with an enabled push-notification device are listed.
                  </p>
                </div>
                <Status>{selectedIds.length} selected</Status>
              </div>

              <div className="mb-3 flex flex-wrap gap-2">
                <input
                  value={recipientSearch}
                  onChange={(event) => setRecipientSearch(event.target.value)}
                  placeholder="Search name, email or phone"
                  className="min-w-[220px] flex-1 rounded-lg border border-[#dfe5dc] px-3 py-2"
                />
                <Btn onClick={() => void loadRecipients()} disabled={loadingRecipients}>
                  Refresh recipients
                </Btn>
              </div>

              {loadingRecipients ? (
                <Loading />
              ) : visibleRecipients.length === 0 ? (
                <Empty />
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto">
                  {visibleRecipients.map((recipient) => (
                    <label
                      key={recipient.id}
                      className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#edf0eb] p-3"
                    >
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(recipient.id)}
                        onChange={() => toggleRecipient(recipient.id)}
                        className="h-4 w-4 accent-[#174b38]"
                      />
                      <span className="min-w-0 flex-1">
                        <strong className="block text-sm text-[#294333]">
                          {recipient.name}
                        </strong>
                        <span className="block truncate text-xs text-[#89948b]">
                          {recipient.email || recipient.phone || recipient.id}
                        </span>
                      </span>
                      <Status>{recipient.role}</Status>
                    </label>
                  ))}
                </div>
              )}
            </section>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf0eb] pt-4">
            <p className="text-xs text-[#89948b]">
              Sending creates in-app notifications and attempts Firebase push delivery.
            </p>
            <button
              type="submit"
              disabled={sending || uploading || (Boolean(image) && !imageUrl)}
              className="rounded-lg bg-[#174b38] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#103b2b] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sending ? 'Sending…' : 'Send notification'}
            </button>
          </div>
        </form>
      </Panel>

      <Panel title="Notification delivery notes">
        <ul className="list-disc space-y-1 pl-5 text-sm text-[#657268]">
          <li>Customers and chefs are selected separately, or together.</li>
          <li>Selected recipients are limited to users with enabled FCM devices.</li>
          <li>Notification images are uploaded to the KatBox notifications folder in Cloudinary.</li>
          <li>In-app notifications are retained for seven days by the backend.</li>
        </ul>
      </Panel>
    </div>
  )
}
