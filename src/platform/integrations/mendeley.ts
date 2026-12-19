import type { SavedCitation } from '../store/context';

const MENDELEY_TOKEN_KEY = 'folio:v1:mendeley-token';
const MENDELEY_REFRESH_TOKEN_KEY = 'folio:v1:mendeley-refresh-token';

export class MendeleyApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export interface MendeleyAuthUrlResponse {
  url: string;
  state: string;
}

export interface MendeleyTokenResponse {
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
}

export interface MendeleySyncResponse {
  citations: SavedCitation[];
  syncedAt: string;
}

export function getStoredMendeleyToken(): string | null {
  try {
    return window.localStorage.getItem(MENDELEY_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredMendeleyToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(MENDELEY_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(MENDELEY_TOKEN_KEY);
    }
  } catch {
    return;
  }
}

export function getStoredMendeleyRefreshToken(): string | null {
  try {
    return window.localStorage.getItem(MENDELEY_REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredMendeleyRefreshToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(MENDELEY_REFRESH_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(MENDELEY_REFRESH_TOKEN_KEY);
    }
  } catch {
    return;
  }
}

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new MendeleyApiError(data.error ?? `Mendeley request failed (${String(response.status)})`, response.status);
  }
  return data;
}

export async function getMendeleyAuthUrl(state?: string): Promise<MendeleyAuthUrlResponse> {
  const query = state ? `?state=${encodeURIComponent(state)}` : '';
  const response = await fetch(`/api/mendeley/auth-url${query}`);
  return parseJsonOrThrow<MendeleyAuthUrlResponse>(response);
}

export async function exchangeMendeleyCode(code: string): Promise<MendeleyTokenResponse> {
  const response = await fetch('/api/mendeley/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  return parseJsonOrThrow<MendeleyTokenResponse>(response);
}

export async function refreshMendeleyToken(refreshToken: string): Promise<MendeleyTokenResponse> {
  const response = await fetch('/api/mendeley/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  return parseJsonOrThrow<MendeleyTokenResponse>(response);
}

export async function fetchMendeleyDocuments(accessToken: string): Promise<MendeleySyncResponse> {
  const response = await fetch('/api/mendeley/documents', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  return parseJsonOrThrow<MendeleySyncResponse>(response);
}
