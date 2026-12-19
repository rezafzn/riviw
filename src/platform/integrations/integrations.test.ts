import { afterEach, describe, expect, it, vi } from 'vitest';
import { auditCitation, synthesizeWorkspace } from './ai';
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
