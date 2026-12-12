import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiRequest } from '../services/api'
import {
  Btn,
  Empty,
  Loading,
  Notice,
  type PageProps,
  Panel,
  Status,
  Table,
  cell,
} from './shared'

type BannerRecord = {
  _id: string
  titlePrimary: string
  titleSecondary: string
  tagline: string
  badge: string
  price: string
  unit: string
  imageUrl: string
  isComingSoon: boolean
  isFullBanner: boolean
  isActive: boolean
  displayOrder: number
  ctaAction: string
  createdAt?: string
  updatedAt?: string
}

type BannerFormState = {
  titlePrimary: string
  titleSecondary: string
  tagline: string
  badge: string
  price: string
  unit: string
  ctaAction: string
  displayOrder: string
  isComingSoon: boolean
  isFullBanner: boolean
  isActive: boolean
}

const EMPTY_FORM: BannerFormState = {
  titlePrimary: '',
  titleSecondary: '',
  tagline: '',
  badge: '',
  price: '',
  unit: '',
  ctaAction: '',
  displayOrder: '0',
  isComingSoon: false,
  isFullBanner: false,
  isActive: true,
}

const inputClass = 'mt-1.5 w-full rounded-lg border border-[#dfe5dc] bg-white px-3 py-2.5 text-sm text-[#26372d] outline-none transition focus:border-[#174b38] focus:ring-2 focus:ring-[#174b38]/10'
const labelClass = 'block text-sm font-medium text-[#425348]'

