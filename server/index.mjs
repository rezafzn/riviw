import 'dotenv/config';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import express from 'express';
import { createWorkspaceStore } from './workspaceStore.mjs';

const VALID_AUDIT_MODES = new Set(['chat', 'paraphrase', 'entailment']);
const VALID_PARAPHRASE_TONES = new Set(['concise', 'synthesis', 'hedge', 'expand', 'academic']);
const VALID_VERDICTS = new Set(['supported', 'partial', 'unsupported']);
const MAX_PROMPT_LENGTH = 16000;
const MAX_INSTRUCTION_LENGTH = 8000;
const MAX_MANUSCRIPTS = 50;
const MAX_CITATIONS = 200;

const PARAPHRASE_TONE_GUIDANCE = {
  concise: 'Make the rewrite noticeably shorter and tighter while preserving every factual claim and citation meaning.',
  synthesis: 'Synthesize the claim cleanly into academic prose integrated with the broader argument while avoiding verbatim copying.',
  hedge: 'Use cautious, calibrated academic hedging (e.g., suggests, indicates, aligns with) appropriate for peer-reviewed claims.',
  expand: 'Elaborate with clear methodological or clinical context while staying strictly faithful to the source quote.',
  academic: 'Use formal, publication-ready academic prose that eliminates close phrasing overlap with the source quote.',
};

function sanitizeUpstreamError(rawText, provider, secretToRedact = '') {
  let extracted = '';
  try {
    const parsed = JSON.parse(rawText);
    if (isPlainObject(parsed)) {
      if (provider === 'gemini' && isPlainObject(parsed.error) && typeof parsed.error.message === 'string') {
        extracted = parsed.error.message;
      } else if (provider === 'ollama' && typeof parsed.error === 'string') {
        extracted = parsed.error;
      }
    }
  } catch {
    extracted = '';
  }
  const source = extracted || rawText;
  let cleaned = source.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  if (secretToRedact) {
    cleaned = cleaned.split(secretToRedact).join('[REDACTED]');
  }
  if (cleaned.length > 240) {
    cleaned = cleaned.slice(0, 240);
  }
  return cleaned || 'Unexpected upstream error.';
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function createRateLimiter({ max, windowMs }) {
  const buckets = new Map();
  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'global';
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || now - existing.windowStart >= windowMs) {
      buckets.set(key, { count: 1, windowStart: now });
      res.setHeader('X-RateLimit-Limit', String(max));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - 1)));
      next();
      return;
    }
    if (existing.count >= max) {
      res.setHeader('X-RateLimit-Limit', String(max));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.status(429).json({ error: 'Rate limit exceeded. Try again later.' });
      return;
    }
    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - existing.count)));
    next();
  };
}

