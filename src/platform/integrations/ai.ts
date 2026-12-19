export interface SynthesizeWorkspaceInput {
  prompt: string;
  manuscripts: Array<{
    id: string;
    title: string;
    abstract: string;
    style: string;
  }>;
  citations: Array<{
    id: string;
    title: string;
    authors: string;
    year: number;
  }>;
}

export interface SynthesizeWorkspaceResult {
  answer: string;
  citedPaperIds: string[];
  model: string;
}

export interface AuditCitationInput {
  instruction: string;
  mode?: 'chat' | 'paraphrase' | 'entailment';
  sectionTitle?: string;
  claimText?: string;
  citation?: {
    title: string;
    authors: string;
    year: number;
    quote?: string;
  } | null;
}

export interface AuditCitationResult {
  reply: string;
  verdict?: 'supported' | 'partial' | 'unsupported';
  suggestedRewrite?: string;
  model?: string;
}

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    ...(signal !== undefined ? { signal } : {}),
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error ?? `Request failed (${String(response.status)})`);
  }
  return data;
}

export function synthesizeWorkspace(
  input: SynthesizeWorkspaceInput,
  signal?: AbortSignal,
): Promise<SynthesizeWorkspaceResult> {
  return postJson<SynthesizeWorkspaceResult>('/api/ai/synthesize', input, signal);
}

export function auditCitation(
  input: AuditCitationInput,
  signal?: AbortSignal,
): Promise<AuditCitationResult> {
  return postJson<AuditCitationResult>('/api/ai/audit-citation', input, signal);
}
