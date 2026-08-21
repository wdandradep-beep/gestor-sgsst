'use client';

export const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export interface ApiErrorBody {
  code?: string;
  message?: string;
  details?: { errors?: string[] };
}

export interface CurrentUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
  registrationIntent: 'COMPANY_MANAGER' | 'AUDITOR' | null;
  permissions: string[];
  roles: Array<{ code: string; name: string; companyId: string | null }>;
  authorizedCompanies: Array<{ id: string; legalName: string; documentNumber: string }>;
}

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

export function clearSession(): void {
  sessionStorage.removeItem('gestor.accessToken');
  sessionStorage.removeItem('gestor.refreshToken');
  sessionStorage.removeItem('gestor.companyId');
}

async function authorizedResponse(path: string, init: RequestInit = {}): Promise<Response> {
  const accessToken = sessionStorage.getItem('gestor.accessToken');
  if (!accessToken) {
    throw new ApiClientError('AUTHENTICATION_REQUIRED', 'Debes iniciar sesión para continuar.', 401);
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(`${apiUrl}${path}`, { ...init, headers });
  if (response.status !== 401) return response;

  const refreshToken = sessionStorage.getItem('gestor.refreshToken');
  if (!refreshToken) {
    clearSession();
    return response;
  }

  const refresh = await fetch(`${apiUrl}/api/v1/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!refresh.ok) {
    clearSession();
    return response;
  }

  const tokens = (await refresh.json()) as { accessToken: string; refreshToken: string };
  sessionStorage.setItem('gestor.accessToken', tokens.accessToken);
  sessionStorage.setItem('gestor.refreshToken', tokens.refreshToken);
  headers.set('Authorization', `Bearer ${tokens.accessToken}`);
  return fetch(`${apiUrl}${path}`, { ...init, headers });
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await authorizedResponse(path, init);
  const body = (await response.json()) as T & ApiErrorBody;
  if (!response.ok) {
    throw new ApiClientError(
      body.code ?? `HTTP_${response.status}`,
      body.details?.errors?.[0] ?? body.message ?? 'No fue posible completar la solicitud.',
      response.status,
    );
  }
  return body;
}

export async function apiBlob(path: string): Promise<Blob> {
  const response = await authorizedResponse(path);
  if (!response.ok) {
    const body = (await response.json()) as ApiErrorBody;
    throw new ApiClientError(
      body.code ?? `HTTP_${response.status}`,
      body.message ?? 'No fue posible cargar el archivo.',
      response.status,
    );
  }
  return response.blob();
}

export function getMe(): Promise<CurrentUser> {
  return apiFetch<CurrentUser>('/api/v1/auth/me');
}