export function createApp(options = {}) {
  const app = express();
  const workspaceStore = createWorkspaceStore(options.workspaceFilePath || process.env.FOLIO_WORKSPACE_FILE || undefined);
  const rateLimitMax =
    typeof options.rateLimitMax === 'number'
      ? options.rateLimitMax
      : Number(process.env.API_RATE_LIMIT_MAX || 60);
  const rateLimitWindowMs =
    typeof options.rateLimitWindowMs === 'number'
      ? options.rateLimitWindowMs
      : Number(process.env.API_RATE_LIMIT_WINDOW_MS || 60000);
  const apiLimiter = createRateLimiter({
    max: Number.isFinite(rateLimitMax) && rateLimitMax > 0 ? rateLimitMax : 60,
    windowMs: Number.isFinite(rateLimitWindowMs) && rateLimitWindowMs > 0 ? rateLimitWindowMs : 60000,
  });

  app.use(express.json({ limit: '5mb' }));

  app.use((err, _req, res, next) => {
    if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    next(err);
  });

  function getGeminiConfig() {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
    return { apiKey, model };
  }

  function getOllamaConfig() {
    const baseUrl = process.env.OLLAMA_BASE_URL?.trim();
    const model = process.env.OLLAMA_MODEL?.trim() || 'llama3.2';
    return { baseUrl, model };
  }

  function resolveAiProvider() {
    const explicit = process.env.AI_PROVIDER?.trim().toLowerCase();
    const { apiKey } = getGeminiConfig();
    const { baseUrl } = getOllamaConfig();
    if (explicit === 'ollama') return baseUrl ? 'ollama' : 'none';
    if (explicit === 'gemini') return apiKey ? 'gemini' : 'none';
    if (apiKey) return 'gemini';
    if (baseUrl) return 'ollama';
    return 'none';
  }

  function getMendeleyConfig() {
    const clientId = process.env.MENDELEY_CLIENT_ID?.trim();
    const clientSecret = process.env.MENDELEY_CLIENT_SECRET?.trim();
    const redirectUri =
      process.env.MENDELEY_REDIRECT_URI?.trim() || 'http://localhost:5173/oauth/mendeley/callback';
    return { clientId, clientSecret, redirectUri };
  }

  async function callGemini(systemInstruction, userPrompt) {
    const { apiKey, model } = getGeminiConfig();
    if (!apiKey) {
      const error = new Error('GEMINI_API_KEY is not configured on the API server.');
      error.statusCode = 503;
      throw error;
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    let response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });
    } catch {
      const error = new Error('Failed to reach Gemini API. Check network connectivity.');
      error.statusCode = 502;
      throw error;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      const sanitized = sanitizeUpstreamError(text, 'gemini', apiKey);
      const error = new Error(`Gemini API error (${String(response.status)}): ${sanitized}`);
      error.statusCode = response.status;
      throw error;
    }

    const payload = await response.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof rawText !== 'string' || !rawText.trim()) {
      const error = new Error('Gemini API returned an empty response.');
      error.statusCode = 502;
      throw error;
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const error = new Error('Gemini API returned malformed JSON.');
      error.statusCode = 502;
      throw error;
    }

    if (!isPlainObject(parsed)) {
      const error = new Error('Gemini API returned an unexpected JSON shape.');
      error.statusCode = 502;
      throw error;
    }

    return { model, parsed };
  }

  async function callOllama(systemInstruction, userPrompt) {
    const { baseUrl, model } = getOllamaConfig();
    if (!baseUrl) {
      const error = new Error('OLLAMA_BASE_URL is not configured on the API server.');
      error.statusCode = 503;
      throw error;
    }

    const endpoint = `${baseUrl.replace(/\/+$/, '')}/api/chat`;
    let response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          format: 'json',
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
    } catch {
      const error = new Error(`Failed to reach Ollama at ${baseUrl}. Ensure Ollama is running.`);
      error.statusCode = 502;
      throw error;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      const sanitized = sanitizeUpstreamError(text, 'ollama');
      const error = new Error(`Ollama API error (${String(response.status)}): ${sanitized}`);
      error.statusCode = response.status;
      throw error;
    }

    const payload = await response.json();
    const rawText = payload?.message?.content;
    if (typeof rawText !== 'string' || !rawText.trim()) {
      const error = new Error('Ollama returned an empty response.');
      error.statusCode = 502;
      throw error;
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const error = new Error('Ollama returned malformed JSON.');
      error.statusCode = 502;
      throw error;
    }

    if (!isPlainObject(parsed)) {
      const error = new Error('Ollama returned an unexpected JSON shape.');
      error.statusCode = 502;
      throw error;
    }

    return { model, parsed };
  }

  async function callAi(systemInstruction, userPrompt) {
    const explicit = process.env.AI_PROVIDER?.trim().toLowerCase();
    if (explicit === 'ollama') {
      return callOllama(systemInstruction, userPrompt);
    }
    if (explicit === 'gemini') {
      return callGemini(systemInstruction, userPrompt);
    }
    const provider = resolveAiProvider();
    if (provider === 'ollama') {
      return callOllama(systemInstruction, userPrompt);
    }
    return callGemini(systemInstruction, userPrompt);
  }

  app.get('/api/health', (_req, res) => {
    const { apiKey, model } = getGeminiConfig();
    const { baseUrl: ollamaBaseUrl, model: ollamaModel } = getOllamaConfig();
    const { clientId, clientSecret } = getMendeleyConfig();
    res.json({
      ok: true,
      geminiConfigured: Boolean(apiKey),
      geminiModel: model,
      ollamaConfigured: Boolean(ollamaBaseUrl),
      ollamaModel,
      aiProvider: resolveAiProvider(),
      mendeleyConfigured: Boolean(clientId && clientSecret),
      workspacePersistence: true,
    });
  });

  app.get('/api/workspace', async (_req, res) => {
    try {
      const record = await workspaceStore.read();
      res.json(record ?? { state: null, updatedAt: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load workspace state.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/workspace', async (req, res) => {
    try {
      const rawState = isPlainObject(req.body) && 'state' in req.body ? req.body.state : req.body;
      const saved = await workspaceStore.write(rawState);
      res.json(saved);
    } catch (err) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Failed to save workspace state.';
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/workspace/reset', async (_req, res) => {
    try {
      const result = await workspaceStore.reset();
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to reset workspace state.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/synthesize', apiLimiter, async (req, res) => {
    try {
      const body = isPlainObject(req.body) ? req.body : {};
      const { prompt, manuscripts = [], citations = [] } = body;
      if (typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Prompt is required.' });
        return;
      }
      if (prompt.length > MAX_PROMPT_LENGTH) {
        res.status(400).json({ error: `Prompt exceeds maximum length of ${String(MAX_PROMPT_LENGTH)} characters.` });
        return;
      }
      if (!Array.isArray(manuscripts) || manuscripts.length > MAX_MANUSCRIPTS) {
        res.status(400).json({ error: `Manuscripts must be an array with at most ${String(MAX_MANUSCRIPTS)} entries.` });
        return;
      }
      if (!Array.isArray(citations) || citations.length > MAX_CITATIONS) {
        res.status(400).json({ error: `Citations must be an array with at most ${String(MAX_CITATIONS)} entries.` });
        return;
      }

      const systemInstruction =
        'You are Riviw AI, an academic research synthesis assistant. Return strict JSON with keys "answer" (string) and "citedPaperIds" (string array of matching citation ids). Ground every claim in the provided manuscripts and citations.';
      const userPrompt = JSON.stringify({
        prompt: prompt.trim(),
        manuscripts,
        citations,
      });

      const { model, parsed } = await callAi(systemInstruction, userPrompt);
      res.json({
        answer: typeof parsed.answer === 'string' ? parsed.answer : 'Synthesis complete.',
        citedPaperIds: Array.isArray(parsed.citedPaperIds)
          ? parsed.citedPaperIds.filter((id) => typeof id === 'string')
          : [],
        model,
      });
    } catch (err) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Failed to synthesize workspace query.';
      res.status(status).json({ error: message });
    }
  });

  async function handleAiTest(_req, res) {
    const start = Date.now();
    const provider = resolveAiProvider();
    if (provider === 'none') {
      res.status(200).json({
        ok: false,
        provider: 'none',
        model: '',
        latencyMs: Date.now() - start,
        error: 'No AI provider is configured. Set GEMINI_API_KEY or OLLAMA_BASE_URL.',
      });
      return;
    }
    const configuredModel = provider === 'ollama' ? getOllamaConfig().model : getGeminiConfig().model;
    try {
      const { model } = await callAi('Respond with strict JSON {"ok": true}.', '{"ping":true}');
      res.status(200).json({
        ok: true,
        provider,
        model,
        latencyMs: Date.now() - start,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI provider probe failed.';
      res.status(200).json({
        ok: false,
        provider,
        model: configuredModel,
        latencyMs: Date.now() - start,
        error: message,
      });
    }
  }

  app.get('/api/ai/test', apiLimiter, handleAiTest);
  app.post('/api/ai/test', apiLimiter, handleAiTest);

  app.post('/api/ai/audit-citation', apiLimiter, async (req, res) => {
    try {
      if (req.body !== undefined && !isPlainObject(req.body)) {
        res.status(400).json({ error: 'Request body must be a JSON object.' });
        return;
      }
      const body = isPlainObject(req.body) ? req.body : {};
      const {
        instruction,
        mode = 'chat',
        tone,
        sectionTitle = '',
        claimText = '',
        sourceQuote = '',
        citation = null,
      } = body;
      if (typeof instruction !== 'string' || !instruction.trim()) {
        res.status(400).json({ error: 'Instruction is required.' });
        return;
      }
      if (instruction.length > MAX_INSTRUCTION_LENGTH) {
        res
          .status(400)
          .json({ error: `Instruction exceeds maximum length of ${String(MAX_INSTRUCTION_LENGTH)} characters.` });
        return;
      }
      if (typeof mode !== 'string' || !VALID_AUDIT_MODES.has(mode)) {
        res.status(400).json({ error: 'Mode must be one of: chat, paraphrase, entailment.' });
        return;
      }
      if (tone !== undefined && (typeof tone !== 'string' || !VALID_PARAPHRASE_TONES.has(tone))) {
        res.status(400).json({ error: 'Tone must be one of: concise, synthesis, hedge, expand, academic.' });
        return;
      }
      if (typeof sectionTitle !== 'string' || sectionTitle.length > MAX_PROMPT_LENGTH) {
        res
          .status(400)
          .json({ error: `sectionTitle must be a string of at most ${String(MAX_PROMPT_LENGTH)} characters.` });
        return;
      }
      if (typeof claimText !== 'string' || claimText.length > MAX_PROMPT_LENGTH) {
        res
          .status(400)
          .json({ error: `claimText must be a string of at most ${String(MAX_PROMPT_LENGTH)} characters.` });
        return;
      }
      if (typeof sourceQuote !== 'string' || sourceQuote.length > MAX_PROMPT_LENGTH) {
        res
          .status(400)
          .json({ error: `sourceQuote must be a string of at most ${String(MAX_PROMPT_LENGTH)} characters.` });
        return;
      }
      if (citation !== null && !isPlainObject(citation)) {
        res.status(400).json({ error: 'citation must be an object or null.' });
        return;
      }

      const resolvedSourceQuote =
        sourceQuote || (isPlainObject(citation) && typeof citation.quote === 'string' ? citation.quote : '');
      const activeTone = typeof tone === 'string' ? tone : 'academic';
      const systemInstruction =
        mode === 'paraphrase'
          ? `You are Riviw AI, an academic paraphrasing assistant. Rewrite the claim using a "${activeTone}" tone (${PARAPHRASE_TONE_GUIDANCE[activeTone]}). Avoid verbatim n-gram overlap with sourceQuote while preserving factual accuracy. Return strict JSON with keys "reply" (string), "suggestedRewrite" (string), "preservedClaims" (string[]), and optional "verdict" ("supported" | "partial" | "unsupported").`
          : 'You are Riviw AI, an academic writing and citation-entailment assistant. Return strict JSON with keys "reply" (string), optional "verdict" ("supported" | "partial" | "unsupported"), and optional "suggestedRewrite" (string).';
      const userPrompt = JSON.stringify({
        mode,
        ...(mode === 'paraphrase' || tone !== undefined ? { tone: activeTone } : {}),
        instruction: instruction.trim(),
        sectionTitle,
        claimText,
        sourceQuote: resolvedSourceQuote,
        citation,
      });

      const { model, parsed } = await callAi(systemInstruction, userPrompt);
      const verdict =
        typeof parsed.verdict === 'string' && VALID_VERDICTS.has(parsed.verdict) ? parsed.verdict : undefined;
      if (mode === 'paraphrase') {
        const reply =
          typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : 'Paraphrase generated.';
        const suggestedRewrite =
          typeof parsed.suggestedRewrite === 'string' && parsed.suggestedRewrite.trim()
            ? parsed.suggestedRewrite.trim()
            : typeof parsed.reply === 'string'
              ? parsed.reply
              : '';
        const preservedClaims = Array.isArray(parsed.preservedClaims)
          ? parsed.preservedClaims.filter((c) => typeof c === 'string')
          : [];
        res.json({
          reply,
          suggestedRewrite,
          preservedClaims,
          ...(verdict !== undefined ? { verdict } : {}),
          model,
        });
        return;
      }
      res.json({
        reply: typeof parsed.reply === 'string' ? parsed.reply : 'Review complete.',
        ...(verdict !== undefined ? { verdict } : {}),
        ...(typeof parsed.suggestedRewrite === 'string' ? { suggestedRewrite: parsed.suggestedRewrite } : {}),
        model,
      });
    } catch (err) {
      const status = typeof err?.statusCode === 'number' ? err.statusCode : 500;
      const message = err instanceof Error ? err.message : 'Failed to audit citation.';
      res.status(status).json({ error: message });
    }
  });

  app.get('/api/mendeley/auth-url', apiLimiter, (req, res) => {
    const { clientId, redirectUri } = getMendeleyConfig();
    if (!clientId) {
      res.status(503).json({ error: 'MENDELEY_CLIENT_ID is not configured on the API server.' });
      return;
    }
    const state =
      typeof req.query.state === 'string' && req.query.state.trim() ? req.query.state.trim() : crypto.randomUUID();
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'all',
      state,
    });
    res.json({
      url: `https://api.mendeley.com/oauth/authorize?${params.toString()}`,
      state,
    });
  });

  app.post('/api/mendeley/token', apiLimiter, async (req, res) => {
    try {
      const { clientId, clientSecret, redirectUri } = getMendeleyConfig();
      if (!clientId || !clientSecret) {
        res.status(503).json({ error: 'Mendeley OAuth credentials are not configured on the API server.' });
        return;
      }

      const bodyInput = isPlainObject(req.body) ? req.body : {};
      const code = typeof bodyInput.code === 'string' ? bodyInput.code.trim() : '';
      const refreshToken = typeof bodyInput.refreshToken === 'string' ? bodyInput.refreshToken.trim() : '';

      const body = new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
      });
      if (refreshToken) {
        body.set('grant_type', 'refresh_token');
        body.set('refresh_token', refreshToken);
      } else if (code) {
        body.set('grant_type', 'authorization_code');
        body.set('code', code);
      } else {
        res.status(400).json({ error: 'Authorization code or refreshToken is required.' });
        return;
      }

      const tokenResponse = await fetch('https://api.mendeley.com/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      if (!tokenResponse.ok) {
        const text = await tokenResponse.text();
        res.status(tokenResponse.status).json({ error: `Mendeley token exchange failed: ${text}` });
        return;
      }
      const tokenJson = await tokenResponse.json();
      res.json({
        accessToken: tokenJson.access_token,
        refreshToken: tokenJson.refresh_token,
        expiresIn: tokenJson.expires_in,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Mendeley token exchange failed.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/mendeley/documents', apiLimiter, async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ') || !authHeader.slice(7).trim()) {
        res.status(401).json({ error: 'Missing Mendeley Bearer token.' });
        return;
      }

      const headers = { Authorization: authHeader, Accept: 'application/vnd.mendeley-document.1+json' };
      const [docsResponse, foldersResponse] = await Promise.all([
        fetch('https://api.mendeley.com/documents?view=all&limit=50', { headers }),
        fetch('https://api.mendeley.com/folders', {
          headers: { Authorization: authHeader, Accept: 'application/vnd.mendeley-folder.1+json' },
        }),
      ]);

      if (!docsResponse.ok) {
        const text = await docsResponse.text();
        res.status(docsResponse.status).json({ error: `Mendeley documents fetch failed: ${text}` });
        return;
      }

      const docs = await docsResponse.json();
      const folders = foldersResponse.ok ? await foldersResponse.json() : [];

      const normalizedCitations = Array.isArray(docs)
        ? docs.map((doc) => {
            const authorNames = Array.isArray(doc.authors)
              ? doc.authors.map((a) => [a.first_name, a.last_name].filter(Boolean).join(' ')).join(', ')
              : 'Unknown authors';
            const year = typeof doc.year === 'number' ? doc.year : new Date().getFullYear();
            const venue = typeof doc.source === 'string' && doc.source ? doc.source : 'Mendeley Library';
            const id = typeof doc.id === 'string' ? doc.id : crypto.randomUUID();
            return {
              id,
              title: typeof doc.title === 'string' ? doc.title : 'Untitled Mendeley Document',
              authors: authorNames || 'Unknown authors',
              year,
              venue,
              shortVenue: venue.slice(0, 18),
              publisher: typeof doc.publisher === 'string' && doc.publisher ? doc.publisher : 'Mendeley',
              publicationType:
                doc.type === 'conference_proceedings' ? 'Conference' : doc.type === 'book' ? 'Book' : 'Journal',
              indexTier: doc.type === 'conference_proceedings' ? 'Conference' : doc.type === 'book' ? 'Book' : 'Q1',
              listName: 'Mendeley Synced',
              issnOrIsbn: doc.identifiers?.issn ?? doc.identifiers?.isbn ?? doc.identifiers?.doi ?? 'N/A',
              mendeleyFolder: 'Mendeley Cloud',
              citedCount: 1,
              lastSynced: 'Just now',
              citedSnippets: doc.abstract
                ? [{ id: `${id}-abs`, sectionLabel: 'Mendeley Abstract', quote: doc.abstract }]
                : [],
              bibtex: `@article{${id.slice(0, 8)}, title={${doc.title ?? 'Untitled'}}, author={${authorNames}}, journal={${venue}}, year={${String(year)}}}`,
            };
          })
        : [];

      res.json({
        citations: normalizedCitations,
        folders: Array.isArray(folders) ? folders : [],
        syncedAt: new Date().toISOString(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to sync Mendeley library.';
      res.status(500).json({ error: message });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const resolvedStaticDir = path.resolve(
    options.staticDir || process.env.FOLIO_STATIC_DIR?.trim() || path.resolve(process.cwd(), 'dist'),
  );
  const indexHtmlPath = path.join(resolvedStaticDir, 'index.html');
  if (existsSync(indexHtmlPath)) {
    app.use(express.static(resolvedStaticDir));
    app.use((req, res, next) => {
      if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path === '/api' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  return app;
}

const isEntrypoint = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntrypoint) {
  const port = Number(process.env.PORT ?? 8787);
  const host = process.env.HOST?.trim() || '127.0.0.1';
  createApp().listen(port, host, () => {
    console.log(`Riviw server listening on http://${host}:${String(port)}`);
  });
}
