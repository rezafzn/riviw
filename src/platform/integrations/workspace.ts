import type { PersistedFolioState } from '../store/context';

export interface RemoteWorkspaceRecord {
  state: PersistedFolioState | null;
  updatedAt: string | null;
}

export interface RemoteWorkspaceResetResult {
  ok: boolean;
  resetAt: string;
}

export async function loadRemoteWorkspace(signal?: AbortSignal): Promise<RemoteWorkspaceRecord> {
  const response = await fetch('/api/workspace', {
    method: 'GET',
    ...(signal !== undefined ? { signal } : {}),
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & Partial<RemoteWorkspaceRecord>;
  if (!response.ok) {
    throw new Error(data.error ?? `Failed to load workspace (${String(response.status)})`);
  }
  return {
    state: data.state ?? null,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
  };
}

export async function saveRemoteWorkspace(
  state: PersistedFolioState,
  signal?: AbortSignal,
): Promise<RemoteWorkspaceRecord> {
  const response = await fetch('/api/workspace', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ state }),
    ...(signal !== undefined ? { signal } : {}),
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & Partial<RemoteWorkspaceRecord>;
  if (!response.ok) {
    throw new Error(data.error ?? `Failed to save workspace (${String(response.status)})`);
  }
  return {
    state: data.state ?? null,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
  };
}

export async function resetRemoteWorkspace(signal?: AbortSignal): Promise<RemoteWorkspaceResetResult> {
  const response = await fetch('/api/workspace/reset', {
    method: 'POST',
    ...(signal !== undefined ? { signal } : {}),
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & Partial<RemoteWorkspaceResetResult>;
  if (!response.ok) {
    throw new Error(data.error ?? `Failed to reset workspace (${String(response.status)})`);
  }
  return {
    ok: Boolean(data.ok),
    resetAt: typeof data.resetAt === 'string' ? data.resetAt : '',
  };
}