export default function Banners({ apiToken }: PageProps) {
  const [rows, setRows] = useState<BannerRecord[]>([])
  const [busy, setBusy] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [form, setForm] = useState<BannerFormState>(EMPTY_FORM)
  const [file, setFile] = useState<File | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const load = useCallback(async () => {
    setBusy(true)
    setError('')
    try {
      const response = await apiRequest<{ banners?: BannerRecord[] }>(
        '/api/banners?includeInactive=true',
        apiToken,
      )
      setRows(Array.isArray(response.banners) ? response.banners : [])
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to load banners.')
    } finally {
      setBusy(false)
    }
  }, [apiToken])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null)
      return
    }
    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])

  const selectedBanner = useMemo(
    () => rows.find((banner) => banner._id === editingId) || null,
    [rows, editingId],
  )

  const updateField = <K extends keyof BannerFormState>(key: K, value: BannerFormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
  }

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setFile(null)
    setEditingId(null)
    setSuccess('')
    setError('')
  }

  const startEditing = (banner: BannerRecord) => {
    setEditingId(banner._id)
    setForm({
      titlePrimary: banner.titlePrimary || '',
      titleSecondary: banner.titleSecondary || '',
      tagline: banner.tagline || '',
      badge: banner.badge || '',
      price: banner.price || '',
      unit: banner.unit || '',
      ctaAction: banner.ctaAction || '',
      displayOrder: String(banner.displayOrder ?? 0),
      isComingSoon: Boolean(banner.isComingSoon),
      isFullBanner: Boolean(banner.isFullBanner),
      isActive: banner.isActive !== false,
    })
    setFile(null)
    setSuccess('')
    setError('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!editingId && !file) {
      setError('Please select a banner image before creating a banner.')
      return
    }

    if (!form.isFullBanner && (!form.titlePrimary.trim() || !form.titleSecondary.trim())) {
      setError('Please fill in both title lines, or enable Full Banner mode.')
      return
    }

    setSaving(true)
    try {
      const body = new FormData()
      if (file) body.append('image', file)
      body.append('titlePrimary', form.titlePrimary)
      body.append('titleSecondary', form.titleSecondary)
      body.append('tagline', form.tagline)
      body.append('badge', form.badge)
      body.append('price', form.price)
      body.append('unit', form.unit)
      body.append('ctaAction', form.ctaAction)
      body.append('displayOrder', String(Number(form.displayOrder) || 0))
      body.append('isComingSoon', String(form.isComingSoon))
      body.append('isFullBanner', String(form.isFullBanner))
      body.append('isActive', String(form.isActive))

      if (editingId) {
        await apiRequest(`/api/banners/${editingId}`, apiToken, {
          method: 'PUT',
          body,
        })
        setSuccess('Banner updated successfully.')
      } else {
        await apiRequest('/api/banners', apiToken, {
          method: 'POST',
          body,
        })
        setSuccess('Banner created successfully.')
      }

      setForm(EMPTY_FORM)
      setFile(null)
      setEditingId(null)
      await load()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save the banner.')
    } finally {
      setSaving(false)
    }
  }

  const toggleActive = async (banner: BannerRecord) => {
    setError('')
    setSuccess('')
    try {
      await apiRequest(`/api/banners/${banner._id}`, apiToken, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !banner.isActive }),
      })
      setSuccess(`Banner ${banner.isActive ? 'deactivated' : 'activated'} successfully.`)
      await load()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not update banner status.')
    }
  }

  const remove = async (banner: BannerRecord) => {
    const label = [banner.titlePrimary, banner.titleSecondary].filter(Boolean).join(' ').trim()
    if (!window.confirm(`Delete ${label || 'this banner'}? This also removes its uploaded image.`)) return

    setError('')
    setSuccess('')
    try {
      await apiRequest(`/api/banners/${banner._id}`, apiToken, { method: 'DELETE' })
      if (editingId === banner._id) resetForm()
      setSuccess('Banner deleted successfully.')
      await load()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not delete banner.')
    }
  }

  const currentPreviewImage = previewUrl || selectedBanner?.imageUrl || null

  return (
    <div className="space-y-5">
      {error && <Notice error>{error}</Notice>}
      {success && <Notice>{success}</Notice>}

      <Panel
        title={editingId ? 'Edit promotional banner' : 'Add promotional banner'}
        subtitle="Manage the banner content, visual style, call-to-action and display order used by the KatBox customer app."
      >
        <form onSubmit={submit} className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <label className={labelClass}>
              Title line 1
              <input
                value={form.titlePrimary}
                onChange={(event) => updateField('titlePrimary', event.target.value)}
                placeholder="e.g. Homemade meals"
                className={inputClass}
                required={!form.isFullBanner}
              />
            </label>
            <label className={labelClass}>
              Title line 2
              <input
                value={form.titleSecondary}
                onChange={(event) => updateField('titleSecondary', event.target.value)}
                placeholder="e.g. delivered fresh"
                className={inputClass}
                required={!form.isFullBanner}
              />
            </label>
            <label className={labelClass}>
              Tagline
              <input
                value={form.tagline}
                onChange={(event) => updateField('tagline', event.target.value)}
                placeholder="Short supporting description"
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Badge
              <input
                value={form.badge}
                onChange={(event) => updateField('badge', event.target.value)}
                placeholder="e.g. HOMEMADE WITH LOVE"
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Price
              <input
                value={form.price}
                onChange={(event) => updateField('price', event.target.value)}
                placeholder="e.g. 149"
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Unit
              <input
                value={form.unit}
                onChange={(event) => updateField('unit', event.target.value)}
                placeholder="e.g. /pack or /person"
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              CTA action (optional)
              <input
                value={form.ctaAction}
                onChange={(event) => updateField('ctaAction', event.target.value)}
                placeholder="e.g. Catering, MealBox, QuickBites"
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Display order
              <input
                type="number"
                value={form.displayOrder}
                onChange={(event) => updateField('displayOrder', event.target.value)}
                className={inputClass}
              />
            </label>
            <label className={labelClass}>
              Banner image {editingId ? '(optional replacement)' : ''}
              <input
                type="file"
                accept="image/*"
                onChange={(event) => setFile(event.target.files?.[0] || null)}
                className="mt-2 block w-full text-sm text-[#536257] file:mr-3 file:rounded-lg file:border-0 file:bg-[#eaf0e8] file:px-3 file:py-2 file:text-sm file:font-semibold file:text-[#174b38]"
                required={!editingId}
              />
            </label>
          </div>

          <div className="grid gap-3 rounded-xl border border-[#e5e9e2] bg-[#fafbf9] p-4 md:grid-cols-3">
            <label className="flex items-start gap-3 text-sm text-[#425348]">
              <input
                type="checkbox"
                checked={form.isFullBanner}
                onChange={(event) => updateField('isFullBanner', event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#174b38]"
              />
              <span><strong className="block">Full Banner</strong><span className="text-xs text-[#849087]">Use the full image without the split text layout.</span></span>
            </label>
            <label className="flex items-start gap-3 text-sm text-[#425348]">
              <input
                type="checkbox"
                checked={form.isComingSoon}
                onChange={(event) => updateField('isComingSoon', event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#174b38]"
              />
              <span><strong className="block">Coming Soon</strong><span className="text-xs text-[#849087]">Show the coming-soon treatment instead of the normal CTA.</span></span>
            </label>
            <label className="flex items-start gap-3 text-sm text-[#425348]">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) => updateField('isActive', event.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#174b38]"
              />
              <span><strong className="block">Active</strong><span className="text-xs text-[#849087]">Active banners are available to the customer app.</span></span>
            </label>
          </div>

          <div className="rounded-xl border border-[#e3e9e1] bg-[#f7f9f5] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#26372d]">Live banner preview</h3>
                <p className="text-xs text-[#849087]">Preview of the banner content before saving.</p>
              </div>
              {editingId && <Status>Editing existing banner</Status>}
            </div>
            <div className="relative flex min-h-44 overflow-hidden rounded-xl border border-[#dce5d9] bg-[#132117] text-white">
              {form.isFullBanner ? (
                currentPreviewImage ? (
                  <img src={currentPreviewImage} alt="Banner preview" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <div className="flex min-h-44 w-full items-center justify-center text-sm text-[#c5d3c7]">Full banner image preview</div>
                )
              ) : (
                <>
                  <div className="relative z-10 flex w-[58%] flex-col justify-center p-5 sm:p-7">
                    {form.badge && <span className="mb-2 w-fit rounded-full border border-[#4ade80]/40 bg-[#22c55e]/10 px-2.5 py-1 text-[10px] font-bold tracking-wide text-[#86efac]">{form.badge}</span>}
                    <div className="text-lg font-black leading-tight sm:text-2xl">{form.titlePrimary || 'Title Line 1'}</div>
                    <div className="text-lg font-black leading-tight text-[#4ade80] sm:text-2xl">{form.titleSecondary || 'Title Line 2'}</div>
                    <p className="mt-2 max-w-sm text-xs text-[#d1d5db] sm:text-sm">{form.tagline || 'Your banner tagline appears here.'}</p>
                    <span className="mt-4 w-fit rounded-full bg-white px-4 py-2 text-xs font-bold text-[#132117]">
                      {form.isComingSoon ? 'Notify Me' : (form.ctaAction ? `Explore ${form.ctaAction}` : 'Explore Now')}
                    </span>
                  </div>
                  <div className="relative min-h-44 flex-1 bg-[#1a2c20]">
                    {currentPreviewImage && <img src={currentPreviewImage} alt="Banner preview" className="absolute inset-0 h-full w-full object-cover" />}
                    {form.price && <div className="absolute bottom-3 right-3 rounded-lg border border-[#4ade80] bg-[#0f1a13] px-3 py-2 text-right"><strong className="block text-sm">₹{form.price}</strong><span className="text-[10px] text-[#d1d5db]">{form.unit || '/pack'}</span></div>}
                  </div>
                </>
              )}
              {form.isComingSoon && <span className="absolute right-3 top-3 z-20 rounded-full border border-amber-300/60 bg-[#0f1a13]/90 px-3 py-1 text-[10px] font-bold tracking-wide text-amber-200">COMING SOON</span>}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#174b38] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#103b2c] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'Saving…' : editingId ? 'Save banner changes' : 'Create banner'}
            </button>
            {editingId && <Btn onClick={resetForm}>Cancel editing</Btn>}
            {!editingId && <Btn onClick={resetForm}>Reset form</Btn>}
          </div>
        </form>
      </Panel>

      <Panel title="Existing banners" subtitle="Select Edit to load a banner into the form. The current image is retained unless you upload a replacement.">
        <div className="mb-4 flex justify-end">
          <Btn onClick={() => void load()}>Refresh</Btn>
        </div>
        {busy ? (
          <Loading />
        ) : !rows.length ? (
          <Empty />
        ) : (
          <Table headers={['Banner', 'Display order', 'Status', 'Banner type', 'Actions']}>
            {rows.map((banner) => (
              <tr key={banner._id} className={editingId === banner._id ? 'bg-[#f3f7f1]' : ''}>
                <td className={cell}>
                  <div className="flex min-w-[220px] items-center gap-3">
                    {banner.imageUrl ? <img src={banner.imageUrl} alt="Banner" className="h-14 w-24 rounded-lg border border-[#e3e9e1] object-cover" /> : <div className="h-14 w-24 rounded-lg bg-[#edf1eb]" />}
                    <div>
                      <strong className="block">{[banner.titlePrimary, banner.titleSecondary].filter(Boolean).join(' ') || 'Full image banner'}</strong>
                      {banner.tagline && <span className="mt-0.5 block max-w-xs truncate text-xs text-[#8a958c]">{banner.tagline}</span>}
                      {banner.badge && <span className="mt-1 inline-block text-[10px] font-semibold uppercase tracking-wide text-[#8a7a42]">{banner.badge}</span>}
                    </div>
                  </div>
                </td>
                <td className={cell}>#{banner.displayOrder ?? 0}</td>
                <td className={cell}><Status>{banner.isActive ? 'Active' : 'Inactive'}</Status></td>
                <td className={cell}>{banner.isFullBanner ? 'Full banner' : banner.isComingSoon ? 'Coming soon' : 'Standard'}</td>
                <td className={cell}>
                  <div className="flex flex-wrap gap-2">
                    <Btn onClick={() => startEditing(banner)}>Edit</Btn>
                    <Btn onClick={() => void toggleActive(banner)}>{banner.isActive ? 'Deactivate' : 'Activate'}</Btn>
                    <Btn red onClick={() => void remove(banner)}>Delete</Btn>
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </div>
  )
}
