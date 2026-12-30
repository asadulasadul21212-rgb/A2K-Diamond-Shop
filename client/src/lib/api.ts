export interface User {
  id: string;
  username: string;
  email: string;
  role: 'customer' | 'admin';
  createdAt: string;
}

export interface AccountOverview {
  user: User;
  memberSince: string;
  stats: { orders: number; wishlist: number; loyaltyPoints: number };
}

export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
  status: number;
  fieldErrors?: FieldErrors;
  retryAfterSeconds?: number;

  constructor(message: string, status: number, fieldErrors?: FieldErrors, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      credentials: 'include',
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {})
      }
    });
  } catch {
    throw new ApiError('Unable to reach the server. Check your connection and try again.', 0);
  }

  const contentType = response.headers.get('content-type') || '';
  const payload: unknown = contentType.includes('application/json') ? await response.json().catch(() => null) : null;
  const data = (payload ?? {}) as {
    error?: string;
    fieldErrors?: FieldErrors;
    retryAfterSeconds?: number;
  };

  if (!response.ok) {
    throw new ApiError(
      data.error || 'Something went wrong. Please try again.',
      response.status,
      data.fieldErrors,
      data.retryAfterSeconds
    );
  }

  return payload as T;
}

export const api = {
  register(input: { username: string; email: string; password: string; confirmPassword: string }) {
    return request<{ user: User }>('/auth/register', { method: 'POST', body: JSON.stringify(input) });
  },
  login(input: { identifier: string; password: string }) {
    return request<{ user: User }>('/auth/login', { method: 'POST', body: JSON.stringify(input) });
  },
  logout() {
    return request<{ ok: boolean }>('/auth/logout', { method: 'POST' });
  },
  me() {
    return request<{ user: User }>('/auth/me');
  },
  overview() {
    return request<AccountOverview>('/account/overview');
  }
};
