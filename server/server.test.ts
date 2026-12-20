import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from './index.mjs';

let server: http.Server;
let baseUrl: string;
let tempDir: string;

const sampleWorkspaceState = {
  files: [
    {
      id: 'doc-1',
      title: 'Test Manuscript.typ',
      folder: 'Clinical RAG',
      style: 'APA 7th Edition',
      wordCount: 42,
      citationsCount: 1,
      updatedAt: 'Just now',
      authors: 'Dr. Test',
      affiliation: 'Folio Lab',
      abstract: 'Sample abstract.',
      typstSource: '= Test Manuscript\n\n== Abstract\nSample abstract.',
    },
  ],
  folders: [
    {
      id: 'clinical-rag',
      name: 'Clinical RAG',
      description: '1 manuscript',
      manuscriptCount: 1,
      citationCount: 1,
      updatedAt: 'Today',
      previewFiles: ['Test Manuscript.typ'],
    },
  ],
  citations: [
    {
      id: 'lewis-2020',
      title: 'RAG Paper',
      authors: 'Lewis, P.',
      year: 2020,
      venue: 'NeurIPS',
      shortVenue: 'NeurIPS',
      publisher: 'NEURIPS',
      publicationType: 'Conference',
      indexTier: 'Conference',
      listName: 'Core',
      issnOrIsbn: '1049-5258',
      mendeleyFolder: 'Core',
      citedCount: 1,
      lastSynced: 'Today',
      citedSnippets: [],
      bibtex: '@inproceedings{lewis2020, title={RAG Paper}, year={2020}}',
    },
  ],
  citationLists: ['Core'],
  activeDocId: 'doc-1',
  settings: {
    defaultStyle: 'APA 7th Edition',
    mendeleyConnected: false,
  },
};

function mockGeminiResponse(text: string): void {
  const originalFetch = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    if (typeof input === 'string' && input.includes('generativelanguage.googleapis.com')) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text }] } }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    }
    return originalFetch(input, init);
  });
}

async function withServer(app: ReturnType<typeof createApp>, run: (url: string) => Promise<void>): Promise<void> {
  const localServer = http.createServer(app);
  await new Promise<void>((resolve) => {
    localServer.listen(0, '127.0.0.1', () => {
      resolve();
    });
  });
  const addr = localServer.address() as AddressInfo;
  try {
    await run(`http://127.0.0.1:${String(addr.port)}`);
  } finally {
    await new Promise<void>((resolve) => {
      localServer.close(() => {
        resolve();
      });
    });
  }
}

