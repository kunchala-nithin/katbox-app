/**
 * Shared API helpers for the KatBox Admin website.
 *
 * Configure VITE_API_URL in admin-web/.env.local (local development) and in
 * the Render Static Site environment (production).
 */

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim()

const API_BASE_URL = (configuredApiUrl || 'https://katbox-app.onrender.com')
  .replace(/\/+$/, '')

export type ApiRequestOptions = RequestInit

/**
 * Sends a request to the KatBox backend and returns its parsed response.
 * The KatBox JWT is sent as a Bearer token for protected admin endpoints.
 */
export async function apiRequest<T = any>(
  path: string,
  apiToken?: string | null,
  options: ApiRequestOptions = {},
): Promise<T> {
  const headers = new Headers(options.headers)

  if (apiToken) {
    headers.set('Authorization', `Bearer ${apiToken}`)
  }

  // Let the browser set the multipart boundary when the body is FormData.
  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData

  if (options.body != null && !isFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }

  let response: Response

  try {
    response = await fetch(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`, {
      ...options,
      headers,
    })
  } catch {
    throw new Error(
      'Could not connect to the KatBox server. Check your internet connection and try again.',
    )
  }

  const responseText = await response.text()
  let data: any = null

  if (responseText) {
    try {
      data = JSON.parse(responseText)
    } catch {
      data = responseText
    }
  }

  if (!response.ok) {
    const message =
      (typeof data === 'object' && data !== null
        ? data.message || data.error
        : undefined) ||
      (typeof data === 'string' && data.trim() ? data : undefined) ||
      `Request failed (${response.status} ${response.statusText}).`

    throw new Error(String(message))
  }

  return data as T
}

/** Creates a JSON request body with the requested HTTP method. */
export function jsonBody(
  method: string,
  payload?: unknown,
): RequestInit {
  return {
    method,
    ...(payload === undefined
      ? {}
      : { body: JSON.stringify(payload) }),
  }
}
