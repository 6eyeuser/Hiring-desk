import { friendlyErrorMessage } from './errors';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api';

let accessToken: string | null = null;
let refreshing: Promise<string | null> | null = null;

const SESSION_HINT = 'hiringdesk.session';

function hasSessionHint() {
  return typeof window !== 'undefined' && window.localStorage.getItem(SESSION_HINT) === 'active';
}

function setSessionHint(active: boolean) {
  if (typeof window === 'undefined') return;
  if (active) window.localStorage.setItem(SESSION_HINT, 'active');
  else window.localStorage.removeItem(SESSION_HINT);
}

export class ApiError extends Error {
  status: number;
  code: string;
  detail: string;

  constructor(message: string, status: number, code: string, detail = '') {
    super(message);
    this.status = status;
    this.code = code;
    this.detail = detail;
  }
}

function redirectToLogin() {
  if (typeof window === 'undefined') return;
  if (window.location.pathname.startsWith('/login')) return;
  window.location.assign('/login');
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshing) {
    refreshing = fetch(`${BASE_URL}/auth/refresh/`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) {
          setSessionHint(false);
          return null;
        }
        const data = await response.json();
        accessToken = data.access as string;
        return accessToken;
      })
      .catch(() => null)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  formData?: FormData;
  signal?: AbortSignal;
  retry?: boolean;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body,
      credentials: 'include',
      signal: options.signal,
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiError(friendlyErrorMessage(0), 0, 'network_error');
  }

  if (response.status === 401 && options.retry !== false && !path.startsWith('/auth/')) {
    const token = await refreshAccessToken();
    if (token) {
      return request<T>(path, { ...options, retry: false });
    }
    redirectToLogin();
  }

  if (!response.ok) {
    let detail = '';
    let code = 'error';
    try {
      const data = await response.json();
      detail = typeof data.detail === 'string' ? data.detail : '';
      code = data.code ?? code;
    } catch {
      detail = response.statusText || '';
    }
    if (import.meta.env.DEV) {
      console.error(`API ${response.status} ${options.method ?? 'GET'} ${path}: ${detail}`);
    }
    const message =
      path === '/auth/login/' && response.status === 401
        ? 'Email or password is incorrect.'
        : friendlyErrorMessage(response.status, detail);
    throw new ApiError(message, response.status, code, detail);
  }

  if (response.status === 204) return undefined as T;
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return (await response.text()) as T;
  }
  return (await response.json()) as T;
}

export async function requestBlob(path: string): Promise<Blob> {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  let response = await fetch(`${BASE_URL}${path}`, { headers, credentials: 'include' });
  if (response.status === 401) {
    const token = await refreshAccessToken();
    if (token) {
      response = await fetch(`${BASE_URL}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
    }
  }
  if (!response.ok) {
    throw new ApiError('Could not download the file.', response.status, 'download_failed');
  }
  return response.blob();
}

export async function loginRequest(email: string, password: string) {
  const data = await request<{ access: string; user: import('./types').User }>('/auth/login/', {
    method: 'POST',
    body: { email, password },
    retry: false,
  });
  setAccessToken(data.access);
  setSessionHint(true);
  return data.user;
}

export async function bootstrapSession(): Promise<import('./types').User | null> {
  if (!hasSessionHint()) return null;
  const token = await refreshAccessToken();
  if (!token) return null;
  try {
    return await request<import('./types').User>('/auth/me/');
  } catch {
    return null;
  }
}

export async function logoutRequest() {
  await request('/auth/logout/', { method: 'POST' }).catch(() => undefined);
  setAccessToken(null);
  setSessionHint(false);
}

export { BASE_URL };