beforeAll(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), 'folio-server-test-'));
  server = http.createServer(
    createApp({
      workspaceFilePath: path.join(tempDir, 'workspace.json'),
      rateLimitMax: 100,
    }),
  );
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve();
    });
  });
  const addr = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${String(addr.port)}`;
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await new Promise<void>((resolve) => {
    server.close(() => {
      resolve();
    });
  });
  await rm(tempDir, { recursive: true, force: true });
});

describe('Folio API server', () => {
  it('returns health status with workspace persistence flag', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; workspacePersistence: boolean };
    expect(body.ok).toBe(true);
    expect(body.workspacePersistence).toBe(true);
  });

  it('returns 400 JSON error for malformed JSON body', async () => {
    const res = await fetch(`${baseUrl}/api/ai/synthesize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toContain('Invalid JSON');
  });

  it('validates prompt and manuscripts on /api/ai/synthesize', async () => {
    const emptyPrompt = await fetch(`${baseUrl}/api/ai/synthesize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: '   ' }),
    });
    expect(emptyPrompt.status).toBe(400);

    const badManuscripts = await fetch(`${baseUrl}/api/ai/synthesize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Summarize', manuscripts: 'not-an-array' }),
    });
    expect(badManuscripts.status).toBe(400);
  });

  it('returns 503 on /api/ai/synthesize when GEMINI_API_KEY is missing', async () => {
    const previousKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const res = await fetch(`${baseUrl}/api/ai/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Summarize' }),
      });
      expect(res.status).toBe(503);
    } finally {
      if (previousKey !== undefined) {
        process.env.GEMINI_API_KEY = previousKey;
      }
    }
  });

  it('filters citedPaperIds on /api/ai/synthesize and catches malformed Gemini JSON', async () => {
    const previousKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    try {
      mockGeminiResponse(JSON.stringify({ answer: 'Grounded summary.', citedPaperIds: ['lewis-2020', 123] }));
      const okRes = await fetch(`${baseUrl}/api/ai/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Summarize' }),
      });
      expect(okRes.status).toBe(200);
      const okBody = (await okRes.json()) as { answer: string; citedPaperIds: string[] };
      expect(okBody.answer).toBe('Grounded summary.');
      expect(okBody.citedPaperIds).toEqual(['lewis-2020']);

      vi.restoreAllMocks();
      mockGeminiResponse('not-valid-json');
      const badJsonRes = await fetch(`${baseUrl}/api/ai/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Summarize' }),
      });
      expect(badJsonRes.status).toBe(502);
    } finally {
      if (previousKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = previousKey;
      }
    }
  });

  it('validates mode and verdict allowlist on /api/ai/audit-citation', async () => {
    const badMode = await fetch(`${baseUrl}/api/ai/audit-citation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ instruction: 'Check', mode: 'unknown' }),
    });
    expect(badMode.status).toBe(400);

    const previousKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    try {
      mockGeminiResponse(JSON.stringify({ reply: 'Supported.', verdict: 'supported' }));
      const validRes = await fetch(`${baseUrl}/api/ai/audit-citation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instruction: 'Check support', mode: 'entailment' }),
      });
      expect(validRes.status).toBe(200);
      const validBody = (await validRes.json()) as { verdict?: string };
      expect(validBody.verdict).toBe('supported');

      vi.restoreAllMocks();
      mockGeminiResponse(JSON.stringify({ reply: 'Unclear.', verdict: 'invented' }));
      const strippedRes = await fetch(`${baseUrl}/api/ai/audit-citation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ instruction: 'Check support', mode: 'entailment' }),
      });
      expect(strippedRes.status).toBe(200);
      const strippedBody = (await strippedRes.json()) as { verdict?: string };
      expect(strippedBody.verdict).toBeUndefined();
    } finally {
      if (previousKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = previousKey;
      }
    }
  });

  it('validates paraphrase tones, string bounds, and normalizes paraphrase response on /api/ai/audit-citation', async () => {
    const badBody = await fetch(`${baseUrl}/api/ai/audit-citation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(['not-an-object']),
    });
    expect(badBody.status).toBe(400);

    const badTone = await fetch(`${baseUrl}/api/ai/audit-citation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ instruction: 'Paraphrase', mode: 'paraphrase', tone: 'poetic' }),
    });
    expect(badTone.status).toBe(400);

    const badCitation = await fetch(`${baseUrl}/api/ai/audit-citation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ instruction: 'Paraphrase', citation: 'not-an-object' }),
    });
    expect(badCitation.status).toBe(400);

    const badSourceQuote = await fetch(`${baseUrl}/api/ai/audit-citation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ instruction: 'Paraphrase', sourceQuote: 123 }),
    });
    expect(badSourceQuote.status).toBe(400);

    const previousKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    try {
      const originalFetch = globalThis.fetch;
      let capturedBody = '';
      vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
        if (typeof input === 'string' && input.includes('generativelanguage.googleapis.com')) {
          capturedBody = typeof init?.body === 'string' ? init.body : '';
          return Promise.resolve(
            new Response(
              JSON.stringify({
                candidates: [
                  {
                    content: {
                      parts: [
                        {
                          text: JSON.stringify({
                            reply: '  ',
                            suggestedRewrite: 'Clinical RAG systems pair neural priors with dense vector stores.',
                            preservedClaims: ['pairs neural priors with dense vector stores', 42],
                            verdict: 'supported',
                          }),
                        },
                      ],
                    },
                  },
                ],
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } },
            ),
          );
        }
        return originalFetch(input, init);
      });

      const res = await fetch(`${baseUrl}/api/ai/audit-citation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction: 'Rewrite cleanly.',
          mode: 'paraphrase',
          tone: 'concise',
          sectionTitle: 'Introduction',
          claimText: 'RAG models combine parametric memory with a dense vector index.',
          sourceQuote: 'RAG models combine a pre-trained parametric memory with a non-parametric dense vector index.',
          citation: { title: 'RAG Paper', authors: 'Lewis et al.', year: 2020 },
        }),
      });
      expect(res.status).toBe(200);
      const body = (await res.json()) as {
        reply: string;
        suggestedRewrite: string;
        preservedClaims: string[];
        verdict?: string;
        model: string;
      };
      expect(body.reply).toBe('Paraphrase generated.');
      expect(body.suggestedRewrite).toBe('Clinical RAG systems pair neural priors with dense vector stores.');
      expect(body.preservedClaims).toEqual(['pairs neural priors with dense vector stores']);
      expect(body.verdict).toBe('supported');
      expect(body.model).toBeTruthy();
      expect(capturedBody).toContain('concise');
      expect(capturedBody).toContain('non-parametric dense vector index');
    } finally {
      if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = previousKey;
    }
  });

  it('probes AI providers on GET and POST /api/ai/test and enforces rate limits', async () => {
    const previousProvider = process.env.AI_PROVIDER;
    const previousGemini = process.env.GEMINI_API_KEY;
    const previousOllama = process.env.OLLAMA_BASE_URL;
    const previousOllamaModel = process.env.OLLAMA_MODEL;
    delete process.env.AI_PROVIDER;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OLLAMA_BASE_URL;

    try {
      const noneRes = await fetch(`${baseUrl}/api/ai/test`);
      expect(noneRes.status).toBe(200);
      const noneBody = (await noneRes.json()) as {
        ok: boolean;
        provider: string;
        model: string;
        error?: string;
      };
      expect(noneBody.ok).toBe(false);
      expect(noneBody.provider).toBe('none');
      expect(noneBody.model).toBe('');
      expect(noneBody.error).toContain('No AI provider is configured');

      process.env.AI_PROVIDER = 'ollama';
      const explicitUnconfiguredSynth = await fetch(`${baseUrl}/api/ai/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Test' }),
      });
      expect(explicitUnconfiguredSynth.status).toBe(503);
      const explicitErrBody = (await explicitUnconfiguredSynth.json()) as { error: string };
      expect(explicitErrBody.error).toContain('OLLAMA_BASE_URL');

      process.env.AI_PROVIDER = 'gemini';
      process.env.GEMINI_API_KEY = 'secret-gemini-key-value';
      mockGeminiResponse(JSON.stringify({ ok: true }));
      const geminiOkRes = await fetch(`${baseUrl}/api/ai/test`, { method: 'POST' });
      expect(geminiOkRes.status).toBe(200);
      const geminiOkBody = (await geminiOkRes.json()) as { ok: boolean; provider: string; model: string };
      expect(geminiOkBody.ok).toBe(true);
      expect(geminiOkBody.provider).toBe('gemini');
      expect(geminiOkBody.model).toBeTruthy();

      vi.restoreAllMocks();
      const originalFetch = globalThis.fetch;
      vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
        if (typeof input === 'string' && input.includes('generativelanguage.googleapis.com')) {
          return Promise.reject(new Error('Network down for secret-gemini-key-value'));
        }
        return originalFetch(input, init);
      });
      const geminiFailRes = await fetch(`${baseUrl}/api/ai/test`, { method: 'POST' });
      expect(geminiFailRes.status).toBe(200);
      const geminiFailBody = (await geminiFailRes.json()) as {
        ok: boolean;
        provider: string;
        error?: string;
      };
      expect(geminiFailBody.ok).toBe(false);
      expect(geminiFailBody.provider).toBe('gemini');
      expect(geminiFailBody.error).toContain('Failed to reach Gemini API');
      expect(geminiFailBody.error).not.toContain('secret-gemini-key-value');

      vi.restoreAllMocks();
      process.env.AI_PROVIDER = 'ollama';
      process.env.OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
      process.env.OLLAMA_MODEL = 'llama3.2';
      vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
        if (typeof input === 'string' && input.includes('127.0.0.1:11434/api/chat')) {
          return Promise.resolve(
            new Response(JSON.stringify({ message: { content: JSON.stringify({ ok: true }) } }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        }
        return originalFetch(input, init);
      });
      const ollamaOkRes = await fetch(`${baseUrl}/api/ai/test`, { method: 'POST' });
      expect(ollamaOkRes.status).toBe(200);
      const ollamaOkBody = (await ollamaOkRes.json()) as { ok: boolean; provider: string; model: string };
      expect(ollamaOkBody.ok).toBe(true);
      expect(ollamaOkBody.provider).toBe('ollama');
      expect(ollamaOkBody.model).toBe('llama3.2');

      vi.restoreAllMocks();
      vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
        if (typeof input === 'string' && input.includes('127.0.0.1:11434/api/chat')) {
          return Promise.resolve(new Response(JSON.stringify({ error: 'model not found' }), { status: 404 }));
        }
        return originalFetch(input, init);
      });
      const ollamaFailRes = await fetch(`${baseUrl}/api/ai/test`);
      expect(ollamaFailRes.status).toBe(200);
      const ollamaFailBody = (await ollamaFailRes.json()) as {
        ok: boolean;
        provider: string;
        error?: string;
      };
      expect(ollamaFailBody.ok).toBe(false);
      expect(ollamaFailBody.provider).toBe('ollama');
      expect(ollamaFailBody.error).toContain('Ollama API error (404): model not found');

      const limitedApp = createApp({
        workspaceFilePath: path.join(tempDir, 'ai-test-rate-limit.json'),
        rateLimitMax: 1,
        rateLimitWindowMs: 60000,
      });
      await withServer(limitedApp, async (limitedUrl) => {
        const first = await fetch(`${limitedUrl}/api/ai/test`, { method: 'POST' });
        const second = await fetch(`${limitedUrl}/api/ai/test`, { method: 'POST' });
        expect(first.status).toBe(200);
        expect(second.status).toBe(429);
      });
    } finally {
      if (previousProvider === undefined) delete process.env.AI_PROVIDER;
      else process.env.AI_PROVIDER = previousProvider;
      if (previousGemini === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = previousGemini;
      if (previousOllama === undefined) delete process.env.OLLAMA_BASE_URL;
      else process.env.OLLAMA_BASE_URL = previousOllama;
      if (previousOllamaModel === undefined) delete process.env.OLLAMA_MODEL;
      else process.env.OLLAMA_MODEL = previousOllamaModel;
    }
  });

  it('handles Mendeley auth-url, token exchange, and document normalization', async () => {
    const noBearer = await fetch(`${baseUrl}/api/mendeley/documents`);
    expect(noBearer.status).toBe(401);

    const previousId = process.env.MENDELEY_CLIENT_ID;
    const previousSecret = process.env.MENDELEY_CLIENT_SECRET;
    process.env.MENDELEY_CLIENT_ID = 'cid';
    process.env.MENDELEY_CLIENT_SECRET = 'csecret';
    try {
      const authRes = await fetch(`${baseUrl}/api/mendeley/auth-url?state=abc123`);
      expect(authRes.status).toBe(200);
      const authBody = (await authRes.json()) as { url: string; state: string };
      expect(authBody.state).toBe('abc123');
      expect(authBody.url).toContain('client_id=cid');

      const missingTokenRes = await fetch(`${baseUrl}/api/mendeley/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      expect(missingTokenRes.status).toBe(400);

      const originalFetch = globalThis.fetch;
      vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
        if (typeof input === 'string' && input.includes('api.mendeley.com/oauth/token')) {
          return Promise.resolve(
            new Response(JSON.stringify({ access_token: 'acc-1', refresh_token: 'ref-1', expires_in: 3600 }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        }
        if (typeof input === 'string' && input.includes('api.mendeley.com/documents')) {
          return Promise.resolve(
            new Response(
              JSON.stringify([
                {
                  id: 'm-12345678',
                  title: 'Clinical Triage Paper',
                  authors: [{ first_name: 'Elena', last_name: 'Vance' }],
                  year: 2025,
                  source: 'Journal of Clinical AI',
                  type: 'journal',
                  abstract: 'Strong triage performance.',
                },
              ]),
              { status: 200, headers: { 'Content-Type': 'application/json' } },
            ),
          );
        }
        if (typeof input === 'string' && input.includes('api.mendeley.com/folders')) {
          return Promise.resolve(
            new Response(JSON.stringify([{ id: 'f-1', name: 'Triage' }]), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            }),
          );
        }
        return originalFetch(input, init);
      });

      const tokenRes = await fetch(`${baseUrl}/api/mendeley/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'auth-code' }),
      });
      expect(tokenRes.status).toBe(200);
      const tokenBody = (await tokenRes.json()) as { accessToken: string; refreshToken: string };
      expect(tokenBody.accessToken).toBe('acc-1');
      expect(tokenBody.refreshToken).toBe('ref-1');

      const docsRes = await fetch(`${baseUrl}/api/mendeley/documents`, {
        headers: { Authorization: 'Bearer acc-1' },
      });
      expect(docsRes.status).toBe(200);
      const docsBody = (await docsRes.json()) as {
        citations: Array<{ id: string; authors: string; indexTier: string }>;
        folders: Array<{ id: string }>;
      };
      expect(docsBody.citations[0]?.authors).toBe('Elena Vance');
      expect(docsBody.citations[0]?.indexTier).toBe('Q1');
      expect(docsBody.folders).toHaveLength(1);
    } finally {
      if (previousId === undefined) delete process.env.MENDELEY_CLIENT_ID;
      else process.env.MENDELEY_CLIENT_ID = previousId;
      if (previousSecret === undefined) delete process.env.MENDELEY_CLIENT_SECRET;
      else process.env.MENDELEY_CLIENT_SECRET = previousSecret;
    }
  });

  it('persists, validates, and resets workspace state on /api/workspace', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/workspace`);
    expect(emptyRes.status).toBe(200);
    const emptyBody = (await emptyRes.json()) as { state: null; updatedAt: null };
    expect(emptyBody.state).toBeNull();

    const invalidRes = await fetch(`${baseUrl}/api/workspace`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: { files: 'bad' } }),
    });
    expect(invalidRes.status).toBe(400);

    const saveRes = await fetch(`${baseUrl}/api/workspace`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: sampleWorkspaceState }),
    });
    expect(saveRes.status).toBe(200);
    const saveBody = (await saveRes.json()) as { state: typeof sampleWorkspaceState; updatedAt: string };
    expect(saveBody.state.activeDocId).toBe('doc-1');
    expect(saveBody.updatedAt).toBeTruthy();

    const reloadRes = await fetch(`${baseUrl}/api/workspace`);
    expect(reloadRes.status).toBe(200);
    const reloadBody = (await reloadRes.json()) as { state: typeof sampleWorkspaceState };
    expect(reloadBody.state.files[0]?.title).toBe('Test Manuscript.typ');

    const resetRes = await fetch(`${baseUrl}/api/workspace/reset`, { method: 'POST' });
    expect(resetRes.status).toBe(200);
    const afterReset = (await (await fetch(`${baseUrl}/api/workspace`)).json()) as { state: null };
    expect(afterReset.state).toBeNull();
  });

  it('enforces rate limits on API endpoints', async () => {
    const app = createApp({
      workspaceFilePath: path.join(tempDir, 'rate-limit-workspace.json'),
      rateLimitMax: 2,
      rateLimitWindowMs: 60000,
    });
    await withServer(app, async (url) => {
      const first = await fetch(`${url}/api/mendeley/documents`);
      const second = await fetch(`${url}/api/mendeley/documents`);
      const third = await fetch(`${url}/api/mendeley/documents`);
      expect(first.status).toBe(401);
      expect(second.status).toBe(401);
      expect(third.status).toBe(429);
    });
  });

  it('accepts saving and restoring a blank workspace on /api/workspace', async () => {
    const blankState = {
      files: [],
      folders: [],
      citations: [],
      citationLists: [],
      activeDocId: '',
      settings: {
        defaultStyle: 'APA 7th Edition',
        mendeleyConnected: false,
      },
    };
    const saveRes = await fetch(`${baseUrl}/api/workspace`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state: blankState }),
    });
    expect(saveRes.status).toBe(200);
    const reloadRes = await fetch(`${baseUrl}/api/workspace`);
    expect(reloadRes.status).toBe(200);
    const reloadBody = (await reloadRes.json()) as { state: typeof blankState };
    expect(reloadBody.state.files).toEqual([]);
    expect(reloadBody.state.activeDocId).toBe('');
  });

  it('serves static assets, falls back to index.html for SPA routes, and returns 404 JSON for unknown /api routes', async () => {
    const staticDir = path.join(tempDir, 'dist');
    await mkdir(path.join(staticDir, 'assets'), { recursive: true });
    await writeFile(path.join(staticDir, 'index.html'), '<!doctype html><html><body>Folio SPA</body></html>', 'utf8');
    await writeFile(path.join(staticDir, 'assets', 'app.js'), 'console.log("folio");', 'utf8');

    const app = createApp({
      workspaceFilePath: path.join(tempDir, 'static-workspace.json'),
      staticDir,
    });
    await withServer(app, async (url) => {
      const assetRes = await fetch(`${url}/assets/app.js`);
      expect(assetRes.status).toBe(200);
      expect(await assetRes.text()).toContain('console.log("folio")');

      const spaRes = await fetch(`${url}/editor/doc-1`);
      expect(spaRes.status).toBe(200);
      expect(await spaRes.text()).toContain('Folio SPA');

      const missingApiRes = await fetch(`${url}/api/does-not-exist`);
      expect(missingApiRes.status).toBe(404);
      const missingApiBody = (await missingApiRes.json()) as { error: string };
      expect(missingApiBody.error).toBe('API endpoint not found.');
    });
  });

  it('reports ollamaConfigured and routes /api/ai/synthesize to Ollama when configured without Gemini', async () => {
    const previousGemini = process.env.GEMINI_API_KEY;
    const previousOllama = process.env.OLLAMA_BASE_URL;
    const previousModel = process.env.OLLAMA_MODEL;
    delete process.env.GEMINI_API_KEY;
    process.env.OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
    process.env.OLLAMA_MODEL = 'llama3.2';
    try {
      const healthRes = await fetch(`${baseUrl}/api/health`);
      expect(healthRes.status).toBe(200);
      const healthBody = (await healthRes.json()) as {
        ollamaConfigured: boolean;
        ollamaModel: string;
        aiProvider: string;
      };
      expect(healthBody.ollamaConfigured).toBe(true);
      expect(healthBody.ollamaModel).toBe('llama3.2');
      expect(healthBody.aiProvider).toBe('ollama');

      const originalFetch = globalThis.fetch;
      vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
        if (typeof input === 'string' && input.includes('127.0.0.1:11434/api/chat')) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                message: {
                  content: JSON.stringify({ answer: 'Offline synthesis.', citedPaperIds: ['lewis-2020'] }),
                },
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } },
            ),
          );
        }
        return originalFetch(input, init);
      });

      const synthRes = await fetch(`${baseUrl}/api/ai/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Summarize offline' }),
      });
      expect(synthRes.status).toBe(200);
      const synthBody = (await synthRes.json()) as { answer: string; citedPaperIds: string[]; model: string };
      expect(synthBody.answer).toBe('Offline synthesis.');
      expect(synthBody.citedPaperIds).toEqual(['lewis-2020']);
      expect(synthBody.model).toBe('llama3.2');
    } finally {
      if (previousGemini === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = previousGemini;
      if (previousOllama === undefined) delete process.env.OLLAMA_BASE_URL;
      else process.env.OLLAMA_BASE_URL = previousOllama;
      if (previousModel === undefined) delete process.env.OLLAMA_MODEL;
      else process.env.OLLAMA_MODEL = previousModel;
    }
  });
});
