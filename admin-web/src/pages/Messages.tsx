import { useCallback, useEffect, useState } from 'react'
import { apiRequest, jsonBody } from '../services/api'
import {
  Btn,
  Empty,
  Loading,
  Notice,
  type PageProps,
  Panel,
  Status,
} from './shared'

type AdminMessage = {
  _id: string
  name?: string
  email?: string
  phone?: string
  subject?: string
  message?: string
  content?: string
  status?: string
  isRead?: boolean
  createdAt?: string
}

export default function Messages({ apiToken }: PageProps) {
  const [rows, setRows] = useState<AdminMessage[]>([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setBusy(true)

    try {
      const result: any = await apiRequest('/api/messages/admin', apiToken)
      const messages = Array.isArray(result.messages)
        ? result.messages
        : Array.isArray(result.data)
          ? result.data
          : []

      setRows(messages)
      setError('')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load messages.',
      )
    } finally {
      setBusy(false)
    }
  }, [apiToken])

  useEffect(() => {
    void load()
  }, [load])

  const markAsRead = async (message: AdminMessage) => {
    try {
      await apiRequest(
        `/api/messages/admin/${message._id}/read`,
        apiToken,
        jsonBody('PATCH'),
      )

      setRows((currentRows) =>
        currentRows.map((row) =>
          row._id === message._id
            ? { ...row, status: 'read', isRead: true }
            : row,
        ),
      )
      setError('')
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update message status.',
      )
    }
  }

  return (
    <Panel
      title="Messages and enquiries"
      subtitle="Review customer and chef website enquiries."
    >
      <div className="mb-4 flex justify-end">
        <Btn onClick={() => void load()}>Refresh</Btn>
      </div>

      {error && <Notice error>{error}</Notice>}

      {busy ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Empty />
      ) : (
        <div className="space-y-3">
          {rows.map((message) => (
            <article
              key={message._id}
              className="rounded-xl border border-[#edf0eb] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <strong className="text-[#294333]">
                    {message.name ||
                      message.email ||
                      message.subject ||
                      'Enquiry'}
                  </strong>
                  <p className="text-xs text-[#89948b]">
                    {message.email || message.phone || ''}
                    {' · '}
                    {message.createdAt
                      ? new Date(message.createdAt).toLocaleString('en-IN')
                      : ''}
                  </p>
                </div>

                {message.status === 'read' || message.isRead ? (
                  <Status>Read</Status>
                ) : (
                  <Btn onClick={() => void markAsRead(message)}>
                    Mark read
                  </Btn>
                )}
              </div>

              <p className="mt-3 whitespace-pre-wrap text-sm text-[#56645a]">
                {message.message ||
                  message.content ||
                  message.subject ||
                  'No message text'}
              </p>
            </article>
          ))}
        </div>
      )}
    </Panel>
  )
}
