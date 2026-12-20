import { afterEach, describe, expect, it, vi } from 'vitest';
import { auditCitation, synthesizeWorkspace, testAiProvider, type ParaphraseTone } from './ai';
import { MendeleyApiError, fetchMendeleyDocuments } from './mendeley';
import { loadRemoteWorkspace, resetRemoteWorkspace, saveRemoteWorkspace } from './workspace';

const sampleState = {
  files: [],
  folders: [],
  citations: [],
  citationLists: [],
  activeDocId: 'doc-1',
  settings: {
    defaultStyle: 'APA 7th Edition' as const,
    mendeleyConnected: false,
  },
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('platform integrations', () => {
  it('posts synthesize and audit requests through AI client', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      if (input === '/api/ai/synthesize') {
        return Promise.resolve(
          new Response(JSON.stringify({ answer: 'Done', citedPaperIds: ['p1'], model: 'gemini-2.5-flash' }), {
            status: 200,
          }),
        );
      }
      return Promise.resolve(new Response(JSON.stringify({ reply: 'Looks valid', verdict: 'supported' }), { status: 200 }));
    });

    const synth = await synthesizeWorkspace({ prompt: 'Hi', manuscripts: [], citations: [] });
    expect(synth.citedPaperIds).toEqual(['p1']);
    const audit = await auditCitation({ instruction: 'Verify', mode: 'entailment' });
    expect(audit.verdict).toBe('supported');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('sends paraphrase tone and sourceQuote in auditCitation and returns preservedClaims', async () => {
    const tone: ParaphraseTone = 'synthesis';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          reply: 'Synthesized rewrite ready.',
          suggestedRewrite: 'Dual-memory neural retrievers pair parametric priors with dense indexing.',
          preservedClaims: ['combines parametric memory with dense indexing'],
          model: 'gemini-2.5-flash',
        }),
        { status: 200 },
      ),
    );

    const result = await auditCitation({
      instruction: 'Paraphrase without verbatim overlap.',
      mode: 'paraphrase',
      tone,
      sectionTitle: 'Introduction',
      claimText: 'RAG models combine parametric memory with a dense vector index.',
      sourceQuote: 'RAG models combine a pre-trained parametric memory with a non-parametric dense vector index.',
    });

    expect(result.suggestedRewrite).toContain('Dual-memory');
    expect(result.preservedClaims).toEqual(['combines parametric memory with dense indexing']);
    const init = fetchSpy.mock.calls[0]?.[1];
    expect(init?.method).toBe('POST');
    expect(typeof init?.body).toBe('string');
    expect(JSON.parse(typeof init?.body === 'string' ? init.body : '{}')).toMatchObject({
      mode: 'paraphrase',
      tone: 'synthesis',
      sourceQuote: 'RAG models combine a pre-trained parametric memory with a non-parametric dense vector index.',
    });
  });

  it('probes AI provider via testAiProvider and handles success, unconfigured, and HTTP error responses', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, provider: 'ollama', model: 'llama3.2', latencyMs: 18 }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: false,
            provider: 'none',
            model: '',
            latencyMs: 1,
            error: 'No AI provider is configured.',
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Rate limit exceeded. Try again later.' }), { status: 429 }),
      );

    const okResult = await testAiProvider();
    expect(okResult).toEqual({ ok: true, provider: 'ollama', model: 'llama3.2', latencyMs: 18 });
    expect(fetchSpy.mock.calls[0]?.[0]).toBe('/api/ai/test');

    const unconfigured = await testAiProvider();
    expect(unconfigured.ok).toBe(false);
    expect(unconfigured.provider).toBe('none');
    expect(unconfigured.error).toBe('No AI provider is configured.');

    await expect(testAiProvider()).rejects.toThrow('Rate limit exceeded. Try again later.');
  });

  it('throws MendeleyApiError with HTTP status on non-OK response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'Token expired' }), { status: 401 }),
    );
    await expect(fetchMendeleyDocuments('expired-token')).rejects.toMatchObject({
      name: 'Error',
      message: 'Token expired',
      status: 401,
    });
    await expect(fetchMendeleyDocuments('expired-token')).rejects.toBeInstanceOf(MendeleyApiError);
  });

  it('loads, saves, and resets remote workspace state', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ state: null, updatedAt: null }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ state: sampleState, updatedAt: '2026-12-19T10:00:00.000Z' }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, resetAt: '2026-12-19T10:01:00.000Z' }), { status: 200 }),
      );

    const initial = await loadRemoteWorkspace();
    expect(initial.state).toBeNull();
    const saved = await saveRemoteWorkspace(sampleState);
    expect(saved.updatedAt).toBe('2026-12-19T10:00:00.000Z');
    const reset = await resetRemoteWorkspace();
    expect(reset.ok).toBe(true);
  });
});
