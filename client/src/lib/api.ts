const RAW_API_URL = import.meta.env.VITE_API_URL;
if (import.meta.env.PROD && !RAW_API_URL) {
  console.warn(
    'VITE_API_URL is not configured for production build; falling back to /api.'
  );
}
const API_BASE = (RAW_API_URL || '/api').replace(/\/+$/, '');

const TOKEN_STORAGE_KEY = 'rolelogix_token';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  try {
    const body = (await res.json()) as {
      error?: { code?: string; message?: string; details?: unknown };
    };
    return new ApiError(
      res.status,
      body?.error?.code || 'API_ERROR',
      body?.error?.message || `Request failed with status ${res.status}`,
      body?.error?.details
    );
  } catch {
    return new ApiError(
      res.status,
      'API_ERROR',
      `Request failed with status ${res.status}`
    );
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers);

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    if (res.status === 401 && token) {
      setAuthToken(null);
      window.dispatchEvent(new Event('rolelogix:unauthorized'));
    }
    throw await parseErrorResponse(res);
  }

  return (await res.json()) as T;
}

export async function apiFetchBlob(path: string): Promise<Blob> {
  const token = getAuthToken();
  const headers = new Headers();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method: 'GET',
    headers,
  });

  if (!res.ok) {
    if (res.status === 401 && token) {
      setAuthToken(null);
      window.dispatchEvent(new Event('rolelogix:unauthorized'));
    }
    throw await parseErrorResponse(res);
  }

  return res.blob();
}
